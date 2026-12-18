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
  Pencil,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { StatusBadge, StatusBadgeTone } from '../../components/ui/StatusBadge';
import { ClimberAvatarIcon, AvatarSelector } from '../../components/ui/AvatarSelector';
import { GameHouseLogo } from '../../components/branding/GameHouseLogo';
import { MusicControl } from '../../components/audio/MusicControl';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { Modal } from '../../components/ui/Modal';
import { ImpostorLobbyScreen } from '../games/impostor-desa/components/ImpostorLobbyScreen';
import { getGlobalSocket } from '../../hooks/useSocket';
import { GameObjectProp, GameObjectKind, NusantaraSkyBackdrop } from '../../components/design/DesignAssets';

export const LobbyView: React.FC = () => {
  const { socket, room, playerId, setPlayerId, ping, isConnected, addToast } = useGameStore();
  const { avatar, setAvatar, setNickname } = useSettingsStore();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [mobileTab, setMobileTab] = useState<'players' | 'settings'>('players');
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [isNicknameModalOpen, setIsNicknameModalOpen] = useState(false);
  const [nicknameInput, setNicknameInput] = useState('');
  const [isSavingNickname, setIsSavingNickname] = useState(false);

  if (!room) return null;

  const myPlayer = room.players.find(
    (p) =>
      (socket?.id && p.socketId === socket.id) ||
      (playerId && p.id === playerId)
  );

  const hostPlayer = room.players.find((p) => p.isHost || p.id === room.hostId);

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

  const isHost = Boolean(
    myPlayer?.isHost ||
      (myPlayer && room.hostId === myPlayer.id) ||
      room.hostId === playerId
  );

  const isImpostorDesa = room.settings.gameId === 'impostor-desa';
  const isHiddenTeam = room.settings.gameId === 'hidden-team';
  const isPanjatPinang = room.settings.gameId === 'panjat-pinang';
  const isUno = room.settings.gameId === 'uno';
  const isUnoTagTeam = isUno && room.settings.gameMode === 'uno-tag-team';
  const isOddUnoTagTeam = isUnoTagTeam && room.players.length % 2 !== 0;
  const isMonopoly = room.settings.gameId === 'monopoli';
  const isCarrom = room.settings.gameId === 'carrom';
  if (isImpostorDesa) {
    return <ImpostorLobbyScreen />;
  }
  const isGameDisabled = isImpostorDesa || isHiddenTeam;
  const isSixPlayerBoard =
    room.settings.gameId === 'ludo' || room.settings.gameId === 'snake-ladder';
  const isCarromDoubles = isCarrom && room.settings.gameMode === 'carrom-doubles';
  const minPlayersRequired = isHiddenTeam
    ? 6
    : isCarrom
    ? isCarromDoubles ? 4 : 2
    : isImpostorDesa || isUno || isMonopoly
    ? 4
    : isSixPlayerBoard || isPanjatPinang
    ? 2
    : 1;
  const maxPlayersAllowed = isUno
    ? 10
    : isCarrom
    ? room.settings.maxPlayers
    : isHiddenTeam || isImpostorDesa || isSixPlayerBoard || isMonopoly
    ? 6
    : 8;

  const nonHostPlayers = room.players.filter(
    (p) => !p.isHost && p.id !== room.hostId && !p.isBot
  );
  const allReady =
    nonHostPlayers.length === 0 ? true : nonHostPlayers.every((p) => p.isReady);
  const canStart =
    isHost &&
    !isGameDisabled &&
    room.players.length >= minPlayersRequired &&
    room.players.length <= maxPlayersAllowed &&
    !isOddUnoTagTeam &&
    allReady;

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
      if (isCarrom) {
        const seats = gameMode === 'carrom-doubles' ? 4 : gameMode === 'carrom-ffa-5' ? 5 : 6;
        if (room.players.length > seats) {
          addToast(`Mode ini menampung ${seats} pemain. Keluarkan ${room.players.length-seats} pemain atau bot terlebih dahulu.`, 'warning');
          return;
        }
        activeSocket.emit('room:update-settings', { gameMode, maxPlayers: seats });
        return;
      }
      if (room.settings.gameId === 'uno' && gameMode === 'uno-tag-team' && room.settings.maxPlayers % 2 !== 0) {
        const evenMax = room.settings.maxPlayers < 10 ? room.settings.maxPlayers + 1 : 10;
        activeSocket.emit('room:update-settings', { gameMode, maxPlayers: evenMax });
        return;
      }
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

  const handleSwitchGame = (
    gameId:
      | 'panjat-pinang'
      | 'ludo'
      | 'snake-ladder'
      | 'uno'
      | 'monopoli'
      | 'carrom'
      | 'impostor-desa'
      | 'hidden-team'
  ) => {
    if (gameId === 'carrom' && room.players.length > 6) {
      addToast('Carrom mendukung maksimal 6 pemain. Keluarkan pemain atau bot terlebih dahulu.', 'warning');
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
          gameId === 'panjat-pinang'
            ? 'classic-race'
            : gameId === 'uno'
            ? 'uno-classic'
            : gameId === 'monopoli'
            ? 'monopoli-klasik'
            : gameId === 'snake-ladder'
            ? 'snake-classic'
            : gameId === 'carrom'
            ? room.players.length === 5 ? 'carrom-ffa-5' : room.players.length >= 6 ? 'carrom-ffa-6' : 'carrom-doubles'
            : 'classic',
        maxPlayers:
          gameId === 'panjat-pinang'
            ? Math.min(8, Math.max(2, room.players.length, 4))
            : gameId === 'uno'
            ? Math.min(10, Math.max(4, room.settings.maxPlayers || 6))
            : gameId === 'monopoli'
            ? Math.min(6, Math.max(4, room.settings.maxPlayers || 4))
            : gameId === 'carrom'
            ? Math.max(4, Math.min(6, room.players.length || 4))
            : gameId === 'ludo'
            ? room.settings.maxPlayers > 4
              ? 6
              : 4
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
      desc: 'Aturan tradisional. Pemilik 4 bidak sampai rumah duluan menang!',
      icon: '🎲',
    },
    {
      id: 'quick',
      title: 'Quick Match',
      desc: 'Mode cepat party! Cukup 2 bidak masuk rumah untuk menang!',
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
      desc: 'Tiap kelipatan 5 putaran, 3 ular acak berpindah dan Ular Hitam muncul!',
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
    {
      id: 'uno-tag-team',
      title: 'Tag Tim (2 Tim Genap)',
      desc: '2 Tim berselang-seling + aturan Chaos 7-0. Wild biasa membuka kartu 1 musuh ke publik 10 detik sebelum pilih warna!',
      icon: '🤝',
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
    { id: 'monopoli-card-exclusive', title: 'Card Exclusive 🃏', desc: 'Dapatkan skill saat melewati START. Maksimal 2 kartu skill, tiap kartu hanya sekali pakai.', icon: '🃏' },
  ];

  const carromModes: { id: GameMode; title: string; desc: string; icon: string }[] = [
    { id: 'carrom-doubles', title: 'Classic Doubles · 4 pemain', desc: 'Dua tim, pasangan duduk berseberangan. Selesaikan 9 bidak tim dan cover Queen.', icon: '⚫' },
    { id: 'carrom-ffa-5', title: 'FFA GameHouse · maks. 5 pemain', desc: 'Mulai dengan minimal 2 pemain. 4 bidak per pemain, satu Queen bersama.', icon: '🟤' },
    { id: 'carrom-ffa-6', title: 'FFA GameHouse · maks. 6 pemain', desc: 'Mulai dengan minimal 2 pemain. 4 bidak per pemain, satu Queen bersama.', icon: '🟤' },
  ];

  const currentModes =
    room.settings.gameId === 'hidden-team'
      ? hiddenTeamModes
      : room.settings.gameId === 'impostor-desa'
      ? impostorModes
      : room.settings.gameId === 'uno'
      ? unoModes
      : room.settings.gameId === 'monopoli'
      ? monopolyModes
      : room.settings.gameId === 'carrom'
      ? carromModes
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
      badgeTone: StatusBadgeTone;
      objectProp: GameObjectKind;
      accentHex: string;
      selectedModeClass: string;
      checkColor: string;
      selfCardClass: string;
      selfBadgeClass: string;
    }
  > = {
    'snake-ladder': {
      title: 'Ular Tangga 2.5D',
      subtitle: 'Ekspedisi Papan 1–100 • Ular 2.5D Hidup & Tangga Emas',
      icon: '🐍',
      banner: '/assets/gameplay/snake_ladder_banner.jpg',
      unitLabel: 'Petualang',
      badgeTone: 'green',
      objectProp: 'trophy',
      accentHex: '#20B981',
      selectedModeClass: 'bg-[#E7F9F2] border-[#20B981] shadow-[0_3px_0_0_#20B981]',
      checkColor: 'text-[#20B981]',
      selfCardClass: 'bg-[#E7F9F2] border-[#20B981] shadow-[0_4px_0_0_#20B981]',
      selfBadgeClass: 'bg-[#20B981] text-white',
    },
    ludo: {
      title: 'Ludo Party',
      subtitle: 'Meja Ludo Klasik • Dadu 3D & Zona Bintang Aman',
      icon: '🎲',
      banner: '/assets/gameplay/ludo_party_banner.jpg',
      unitLabel: 'Pemain',
      badgeTone: 'blue',
      objectProp: 'dice',
      accentHex: '#287BFA',
      selectedModeClass: 'bg-[#EAF3FF] border-[#287BFA] shadow-[0_3px_0_0_#287BFA]',
      checkColor: 'text-[#287BFA]',
      selfCardClass: 'bg-[#EAF3FF] border-[#287BFA] shadow-[0_4px_0_0_#287BFA]',
      selfBadgeClass: 'bg-[#287BFA] text-white',
    },
    uno: {
      title: 'UNO Party',
      subtitle: 'Lounge Kartu 4–10 Pemain • Stack, Chaos 7-0 & Tag Tim',
      icon: '🃏',
      banner: '/assets/gameplay/uno_party_banner.jpg',
      unitLabel: 'Card Players',
      badgeTone: 'pink',
      objectProp: 'starsConfetti',
      accentHex: '#FF6B9A',
      selectedModeClass: 'bg-[#FFEAF1] border-[#FF6B9A] shadow-[0_3px_0_0_#FF6B9A]',
      checkColor: 'text-[#FF6B9A]',
      selfCardClass: 'bg-[#FFEAF1] border-[#FF6B9A] shadow-[0_4px_0_0_#FF6B9A]',
      selfBadgeClass: 'bg-[#FF6B9A] text-white',
    },
    monopoli: {
      title: 'Monopoli Nusantara',
      subtitle: 'Papan 2.5D 40 Petak (4–6 Pemain) • Ekonomi Rupiah, Lelang & Trade',
      icon: '🎩',
      banner: '/assets/gameplay/monopoli_party_banner.jpg',
      unitLabel: 'Taipan',
      badgeTone: 'orange',
      objectProp: 'coins',
      accentHex: '#FF8A26',
      selectedModeClass: 'bg-[#FFF3E6] border-[#FF8A26] shadow-[0_3px_0_0_#FF8A26]',
      checkColor: 'text-[#FF8A26]',
      selfCardClass: 'bg-[#FFF3E6] border-[#FF8A26] shadow-[0_4px_0_0_#FF8A26]',
      selfBadgeClass: 'bg-[#FF8A26] text-white',
    },
    carrom: {
      title: 'Carrom Board',
      subtitle: 'Papan Carrom Kayu • Striker Flick & 4 Pocket',
      icon: '🟤',
      banner: '/assets/gameplay/carrom_board_banner.svg',
      unitLabel: 'Pemain',
      badgeTone: 'orange',
      objectProp: 'dice',
      accentHex: '#C47A3A',
      selectedModeClass: 'bg-[#FFF3E6] border-[#C47A3A] shadow-[0_3px_0_0_#C47A3A]',
      checkColor: 'text-[#C47A3A]',
      selfCardClass: 'bg-[#FFF3E6] border-[#C47A3A] shadow-[0_4px_0_0_#C47A3A]',
      selfBadgeClass: 'bg-[#C47A3A] text-white',
    },
    'panjat-pinang': {
      title: 'Panjat Pinang Battle',
      subtitle: 'Arena Lomba 17-an',
      icon: '🌴',
      banner: '/assets/gameplay/panjat_pinang_battle_banner.jpg',
      unitLabel: 'Climbers',
      badgeTone: 'orange',
      objectProp: 'crown',
      accentHex: '#FF8A26',
      selectedModeClass: 'bg-[#FFF3E6] border-[#FF8A26] shadow-[0_3px_0_0_#FF8A26]',
      checkColor: 'text-[#FF8A26]',
      selfCardClass: 'bg-[#FFF3E6] border-[#FF8A26] shadow-[0_4px_0_0_#FF8A26]',
      selfBadgeClass: 'bg-[#FF8A26] text-white',
    },
    'hidden-team': {
      title: 'Hidden Team',
      subtitle: 'Dewan Rahasia 6 Pemain (Coming Soon)',
      icon: '🕵️',
      banner: '/assets/gameplay/hidden_team_banner.jpg',
      unitLabel: 'Agen',
      badgeTone: 'purple',
      objectProp: 'chest',
      accentHex: '#A855F7',
      selectedModeClass: 'bg-[#F5EDFF] border-[#A855F7]',
      checkColor: 'text-[#A855F7]',
      selfCardClass: 'bg-[#F5EDFF] border-[#A855F7]',
      selfBadgeClass: 'bg-[#A855F7] text-white',
    },
  };

  const activeTheme = gameThemeMap[room.settings.gameId] || gameThemeMap.ludo;

  const gameIconsList: Array<{
    id:
      | 'panjat-pinang'
      | 'ludo'
      | 'snake-ladder'
      | 'uno'
      | 'monopoli'
      | 'carrom'
      | 'impostor-desa'
      | 'hidden-team';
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
      activeClass: 'bg-[#EAF3FF] border-[#287BFA] shadow-[0_3px_0_0_#287BFA]',
    },
    {
      id: 'carrom',
      icon: '🟤',
      name: 'Carrom Board (4–6 Pemain)',
      activeClass: 'bg-[#FFF3E6] border-[#C47A3A] shadow-[0_3px_0_0_#C47A3A]',
    },
    {
      id: 'snake-ladder',
      icon: '🐍',
      name: 'Ular Tangga 2.5D (2–6 Pemain)',
      activeClass: 'bg-[#E7F9F2] border-[#20B981] shadow-[0_3px_0_0_#20B981]',
    },
    {
      id: 'uno',
      icon: '🃏',
      name: 'UNO Party (4–10 Pemain)',
      activeClass: 'bg-[#FFEAF1] border-[#FF6B9A] shadow-[0_3px_0_0_#FF6B9A]',
    },
    {
      id: 'monopoli',
      icon: '🎩',
      name: 'Monopoli Nusantara (4–6 Pemain)',
      activeClass: 'bg-[#FFF3E6] border-[#FF8A26] shadow-[0_3px_0_0_#FF8A26]',
    },
    {
      id: 'panjat-pinang',
      icon: '🌴',
      name: 'Panjat Pinang Battle (2–8 Pemain)',
      activeClass: 'bg-[#FFF3E6] border-[#FF8A26] shadow-[0_3px_0_0_#FF8A26]',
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
    <div className="min-h-screen bg-[#EAF3FF] text-[#26324A] p-2.5 sm:p-6 pb-28 sm:pb-10 flex flex-col items-center relative overflow-x-clip">
      <NusantaraSkyBackdrop className="absolute inset-x-0 top-0 h-[420px]" />

      {/* Top Navigation Pill */}
      <header className="w-full max-w-6xl mb-3.5 sm:mb-5 px-3 sm:px-5 h-14 sm:h-16 flex items-center justify-between gap-2 rounded-2xl sm:rounded-3xl bg-white/95 border-2 border-[#D5E3FA] shadow-[0_8px_22px_-8px_rgba(38,50,74,0.12),0_4px_0_0_#D5E3FA] z-10">
        <GameHouseLogo size="sm" tone="playful" />

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div
            className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border text-xs font-extrabold ${
              isConnected
                ? 'bg-[#E7F9F2] border-[#A7EBCE] text-[#0E8F63]'
                : 'bg-[#FFF3E6] border-[#FFD3AC] text-[#D46000]'
            }`}
          >
            <Wifi
              className={`w-3.5 h-3.5 ${
                isConnected ? 'text-[#20B981]' : 'text-[#FF8A26] animate-pulse'
              }`}
            />
            <span>
              {!isConnected ? 'Reconnecting...' : ping > 0 ? `${ping}ms` : 'Online'}
            </span>
          </div>

          <MusicControl variant="playful" compact />

          <Button
            tone="playful"
            variant="secondary"
            size="sm"
            onClick={handleLeaveRoom}
            icon={<LogOut className="w-3.5 h-3.5 text-[#FF6B9A]" />}
            className="px-2.5 sm:px-3"
          >
            <span className="hidden xs:inline">Keluar</span>
          </Button>
        </div>
      </header>

      {/* Playful Game-Themed Room Banner */}
      <div className="w-full max-w-6xl mb-3.5 sm:mb-5 rounded-3xl overflow-hidden border-2 border-[#C7D8F4] bg-white shadow-[0_10px_28px_-8px_rgba(38,50,74,0.12),0_5px_0_0_#D5E3FA] z-10">
        <div className="grid grid-cols-1 md:grid-cols-12 items-center">
          <div className="md:col-span-8 p-3.5 sm:p-5 flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-[#EAF3FF] border-2 border-[#B6CEF5] flex items-center justify-center text-2xl sm:text-3xl shrink-0 shadow-sm">
              {activeTheme.icon}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <h1 className="font-display text-base sm:text-2xl font-bold text-[#26324A] truncate">
                  {room.settings.name || activeTheme.title}
                </h1>
                <StatusBadge tone={activeTheme.badgeTone}>
                  {activeTheme.title}
                </StatusBadge>
                <StatusBadge tone="green" icon={<Users className="w-3 h-3" />}>
                  {room.players.length}/{room.settings.maxPlayers} {activeTheme.unitLabel}
                </StatusBadge>
              </div>
              <p className="text-[11px] sm:text-sm font-bold text-[#566582] truncate mt-0.5 sm:mt-1">
                {activeTheme.subtitle}
              </p>
            </div>
          </div>

          {/* Right Artwork Strip */}
          <div className="hidden md:flex md:col-span-4 h-28 relative overflow-hidden border-l-2 border-[#EAF3FF] bg-[#EAF3FF] items-center justify-end">
            <img
              src={activeTheme.banner}
              alt={activeTheme.title}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-white via-white/30 to-transparent" />
            <div className="relative z-10 pr-4">
              <GameObjectProp kind={activeTheme.objectProp} alt="" size={64} />
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="lg:hidden flex w-full max-w-6xl mb-4 bg-white p-1.5 rounded-2xl border-2 border-[#D5E3FA] shadow-[0_4px_0_0_#D5E3FA] z-10">
        <button
          type="button"
          onClick={() => setMobileTab('players')}
          className={`flex-1 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            mobileTab === 'players'
              ? 'bg-[#287BFA] text-white shadow-[0_3px_0_0_#1554BD]'
              : 'text-[#566582] hover:text-[#26324A]'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>
            {activeTheme.unitLabel} ({room.players.length}/{room.settings.maxPlayers})
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('settings')}
          className={`flex-1 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            mobileTab === 'settings'
              ? 'bg-[#287BFA] text-white shadow-[0_3px_0_0_#1554BD]'
              : 'text-[#566582] hover:text-[#26324A]'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Kode & Pengaturan</span>
        </button>
      </div>

      {/* Main Lobby Two-Column Grid */}
      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 z-10">
        {/* Left Column: Invite Code & Game Settings */}
        <div
          className={`lg:col-span-5 min-w-0 flex flex-col gap-4 sm:gap-5 ${
            mobileTab === 'settings' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {/* Room Code & Invite Card */}
          <div className="bg-white border-2 border-[#C7D8F4] rounded-3xl p-4 sm:p-5 shadow-[0_10px_24px_-8px_rgba(38,50,74,0.10),0_5px_0_0_#D5E3FA]">
            <div className="flex items-center justify-between mb-3 gap-2">
              <span className="text-[11px] sm:text-xs uppercase font-extrabold tracking-wider text-[#566582]">
                Kode Room (5 Digit)
              </span>
              <StatusBadge tone="orange">Siap Dibagikan</StatusBadge>
            </div>

            <div className="flex items-center justify-between gap-2 bg-[#FFF3E6] border-2 border-[#FFD3AC] rounded-2xl px-3 sm:px-4 py-2.5 sm:py-3 mb-3.5">
              <span className="font-mono text-2xl sm:text-4xl font-black tracking-widest text-[#D46000] min-w-0 truncate">
                {room.code}
              </span>
              <Button
                tone="playful"
                variant="secondary"
                size="sm"
                onClick={handleCopyCode}
                icon={
                  copiedCode ? (
                    <Check className="w-4 h-4 text-[#20B981]" />
                  ) : (
                    <Copy className="w-4 h-4 text-[#287BFA]" />
                  )
                }
                className="shrink-0"
              >
                {copiedCode ? 'Tersalin' : 'Salin'}
              </Button>
            </div>

            <Button
              tone="playful"
              variant="primary"
              className="w-full"
              size="md"
              onClick={handleCopyInviteLink}
              icon={copiedLink ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
            >
              {copiedLink ? 'Link Undangan Tersalin!' : 'Salin Link Undangan'}
            </Button>
          </div>

          {/* Game Settings Card */}
          <div className="bg-white border-2 border-[#C7D8F4] rounded-3xl p-5 shadow-[0_10px_24px_-8px_rgba(38,50,74,0.10),0_5px_0_0_#D5E3FA] flex flex-col gap-4">
            <div className="flex items-center justify-between pb-3 border-b-2 border-[#EAF3FF]">
              <h3 className="font-display text-lg font-bold text-[#26324A]">
                Pengaturan Game
              </h3>
              {isHost ? (
                <StatusBadge tone="orange" icon={<Crown className="w-3.5 h-3.5" />}>
                  Kontrol Host
                </StatusBadge>
              ) : (
                <span className="text-xs font-bold text-[#566582]">
                  Host: <strong className="text-[#D46000]">{hostPlayer?.nickname || 'Host'}</strong>
                </span>
              )}
            </div>

            {/* Game Switcher Icons */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-extrabold uppercase text-[#566582]">
                  Pilih Game {isHost ? '(Klik Ikon)' : ''}
                </label>
                <span className="text-xs font-black text-[#26324A] flex items-center gap-1">
                  <span>{activeTheme.icon}</span>
                  <span>{activeTheme.title}</span>
                </span>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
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
                      className={`relative aspect-square rounded-2xl border-2 flex items-center justify-center transition-all ${
                        g.disabled
                          ? 'opacity-45 cursor-not-allowed bg-[#F3F7FE] border-[#E1ECFC] grayscale'
                          : isActive
                          ? g.activeClass
                          : 'bg-[#F3F7FE] border-[#D5E3FA] hover:border-[#287BFA] hover:bg-white'
                      } ${!g.disabled && !isHost ? 'cursor-default' : !g.disabled ? 'cursor-pointer' : ''}`}
                    >
                      <span className="text-2xl leading-none select-none">{g.icon}</span>
                      {g.statusHint && (
                        <span className="absolute -top-1.5 -right-1.5 text-[10px] leading-none bg-white rounded-full p-0.5 border border-[#D5E3FA] shadow-sm">
                          {g.statusHint}
                        </span>
              )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Game Mode Selector */}
            <div>
              <label className="text-xs font-extrabold uppercase text-[#566582] mb-2 block">
                Mode Bermain {isHost ? '(Klik untuk ubah)' : ''}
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
                      className={`flex items-start gap-3 p-3 rounded-2xl border-2 text-left transition-all ${
                        isSelected
                          ? activeTheme.selectedModeClass
                          : 'bg-[#F3F7FE] border-[#D5E3FA] hover:border-[#287BFA] hover:bg-white'
                      } ${!isHost ? 'cursor-default' : 'cursor-pointer'}`}
                    >
                      <span className="text-xl mt-0.5 shrink-0">{mode.icon}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-black text-[#26324A]">
                            {mode.title}
                          </span>
                          {isSelected && (
                            <CheckCircle2 className={`w-4 h-4 shrink-0 ${activeTheme.checkColor}`} />
                          )}
                        </div>
                        <p className="text-[11px] font-semibold text-[#566582] mt-0.5">
                          {mode.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ludo Board Size Selector */}
            {room.settings.gameId === 'ludo' && (
              <div>
                <label className="text-xs font-extrabold uppercase text-[#566582] mb-2 block">
                  Pilihan Board {isHost ? '(Klik untuk ubah)' : ''}
                </label>
                <div className="grid grid-cols-2 gap-2.5">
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
                              addToast(
                                'Tidak dapat pindah ke 4 Board karena pemain manusia sudah lebih dari 4.',
                                'error'
                              );
                              return;
                            }
                          }
                          if (activeSocket && isHost) {
                            activeSocket.emit('room:update-settings', { maxPlayers: opt.size });
                          }
                        }}
                        className={`p-3 rounded-2xl border-2 text-left transition-all ${
                          active
                            ? 'bg-[#EAF3FF] border-[#287BFA] text-[#26324A] shadow-[0_3px_0_0_#287BFA]'
                            : 'bg-[#F3F7FE] text-[#566582] border-[#D5E3FA] hover:border-[#287BFA]'
                        } ${!isHost ? 'cursor-default' : 'cursor-pointer'}`}
                      >
                        <div className="text-xs font-black text-[#26324A]">{opt.title}</div>
                        <div className="text-[10px] font-semibold text-[#566582] mt-0.5">
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Duration Selector */}
            {isHost && !isPanjatPinang && !isCarrom && (
              <div>
                <label className="text-xs font-extrabold uppercase text-[#566582] mb-2 block">
                  Batas Waktu
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[120, 180, 240].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => handleUpdateDuration(sec)}
                      className={`py-2 px-2 rounded-xl border-2 text-xs font-extrabold transition-all cursor-pointer ${
                        room.settings.durationSeconds === sec
                          ? 'bg-[#FFF3E6] text-[#D46000] border-[#FF8A26] shadow-[0_2px_0_0_#FF8A26]'
                          : 'bg-[#F3F7FE] text-[#566582] border-[#D5E3FA] hover:text-[#26324A]'
                      }`}
                    >
                      {sec / 60} Menit
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Player Roster & Ready/Start Bar */}
        <div
          className={`lg:col-span-7 min-w-0 flex flex-col justify-between gap-4 sm:gap-5 ${
            mobileTab === 'players' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="bg-white border-2 border-[#C7D8F4] rounded-3xl p-4 sm:p-5 shadow-[0_10px_24px_-8px_rgba(38,50,74,0.10),0_5px_0_0_#D5E3FA] flex-1 flex flex-col">
            <div className="flex flex-col xs:flex-row xs:items-center justify-between pb-3.5 mb-4 border-b-2 border-[#EAF3FF] gap-1.5">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5" style={{ color: activeTheme.accentHex }} />
                <h3 className="font-display text-base sm:text-lg font-bold text-[#26324A]">
                  {isHiddenTeam ? 'Dewan Pemain' : activeTheme.unitLabel} ({room.players.length}/
                  {room.settings.maxPlayers})
                </h3>
              </div>

              <span className="text-[11px] sm:text-xs font-extrabold text-[#566582]">
                {isHiddenTeam
                  ? 'Tepat 6 pemain (bisa diisi Bot)'
                  : isUno
                  ? 'Min. 4 pemain (4–10 pemain)'
                  : isMonopoly
                  ? 'Min. 4 pemain (4–6 pemain)'
                  : isCarrom
                  ? isCarromDoubles ? 'Min. 4 pemain untuk Doubles' : `Min. 2 pemain · maks. ${room.settings.maxPlayers} untuk FFA`
                  : 'Min. 2 pemain untuk mulai'}
              </span>
            </div>

            {/* Mobile Quick Fill Bot Helper */}
            {isHost && !isGameDisabled && (isMonopoly || isUno || isHiddenTeam || isCarrom) && room.players.length < minPlayersRequired && (
              <div className="sm:hidden mb-3 p-3 rounded-2xl bg-[#FFF3E6] border-2 border-[#FFD3AC] flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-[#D46000]">
                  Butuh {minPlayersRequired - room.players.length} pemain lagi untuk mulai
                </span>
                <Button
                  tone="playful"
                  variant="orange"
                  size="sm"
                  onClick={handleFillBots}
                  icon={<Sparkles className="w-3.5 h-3.5" />}
                  className="shrink-0"
                >
                  Isi Bot
                </Button>
              </div>
            )}

            {/* Players Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 overflow-y-auto max-h-[500px] pr-1 content-start">
              {room.players.map((p) => {
                const isThisPlayerMe =
                  (myPlayer && p.id === myPlayer.id) ||
                  p.id === playerId ||
                  (socket?.id && p.socketId === socket.id);
                const isPlayerHost = p.isHost || p.id === room.hostId;
                const charId = normalizeAvatarId(p.avatar);
                const charMeta =
                  AVATAR_OPTIONS.find((a) => a.id === charId) || AVATAR_OPTIONS[0];

                return (
                  <div
                    key={p.id}
                    className={`min-w-0 flex items-center justify-between gap-2.5 sm:gap-3 p-2.5 sm:p-3 rounded-2xl border-2 transition-all min-h-[74px] ${
                      isThisPlayerMe
                        ? activeTheme.selfCardClass
                        : 'bg-[#F3F7FE] border-[#D5E3FA] hover:border-[#287BFA]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <ClimberAvatarIcon avatar={p.avatar} size={48} showBadge />
                      <div className="min-w-0 flex-1">
                        {/* Nickname + Badges */}
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-black text-xs sm:text-sm text-[#26324A] truncate">
                            {p.nickname}
                          </span>
                          {p.isBot && (
                            <span className="shrink-0 text-[9px] font-black text-[#8B35E0] bg-[#F5EDFF] border border-[#DFC4FE] px-1.5 py-0.5 rounded-full">
                              BOT
                            </span>
                          )}
                          {isThisPlayerMe && (
                            <span
                              className={`shrink-0 text-[9px] font-black px-1.5 py-0.5 rounded-full ${activeTheme.selfBadgeClass}`}
                            >
                              KAMU
                            </span>
                          )}
                          {isThisPlayerMe &&
                            room.status === 'lobby' &&
                            (isPlayerHost || !p.isReady) && (
                              <button
                                type="button"
                                onClick={openNicknameModal}
                                title="Ubah Nama"
                                className="shrink-0 p-1 rounded-lg text-[#566582] hover:text-[#287BFA] hover:bg-white transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                            )}
                        </div>

                        {/* Character Subtitle & Status */}
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span
                            className="text-[10px] font-extrabold truncate"
                            style={{ color: charMeta.color }}
                          >
                            {charMeta.name}
                          </span>
                          <span className="text-[#B6CEF5] text-[10px]">•</span>
                          {isPlayerHost ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#D46000] shrink-0">
                              <Crown className="w-3 h-3 text-[#FF8A26]" /> Host
                            </span>
                          ) : p.isBot ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#8B35E0] shrink-0">
                              <Bot className="w-3 h-3 text-[#A855F7]" /> AI Siap
                            </span>
                          ) : p.isReady ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0E8F63] shrink-0">
                              <CheckCircle2 className="w-3 h-3 text-[#20B981]" /> Siap
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#7B8AA6] shrink-0">
                              <Clock className="w-3 h-3" /> Menunggu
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
                          className="inline-flex items-center gap-1 text-[10px] font-black text-[#287BFA] hover:text-white bg-white hover:bg-[#287BFA] border-2 border-[#B6CEF5] px-2.5 py-1.5 rounded-xl cursor-pointer transition-all shadow-sm"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Ganti</span>
                        </button>
                      )}

                      {isHost && !isPlayerHost && (
                        <button
                          type="button"
                          onClick={() => (p.isBot ? handleRemoveBot(p.id) : handleKick(p.id))}
                          title={p.isBot ? 'Keluarkan Bot' : 'Keluarkan pemain'}
                          className="p-2 text-[#7B8AA6] hover:text-rose-500 rounded-xl hover:bg-white transition-colors cursor-pointer"
                        >
                          <UserX className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Empty Player Slots */}
              {Array.from({
                length: Math.max(0, room.settings.maxPlayers - room.players.length),
              }).map((_, idx) => (
                <div
                  key={`empty-${idx}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl border-2 border-dashed border-[#C7D8F4] bg-[#F4F8FF] min-h-[78px] text-[11px] font-bold text-[#7B8AA6]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-2xl border-2 border-dashed border-[#C7D8F4] bg-white flex items-center justify-center shrink-0 text-[#9BB0D1]">
                      <Users className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-extrabold text-[#566582] text-xs">
                        Kursi Kosong #{room.players.length + idx + 1}
                      </div>
                      <div className="text-[10px] text-[#7B8AA6]">
                        Menunggu pemain bergabung...
                      </div>
                    </div>
                  </div>
                  {isHost && (
                    <button
                      type="button"
                      onClick={handleAddBot}
                      className="px-2.5 py-1.5 rounded-xl bg-[#F5EDFF] hover:bg-[#A855F7] text-[#8B35E0] hover:text-white text-[10px] font-black border-2 border-[#DFC4FE] flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Bot</span>
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop Bottom Actions */}
            <div className="hidden sm:flex pt-5 mt-5 border-t-2 border-[#EAF3FF] items-center justify-between gap-4">
              <div className="text-xs font-bold text-[#566582]">
                {isHiddenTeam ? (
                  <span className="text-[#8B35E0] font-extrabold flex items-center gap-1.5">
                    🕒 Game ini berstatus Coming Soon. Silakan pilih game lain yang tersedia.
                  </span>
                ) : isPanjatPinang && room.players.length < 2 ? (
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-[#D46000] font-extrabold">
                      Panjat Pinang butuh minimal 2 pemain ({room.players.length}/
                      {room.settings.maxPlayers}).
                    </span>
                    {isHost && (
                      <Button
                        tone="playful"
                        variant="orange"
                        size="sm"
                        onClick={handleFillBots}
                        icon={<Sparkles className="w-3.5 h-3.5" />}
                      >
                        Isi Bot AI Sekarang
                      </Button>
                    )}
                  </div>
                ) : isCarrom && room.players.length < minPlayersRequired ? (
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-[#A85D1D] font-extrabold">Carrom membutuhkan minimal {minPlayersRequired} pemain ({room.players.length}/{room.settings.maxPlayers} kursi).</span>
                    {isHost && <Button tone="playful" variant="orange" size="sm" onClick={handleFillBots} icon={<Sparkles className="w-3.5 h-3.5" />}>Isi Bot AI Sekarang</Button>}
                  </div>
                ) : isMonopoly && room.players.length < 4 ? (
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-[#D46000] font-extrabold">
                      Monopoli butuh minimal 4 pemain ({room.players.length}/
                      {room.settings.maxPlayers}).
                    </span>
                    {isHost && (
                      <Button
                        tone="playful"
                        variant="orange"
                        size="sm"
                        onClick={handleFillBots}
                        icon={<Sparkles className="w-3.5 h-3.5" />}
                      >
                        Isi Bot AI Sekarang
                      </Button>
                    )}
                  </div>
                ) : isUno && room.players.length < 4 ? (
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-[#D63B6F] font-extrabold">
                      UNO Party butuh minimal 4 pemain ({room.players.length}/
                      {room.settings.maxPlayers}).
                    </span>
                    {isHost && (
                      <Button
                        tone="playful"
                        variant="pink"
                        size="sm"
                        onClick={handleFillBots}
                        icon={<Sparkles className="w-3.5 h-3.5" />}
                      >
                        Isi Bot AI Sekarang
                      </Button>
                    )}
                  </div>
                ) : isOddUnoTagTeam ? (
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-[#D63B6F] font-extrabold">
                      Mode Tag Tim butuh jumlah pemain genap (4, 6, 8, atau 10). Saat ini {room.players.length} pemain.
                    </span>
                    {isHost && room.players.length < 10 && (
                      <Button
                        tone="playful"
                        variant="pink"
                        size="sm"
                        onClick={handleAddBot}
                        icon={<Bot className="w-3.5 h-3.5" />}
                      >
                        +1 Bot Genapkan
                      </Button>
                    )}
                  </div>
                ) : !allReady ? (
                  <span className="text-[#D46000] font-extrabold">
                    Menunggu semua pemain menekan tombol Siap...
                  </span>
                ) : (
                  <span className="text-[#0E8F63] font-extrabold flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#20B981]" /> Semua siap! Host bisa langsung memulai permainan!
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {!isHost ? (
                  <div className="flex items-center gap-2">
                    {myPlayer?.isReady ? (
                      <>
                        <StatusBadge tone="green" icon={<CheckCircle2 className="w-4 h-4" />}>
                          Kamu Siap! Menunggu Host...
                        </StatusBadge>
                        <Button
                          tone="playful"
                          variant="secondary"
                          size="md"
                          onClick={handleToggleReady}
                        >
                          Batal Siap
                        </Button>
                      </>
                    ) : (
                      <Button
                        tone="playful"
                        variant="success"
                        size="lg"
                        onClick={handleToggleReady}
                        icon={<CheckCircle2 className="w-5 h-5" />}
                        className="px-6"
                      >
                        Saya Siap!
                      </Button>
                    )}
                  </div>
                ) : (
                  <Button
                    tone="playful"
                    variant="orange"
                    size="xl"
                    disabled={!canStart}
                    onClick={handleStartGame}
                    icon={<Play className="w-5 h-5 fill-white" />}
                    className={`px-8 ${canStart ? '' : 'opacity-50'}`}
                  >
                    MULAI MAIN!
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Action Bar */}
      <div className="sm:hidden fixed bottom-0 inset-x-0 bg-white/95 border-t-2 border-[#D5E3FA] p-3 pb-safe z-30 flex items-center justify-between gap-3 shadow-[0_-8px_24px_rgba(38,50,74,0.10)]">
        <div className="flex-1 min-w-0">
          <span className="text-xs font-extrabold text-[#26324A] block truncate">
            {isCarrom && room.players.length < minPlayersRequired
              ? `Carrom butuh minimal ${minPlayersRequired} pemain (${room.players.length}/${room.settings.maxPlayers} kursi)`
              : isMonopoly && room.players.length < 4
              ? `Monopoli butuh 4–6 (${room.players.length}/${room.settings.maxPlayers})`
              : isUno && room.players.length < 4
              ? `UNO butuh 4–10 (${room.players.length}/${room.settings.maxPlayers})`
              : isOddUnoTagTeam
              ? `Tag Tim butuh jumlah genap (${room.players.length} pemain)`
              : !allReady
              ? 'Menunggu semua siap...'
              : isHost
              ? 'Semua siap! Ketuk MULAI!'
              : myPlayer?.isReady
              ? 'Kamu siap! Tunggu Host...'
              : 'Tekan tombol Siap'}
          </span>
          <span className="text-[10px] text-[#D46000] font-black uppercase">
            #{room.code} • {isHost ? 'HOST' : 'PEMAIN'}
          </span>
        </div>

        {!isHost ? (
          <Button
            tone="playful"
            variant={myPlayer?.isReady ? 'secondary' : 'success'}
            size="md"
            onClick={handleToggleReady}
            icon={<CheckCircle2 className="w-4 h-4" />}
            className="shrink-0"
          >
            {myPlayer?.isReady ? 'Batal' : 'Saya Siap!'}
          </Button>
        ) : (
          <Button
            tone="playful"
            variant="orange"
            size="md"
            disabled={!canStart}
            onClick={handleStartGame}
            icon={<Play className="w-4 h-4 fill-white" />}
            className="shrink-0 px-5"
          >
            MULAI!
          </Button>
        )}
      </div>

      {/* Modal Ganti Karakter */}
      <Modal
        isOpen={isAvatarModalOpen}
        onClose={() => setIsAvatarModalOpen(false)}
        title="Pilih Karakter Anda"
        tone="playful"
      >
        <div className="flex flex-col gap-4">
          <AvatarSelector
            tone="playful"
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
                  addToast(
                    res.error || 'Karakter sudah digunakan pemain lain di room ini!',
                    'error'
                  );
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
        tone="playful"
      >
        <form onSubmit={handleSaveNickname} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-extrabold uppercase tracking-wider text-[#566582]">
              Nama Baru (2–18 karakter)
            </label>
            <input
              type="text"
              maxLength={18}
              value={nicknameInput}
              onChange={(e) => setNicknameInput(e.target.value)}
              placeholder="Masukkan nama..."
              autoFocus
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F7FE] border-2 border-[#C7D8F4] focus:border-[#287BFA] focus:bg-white focus:outline-none text-sm font-bold text-[#26324A] transition-colors"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              tone="playful"
              variant="secondary"
              size="md"
              disabled={isSavingNickname}
              onClick={() => setIsNicknameModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              tone="playful"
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
