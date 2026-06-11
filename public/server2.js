// server2.js - Chat Server Instance 2
// TechCom Solutions - Distributed Chat System
// Port: 3001

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { createAdapter } = require('@socket.io/redis-adapter');
const redis = require('redis');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: "*", methods: ["GET", "POST"] }
});

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Redis clients for pub/sub (Socket.IO adapter)
const pubClient = redis.createClient({ url: 'redis://localhost:6379' });
const subClient = pubClient.duplicate();

// A THIRD Redis client used for storing the shared user list
// We store all users in a Redis Hash: key = socketId, value = username
// This way BOTH servers read/write the same user list
const dataClient = redis.createClient({ url: 'redis://localhost:6379' });

const USERS_KEY = 'techcom:users'; // Redis key for the shared user hash

Promise.all([pubClient.connect(), subClient.connect(), dataClient.connect()]).then(() => {
    io.adapter(createAdapter(pubClient, subClient));
    console.log('✅ Redis adapter connected on Server 2 (Port 3001)');
});

// Helper: get all users from Redis and broadcast to everyone
async function broadcastUserList() {
    const allUsers = await dataClient.hGetAll(USERS_KEY); // { socketId: username, ... }
    const usernames = Object.values(allUsers);
    io.emit('users-update', usernames);
}

io.on('connection', (socket) => {
    console.log(`🟢 New connection on Server 2: ${socket.id}`);

    // Handle user registration
    socket.on('register-user', async (username) => {
        socket.username = username;

        // Save this user into the shared Redis hash
        await dataClient.hSet(USERS_KEY, socket.id, username);

        // Broadcast the full merged user list to ALL clients on ALL servers
        await broadcastUserList();

        // Notify everyone that this user joined
        socket.broadcast.emit('chat-message', {
            username: 'System',
            message: `👤 ${username} has joined the chat`,
            timestamp: new Date().toLocaleTimeString()
        });

        console.log(`📝 User registered on Server 2: ${username}`);
    });

    // Handle chat messages
    socket.on('send-message', (data) => {
        const messageData = {
            username: data.username,
            message: data.message,
            timestamp: new Date().toLocaleTimeString()
        };

        // Broadcast to all clients on all servers via Redis adapter
        io.emit('chat-message', messageData);

        console.log(`💬 Message from ${data.username} on Server 2: ${data.message}`);
    });

    // Handle disconnection
    socket.on('disconnect', async () => {
        const username = socket.username;
        if (username) {
            // Remove this user from the shared Redis hash
            await dataClient.hDel(USERS_KEY, socket.id);

            // Broadcast updated merged user list
            await broadcastUserList();

            // Notify remaining clients
            io.emit('chat-message', {
                username: 'System',
                message: `👋 ${username} has left the chat`,
                timestamp: new Date().toLocaleTimeString()
            });

            console.log(`🔴 User disconnected from Server 2: ${username}`);
        }
    });
});

const PORT = 3001;
server.listen(PORT, () => {
    console.log(`
    🚀 TechCom Solutions Chat System
    📡 Server 2 running on port ${PORT}
    🌐 http://localhost:${PORT}
    `);
});