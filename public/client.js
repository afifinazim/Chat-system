let socket;
let username = '';
let serverUrl = '';

function joinChat() {
    username = document.getElementById('username').value.trim();
    if (!username) {
        alert('Please enter your name!');
        return;
    }
    
    // Randomly choose server (load balancing)
    const random = Math.floor(Math.random() * 2);
    if (random === 0) {
        serverUrl = 'http://localhost:3000';
    } else {
        serverUrl = 'http://localhost:3001';
    }
    
    console.log('Connecting to:', serverUrl);
    
    // Connect to server
    socket = io(serverUrl, {
        query: { username: username }
    });
    
    // Hide login, show chat
    document.getElementById('login-container').style.display = 'none';
    document.getElementById('chat-container').style.display = 'block';
    
    // Update time every second
    setInterval(() => {
        document.getElementById('current-time').innerText = new Date().toLocaleString();
    }, 1000);
    
    // Connection events
    socket.on('connect', () => {
        document.getElementById('connection-status').innerText = 'Connected ✅';
        document.getElementById('connection-status').style.color = 'green';

        // FIX Bug 4: Register user with the server so it gets added to the shared Redis user list
        socket.emit('register-user', username);
    });
    
    socket.on('disconnect', () => {
        document.getElementById('connection-status').innerText = 'Disconnected ❌';
        document.getElementById('connection-status').style.color = 'red';
    });
    
    // FIX Bug 2: Event name changed from 'chat message' to 'chat-message' to match server
    socket.on('chat-message', (msg) => {
        displayMessage(msg);
    });
    
    // FIX Bug 1: Event name changed from 'users list' to 'users-update' to match server
    socket.on('users-update', (users) => {
        updateUserList(users);
    });
}

function sendMessage() {
    const messageInput = document.getElementById('message');
    const text = messageInput.value.trim();
    
    if (text && socket) {
        const message = {
            username: username,
            message: text,  // FIX Bug 3: field renamed from 'text' to 'message' to match server
            timestamp: new Date().toLocaleString()  // FIX Bug 3: field renamed from 'time' to 'timestamp' to match server
        };
        
        // FIX Bug 2: Event name changed from 'chat message' to 'send-message' to match server
        socket.emit('send-message', message);
        messageInput.value = '';
    }
}

function displayMessage(msg) {
    const messagesDiv = document.getElementById('messages');
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message';
    
    if (msg.username === username) {
        messageDiv.classList.add('my-message');
    }
    
    // FIX Bug 3: Use msg.message and msg.timestamp instead of msg.text and msg.time
    messageDiv.innerHTML = `
        <strong>${msg.username}</strong> <small>${msg.timestamp}</small><br>
        ${msg.message}
    `;
    
    messagesDiv.appendChild(messageDiv);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

function updateUserList(users) {
    const userList = document.getElementById('users-list');
    const userCount = document.getElementById('user-count');
    
    userList.innerHTML = '';
    users.forEach(user => {
        const li = document.createElement('li');
        li.textContent = user + (user === username ? ' (you)' : '');
        if (user === username) {
            li.style.fontWeight = 'bold';
        }
        userList.appendChild(li);
    });
    
    userCount.textContent = users.length;
}

// Send message on Enter key
document.getElementById('message').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        sendMessage();
    }
});

document.getElementById('send-btn').addEventListener('click', sendMessage);

// FIX: join button was referenced but never wired up in original code
document.getElementById('join-btn').addEventListener('click', joinChat);