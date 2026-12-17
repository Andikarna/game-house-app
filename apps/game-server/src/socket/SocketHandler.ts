import { Server as SocketIOServer, Socket } from 'socket.io';
import { 
  ClientToServerEvents, 
  ServerToClientEvents, 
  RoomSettings, 
  GameId, 
  GameMode, 
  ClimberInput, 
  SkillType,
  AvatarId,
  EmoteId,
  GAME_AVAILABILITY
} from '@gamehouse/shared';
import { RoomManager } from '../rooms/RoomManager';

export function setupSocketHandlers(
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents>,
  roomManager: RoomManager
): void {
  io.on('connection', (socket: Socket<ClientToServerEvents, ServerToClientEvents>) => {
    // Any incoming packet from an in-room socket proves the player is active
    // (AFK detection for vote kick eligibility).
    socket.use((packet: any[], next: (err?: any) => void) => {
      try {
        const mapping = roomManager.getPlayerMapping(socket.id);
        if (mapping) {
          const room = roomManager.getRoomById(mapping.roomId);
          room?.touchPlayer(mapping.playerId);
        }
      } catch {}
      next();
    });

    // 1. Room Creation
    socket.on('room:create', ({ nickname, avatar, roomName, gameId, gameMode, maxPlayers, playerId }, callback) => {
      try {
        const targetGameId = (gameId as GameId) || 'ludo';
        const avail = GAME_AVAILABILITY[targetGameId];
        if (avail && avail.status !== 'playable') {
          return callback({ success: false, error: avail.reason || 'Game ini belum dapat dimainkan saat ini.' });
        }

        const cleanNickname = (nickname || 'Climber').trim().substring(0, 18);
        if (!cleanNickname || cleanNickname.length < 2) {
          return callback({ success: false, error: 'Nickname must be at least 2 characters.' });
        }

        const validAvatar: AvatarId = avatar || 'budi';
        const isImpostorGame = (gameId as GameId) === 'impostor-desa';
        const isHiddenTeamGame = (gameId as GameId) === 'hidden-team';
        const isUnoGame = (gameId as GameId) === 'uno';
        const isLudoGame = (gameId as GameId) === 'ludo';
        const isSnakeLadderGame = (gameId as GameId) === 'snake-ladder';
        const isMonopolyGame = (gameId as GameId) === 'monopoli';
        const isCarromGame = (gameId as GameId) === 'carrom';
        const targetMaxPlayers = isHiddenTeamGame
          ? 6
          : isImpostorGame
          ? Math.min(6, Math.max(4, maxPlayers || 6))
          : isUnoGame
          ? Math.min(10, Math.max(4, maxPlayers || 6))
          : isMonopolyGame
          ? Math.min(6, Math.max(4, maxPlayers || 4))
          : isCarromGame
          ? Math.min(6, Math.max(4, maxPlayers || 4))
          : isLudoGame
          ? Number(maxPlayers) > 4
            ? 6
            : 4
          : isSnakeLadderGame
          ? Math.min(6, Math.max(2, maxPlayers || 4))
          : Math.min(8, Math.max(2, maxPlayers || 8));

        const defaultRoomName = isHiddenTeamGame
          ? `${cleanNickname}'s Secret Council`
          : isImpostorGame
          ? `${cleanNickname}'s Desa`
          : isUnoGame
          ? `${cleanNickname}'s UNO Party`
          : isMonopolyGame
          ? `${cleanNickname}'s Monopoli`
          : isCarromGame
          ? `${cleanNickname}'s Carrom Board`
          : (gameId as GameId) === 'snake-ladder'
          ? `${cleanNickname}'s Ular Tangga`
          : `${cleanNickname}'s Party`;

        const defaultGameMode = isHiddenTeamGame
          ? 'hidden-team-standard'
          : isImpostorGame
          ? 'impostor-classic'
          : isUnoGame
          ? 'uno-classic'
          : isMonopolyGame
          ? 'monopoli-klasik'
          : isCarromGame
          ? (maxPlayers === 5 ? 'carrom-ffa-5' : maxPlayers === 6 ? 'carrom-ffa-6' : 'carrom-doubles')
          : (gameId as GameId) === 'snake-ladder'
          ? 'snake-classic'
          : 'classic-race';

        const defaultDuration = isHiddenTeamGame ? 600 : isImpostorGame ? 240 : isUnoGame ? 480 : isMonopolyGame ? 1800 : 180;

        const settings: RoomSettings = {
          name: (roomName || defaultRoomName).trim().substring(0, 30),
          gameId: (gameId as GameId) || 'panjat-pinang',
          gameMode: (gameMode as GameMode) || defaultGameMode,
          maxPlayers: targetMaxPlayers,
          durationSeconds: defaultDuration,
          isPrivate: false,
        };

        const room = roomManager.createRoom(
          socket.id,
          { nickname: cleanNickname, avatar: validAvatar, playerId },
          settings
        );

        socket.join(room.id);
        const roomInfo = room.getInfo();

        callback({ success: true, room: roomInfo });
        io.to(room.id).emit('room:updated', roomInfo);
      } catch (err: any) {
        callback({ success: false, error: err?.message || 'Failed to create room.' });
      }
    });

    // 2. Room Joining
    socket.on('room:join', ({ roomCode, nickname, avatar, playerId }, callback) => {
      try {
        const cleanNickname = (nickname || 'Climber').trim().substring(0, 18);
        if (!cleanNickname || cleanNickname.length < 2) {
          return callback({ success: false, error: 'Nickname must be at least 2 characters.' });
        }

        const validAvatar: AvatarId = avatar || 'rara';
        const joinResult = roomManager.joinRoom(
          socket.id,
          roomCode,
          { nickname: cleanNickname, avatar: validAvatar, playerId }
        );

        if (!joinResult.success || !joinResult.room || !joinResult.player) {
          return callback({ success: false, error: joinResult.error || 'Could not join room.' });
        }

        const room = joinResult.room;
        socket.join(room.id);

        const roomInfo = room.getInfo();
        callback({ success: true, room: roomInfo, rejoined: Boolean(joinResult.rejoined) });

        if (room.status === 'in-game') {
          // Player is rejoining a running game: restore their state.
          const gameInstance = room.getGameInstance();
          gameInstance?.handlePlayerReconnect(joinResult.player);
          if (gameInstance) {
            const personalState =
              typeof gameInstance.getStateForPlayer === 'function'
                ? gameInstance.getStateForPlayer(joinResult.player.id)
                : gameInstance.getState();
            io.to(socket.id).emit('game:start', personalState);
            io.to(socket.id).emit('game:started', personalState);
            io.to(socket.id).emit('game:state', personalState);
            if (room.settings.gameId === 'uno') {
              io.to(socket.id).emit('game:uno_state', personalState);
            } else if (room.settings.gameId === 'ludo') {
              io.to(socket.id).emit('game:ludo_state', personalState);
            } else if (room.settings.gameId === 'snake-ladder') {
              io.to(socket.id).emit('game:snake_state', personalState);
            } else if (room.settings.gameId === 'monopoli') {
              io.to(socket.id).emit('game:monopoli_state', personalState);
            }
          }
        }

        if (joinResult.rejoined) {
          // Everyone just sees the refreshed player list (seat is connected again)
        }

        // Notify other room members
        if (!joinResult.rejoined) {
          socket.to(room.id).emit('room:player-joined', joinResult.player);
        }
        io.to(room.id).emit('room:updated', roomInfo);
      } catch (err: any) {
        callback({ success: false, error: err?.message || 'Error joining room.' });
      }
    });

    // 3. Room Leave (explicit: player closed the game / left via UI)
    socket.on('room:leave', () => {
      handlePlayerLeave(socket, io, roomManager);
    });

    // 4. Ready / Unready Toggle
    socket.on('room:ready', (isReady: boolean) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;

      const room = roomManager.getRoomById(mapping.roomId);
      if (!room) return;

      const success = room.setPlayerReady(mapping.playerId, isReady);
      if (success) {
        io.to(room.id).emit('room:updated', room.getInfo());
      }
    });

    // 5. Update Room Settings (Host only)
    socket.on('room:update-settings', (newSettings: Partial<RoomSettings>) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;

      const room = roomManager.getRoomById(mapping.roomId);
      if (!room) return;

      if (newSettings.gameId) {
        const avail = GAME_AVAILABILITY[newSettings.gameId];
        if (avail && avail.status !== 'playable') {
          socket.emit('error:message', avail.reason || 'Game ini belum dapat dimainkan saat ini.');
          return;
        }
      }

      const success = room.updateSettings(newSettings, mapping.playerId);
      if (success) {
        io.to(room.id).emit('room:updated', room.getInfo());
      }
    });

    // 6. Kick Player (Host only)
    socket.on('room:kick-player', (targetPlayerId: string) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;

      const room = roomManager.getRoomById(mapping.roomId);
      if (!room) return;

      const targetPlayer = room.players.get(targetPlayerId);
      if (targetPlayer) {
        // Send kicking message to target socket
        io.to(targetPlayer.socketId).emit('room:kicked', 'You were kicked by the room host.');
        io.sockets.sockets.get(targetPlayer.socketId)?.leave(room.id);
      }

      const success = room.kickPlayer(targetPlayerId, mapping.playerId);
      if (success) {
        io.to(room.id).emit('room:updated', room.getInfo());
      }
    });

    // 6b. Bot Management (Host only - Practice Mode)
    socket.on('room:add-bot', () => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room || room.hostId !== mapping.playerId) return;

      const result = room.addBot();
      if (result.success) {
        io.to(room.id).emit('room:updated', room.getInfo());
      } else if (result.error) {
        socket.emit('error:message', result.error);
      }
    });

    socket.on('room:remove-bot', (payload?: { botId?: string }) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room || room.hostId !== mapping.playerId) return;

      const result = room.removeBot(payload?.botId);
      if (result.success) {
        io.to(room.id).emit('room:updated', room.getInfo());
      } else if (result.error) {
        socket.emit('error:message', result.error);
      }
    });

    socket.on('room:fill-bots', () => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room || room.hostId !== mapping.playerId) return;

      const result = room.fillBots();
      if (result.added > 0) {
        io.to(room.id).emit('room:updated', room.getInfo());
      }
    });

    socket.on('room:clear-bots', () => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room || room.hostId !== mapping.playerId) return;

      const result = room.clearBots();
      if (result.removed > 0) {
        io.to(room.id).emit('room:updated', room.getInfo());
      }
    });

    // 6c. Player Avatar Update inside Lobby
    socket.on('player:update-avatar' as any, (payload: { avatar: string } | string, callback?: (res: any) => void) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return callback?.({ success: false, error: 'Not in a room.' });
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room) return callback?.({ success: false, error: 'Room not found.' });

      const nextAvatar = typeof payload === 'string' ? payload : payload?.avatar;
      if (!nextAvatar) return callback?.({ success: false, error: 'Karakter tidak valid.' });
      const result = room.updatePlayerAvatar(mapping.playerId, nextAvatar);
      if (result.success) {
        io.to(room.id).emit('room:updated', room.getInfo());
        callback?.({ success: true, room: room.getInfo() });
      } else {
        if (callback) {
          callback({ success: false, error: result.error });
        } else if (result.error) {
          socket.emit('error:message', result.error);
        }
      }
    });

    // 6d. Player Nickname Update inside Lobby (before Ready)
    socket.on('player:update-nickname' as any, (payload: { nickname: string } | string, callback?: (res: any) => void) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return callback?.({ success: false, error: 'Not in a room.' });
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room) return callback?.({ success: false, error: 'Room not found.' });

      const nextNickname = typeof payload === 'string' ? payload : payload?.nickname;
      const result = room.updatePlayerNickname(mapping.playerId, nextNickname || '');
      if (result.success) {
        io.to(room.id).emit('room:updated', room.getInfo());
        callback?.({ success: true });
      } else {
        if (callback) {
          callback({ success: false, error: result.error });
        } else if (result.error) {
          socket.emit('error:message', result.error);
        }
      }
    });

    // 7. Start Game (Host only)
    socket.on('game:start', () => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;

      const room = roomManager.getRoomById(mapping.roomId);
      if (!room) return;

      const avail = GAME_AVAILABILITY[room.settings.gameId];
      if (avail && avail.status !== 'playable') {
        socket.emit('error:message', avail.reason || 'Game ini belum dapat dimainkan saat ini.');
        return;
      }

      const validation = room.canStartGame(mapping.playerId);
      if (!validation.canStart) {
        socket.emit('error:message', validation.reason || 'Cannot start game.');
        return;
      }

      // 3-2-1 Countdown before action starts
      room.status = 'countdown';
      io.to(room.id).emit('room:updated', room.getInfo());

      let countdown = 3;
      io.to(room.id).emit('game:countdown', countdown);

      const countdownInterval = setInterval(() => {
        countdown--;
        if (countdown > 0) {
          io.to(room.id).emit('game:countdown', countdown);
        } else {
          clearInterval(countdownInterval);
          const started = room.startGame();
          if (!started) {
            socket.emit('error:message', 'Failed to start game module.');
          } else {
            io.to(room.id).emit('room:updated', room.getInfo());
            const gameInstance = room.getGameInstance();
            const initialState = gameInstance?.getState();
            io.to(room.id).emit('game:countdown', 0);

            if (gameInstance && typeof gameInstance.getStateForPlayer === 'function') {
              room.players.forEach((p) => {
                if (p.isBot) return;
                const personalState = gameInstance.getStateForPlayer!(p.id);
                io.to(p.socketId).emit('game:start', personalState);
                io.to(p.socketId).emit('game:started', personalState);
                io.to(p.socketId).emit('game:state', personalState);
                if (room.settings.gameId === 'uno') {
                  io.to(p.socketId).emit('game:uno_state', personalState);
                }
              });
            } else {
              io.to(room.id).emit('game:start', initialState);
              io.to(room.id).emit('game:started', initialState);
              io.to(room.id).emit('game:state', initialState);
              if (room.settings.gameId === 'ludo') {
                io.to(room.id).emit('game:ludo_state', initialState);
              } else if (room.settings.gameId === 'snake-ladder') {
                io.to(room.id).emit('game:snake_state', initialState);
              } else if (room.settings.gameId === 'monopoli') {
                io.to(room.id).emit('game:monopoli_state', initialState);
              }
            }
          }
        }
      }, 1000);
    });

    // 8. Player Game Input (Climber movement, Ludo, or Impostor Desa actions)
    socket.on('game:input', (input: any) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;

      const room = roomManager.getRoomById(mapping.roomId);
      if (!room || room.status !== 'in-game') return;

      const gameInstance = room.getGameInstance();
      if (gameInstance) {
        gameInstance.handleInput(mapping.playerId, input);
      }
    });

    // 8b. Impostor Desa Specific Socket Events
    socket.on('impostor:ready-role', () => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room || room.status !== 'in-game') return;
      room.getGameInstance()?.handleInput(mapping.playerId, { action: 'ready-role' });
    });

    socket.on('impostor:submit-clue', ({ clue }: { clue: string }) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room || room.status !== 'in-game') return;
      room.getGameInstance()?.handleInput(mapping.playerId, { action: 'submit-clue', clue });
    });

    socket.on('impostor:start-voting', () => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room || room.status !== 'in-game') return;
      room.getGameInstance()?.handleInput(mapping.playerId, { action: 'start-voting' });
    });

    socket.on('impostor:submit-vote', ({ targetPlayerId }: { targetPlayerId: string }) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room || room.status !== 'in-game') return;
      room.getGameInstance()?.handleInput(mapping.playerId, { action: 'submit-vote', targetPlayerId });
    });

    socket.on('impostor:submit-guess', ({ guessedWord }: { guessedWord: string }) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room || room.status !== 'in-game') return;
      room.getGameInstance()?.handleInput(mapping.playerId, { action: 'submit-guess', guessedWord });
    });

    socket.on('impostor:send-chat', ({ message }: { message: string }) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room || room.status !== 'in-game') return;
      room.getGameInstance()?.handleInput(mapping.playerId, { action: 'send-chat', message });
    });

    // 8c. Hidden Team: Secret Role Specific Socket Events
    socket.on('hidden-team:select-main-card', ({ cardId }: { cardId: string }) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room || room.status !== 'in-game') return;
      room.getGameInstance()?.handleInput(mapping.playerId, { action: 'role_5_select', selectedCardId: cardId });
    });

    socket.on('hidden-team:execute-action', (payload: any) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room || room.status !== 'in-game') return;
      room.getGameInstance()?.handleInput(mapping.playerId, payload);
    });

    socket.on('hidden-team:submit-votes', ({ cardIds }: { cardIds: string[] }) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room || room.status !== 'in-game') return;
      room.getGameInstance()?.handleInput(mapping.playerId, { action: 'submit_votes', cardIds });
    });

    socket.on('hidden-team:inspect-decision', ({ decision }: { decision: 'KEEP' | 'DISCARD' }) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room || room.status !== 'in-game') return;
      room.getGameInstance()?.handleInput(mapping.playerId, { action: 'role_4_inspect', decision });
    });

    // 9. Player Skill Trigger
    socket.on('player:skill', (skill: SkillType) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;

      const room = roomManager.getRoomById(mapping.roomId);
      if (!room || room.status !== 'in-game') return;

      const gameInstance = room.getGameInstance();
      if (gameInstance) {
        gameInstance.handleSkill(mapping.playerId, skill);
      }
    });

    // 10. In-Game Emote Trigger
    socket.on('game:emote', ({ emoteId }) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;

      const room = roomManager.getRoomById(mapping.roomId);
      if (!room) return;

      const player = room.players.get(mapping.playerId);
      if (!player) return;

      // Rate limit per socket: max 1 emote every 3000ms
      const now = Date.now();
      const lastEmote = (socket as any)._lastEmoteTime || 0;
      if (now - lastEmote < 3000) return;
      (socket as any)._lastEmoteTime = now;

      // Broadcast emote to all players in the room
      io.to(room.id).emit('game:emote', {
        id: `emote-${now}-${Math.random().toString(36).substring(2, 7)}`,
        playerId: player.id,
        nickname: player.nickname,
        avatar: player.avatar,
        emoteId,
        timestamp: now,
      });
    });

    // Free Chat in Gameplay
    socket.on('game:chat', ({ message }) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room) return;

      // Rate limit per socket: max 1 chat every 2500ms
      const now = Date.now();
      const lastChat = (socket as any)._lastChatTime || 0;
      if (now - lastChat < 2500) return;
      (socket as any)._lastChatTime = now;

      room.handleChat(mapping.playerId, message);
    });

    // Vote Kick in Gameplay (players > 2)
    socket.on('game:vote-kick-start', ({ targetPlayerId, reason }) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room) return;
      const res = room.startVoteKick(mapping.playerId, targetPlayerId, reason);
      if (!res.success && res.error) {
        socket.emit('error:message', res.error);
      }
    });

    socket.on('game:vote-kick-vote', ({ vote }) => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;
      const room = roomManager.getRoomById(mapping.roomId);
      if (!room) return;
      const res = room.voteVoteKick(mapping.playerId, vote);
      if (!res.success && res.error) {
        socket.emit('error:message', res.error);
      }
    });

    // 10. Game Rematch / Restart (Host only)
    socket.on('game:restart', () => {
      const mapping = roomManager.getPlayerMapping(socket.id);
      if (!mapping) return;

      const room = roomManager.getRoomById(mapping.roomId);
      if (!room) return;

      const success = room.restartGame(mapping.playerId);
      if (success) {
        io.to(room.id).emit('room:updated', room.getInfo());
      }
    });

    // 11. Heartbeat / Ping Check
    socket.on('ping:check', (clientTimestamp: number, callback) => {
      if (typeof callback === 'function') {
        callback(clientTimestamp);
      }
    });

    // 12. Socket Disconnect (page refresh / network drop)
    // The seat is kept for a grace period so the player can rejoin the game.
    socket.on('disconnect', () => {
      handlePlayerDisconnect(socket, io, roomManager);
    });
  });
}

function handlePlayerDisconnect(
  socket: Socket,
  io: SocketIOServer,
  roomManager: RoomManager
): void {
  const result = roomManager.handleSocketDisconnect(socket.id);
  if (result.room) {
    // Player is marked offline; room:updated carries the new player list
    io.to(result.room.id).emit('room:updated', result.room.getInfo());
  }
}

function handlePlayerLeave(
  socket: Socket, 
  io: SocketIOServer, 
  roomManager: RoomManager
): void {
  const result = roomManager.handleSocketLeave(socket.id);
  if (result.room && result.playerId) {
    socket.leave(result.room.id);

    if (result.room.players.size > 0) {
      io.to(result.room.id).emit('room:player-left', {
        playerId: result.playerId,
        nickname: result.nickname || 'Player',
        newHostId: result.room.hostId,
      });
      io.to(result.room.id).emit('room:updated', result.room.getInfo());
    }
  }
}
