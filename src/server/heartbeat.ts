import type { WebSocket, WebSocketServer } from 'ws';

/**
 * Hang up on connections that stop answering (wifi lost, laptop shut): nobody else will.
 * Quick, because until then the player stands about in the fight. Their place is held afterwards.
 */
export function dropSilent(wss: WebSocketServer, everyMs = 5000): void {
  const waiting = new WeakSet<WebSocket>();
  wss.on('connection', (ws: WebSocket) => ws.on('pong', () => waiting.delete(ws)));
  setInterval(() => {
    for (const ws of wss.clients) {
      if (waiting.has(ws)) ws.terminate();
      else {
        waiting.add(ws);
        ws.ping();
      }
    }
  }, everyMs);
}
