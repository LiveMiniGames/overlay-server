const http = require('http');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;
const PASSWORD = process.env.OVERLAY_PASSWORD || 'haydo2024';

let state = { widgets: [] };
let clients = new Set();
let overlays = new Set();
let controls = new Set();

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ status: 'ok', widgets: state.widgets.length }));
});

const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  clients.add(ws);

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    switch (msg.type) {
      case 'identify':
        if (msg.role === 'overlay') {
          overlays.add(ws);
          ws.send(JSON.stringify({ type: 'state', state }));
        } else if (msg.role === 'control') {
          if (msg.password !== PASSWORD) {
            ws.send(JSON.stringify({ type: 'auth', success: false }));
            return;
          }
          controls.add(ws);
          ws.send(JSON.stringify({ type: 'auth', success: true }));
          ws.send(JSON.stringify({ type: 'state', state }));
        }
        break;

      case 'update_state':
        if (!controls.has(ws)) return;
        state = msg.state;
        const payload = JSON.stringify({ type: 'state', state });
        clients.forEach(c => {
          if (c !== ws && c.readyState === 1) c.send(payload);
        });
        break;
    }
  });

  ws.on('close', () => {
    clients.delete(ws);
    overlays.delete(ws);
    controls.delete(ws);
  });
});

server.listen(PORT, () => console.log(`Overlay server on port ${PORT}`));
