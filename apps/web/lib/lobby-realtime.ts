/**
 * lobby-realtime.ts
 *
 * Supabase Broadcast channel for the dashboard room list.
 * Server-side helper (broadcastLobbyEvent) is called from API routes after
 * room creation / deletion. Client-side hook (useLobbyRealtime) subscribes
 * to live updates so the room list refreshes instantly.
 */

// ─── Shared types ────────────────────────────────────────────────────────────

export type LobbyEventType = 'room:created' | 'room:deleted' | 'room:updated';

export interface LobbyRoomPayload {
  code: string;
  name: string;
  gameId: string;
  gameMode: string;
  maxPlayers: number;
  playerCount: number;
  hostNickname: string | null;
  createdAt: number;
}

export interface LobbyEvent {
  type: LobbyEventType;
  room: LobbyRoomPayload;
  ts: number;
}

// ─── Server-side broadcaster ─────────────────────────────────────────────────
// Called from Next.js API routes. Uses the Supabase service key so it works
// server-side without exposing secrets to the client.

const CHANNEL_NAME = 'gamehouse:lobby';
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';

/**
 * Broadcast a lobby event from a server-side API route.
 * Uses the REST Broadcast endpoint directly (no Supabase client needed server-side).
 * Fire-and-forget — never throws.
 */
export async function broadcastLobbyEvent(
  event: LobbyEventType,
  room: LobbyRoomPayload
): Promise<void> {
  if (!SUPABASE_URL || !SUPABASE_KEY) return;
  try {
    const payload: LobbyEvent = { type: event, room, ts: Date.now() };
    // Supabase Realtime REST broadcast endpoint
    await fetch(
      `${SUPABASE_URL}/realtime/v1/api/broadcast`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
        },
        body: JSON.stringify({
          messages: [
            {
              topic: `realtime:${CHANNEL_NAME}`,
              event: 'broadcast',
              payload: { event: event, payload },
            },
          ],
        }),
      }
    );
  } catch {
    // Broadcast is best-effort; never block the API response
  }
}

// ─── Client-side hook ─────────────────────────────────────────────────────────
// Only imported by browser components.

type LobbyHandler = (event: LobbyEvent) => void;

class LobbyRealtimeClient {
  private handlers: Set<LobbyHandler> = new Set();
  private channel: any = null;
  private connected = false;

  subscribe(handler: LobbyHandler): () => void {
    this.handlers.add(handler);
    this.ensureConnected();
    return () => {
      this.handlers.delete(handler);
      if (this.handlers.size === 0) this.cleanup();
    };
  }

  private async ensureConnected() {
    if (this.connected || this.channel) return;
    if (typeof window === 'undefined') return;
    if (!SUPABASE_URL || !SUPABASE_KEY) return;

    try {
      const { createClient } = await import('@supabase/supabase-js');
      const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

      this.channel = supabase.channel(CHANNEL_NAME);
      this.channel
        .on('broadcast', { event: '*' }, (msg: any) => {
          const payload: LobbyEvent = msg?.payload?.payload ?? msg?.payload;
          if (payload?.type && payload?.room) {
            this.handlers.forEach((fn) => fn(payload));
          }
        })
        .subscribe((status: string) => {
          this.connected = status === 'SUBSCRIBED';
        });
    } catch {
      // Supabase unavailable — polling fallback still works
    }
  }

  private cleanup() {
    try { this.channel?.unsubscribe(); } catch {}
    this.channel = null;
    this.connected = false;
  }
}

// Singleton — shared across all RoomList instances in the same tab
export const lobbyRealtime = typeof window !== 'undefined'
  ? new LobbyRealtimeClient()
  : null;
