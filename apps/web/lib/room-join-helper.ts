import { getGlobalSocket } from '../hooks/useSocket';
import { globalPollingSocket } from './polling-socket';

export interface SocketAckResponse {
  success?: boolean;
  room?: any;
  player?: any;
  playerId?: string;
  error?: string;
  [key: string]: any;
}

export function emitWithAckTimeout(
  sock: any,
  event: string,
  payload: any,
  timeoutMs: number = 7000
): Promise<SocketAckResponse> {
  return new Promise((resolve) => {
    if (!sock || typeof sock.emit !== 'function') {
      resolve({ success: false, error: 'Socket tidak tersedia.' });
      return;
    }

    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve({ success: false, error: 'Koneksi ke server timeout. Mencoba jalur cadangan...' });
      }
    }, timeoutMs);

    try {
      sock.emit(event, payload, (res: any) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(res || { success: false, error: 'Tidak ada respons dari server.' });
        }
      });
    } catch (err: any) {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve({ success: false, error: err?.message || 'Gagal menghubungi server.' });
      }
    }
  });
}

function getStandaloneServerHttpUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const configured = process.env.NEXT_PUBLIC_GAME_SERVER_URL;
  if (configured) return configured.replace(/\/$/, '');
  const hostname = window.location.hostname;
  const isLocal =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.startsWith('192.168.') ||
    hostname.startsWith('10.') ||
    hostname.startsWith('172.') ||
    hostname.endsWith('.local');
  return isLocal ? `http://${hostname || 'localhost'}:4000` : null;
}

function isNotFoundError(err?: string): boolean {
  if (!err) return false;
  const low = err.toLowerCase();
  return low.includes('not found') || low.includes('tidak ditemukan');
}

/**
 * Resiliently join a room across Socket.IO (:4000) and Next.js HTTP/MySQL (/api/rooms/join)
 * so split-brain transport states (e.g. host created via HTTP while joiner uses WebSocket, or vice versa)
 * still locate the room cleanly without spurious "Room not found" errors.
 */
export async function joinRoomResilient(params: {
  roomCode: string;
  nickname: string;
  avatar: any;
  playerId?: string;
  preferredSocket?: any;
}): Promise<{ res: SocketAckResponse; usedSocket: any }> {
  const { roomCode, nickname, avatar, playerId, preferredSocket } = params;
  const payload = { roomCode, nickname, avatar, playerId };

  const ioSock =
    preferredSocket && preferredSocket !== (globalPollingSocket as any)
      ? preferredSocket
      : getGlobalSocket() !== (globalPollingSocket as any)
      ? getGlobalSocket()
      : null;

  const primaryIsIo = Boolean(ioSock && ioSock.connected);
  const primarySocket = primaryIsIo ? ioSock : (globalPollingSocket as any);

  const primaryRes = await emitWithAckTimeout(primarySocket, 'room:join', payload, 7000);
  if (primaryRes?.success && primaryRes?.room) {
    return { res: primaryRes, usedSocket: primarySocket };
  }

  // Fallback path 1: Primary was Socket.IO and room wasn't found / timed out -> try Next.js /api/rooms/join
  if (primaryIsIo && (isNotFoundError(primaryRes?.error) || !ioSock?.connected)) {
    const pollRes = await emitWithAckTimeout(globalPollingSocket as any, 'room:join', payload, 8000);
    if (pollRes?.success && pollRes?.room) {
      return { res: pollRes, usedSocket: globalPollingSocket as any };
    }
    return {
      res: isNotFoundError(pollRes?.error) ? pollRes : primaryRes,
      usedSocket: globalPollingSocket as any,
    };
  }

  // Fallback path 2: Primary was HTTP Polling and returned "not found",
  // try Socket.IO (if now connected) or standalone HTTP /api/rooms/join
  if (!primaryIsIo && isNotFoundError(primaryRes?.error)) {
    if (ioSock && ioSock.connected) {
      const ioRes = await emitWithAckTimeout(ioSock, 'room:join', payload, 7000);
      if (ioRes?.success && ioRes?.room) {
        return { res: ioRes, usedSocket: ioSock };
      }
    }

    const standaloneUrl = getStandaloneServerHttpUrl();
    if (standaloneUrl) {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 3500);
        const httpResp = await fetch(`${standaloneUrl}/api/rooms/join`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: ctrl.signal,
        });
        clearTimeout(t);
        if (httpResp.ok) {
          const data = await httpResp.json();
          if (data?.success && data?.room) {
            return { res: data, usedSocket: ioSock || (globalPollingSocket as any) };
          }
        }
      } catch {
        // Standalone server unreachable
      }
    }
  }

  return { res: primaryRes, usedSocket: primarySocket };
}

/**
 * Resiliently create a room: tries Socket.IO when connected; if ack times out or fails
 * due to transient connection drop, automatically falls back to Next.js /api/rooms/create.
 */
export async function createRoomResilient(params: {
  payload: any;
  preferredSocket?: any;
}): Promise<{ res: SocketAckResponse; usedSocket: any }> {
  const { payload, preferredSocket } = params;
  const ioSock =
    preferredSocket && preferredSocket !== (globalPollingSocket as any)
      ? preferredSocket
      : getGlobalSocket() !== (globalPollingSocket as any)
      ? getGlobalSocket()
      : null;

  const primaryIsIo = Boolean(ioSock && ioSock.connected);
  const primarySocket = primaryIsIo ? ioSock : (globalPollingSocket as any);

  const primaryRes = await emitWithAckTimeout(primarySocket, 'room:create', payload, 7000);
  if (primaryRes?.success && primaryRes?.room) {
    return { res: primaryRes, usedSocket: primarySocket };
  }

  if (primaryIsIo) {
    const pollRes = await emitWithAckTimeout(globalPollingSocket as any, 'room:create', payload, 8000);
    if (pollRes?.success && pollRes?.room) {
      return { res: pollRes, usedSocket: globalPollingSocket as any };
    }
  }

  return { res: primaryRes, usedSocket: primarySocket };
}
