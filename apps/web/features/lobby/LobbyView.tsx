'use client';

import React, { useState, useEffect } from 'react';
import { useGameStore } from '../../stores/useGameStore';
import { GameMode, AvatarId, AVATAR_OPTIONS, normalizeAvatarId } from '@gamehouse/shared';
import { 
  Users, 
  Crown, 
  CheckCircle2, 
  Clock, 
  Copy, 
  Check, 
  Share2, 
  Play, 
  LogOut, 
  UserX, 
  Sparkles,
  Wifi,
  Settings,
  Bot,
  Plus,
  RefreshCw,
  Pencil
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ClimberAvatarIcon, AvatarSelector } from '../../components/ui/AvatarSelector';
import { GameHouseLogo } from '../../components/branding/GameHouseLogo';
import { MusicControl } from '../../components/audio/MusicControl';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { Modal } from '../../components/ui/Modal';
import { ImpostorLobbyScreen } from '../games/impostor-desa/components/ImpostorLobbyScreen';
import { getGlobalSocket } from '../../hooks/useSocket';

export const LobbyView: React.FC = () => {
  const { socket, room, playerId, setPlayerId, ping, addToast } = useGameStore();
  const { avatar, setAvatar, setNickname } = useSettingsStore();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [mobileTab, setMobileTab] = useState<'players' | 'settings'>('players');
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [isNicknameModalOpen, setIsNicknameModalOpen] = useState(false);
  const [nicknameInput, setNicknameInput] = useState('');
  const [isSavingNickname, setIsSavingNickname] = useState(false);

  if (!room) return null;

  // Accurately find current player by matching EITHER socket.id OR playerId
  const myPlayer = room.players.find(p => 
    (socket?.id && p.socketId === socket.id) ||
    (playerId && p.id === playerId)
  );

  const hostPlayer = room.players.find(p => p.isHost || p.id === room.hostId);

  // Sync playerId & assigned unique avatar in store if server assigned a different one
  useEffect(() => {
    if (myPlayer && myPlayer.id !== playerId) {
      setPlayerId(myPlayer.id);
    }
    if (myPlayer?.avatar) {
      const serverAvatar = normalizeAvatarId(myPlayer.avatar);
      if (serverAvatar !== normalizeAvatarId(avatar)) {
        setAvatar(serverAvatar);
      }
    }
  }, [myPlayer, playerId, avatar, setPlayerId, setAvatar]);

  // Determine if this client is the room Host
  const isHost = Boolean(
    myPlayer?.isHost || 
    (myPlayer && room.hostId === myPlayer.id) || 
    room.hostId === playerId
  );

  const isImpostorDesa = room.settings.gameId === 'impostor-desa';
  const isHiddenTeam = room.settings.gameId === 'hidden-team';
  const isPanjatPinang = room.settings.gameId === 'panjat-pinang';
  const isUno = room.settings.gameId === 'uno';
  const isMonopoly = room.settings.gameId === 'monopoli';
  if (isImpostorDesa) {
    return <ImpostorLobbyScreen />;
  }
  const isGameDisabled = isPanjatPinang || isImpostorDesa || isHiddenTeam;
  const isSixPlayerBoard = room.settings.gameId === 'ludo' || room.settings.gameId === 'snake-ladder';
  const minPlayersRequired = isHiddenTeam ? 6 : (isImpostorDesa || isUno || isMonopoly) ? 4 : (isSixPlayerBoard ? 2 : 1);
  const maxPlayersAllowed = isUno ? 10 : (isHiddenTeam || isImpostorDesa || isSixPlayerBoard || isMonopoly) ? 6 : 8;

  const nonHostPlayers = room.players.filter(p => !p.isHost && p.id !== room.hostId && !p.isBot);
  const allReady = nonHostPlayers.length === 0 ? true : nonHostPlayers.every(p => p.isReady);
  const canStart = isHost && !isGameDisabled && room.players.length >= minPlayersRequired && room.players.length <= maxPlayersAllowed && allReady;

  const activeSocket = socket || getGlobalSocket();

  const handleCopyCode = () => {
    navigator.clipboard.writeText(room.code);
    setCopiedCode(true);
    addToast('Room code copied to clipboard!', 'success');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyInviteLink = () => {
    const inviteUrl = `${window.location.origin}/room/${room.code}`;
    navigator.clipboard.writeText(inviteUrl);
    setCopiedLink(true);
    addToast('Invitation link copied! Share with your friends!', 'success');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleToggleReady = () => {
    if (activeSocket && !isHost) {
      activeSocket.emit('room:ready', !myPlayer?.isReady);
    }
  };

  const openNicknameModal = () => {
    if (!myPlayer) return;
    if (!isHost && myPlayer.isReady) {
      addToast('Batalkan Ready terlebih dahulu untuk mengubah nama.', 'warning');
      return;
    }
    setNicknameInput(myPlayer.nickname || '');
    setIsNicknameModalOpen(true);
  };

  const handleSaveNickname = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = nicknameInput.trim().substring(0, 18);
    if (clean.length < 2) {
      addToast('Nama minimal 2 karakter.', 'error');
      return;
    }
    if (!activeSocket) return;
    setIsSavingNickname(true);
    activeSocket.emit('player:update-nickname' as any, { nickname: clean }, (res: any) => {
      setIsSavingNickname(false);
      if (res?.success) {
        setNickname(clean);
        setIsNicknameModalOpen(false);
        addToast('Nama berhasil diubah!', 'success');
      } else {
        addToast(res?.error || 'Gagal mengubah nama.', 'error');
      }
    });
  };

  const handleUpdateMode = (gameMode: GameMode) => {
    if (activeSocket && isHost) {
      activeSocket.emit('room:update-settings', { gameMode });
    }
  };

  const handleUpdateDuration = (durationSeconds: number) => {
    if (activeSocket && isHost) {
      activeSocket.emit('room:update-settings', { durationSeconds });
    }
  };

  const handleKick = (targetId: string) => {
    if (activeSocket && isHost) {
      activeSocket.emit('room:kick-player', targetId);
    }
  };

  // Bot Practice Mode Actions
  const handleAddBot = () => {
    if (activeSocket && isHost) {
      activeSocket.emit('room:add-bot');
      addToast('Bot berhasil ditambahkan ke room.', 'info');
    }
  };

  const handleFillBots = () => {
    if (activeSocket && isHost) {
      activeSocket.emit('room:fill-bots');
      addToast('Slot terisi penuh dengan Bot AI! Siap bermain sendiri.', 'success');
    }
  };

  const handleRemoveBot = (botId?: string) => {
    if (activeSocket && isHost) {
      activeSocket.emit('room:remove-bot', { botId });
      addToast('Bot dikeluarkan dari room.', 'info');
    }
  };

  const handleStartGame = () => {
    if (activeSocket && canStart) {
      activeSocket.emit('game:start');
    }
  };

  const handleLeaveRoom = () => {
    if (activeSocket) {
      activeSocket.emit('room:leave');
      window.location.href = '/';
    }
  };

  const handleSwitchGame = (gameId: 'panjat-pinang' | 'ludo' | 'snake-ladder' | 'uno' | 'monopoli' | 'impostor-desa' | 'hidden-team') => {
    if (gameId === 'panjat-pinang') {
      addToast('Game Panjat Pinang sedang dalam pemeliharaan (maintenance).', 'error');
      return;
    }
    if (gameId === 'impostor-desa' || gameId === 'hidden-team') {
      addToast('Game ini masih berstatus Coming Soon dan belum dapat dimainkan.', 'info');
      return;
    }
    if (activeSocket && isHost) {
      activeSocket.emit('room:update-settings', {
        gameId,
        gameMode:
          gameId === 'uno'
            ? 'uno-classic'
            : gameId === 'monopoli'
            ? 'monopoli-klasik'
            : gameId === 'snake-ladder'
            ? 'snake-classic'
            : 'classic',
        maxPlayers:
          gameId === 'uno'
            ? Math.min(10, Math.max(4, room.settings.maxPlayers || 6))
            : gameId === 'monopoli'
            ? Math.min(6, Math.max(4, room.settings.maxPlayers || 4))
            : gameId === 'ludo'
            ? (room.settings.maxPlayers > 4 ? 6 : 4)
            : Math.min(room.settings.maxPlayers, 6),
      });
    }
  };

  const modes: { id: GameMode; title: string; desc: string; icon: string }[] = [
    {
      id: 'classic-race',
      title: 'Classic Race',
      desc: 'First climber to reach the gifts at top wins!',
      icon: '🏁',
    },
    {
      id: 'survival-climb',
      title: 'Survival Climb',
      desc: 'Pole gets greasier over time. Highest climber when time expires wins!',
      icon: '🔥',
    },
    {
      id: 'skill-battle',
      title: 'Skill Battle',
      desc: 'Faster skill cooldowns and tactical banana sabotage!',
      icon: '⚡',
    },
  ];

  const ludoModes: { id: GameMode; title: string; desc: string; icon: string }[] = [
    {
      id: 'classic',
      title: 'Classic Ludo',
      desc: 'Standard traditional rules. First to get all 4 tokens home wins!',
      icon: '🎲',
    },
    {
      id: 'quick',
      title: 'Quick Match',
      desc: 'Fast party mode. First to get 2 tokens home wins!',
      icon: '⚡',
    },
  ];

  const snakeLadderModes: { id: GameMode; title: string; desc: string; icon: string }[] = [
    {
      id: 'snake-classic',
      title: 'Klasik Ular Tangga (Pantul 100)',
      desc: 'Harus tepat di angka 100! Jika berlebih, bidak memantul mundur!',
      icon: '🐍',
    },
    {
      id: 'snake-quick',
      title: 'Mode Cepat (Santai)',
      desc: 'Cukup capai atau lewati petak 100 untuk langsung menang!',
      icon: '⚡',
    },
    {
      id: 'snake-hard',
      title: 'Mode Sulit (Ular Evolusi 🔥)',
      desc: 'Setiap kelipatan 5 putaran, 3 ular acak berpindah; di 10x muncul Ular Hitam & di >15x terus bergerak tiap roll!',
      icon: '🌋',
    },
  ];

  const unoModes: { id: GameMode; title: string; desc: string; icon: string }[] = [
    {
      id: 'uno-classic',
      title: 'UNO Klasik (Standar)',
      desc: 'Aturan resmi UNO 4–10 pemain! Habiskan 7 kartu & teriak UNO!',
      icon: '🃏',
    },
    {
      id: 'uno-stack',
      title: 'Turbo Stack (+2 / +4)',
      desc: 'Kartu +2 dan Wild +4 bisa ditumpuk ke pemain berikutnya!',
      icon: '⚡',
    },
    {
      id: 'uno-chaos',
      title: 'Chaos 7-0 + Stack',
      desc: 'Mainkan angka 7 untuk tukar tangan & 0 untuk putar semua kartu!',
      icon: '🌀',
    },
  ];

  const impostorModes: { id: GameMode; title: string; desc: string; icon: string }[] = [
    {
      id: 'impostor-classic',
      title: "Tebak I'amPostor",
      desc: '1 Impostor bersembunyi di antara warga. Temukan lewat kata rahasia & petunjuk!',
      icon: '🌾',
    },
  ];

  const hiddenTeamModes: Array<{ id: GameMode; title: string; desc: string; icon: string }> = [
    {
      id: 'hidden-team-5r',
      title: '5 Ronde Dewan (Standar)',
      desc: 'Pertarungan seimbang 5 ronde penuh kalkulasi suara dan pertukaran peran.',
      icon: '🕵️',
    },
    {
      id: 'hidden-team-4r',
      title: '4 Ronde Dewan (Cepat)',
      desc: 'Pertandingan intensif 4 ronde cepat.',
      icon: '⚡',
    },
    {
      id: 'hidden-team-6r',
      title: '6 Ronde Dewan (Panjang)',
      desc: 'Pertarungan maraton 6 ronde dewan penuh intrik.',
      icon: '👑',
    },
  ];

  const monopolyModes: { id: GameMode; title: string; desc: string; icon: string }[] = [
    {
      id: 'monopoli-klasik',
      title: 'Monopoli Klasik (Rp 1,5 Jt)',
      desc: 'Aturan resmi 4–6 pemain! Lelang, gadai, bangun rumah & hotel sampai 1 taipan tersisa.',
      icon: '🎩',
    },
    {
      id: 'monopoli-cepat',
      title: 'Mode Cepat (Rp 1,8 Jt + Jackpot)',
      desc: 'Mulai dengan 1 properti acak & dana Jackpot Parkir Bebas!',
      icon: '⚡',
    },
  ];

  const currentModes = room.settings.gameId === 'hidden-team'
    ? hiddenTeamModes
    : room.settings.gameId === 'impostor-desa'
    ? impostorModes
    : room.settings.gameId === 'uno'
    ? unoModes
    : room.settings.gameId === 'monopoli'
    ? monopolyModes
    : room.settings.gameId === 'snake-ladder'
    ? snakeLadderModes
    : room.settings.gameId === 'ludo'
    ? ludoModes
    : modes;

  const gameThemeMap: Record<
    string,
    {
      title: string;
      subtitle: string;
      icon: string;
      banner: string;
      unitLabel: string;
      orbTop: string;
      orbBottom: string;
      cardBorder: string;
      codeGradient: string;
      badgeClass: string;
      selectedModeClass: string;
      checkColor: string;
      selfCardClass: string;
      selfBadgeClass: string;
      playersIconColor: string;
    }
  > = {
    'snake-ladder': {
      title: 'Ular Tangga 2.5D',
      subtitle: 'Ekspedisi Papan 1–100 • Ular 2.5D Hidup & Tangga Emas',
      icon: '🐍',
      banner: '/assets/gameplay/snake_ladder_banner.jpg',
      unitLabel: 'Petualang',
      orbTop: 'bg-emerald-500/20',
      orbBottom: 'bg-amber-500/15',
      cardBorder: 'border-emerald-500/40',
      codeGradient: 'from-emerald-300 via-teal-200 to-amber-300',
      badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      selectedModeClass: 'bg-emerald-600/20 border-emerald-400 shadow-glow-primary',
      checkColor: 'text-emerald-400',
      selfCardClass: 'bg-emerald-600/15 border-emerald-400/90 shadow-glow-primary',
      selfBadgeClass: 'text-emerald-200 bg-emerald-500/40 border-emerald-400/60',
      playersIconColor: 'text-emerald-400',
    },
    ludo: {
      title: 'Ludo Party',
      subtitle: 'Meja Ludo Klasik • Dadu 3D Fisik & Zona Bintang Aman',
      icon: '🎲',
      banner: '/assets/gameplay/ludo_party_banner.jpg',
      unitLabel: 'Pemain',
      orbTop: 'bg-indigo-600/20',
      orbBottom: 'bg-amber-500/12',
      cardBorder: 'border-indigo-500/40',
      codeGradient: 'from-amber-300 via-indigo-200 to-cyan-300',
      badgeClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
      selectedModeClass: 'bg-indigo-600/20 border-indigo-400 shadow-glow-primary',
      checkColor: 'text-indigo-400',
      selfCardClass: 'bg-indigo-600/15 border-indigo-400/90 shadow-glow-primary',
      selfBadgeClass: 'text-indigo-200 bg-indigo-500/40 border-indigo-400/60',
      playersIconColor: 'text-indigo-400',
    },
    uno: {
      title: 'UNO Party',
      subtitle: 'Lounge Kartu 4–10 Pemain • Stack +2/+4 & Chaos 7-0',
      icon: '🃏',
      banner: '/assets/gameplay/uno_party_banner.jpg',
      unitLabel: 'Card Players',
      orbTop: 'bg-rose-600/20',
      orbBottom: 'bg-yellow-500/15',
      cardBorder: 'border-rose-500/40',
      codeGradient: 'from-rose-400 via-amber-300 to-yellow-200',
      badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
      selectedModeClass: 'bg-rose-600/20 border-rose-400 shadow-glow-orange',
      checkColor: 'text-rose-400',
      selfCardClass: 'bg-rose-600/15 border-rose-400/90 shadow-glow-orange',
      selfBadgeClass: 'text-rose-200 bg-rose-500/40 border-rose-400/60',
      playersIconColor: 'text-rose-400',
    },
    monopoli: {
      title: 'Monopoli Nusantara',
      subtitle: 'Papan 2.5D 40 Petak (4–6 Pemain) • Ekonomi Rupiah, Lelang & Trade',
      icon: '🎩',
      banner: '/assets/gameplay/monopoli_party_banner.jpg',
      unitLabel: 'Taipan',
      orbTop: 'bg-amber-500/20',
      orbBottom: 'bg-emerald-500/15',
      cardBorder: 'border-amber-500/40',
      codeGradient: 'from-amber-300 via-yellow-200 to-emerald-300',
      badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      selectedModeClass: 'bg-amber-600/20 border-amber-400 shadow-glow-orange',
      checkColor: 'text-amber-400',
      selfCardClass: 'bg-amber-600/15 border-amber-400/90 shadow-glow-orange',
      selfBadgeClass: 'text-amber-200 bg-amber-500/40 border-amber-400/60',
      playersIconColor: 'text-amber-400',
    },
    'panjat-pinang': {
      title: 'Panjat Pinang Battle',
      subtitle: 'Arena Lomba 17-an (Sedang Maintenance)',
      icon: '🌴',
      banner: '/assets/gameplay/panjat_pinang_battle_banner.jpg',
      unitLabel: 'Climbers',
      orbTop: 'bg-amber-600/20',
      orbBottom: 'bg-orange-500/15',
      cardBorder: 'border-amber-500/40',
      codeGradient: 'from-orange-400 to-amber-300',
      badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      selectedModeClass: 'bg-orange-600/20 border-orange-400 shadow-glow-orange',
      checkColor: 'text-amber-400',
      selfCardClass: 'bg-amber-600/15 border-amber-400/90',
      selfBadgeClass: 'text-amber-200 bg-amber-500/40 border-amber-400/60',
      playersIconColor: 'text-amber-400',
    },
    'hidden-team': {
      title: 'Hidden Team',
      subtitle: 'Dewan Rahasia 6 Pemain (Coming Soon)',
      icon: '🕵️',
      banner: '/assets/gameplay/hidden_team_banner.jpg',
      unitLabel: 'Agen',
      orbTop: 'bg-purple-600/20',
      orbBottom: 'bg-rose-500/15',
      cardBorder: 'border-purple-500/40',
      codeGradient: 'from-purple-300 to-rose-300',
      badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
      selectedModeClass: 'bg-purple-600/20 border-purple-400',
      checkColor: 'text-purple-400',
      selfCardClass: 'bg-purple-600/15 border-purple-400/90',
      selfBadgeClass: 'text-purple-200 bg-purple-500/40 border-purple-400/60',
      playersIconColor: 'text-purple-400',
    },
  };

  const activeTheme = gameThemeMap[room.settings.gameId] || gameThemeMap.ludo;

  const gameIconsList: Array<{
    id: 'panjat-pinang' | 'ludo' | 'snake-ladder' | 'uno' | 'monopoli' | 'impostor-desa' | 'hidden-team';
    icon: string;
    name: string;
    disabled?: boolean;
    statusHint?: string;
    activeClass: string;
  }> = [
    {
      id: 'ludo',
      icon: '🎲',
      name: 'Ludo Party (4 / 6 Board)',
      activeClass: 'bg-indigo-600/30 border-indigo-400 ring-2 ring-indigo-400/40 shadow-glow-primary',
    },
    {
      id: 'snake-ladder',
      icon: '🐍',
      name: 'Ular Tangga 2.5D (2–6 Pemain)',
      activeClass: 'bg-emerald-600/30 border-emerald-400 ring-2 ring-emerald-400/40 shadow-glow-primary',
    },
    {
      id: 'uno',
      icon: '🃏',
      name: 'UNO Party (4–10 Pemain)',
      activeClass: 'bg-rose-600/30 border-rose-400 ring-2 ring-rose-400/40 shadow-glow-orange',
    },
    {
      id: 'monopoli',
      icon: '🎩',
      name: 'Monopoli Nusantara (4–6 Pemain)',
      activeClass: 'bg-amber-600/30 border-amber-400 ring-2 ring-amber-400/40 shadow-glow-orange',
    },
    {
      id: 'panjat-pinang',
      icon: '🌴',
      name: 'Panjat Pinang (Maintenance)',
      disabled: true,
      statusHint: '🔧',
      activeClass: '',
    },
    {
      id: 'impostor-desa',
      icon: '🌾',
      name: "I'amPostor (Coming Soon)",
      disabled: true,
      statusHint: '⏳',
      activeClass: '',
    },
    {
      id: 'hidden-team',
      icon: '🕵️',
      name: 'Hidden Team (Coming Soon)',
      disabled: true,
      statusHint: '⏳',
      activeClass: '',
    },
  ];

  return (
    <div className="min-h-screen bg-background text-white p-3 sm:p-8 pb-32 sm:pb-8 flex flex-col items-center justify-center relative overflow-hidden transition-colors duration-500">
      {/* Per-Game Dynamic Ambient Lighting */}
      <div className={`absolute top-0 -left-40 w-[440px] h-[440px] ${activeTheme.orbTop} rounded-full blur-3xl pointer-events-none transition-colors duration-700`} />
      <div className={`absolute bottom-0 -right-40 w-[440px] h-[440px] ${activeTheme.orbBottom} rounded-full blur-3xl pointer-events-none transition-colors duration-700`} />

      {/* Top Navbar */}
      <header className="w-full max-w-6xl flex items-center justify-between pb-4 sm:pb-5 mb-4 border-b border-slate-800/80 z-10">
        <GameHouseLogo size="sm" />

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Latency badge */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-surface-elevated border border-slate-700/60 text-[11px] sm:text-xs font-semibold text-slate-300">
            <Wifi className="w-3 h-3 text-emerald-400" />
            <span>{ping > 0 ? `${ping}ms` : 'Online'}</span>
          </div>

          {/* Music Track Switcher & Mute */}
          <MusicControl />

          {/* Leave Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLeaveRoom}
            icon={<LogOut className="w-3.5 h-3.5" />}
            className="text-xs"
          >
            Leave
          </Button>
        </div>
      </header>

      {/* Per-Game Themed Room Hero Banner */}
      <div className={`w-full max-w-6xl mb-4 sm:mb-5 rounded-3xl overflow-hidden border ${activeTheme.cardBorder} bg-surface relative shadow-xl z-10`}>
        <div className="relative h-20 sm:h-24 w-full overflow-hidden">
          <img
            src={activeTheme.banner}
            alt={activeTheme.title}
            className="w-full h-full object-cover opacity-45 scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/75 to-slate-950/50" />
          <div className="relative h-full px-4 sm:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-slate-900/90 border border-white/15 flex items-center justify-center text-2xl sm:text-3xl shadow-lg shrink-0">
                {activeTheme.icon}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-xl font-black text-white tracking-tight truncate">
                    {room.settings.name || activeTheme.title}
                  </h2>
                  <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${activeTheme.badgeClass}`}>
                    {activeTheme.title}
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-slate-300 truncate mt-0.5">
                  {activeTheme.subtitle}
                </p>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <span className={`text-xs font-black px-3 py-1.5 rounded-xl border ${activeTheme.badgeClass}`}>
                {room.players.length} / {room.settings.maxPlayers} {activeTheme.unitLabel}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="lg:hidden flex w-full max-w-6xl mb-4 bg-surface p-1 rounded-2xl border border-slate-800">
        <button
          onClick={() => setMobileTab('players')}
          className={`flex-1 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
            mobileTab === 'players'
              ? 'bg-indigo-600 text-white shadow-glow-primary'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>{activeTheme.unitLabel} ({room.players.length}/{room.settings.maxPlayers})</span>
        </button>
        <button
          onClick={() => setMobileTab('settings')}
          className={`flex-1 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
            mobileTab === 'settings'
              ? 'bg-indigo-600 text-white shadow-glow-primary'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Settings & Code</span>
        </button>
      </div>

      {/* Main Lobby Container */}
      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
        {/* Left Column: Room Info & Settings */}
        <div className={`lg:col-span-5 flex flex-col gap-4 sm:gap-6 ${mobileTab === 'settings' ? 'block' : 'hidden lg:flex'}`}>
          {/* Room Code & Invite Card */}
          <div className={`bg-surface border ${activeTheme.cardBorder} rounded-3xl p-4 sm:p-6 shadow-xl relative overflow-hidden transition-colors duration-300`}>
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <span className="text-[10px] sm:text-xs uppercase font-extrabold tracking-wider text-slate-400">
                Room Code (5 Digits)
              </span>
              <span className={`text-[10px] sm:text-xs font-bold px-2.5 py-0.5 rounded-full border ${activeTheme.badgeClass}`}>
                {room.players.length} / {room.settings.maxPlayers} {activeTheme.unitLabel}
              </span>
            </div>

            {/* Room Code Display */}
            <div className="flex items-center justify-between bg-surface-elevated border border-slate-700/80 rounded-2xl p-2.5 sm:p-3 mb-3 sm:mb-4">
              <span className={`text-2xl sm:text-4xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r ${activeTheme.codeGradient}`}>
                {room.code}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleCopyCode}
                icon={copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              >
                {copiedCode ? 'Copied' : 'Copy'}
              </Button>
            </div>

            {/* Share Invitation Link Button */}
            <Button
              variant="accent"
              className="w-full"
              size="md"
              glow
              onClick={handleCopyInviteLink}
              icon={copiedLink ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
            >
              {copiedLink ? 'Link Copied!' : 'Copy Invitation Link'}
            </Button>
          </div>

          {/* Game & Mode Settings Card */}
          <div className={`bg-surface border ${activeTheme.cardBorder} rounded-3xl p-4 sm:p-6 shadow-xl flex flex-col gap-4 transition-colors duration-300`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-black text-base sm:text-lg text-white">Game Settings</h3>
              {isHost ? (
                <span className="text-xs font-bold text-amber-400 flex items-center gap-1">
                  <Crown className="w-3.5 h-3.5" /> Host Controls
                </span>
              ) : (
                <span className="text-xs text-slate-400">
                  Host: <strong className="text-amber-400">{hostPlayer?.nickname || 'Host'}</strong>
                </span>
              )}
            </div>

            {/* Selected Game (Clean Icon-Only Selector Row) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[10px] sm:text-xs font-bold uppercase text-slate-400">
                  Pilih Game {isHost ? '(Klik Ikon)' : ''}
                </label>
                <span className="text-[11px] font-black text-white flex items-center gap-1">
                  <span>{activeTheme.icon}</span>
                  <span>{activeTheme.title}</span>
                </span>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {gameIconsList.map((g) => {
                  const isActive = room.settings.gameId === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      disabled={g.disabled || !isHost}
                      onClick={() => handleSwitchGame(g.id)}
                      title={g.name}
                      aria-label={g.name}
                      className={`relative aspect-square rounded-2xl border flex items-center justify-center transition-all ${
                        g.disabled
                          ? 'opacity-45 cursor-not-allowed bg-surface-elevated/40 border-slate-800 grayscale'
                          : isActive
                          ? g.activeClass
                          : 'bg-surface-elevated/70 border-slate-700/80 hover:border-slate-500 hover:bg-surface-elevated'
                      } ${!g.disabled && !isHost ? 'cursor-default' : !g.disabled ? 'cursor-pointer' : ''}`}
                    >
                      <span className="text-2xl sm:text-3xl leading-none select-none">{g.icon}</span>
                      {g.statusHint && (
                        <span className="absolute -top-1 -right-1 text-[10px] leading-none bg-slate-950 rounded-full p-0.5 border border-slate-700">
                          {g.statusHint}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Game Modes Selection */}
            <div>
              <label className="text-[10px] sm:text-xs font-bold uppercase text-slate-400 mb-1.5 block">
                Game Mode {isHost ? '(Click to change)' : ''}
              </label>
              <div className="flex flex-col gap-2">
                {currentModes.map((mode) => {
                  const isSelected = room.settings.gameMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => handleUpdateMode(mode.id)}
                      className={`flex items-start gap-2.5 sm:gap-3 p-2.5 sm:p-3 rounded-2xl border text-left transition-all ${
                        isSelected
                          ? activeTheme.selectedModeClass
                          : 'bg-surface-elevated/60 border-slate-800 hover:border-slate-700'
                      } ${!isHost ? 'cursor-default' : 'cursor-pointer'}`}
                    >
                      <span className="text-lg sm:text-xl mt-0.5">{mode.icon}</span>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className={`text-xs sm:text-sm font-black ${isSelected ? 'text-white' : 'text-slate-300'}`}>
                            {mode.title}
                          </span>
                          {isSelected && <CheckCircle2 className={`w-3.5 h-3.5 ${activeTheme.checkColor}`} />}
                        </div>
                        <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5">{mode.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ludo Board Size Selector (4 Board vs 6 Board) */}
            {room.settings.gameId === 'ludo' && (
              <div>
                <label className="text-[10px] sm:text-xs font-bold uppercase text-slate-400 mb-1.5 block">
                  Pilihan Board {isHost ? '(Click to change)' : ''}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { size: 4, title: '4 Board', desc: 'Klasik 4 Sudut (Maks. 4)' },
                    { size: 6, title: '6 Board', desc: 'Heksagonal 6 Sudut (Maks. 6)' },
                  ].map((opt) => {
                    const active = (room.settings.maxPlayers > 4 ? 6 : 4) === opt.size;
                    return (
                      <button
                        key={opt.size}
                        type="button"
                        disabled={!isHost}
                        onClick={() => {
                          if (!active && opt.size === 4) {
                            const humanCount = room.players.filter((p) => !p.isBot).length;
                            if (humanCount > 4) {
                              addToast('Tidak dapat pindah ke 4 Board karena pemain manusia sudah lebih dari 4.', 'error');
                              return;
                            }
                          }
                          if (activeSocket && isHost) {
                            activeSocket.emit('room:update-settings', { maxPlayers: opt.size });
                          }
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          active
                            ? 'bg-indigo-600/25 border-indigo-400 text-white shadow-glow-primary'
                            : 'bg-surface-elevated text-slate-300 border-slate-800 hover:border-slate-700'
                        } ${!isHost ? 'cursor-default' : 'cursor-pointer'}`}
                      >
                        <div className="text-xs font-black">{opt.title}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Duration Selector */}
            {isHost && (
              <div>
                <label className="text-[10px] sm:text-xs font-bold uppercase text-slate-400 mb-1.5 block">
                  Time Limit
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[120, 180, 240].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => handleUpdateDuration(sec)}
                      className={`py-1.5 sm:py-2 px-2 rounded-xl border text-[11px] sm:text-xs font-bold transition-all cursor-pointer ${
                        room.settings.durationSeconds === sec
                          ? 'bg-orange-500/20 text-orange-300 border-orange-400'
                          : 'bg-surface-elevated text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      {sec / 60} Min
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Climber Player List */}
        <div className={`lg:col-span-7 flex flex-col justify-between gap-4 sm:gap-6 ${mobileTab === 'players' ? 'block' : 'hidden lg:flex'}`}>
          <div className={`bg-surface border ${activeTheme.cardBorder} rounded-3xl p-4 sm:p-6 shadow-xl flex-1 flex flex-col transition-colors duration-300`}>
            <div className="flex items-center justify-between pb-3 sm:pb-4 mb-3 sm:mb-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Users className={`w-4 h-4 sm:w-5 sm:h-5 ${activeTheme.playersIconColor}`} />
                <h3 className="font-black text-base sm:text-lg text-white">
                  {isImpostorDesa ? 'Warga & Pemain' : isHiddenTeam ? 'Dewan Pemain' : activeTheme.unitLabel} ({room.players.length}/{room.settings.maxPlayers})
                </h3>
              </div>

              <span className="text-[10px] sm:text-xs text-slate-400 font-semibold">
                {isHiddenTeam
                  ? 'Tepat 6 pemain (bisa diisi Bot)'
                  : isUno
                  ? 'Min. 4 pemain (4–10 pemain)'
                  : isImpostorDesa
                  ? 'Min. 4 pemain (maks. 6)'
                  : 'Min. 2 players to start'}
              </span>
            </div>

            {/* Players Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 overflow-y-auto max-h-[480px] pr-1 content-start">
              {room.players.map((p) => {
                const isThisPlayerMe = (myPlayer && p.id === myPlayer.id) || p.id === playerId || (socket?.id && p.socketId === socket.id);
                const isPlayerHost = p.isHost || p.id === room.hostId;
                const charId = normalizeAvatarId(p.avatar);
                const charMeta = AVATAR_OPTIONS.find((a) => a.id === charId) || AVATAR_OPTIONS[0];

                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-3 p-3 rounded-2xl border transition-all min-h-[76px] ${
                      isThisPlayerMe
                        ? activeTheme.selfCardClass
                        : 'bg-surface-elevated/70 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <ClimberAvatarIcon avatar={p.avatar} size={48} showBadge />
                      <div className="min-w-0 flex-1">
                        {/* Nickname + Role Badges */}
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-extrabold text-xs sm:text-sm text-white truncate">
                            {p.nickname}
                          </span>
                          {p.isBot && (
                            <span className="shrink-0 text-[9px] font-black text-purple-300 bg-purple-500/25 border border-purple-500/50 px-1.5 py-0.5 rounded-md">
                              BOT
                            </span>
                          )}
                          {isThisPlayerMe && (
                            <span className={`shrink-0 text-[9px] font-black border px-1.5 py-0.5 rounded-md ${activeTheme.selfBadgeClass}`}>
                              YOU
                            </span>
                          )}
                          {isThisPlayerMe && room.status === 'lobby' && (isPlayerHost || !p.isReady) && (
                            <button
                              type="button"
                              onClick={openNicknameModal}
                              title="Ubah Nama"
                              className="shrink-0 p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          )}
                        </div>

                        {/* Character Subtitle & Status */}
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span
                            className="text-[10px] font-bold truncate"
                            style={{ color: charMeta.color }}
                          >
                            {charMeta.name}
                          </span>
                          <span className="text-slate-600 text-[10px]">•</span>
                          {isPlayerHost ? (
                            <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-amber-400 shrink-0">
                              <Crown className="w-3 h-3" /> Host
                            </span>
                          ) : p.isBot ? (
                            <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-purple-300 shrink-0">
                              <Bot className="w-3 h-3 text-purple-400" /> AI Ready
                            </span>
                          ) : p.isReady ? (
                            <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-emerald-400 shrink-0">
                              <CheckCircle2 className="w-3 h-3" /> Ready
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-slate-400 shrink-0">
                              <Clock className="w-3 h-3" /> Waiting
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right Actions */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isThisPlayerMe && (
                        <button
                          type="button"
                          onClick={() => setIsAvatarModalOpen(true)}
                          title="Ganti Karakter Avatar"
                          className="inline-flex items-center gap-1 text-[10px] font-black text-amber-200 hover:text-white bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 px-2.5 py-1.5 rounded-xl cursor-pointer transition-all active:scale-95"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Ganti</span>
                        </button>
                      )}

                      {isHost && !isPlayerHost && (
                        <button
                          onClick={() => p.isBot ? handleRemoveBot(p.id) : handleKick(p.id)}
                          title={p.isBot ? 'Keluarkan Bot' : 'Kick player'}
                          className="p-2 text-slate-500 hover:text-rose-400 rounded-xl hover:bg-surface transition-colors cursor-pointer"
                        >
                          <UserX className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Empty Player Slots */}
              {Array.from({ length: Math.max(0, room.settings.maxPlayers - room.players.length) }).map((_, idx) => (
                <div
                  key={`empty-${idx}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-dashed border-slate-800/90 bg-surface/40 min-h-[76px] text-[11px] font-semibold text-slate-500"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-2xl border border-dashed border-slate-700/80 bg-slate-900/50 flex items-center justify-center shrink-0 text-slate-600">
                      <Users className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-400 text-xs">
                        Slot Kosong #{room.players.length + idx + 1}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Menunggu pemain...
                      </div>
                    </div>
                  </div>
                  {isHost && (
                    <button
                      type="button"
                      onClick={handleAddBot}
                      className="px-2.5 py-1.5 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 text-[10px] font-bold border border-purple-500/30 flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Bot</span>
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop Bottom Actions */}
            <div className="hidden sm:flex pt-6 mt-4 border-t border-slate-800 items-center justify-between gap-4">
              <div className="text-xs text-slate-400">
                {isPanjatPinang ? (
                  <span className="text-amber-400 font-bold flex items-center gap-1.5">
                    🛠️ Game Panjat Pinang sedang dalam pemeliharaan (maintenance). Silakan ganti permainan.
                  </span>
                ) : (isImpostorDesa || isHiddenTeam) ? (
                  <span className="text-sky-300 font-bold flex items-center gap-1.5">
                    🕒 Game ini berstatus Coming Soon. Silakan pilih Ludo Party untuk bermain.
                  </span>
                ) : isHiddenTeam && room.players.length !== 6 ? (
                  <div className="flex items-center gap-2.5">
                    <span className="text-purple-300 font-semibold">
                      Hidden Team butuh tepat 6 pemain (saat ini: {room.players.length}/6).
                    </span>
                    {isHost && (
                      <button
                        type="button"
                        onClick={handleFillBots}
                        className="px-2.5 py-1 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-black text-xs shadow-md shadow-purple-500/25 cursor-pointer transition-all flex items-center gap-1"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Isi Bot Otomatis ({6 - room.players.length} lagi)</span>
                      </button>
                    )}
                  </div>
                ) : isMonopoly && room.players.length < 4 ? (
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-amber-300 font-semibold">
                      Monopoli butuh minimal 4 pemain (saat ini: {room.players.length}/{room.settings.maxPlayers}).
                    </span>
                    {isHost && (
                      <button
                        type="button"
                        onClick={handleFillBots}
                        className="px-2.5 py-1 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 font-black text-xs shadow-md shadow-amber-500/25 cursor-pointer transition-all flex items-center gap-1"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Isi Bot AI Sekarang</span>
                      </button>
                    )}
                  </div>
                ) : isUno && room.players.length < 4 ? (
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-rose-300 font-semibold">
                      UNO Party butuh minimal 4 pemain (saat ini: {room.players.length}/{room.settings.maxPlayers}).
                    </span>
                    {isHost && (
                      <button
                        type="button"
                        onClick={handleFillBots}
                        className="px-2.5 py-1 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs shadow-md shadow-rose-500/25 cursor-pointer transition-all flex items-center gap-1"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Isi Bot AI Sekarang</span>
                      </button>
                    )}
                  </div>
                ) : isImpostorDesa && room.players.length < 4 ? (
                  <span className="text-amber-300 font-semibold">
                    Butuh minimal 4 pemain untuk memulai I'amPostor (saat ini: {room.players.length}/6)...
                  </span>
                ) : !allReady ? (
                  <span className="text-amber-300 font-semibold">
                    Menunggu semua pemain siap...
                  </span>
                ) : (
                  <span className="text-emerald-400 font-bold flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" /> Semua pemain siap! Host dapat memulai!
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                {/* Guest Action: Ready / Unready Toggle */}
                {!isHost && (
                  <div className="flex items-center gap-2">
                    {myPlayer?.isReady ? (
                      <>
                        <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          <span>You are Ready! Waiting for Host to start...</span>
                        </div>
                        <Button
                          variant="secondary"
                          size="md"
                          onClick={handleToggleReady}
                        >
                          Cancel Ready
                        </Button>
                      </>
                    ) : (
                      <Button
                        variant="primary"
                        size="lg"
                        glow
                        onClick={handleToggleReady}
                        icon={<CheckCircle2 className="w-5 h-5" />}
                        className="font-black px-6"
                      >
                        I'm Ready!
                      </Button>
                    )}
                  </div>
                )}

                {/* Host Action: START BATTLE Button */}
                {isHost && (
                  <Button
                    variant="orange"
                    size="xl"
                    glow={canStart}
                    disabled={!canStart}
                    onClick={handleStartGame}
                    icon={<Play className="w-6 h-6 fill-white" />}
                    className={`font-black px-8 py-3.5 text-lg ${canStart ? 'shadow-glow-orange scale-102 animate-pulse' : 'opacity-50'}`}
                  >
                    START BATTLE!
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ================= MOBILE STICKY BOTTOM ACTION BAR ================= */}
      <div className="sm:hidden fixed bottom-0 inset-x-0 bg-surface/95 backdrop-blur-md border-t border-slate-800 p-3 pb-safe z-30 flex items-center justify-between gap-3 shadow-2xl">
        <div className="flex-1 truncate">
          <span className="text-[11px] font-bold text-slate-400 block truncate">
            {isHiddenTeam && room.players.length !== 6
              ? `Butuh 6 pemain (${room.players.length}/6)`
              : isMonopoly && room.players.length < 4
              ? `Monopoli butuh 4–6 pemain (${room.players.length}/${room.settings.maxPlayers})`
              : isUno && room.players.length < 4
              ? `UNO butuh 4–10 pemain (${room.players.length}/${room.settings.maxPlayers})`
              : room.players.length === 1
              ? 'Solo/Party Ready • Tap START!'
              : !allReady
              ? 'Waiting for all ready...'
              : isHost
              ? 'All ready! Tap START!'
              : 'You are ready! Waiting for Host...'}
          </span>
          <span className="text-[10px] text-amber-400 font-extrabold uppercase">
            {room.code} • {isHost ? 'YOU ARE HOST' : 'GUEST'}
          </span>
        </div>

        {!isHost ? (
          <Button
            variant={myPlayer?.isReady ? 'secondary' : 'primary'}
            size="md"
            glow={!myPlayer?.isReady}
            onClick={handleToggleReady}
            icon={<CheckCircle2 className="w-4 h-4" />}
            className="font-black shrink-0"
          >
            {myPlayer?.isReady ? 'Unready' : "I'm Ready!"}
          </Button>
        ) : (
          <Button
            variant="orange"
            size="md"
            glow={canStart}
            disabled={!canStart}
            onClick={handleStartGame}
            icon={<Play className="w-4 h-4 fill-white" />}
            className="font-black shrink-0 text-sm py-2.5 px-5"
          >
            START!
          </Button>
        )}
      </div>

      {/* Modal Ganti Karakter */}
      <Modal
        isOpen={isAvatarModalOpen}
        onClose={() => setIsAvatarModalOpen(false)}
        title="Pilih Karakter Anda"
      >
        <div className="flex flex-col gap-4">
          <AvatarSelector
            selected={myPlayer?.avatar || avatar}
            disabledAvatars={room.players
              .filter((p) => p.id !== myPlayer?.id && !p.isBot)
              .map((p) => normalizeAvatarId(p.avatar))}
            takenByMap={room.players.reduce<Partial<Record<AvatarId, string>>>((acc, p) => {
              if (p.id !== myPlayer?.id && !p.isBot) {
                acc[normalizeAvatarId(p.avatar)] = p.nickname;
              }
              return acc;
            }, {})}
            onSelect={(newAvatar) => {
              activeSocket?.emit('player:update-avatar' as any, { avatar: newAvatar }, (res: any) => {
                if (res && res.success === false) {
                  addToast(res.error || 'Karakter sudah digunakan pemain lain di room ini!', 'error');
                  return;
                }
                setAvatar(newAvatar);
                setIsAvatarModalOpen(false);
                addToast('Karakter berhasil diubah!', 'success');
              });
            }}
          />
        </div>
      </Modal>

      {/* Modal Ubah Nama Pemain */}
      <Modal
        isOpen={isNicknameModalOpen}
        onClose={() => !isSavingNickname && setIsNicknameModalOpen(false)}
        title="Ubah Nama Pemain"
      >
        <form onSubmit={handleSaveNickname} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-300">
              Nama Baru (2–18 karakter)
            </label>
            <input
              type="text"
              maxLength={18}
              value={nicknameInput}
              onChange={(e) => setNicknameInput(e.target.value)}
              placeholder="Masukkan nama..."
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-indigo-400 focus:outline-none text-sm font-bold text-white"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={isSavingNickname}
              onClick={() => setIsNicknameModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={isSavingNickname || nicknameInput.trim().length < 2}
            >
              {isSavingNickname ? 'Menyimpan...' : 'Simpan Nama'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
