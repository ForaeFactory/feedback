const http = require('http');
const { WebSocketServer, WebSocket } = require('ws');

// A simple HTTP server to serve our premium UI
const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(htmlContent);
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
  }
});

// Create WebSocket server attached to the HTTP server
const wss = new WebSocketServer({ server });

// Track active connections
let clients = new Set();
let rustClientConnected = false;

function broadcast(message, senderSocket) {
  const payload = JSON.stringify(message);
  clients.forEach((client) => {
    if (client !== senderSocket && client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
}

wss.on('connection', (ws) => {
  clients.add(ws);
  console.log('[WS] New client connected. Total clients:', clients.size);

  // Send initial state to the newly connected UI client
  ws.send(JSON.stringify({ type: 'status', rustConnected: rustClientConnected }));

  ws.on('message', (messageData) => {
    try {
      const data = JSON.parse(messageData.toString());
      console.log('[WS] Received message:', data);

      if (data.type === 'register' && data.client === 'rust') {
        rustClientConnected = true;
        console.log('[WS] Rust client registered.');
        broadcast({ type: 'status', rustConnected: true });
      } else if (data.type === 'add_marker') {
        // Forward marker comments to the Rust client (and any other UIs)
        broadcast(data, ws);
      }
    } catch (err) {
      console.error('[WS] Error parsing message:', err.message);
    }
  });

  ws.on('close', () => {
    clients.delete(ws);
    console.log('[WS] Client disconnected. Total clients:', clients.size);
    
    // Check if the disconnected client was the Rust client
    // (For sandbox simplicity, if clients drops below a threshold or we can ping/track,
    // let's check. Alternatively, we can let Rust client periodically send registration)
    // We will do a simple check: if we broadcast a status ping and fail, or we can just let
    // the Rust client keep a persistent connection. If clients size is 0 or 1, we assume rust is gone if it's not the UI.
    // To keep it simple, we can have a heartbeat or let the client UI query. Let's do a simple check.
    // If there is only 1 client left (likely the browser), rust is likely disconnected.
    if (clients.size <= 1) {
      rustClientConnected = false;
      broadcast({ type: 'status', rustConnected: false });
    }
  });
});

const PORT = 8080;
server.listen(PORT, () => {
  console.log(`[Server] running on http://localhost:${PORT}`);
});

// Embedded HTML document representing the user feedback web UI
const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Project Feedback - Sandbox Control</title>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg-gradient: linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%);
      --card-bg: rgba(30, 41, 59, 0.7);
      --card-border: rgba(255, 255, 255, 0.08);
      --accent-primary: #8b5cf6;
      --accent-secondary: #ec4899;
      --accent-gradient: linear-gradient(135deg, #8b5cf6 0%, #d946ef 50%, #ec4899 100%);
      --text-main: #f8fafc;
      --text-muted: #94a3b8;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: var(--bg-gradient);
      color: var(--text-main);
      min-height: 100vh;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 2rem;
      overflow-x: hidden;
    }

    .container {
      width: 100%;
      max-width: 800px;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 24px;
      backdrop-filter: blur(16px);
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
      padding: 2.5rem;
      position: relative;
    }

    .container::before {
      content: '';
      position: absolute;
      top: -2px;
      left: -2px;
      right: -2px;
      bottom: -2px;
      background: var(--accent-gradient);
      border-radius: 26px;
      z-index: -1;
      opacity: 0.15;
    }

    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 2rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      padding-bottom: 1.5rem;
    }

    h1 {
      font-size: 1.75rem;
      font-weight: 700;
      background: var(--accent-gradient);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .status-badge {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      background: rgba(15, 23, 42, 0.6);
      border: 1px solid rgba(255, 255, 255, 0.05);
      padding: 0.5rem 1rem;
      border-radius: 99px;
      font-size: 0.85rem;
      font-weight: 500;
    }

    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #ef4444; /* Default Red */
      box-shadow: 0 0 10px #ef4444;
      transition: all 0.3s ease;
    }

    .status-dot.connected {
      background: #10b981; /* Green */
      box-shadow: 0 0 10px #10b981;
    }

    .section-title {
      font-size: 1rem;
      font-weight: 600;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 1rem;
    }

    /* Waveform Simulator styling */
    .waveform-container {
      margin-bottom: 2rem;
      background: rgba(15, 23, 42, 0.4);
      border: 1px solid rgba(255, 255, 255, 0.04);
      border-radius: 16px;
      padding: 1.5rem;
      position: relative;
    }

    .waveform-visualizer {
      height: 100px;
      display: flex;
      align-items: center;
      gap: 3px;
      cursor: pointer;
      position: relative;
    }

    .bar {
      flex: 1;
      background: rgba(139, 92, 246, 0.25);
      border-radius: 99px;
      transition: background 0.2s, height 0.2s;
    }

    .bar:hover {
      background: var(--accent-secondary);
    }

    .waveform-visualizer:hover .bar {
      background: rgba(139, 92, 246, 0.4);
    }

    .playhead {
      position: absolute;
      top: 0;
      left: 0;
      width: 2px;
      height: 100%;
      background: var(--accent-secondary);
      box-shadow: 0 0 8px var(--accent-secondary);
      pointer-events: none;
      transition: left 0.1s linear;
    }

    .time-labels {
      display: flex;
      justify-content: space-between;
      margin-top: 0.75rem;
      font-size: 0.8rem;
      color: var(--text-muted);
      font-family: monospace;
    }

    /* Form styling */
    .feedback-form {
      display: grid;
      grid-template-columns: 1fr 2fr auto;
      gap: 1rem;
      align-items: end;
      margin-bottom: 2rem;
    }

    @media (max-width: 600px) {
      .feedback-form {
        grid-template-columns: 1fr;
      }
    }

    .input-group {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .input-group label {
      font-size: 0.85rem;
      font-weight: 500;
      color: var(--text-muted);
    }

    .input-control {
      background: rgba(15, 23, 42, 0.6);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      padding: 0.85rem 1rem;
      color: var(--text-main);
      font-family: inherit;
      font-size: 0.95rem;
      transition: all 0.3s ease;
      outline: none;
    }

    .input-control:focus {
      border-color: var(--accent-primary);
      box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.2);
    }

    .input-control[readonly] {
      color: var(--accent-secondary);
      font-weight: 600;
      font-family: monospace;
      cursor: not-allowed;
    }

    button.btn-send {
      background: var(--accent-gradient);
      color: white;
      border: none;
      border-radius: 12px;
      padding: 0.85rem 1.75rem;
      font-size: 0.95rem;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.2s, opacity 0.2s, box-shadow 0.2s;
      box-shadow: 0 4px 12px rgba(139, 92, 246, 0.3);
    }

    button.btn-send:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(139, 92, 246, 0.4);
    }

    button.btn-send:active {
      transform: translateY(0);
      opacity: 0.9;
    }

    /* History Feed */
    .history-container {
      background: rgba(15, 23, 42, 0.3);
      border: 1px solid rgba(255, 255, 255, 0.03);
      border-radius: 16px;
      padding: 1.5rem;
      max-height: 250px;
      overflow-y: auto;
    }

    .history-list {
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .history-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: rgba(30, 41, 59, 0.4);
      border: 1px solid rgba(255, 255, 255, 0.05);
      border-radius: 10px;
      padding: 0.75rem 1rem;
      font-size: 0.9rem;
      animation: slideIn 0.3s ease-out;
    }

    @keyframes slideIn {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .item-comment {
      font-weight: 500;
    }

    .item-meta {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .item-time {
      font-family: monospace;
      color: var(--accent-secondary);
      font-weight: 600;
      background: rgba(236, 72, 153, 0.1);
      padding: 0.2rem 0.5rem;
      border-radius: 6px;
    }

    .item-status {
      font-size: 0.75rem;
      color: #10b981;
    }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div>
        <h1>Project Feedback</h1>
        <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 0.25rem;">Localhost Sandbox Web Client (Node A)</p>
      </div>
      <div class="status-badge">
        <div id="statusDot" class="status-dot"></div>
        <span id="statusText">Agent Offline</span>
      </div>
    </header>

    <div class="section-title">Timeline Waveform (Click to Timestamp)</div>
    <div class="waveform-container">
      <div id="waveform" class="waveform-visualizer">
        <!-- Bars will be generated dynamically -->
        <div id="playhead" class="playhead"></div>
      </div>
      <div class="time-labels">
        <span>00:00.000</span>
        <span id="currentTimeLabel">00:00.000</span>
        <span>03:00.000</span>
      </div>
    </div>

    <div class="section-title">Add Timeline Feedback</div>
    <form id="feedbackForm" class="feedback-form" onsubmit="sendFeedback(event)">
      <div class="input-group">
        <label for="timestampInput">Timestamp</label>
        <input id="timestampInput" class="input-control" type="text" value="00:00.000" readonly>
      </div>
      <div class="input-group">
        <label for="commentInput">Client Revision Comment</label>
        <input id="commentInput" class="input-control" type="text" placeholder="e.g. Turn down the vocal sibilance" required autocomplete="off">
      </div>
      <button class="btn-send" type="submit">Push to DAW</button>
    </form>

    <div class="section-title">Marker Sync Log</div>
    <div class="history-container">
      <ul id="historyList" class="history-list">
        <li style="color: var(--text-muted); text-align: center; padding: 1rem;" id="noLogs">No markers pushed yet.</li>
      </ul>
    </div>
  </div>

  <script>
    // Generate beautiful visualizer waveform heights
    const waveform = document.getElementById('waveform');
    const playhead = document.getElementById('playhead');
    const timestampInput = document.getElementById('timestampInput');
    const currentTimeLabel = document.getElementById('currentTimeLabel');
    const barCount = 60;
    const songDurationSeconds = 180; // 3 minutes total

    let currentSelectedSeconds = 0;

    for (let i = 0; i < barCount; i++) {
      const bar = document.createElement('div');
      bar.className = 'bar';
      // Pseudo random height distribution (looks like a song)
      const height = Math.floor(Math.sin(i * 0.15) * 40 + Math.cos(i * 0.4) * 20 + 50);
      bar.style.height = Math.max(10, Math.min(95, height)) + '%';
      
      bar.addEventListener('click', (e) => {
        e.stopPropagation();
        selectTimeFromX(e.clientX);
      });

      waveform.appendChild(bar);
    }

    waveform.addEventListener('click', (e) => {
      selectTimeFromX(e.clientX);
    });

    function selectTimeFromX(clientX) {
      const rect = waveform.getBoundingClientRect();
      const relativeX = clientX - rect.left;
      const percentage = Math.max(0, Math.min(1, relativeX / rect.width));
      
      // Update playhead UI
      playhead.style.left = (percentage * 100) + '%';
      
      currentSelectedSeconds = percentage * songDurationSeconds;
      const formatted = formatTime(currentSelectedSeconds);
      
      timestampInput.value = formatted;
      currentTimeLabel.textContent = formatted;
    }

    function formatTime(totalSeconds) {
      const mins = Math.floor(totalSeconds / 60);
      const secs = Math.floor(totalSeconds % 60);
      const millis = Math.floor((totalSeconds % 1) * 1000);
      
      const minsStr = mins.toString().padStart(2, '0');
      const secsStr = secs.toString().padStart(2, '0');
      const millisStr = millis.toString().padStart(3, '0');
      
      return \`\${minsStr}:\${secsStr}.\${millisStr}\`;
    }

    // WebSocket Management
    let socket;
    const statusDot = document.getElementById('statusDot');
    const statusText = document.getElementById('statusText');

    function connectWebSocket() {
      const wsUrl = \`ws://\${window.location.host}\`;
      socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        console.log('[WS] Connected to Node A Server');
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'status') {
            updateStatus(data.rustConnected);
          }
        } catch (err) {
          console.error('[WS] Error processing message:', err);
        }
      };

      socket.onclose = () => {
        console.log('[WS] Connection closed. Reconnecting...');
        updateStatus(false);
        setTimeout(connectWebSocket, 2000);
      };
    }

    function updateStatus(isAgentConnected) {
      if (isAgentConnected) {
        statusDot.className = 'status-dot connected';
        statusText.textContent = 'Agent Online';
      } else {
        statusDot.className = 'status-dot';
        statusText.textContent = 'Agent Offline';
      }
    }

    // Send comment payload via WebSocket
    function sendFeedback(event) {
      event.preventDefault();
      
      const commentInput = document.getElementById('commentInput');
      const comment = commentInput.value.trim();
      const timestamp = timestampInput.value;

      if (!comment) return;

      const payload = {
        type: 'add_marker',
        timestamp: timestamp,
        seconds: currentSelectedSeconds,
        comment: comment
      };

      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(payload));
        addLogToUI(comment, timestamp);
        commentInput.value = '';
      } else {
        alert('Server connection lost. Please reload.');
      }
    }

    function addLogToUI(comment, timestamp) {
      const historyList = document.getElementById('historyList');
      const noLogs = document.getElementById('noLogs');
      if (noLogs) {
        noLogs.remove();
      }

      const li = document.createElement('li');
      li.className = 'history-item';
      li.innerHTML = \`
        <span class="item-comment">\${comment}</span>
        <div class="item-meta">
          <span class="item-time">\${timestamp}</span>
          <span class="item-status">✓ Sent</span>
        </div>
      \`;
      historyList.prepend(li);
    }

    // Connect immediately
    connectWebSocket();
  </script>
</body>
</html>
`;
