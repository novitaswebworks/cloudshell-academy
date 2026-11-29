import { upgradeWebSocket } from '@vercel/functions';
import { attachCloudTerminal } from '@/lib/cloudTerminal';

// The browser terminal on Vercel: wss://<site>/terminal?containerId=<sandbox>, with the terminal token as the
// WebSocket subprotocol. Connections end when the function reaches maxDuration; the browser reconnects and
// attachCloudTerminal re-attaches to the same shell. (Self-hosting runs scripts/terminal-gateway.ts instead.)
export const maxDuration = 300;

export async function GET(request: Request) {
  const sandboxName = new URL(request.url).searchParams.get('containerId');
  const token = request.headers.get('sec-websocket-protocol')?.split(',')[0].trim();
  if (process.env.LAB_BACKEND !== 'cloud') {
    return new Response('The terminal route serves cloud labs only (LAB_BACKEND=cloud).', { status: 404 });
  }
  if (!sandboxName || !token) {
    return new Response('containerId and token required', { status: 400 });
  }
  return upgradeWebSocket((ws) => {
    attachCloudTerminal(ws, sandboxName, token).catch((e) => {
      console.error('Terminal connection failed:', e);
      if (ws.readyState === ws.OPEN) ws.close(1011, 'Internal Server Error');
    });
  });
}
