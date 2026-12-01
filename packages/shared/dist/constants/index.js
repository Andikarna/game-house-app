"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MONOPOLY_COMMUNITY_CARDS = exports.MONOPOLY_CHANCE_CARDS = exports.MONOPOLY_BOARD_TILES = exports.MONOPOLY_GROUP_META = exports.MONOPOLY_PLAYER_COLOR_META = exports.MONOPOLY_PLAYER_LIMITS = exports.UNO_COLOR_META = exports.UNO_PLAYER_LIMITS = exports.SNAKE_LADDER_SNAKES = exports.SNAKE_LADDER_LADDERS = exports.MAIN_CARDS_DECK = exports.HIDDEN_TEAM_PHASE_TIMERS = exports.HIDDEN_TEAM_ROLES_INFO = exports.HIDDEN_TEAM_CONFIG = exports.IMPOSTOR_PLAYER_LIMITS = exports.IMPOSTOR_PHASE_TIMERS = exports.IMPOSTOR_CAMOUFLAGE_THEMES = exports.IMPOSTOR_CATEGORIES = exports.EMOTE_LIST = exports.EMOTE_CATEGORIES = exports.PHYSICS_CONFIG = exports.SKILL_DEFINITIONS = exports.AVATAR_OPTIONS = exports.PRIMARY_AVATARS = exports.DEFAULT_GAME_DURATION = exports.CLIENT_INPUT_RATE = exports.SERVER_TICK_RATE = exports.GAME_AVAILABILITY = void 0;
exports.normalizeAvatarId = normalizeAvatarId;
exports.GAME_AVAILABILITY = {
    'panjat-pinang': {
        status: 'maintenance',
        label: 'Maintenance',
        reason: 'Game Panjat Pinang sedang dalam pemeliharaan (Maintenance).',
    },
    'ludo': {
        status: 'playable',
        label: 'Siap Dimainkan',
    },
    'snake-ladder': {
        status: 'playable',
        label: 'Siap Dimainkan',
    },
    'uno': {
        status: 'playable',
        label: 'Siap Dimainkan',
    },
    'monopoli': {
        status: 'playable',
        label: 'Siap Dimainkan',
    },
    'impostor-desa': {
        status: 'coming-soon',
        label: 'Coming Soon',
        reason: "Game I'amPostor belum tersedia (Coming Soon).",
    },
    'hidden-team': {
        status: 'coming-soon',
        label: 'Coming Soon',
        reason: 'Game Hidden Team: Secret Role belum tersedia (Coming Soon).',
    },
    'obstacle-race': {
        status: 'coming-soon',
        label: 'Coming Soon',
        reason: 'Game Obstacle Race belum tersedia (Coming Soon).',
    },
    'card-battle': {
        status: 'coming-soon',
        label: 'Coming Soon',
        reason: 'Game Card Battle Party belum tersedia (Coming Soon).',
    },
    'mini-battle-arena': {
        status: 'coming-soon',
        label: 'Coming Soon',
        reason: 'Game Mini Battle Arena belum tersedia (Coming Soon).',
    },
};
exports.SERVER_TICK_RATE = 20; // 20 ticks per second (50ms interval)
exports.CLIENT_INPUT_RATE = 20; // client sends input every 50ms
exports.DEFAULT_GAME_DURATION = {
    'classic-race': 180, // 3 minutes
    'survival-climb': 120, // 2 minutes
    'skill-battle': 150, // 2.5 minutes
    'classic': 600, // 10 minutes
    'quick': 300, // 5 minutes
    'snake-classic': 600, // 10 minutes
    'snake-quick': 300, // 5 minutes
    'snake-hard': 600, // 10 minutes (Hard Mode)
    'uno-classic': 480, // 8 minutes
    'uno-stack': 420, // 7 minutes
    'uno-chaos': 420, // 7 minutes
    'monopoli-klasik': 1800, // 30 minutes
    'monopoli-cepat': 900, // 15 minutes
    'impostor-classic': 240, // 4 minutes
    'hidden-team-standard': 600, // 10 minutes
    'hidden-team-4r': 480, // 8 minutes
    'hidden-team-5r': 600, // 10 minutes
    'hidden-team-6r': 720, // 12 minutes
};
exports.PRIMARY_AVATARS = [
    'budi',
    'ujang',
    'rara',
    'koko',
    'jaya',
    'bayu',
    'siti',
    'jago',
    'luna',
    'bima',
    'nala',
    'rama',
];
function normalizeAvatarId(avatar) {
    if (!avatar)
        return 'budi';
    const key = avatar.toLowerCase();
    if (key === 'climber-red')
        return 'budi';
    if (key === 'climber-blue' || key === 'rina')
        return 'rara';
    if (key === 'climber-green' || key === 'andi')
        return 'koko';
    if (key === 'climber-yellow')
        return 'ujang';
    if (key === 'climber-purple')
        return 'siti';
    if (key === 'climber-orange')
        return 'jaya';
    if (key === 'joko')
        return 'jago';
    if (exports.PRIMARY_AVATARS.includes(key)) {
        return key;
    }
    return 'budi';
}
exports.AVATAR_OPTIONS = [
    {
        id: 'budi',
        name: 'Budi',
        subtitle: 'Semangat Merah Putih',
        color: '#EF4444',
        badge: '🇮🇩',
        tagline: 'Kaos putih & ikat kepala merah putih legendaris',
        spriteBase: '/assets/characters/budi',
    },
    {
        id: 'ujang',
        name: 'Ujang',
        subtitle: 'Jawara Madura',
        color: '#DC2626',
        badge: '🥊',
        tagline: 'Kaos loreng merah-putih & sarung tangan cengkeram',
        spriteBase: '/assets/characters/ujang',
    },
    {
        id: 'rara',
        name: 'Rara',
        subtitle: 'Gadis Visor Sporty',
        color: '#06B6D4',
        badge: '⚡',
        tagline: 'Kuncir kuda dinamis & visor sporty cyan',
        spriteBase: '/assets/characters/rara',
    },
    {
        id: 'koko',
        name: 'Koko',
        subtitle: 'Si Ceria Baju Hijau',
        color: '#10B981',
        badge: '🌿',
        tagline: 'Baju motif hijau tropis & topi visor oranye',
        spriteBase: '/assets/characters/koko',
    },
    {
        id: 'jaya',
        name: 'Jaya',
        subtitle: 'Rompi Oranye Energik',
        color: '#F97316',
        badge: '🔥',
        tagline: 'Rambut spike & rompi oranye penuh tenaga',
        spriteBase: '/assets/characters/jaya',
    },
    {
        id: 'bayu',
        name: 'Bayu',
        subtitle: 'Atlet Kilat Lincah',
        color: '#EA580C',
        badge: '🌪️',
        tagline: 'Refleks cepat & gaya pemanjat akrobatik',
        spriteBase: '/assets/characters/bayu',
    },
    {
        id: 'siti',
        name: 'Siti',
        subtitle: 'Caping Bambu & Cyber Neko',
        color: '#8B5CF6',
        badge: '🎧',
        tagline: 'Topi caping bambu & gamer headset telinga kucing',
        spriteBase: '/assets/characters/siti',
    },
    {
        id: 'jago',
        name: 'Jago',
        subtitle: 'Sang Legenda Sabuk Emas',
        color: '#F59E0B',
        badge: '👑',
        tagline: 'Jubah merah, kacamata hitam & sabuk emas juara',
        spriteBase: '/assets/characters/jago',
    },
    {
        id: 'luna',
        name: 'Luna',
        subtitle: 'Neon Card Mystic',
        color: '#A855F7',
        badge: '🔮',
        tagline: 'Pesulap kartu neon dengan topi bintang & aura magis ungu',
        spriteBase: '/assets/characters/luna',
    },
    {
        id: 'bima',
        name: 'Bima',
        subtitle: 'Cyber Batik Ace',
        color: '#10B981',
        badge: '🃏',
        tagline: 'Jaket batik futuristik zamrud & visor neon super tajam',
        spriteBase: '/assets/characters/bima',
    },
    {
        id: 'nala',
        name: 'Nala',
        subtitle: 'Star Pop DJ',
        color: '#EC4899',
        badge: '🌟',
        tagline: 'Kacamata bintang rose-gold & hoodie pop penuh irama pesta',
        spriteBase: '/assets/characters/nala',
    },
    {
        id: 'rama',
        name: 'Rama',
        subtitle: 'Royal Card King',
        color: '#3B82F6',
        badge: '♠️',
        tagline: 'Pangeran meja kartu berjaket safir dengan syal merah menyala',
        spriteBase: '/assets/characters/rama',
    },
    // Backward compatibility aliases for existing games/data
    {
        id: 'climber-red',
        name: 'Budi (Red)',
        subtitle: 'Semangat Merah Putih',
        color: '#EF4444',
        badge: '🇮🇩',
        tagline: 'Kaos putih & ikat kepala merah putih',
        spriteBase: '/assets/characters/budi',
    },
    {
        id: 'climber-blue',
        name: 'Rara (Blue)',
        subtitle: 'Gadis Visor Sporty',
        color: '#06B6D4',
        badge: '⚡',
        tagline: 'Kuncir kuda & visor sporty cyan',
        spriteBase: '/assets/characters/rara',
    },
    {
        id: 'climber-green',
        name: 'Koko (Green)',
        subtitle: 'Si Ceria Baju Hijau',
        color: '#10B981',
        badge: '🌿',
        tagline: 'Baju hijau tropis & topi visor',
        spriteBase: '/assets/characters/koko',
    },
    {
        id: 'climber-yellow',
        name: 'Ujang (Yellow)',
        subtitle: 'Jawara Madura',
        color: '#DC2626',
        badge: '🥊',
        tagline: 'Kaos loreng merah-putih',
        spriteBase: '/assets/characters/ujang',
    },
    {
        id: 'climber-purple',
        name: 'Siti (Purple)',
        subtitle: 'Caping & Cyber Neko',
        color: '#8B5CF6',
        badge: '🎧',
        tagline: 'Caping bambu & cyber neko headset',
        spriteBase: '/assets/characters/siti',
    },
    {
        id: 'climber-orange',
        name: 'Jaya (Orange)',
        subtitle: 'Rompi Oranye Energik',
        color: '#F97316',
        badge: '🔥',
        tagline: 'Rompi oranye penuh tenaga',
        spriteBase: '/assets/characters/jaya',
    },
];
exports.SKILL_DEFINITIONS = {
    iron_grip: {
        type: 'iron_grip',
        name: 'Iron Grip',
        description: 'Immunity to slipping and boosts grip strength by 50% for 5s.',
        cooldownSeconds: 15,
        durationSeconds: 5,
        icon: 'Shield',
        keybind: 'Q'
    },
    super_climb: {
        type: 'super_climb',
        name: 'Super Climb',
        description: 'Doubles climbing speed for 4s, but consumes 1.5x stamina.',
        cooldownSeconds: 20,
        durationSeconds: 4,
        icon: 'Zap',
        keybind: 'E'
    },
    recovery: {
        type: 'recovery',
        name: 'Quick Recovery',
        description: 'Instantly restores +30 Stamina and cleanses stun / daze.',
        cooldownSeconds: 25,
        durationSeconds: 0,
        icon: 'RefreshCw',
        keybind: 'Space'
    },
    banana_trap: {
        type: 'banana_trap',
        name: 'Banana Trap',
        description: 'Drops a slippery peel behind you. Opponents touching it slip down 10%.',
        cooldownSeconds: 25,
        durationSeconds: 15, // Trap stays on pole for 15s
        icon: 'AlertTriangle',
        keybind: 'Q'
    },
    wind_boost: {
        type: 'wind_boost',
        name: 'Wind Boost',
        description: 'A sudden tropical updraft pushes you up +12% height immediately.',
        cooldownSeconds: 30,
        durationSeconds: 1,
        icon: 'Wind',
        keybind: 'E'
    },
    legendary_climber: {
        type: 'legendary_climber',
        name: 'Legendary Climber',
        description: 'Ultimate power: Maximum grip, perfect balance, and +80% climb speed for 6s.',
        cooldownSeconds: 40,
        durationSeconds: 6,
        energyCost: 100,
        isUltimate: true,
        icon: 'Crown',
        keybind: 'R'
    }
};
exports.PHYSICS_CONFIG = {
    baseClimbSpeed: 4.5, // % height per second at full stamina
    baseDescendSpeed: 8.0, // % height per second
    staminaDepletionClimb: 7.0, // stamina units per second while climbing
    staminaRegenIdle: 6.0, // stamina units per second while staying still
    balanceDriftBase: 12.0, // balance shifts left or right naturally
    balanceRecoverySpeed: 45.0, // balance adjustment speed with keys
    slipThreshold: 75.0, // balance > 75 or < -75 causes slipping
    slipDropDistance: 12.0, // % height dropped on slip
    stunDuration: 1.8, // seconds stunned after a slip
    energyGainRate: 3.5, // ultimate energy points per second of climbing
};
// =========================================================================
// IN-GAME EMOTES CONFIGURATION (24 EMOTES)
// =========================================================================
exports.EMOTE_CATEGORIES = [
    { id: 'all', label: 'Semua', badge: '✨' },
    { id: 'reaction', label: 'Reaksi', badge: '😂' },
    { id: 'taunt', label: 'Taunt', badge: '🔥' },
    { id: 'gameplay', label: 'Taktik', badge: '⚡' },
    { id: 'festival', label: 'Festival', badge: '🎉' },
];
exports.EMOTE_LIST = [
    // Row 1 - Budi, Ujang, Rara
    { id: 'ggwp', label: 'GGWP!', category: 'reaction', character: 'Budi', image: '/assets/emotes/ggwp.png', description: 'Budi jempol api sportivitas!' },
    { id: 'aaghh', label: 'AAGHH!!', category: 'reaction', character: 'Budi', image: '/assets/emotes/aaghh.png', description: 'Budi panik histeris kaget!' },
    { id: 'hahaha', label: 'HAHAHA!', category: 'taunt', character: 'Ujang', image: '/assets/emotes/hahaha.png', description: 'Ujang tertawa puas mengejek lawan!' },
    { id: 'ez', label: 'EZ!', category: 'taunt', character: 'Ujang', image: '/assets/emotes/ez.png', description: 'Ujang pamer otot terlalu gampang!' },
    { id: 'cepat', label: 'CEPAT!!', category: 'gameplay', character: 'Rara', image: '/assets/emotes/cepat.png', description: 'Rara visor berpetir memacu tempo!' },
    { id: 'otw', label: 'OTW!', category: 'gameplay', character: 'Rara', image: '/assets/emotes/otw.png', description: 'Rara meluncur gaspol menuju puncak!' },
    // Row 2 - Koko, Jaya, Siti Caping
    { id: 'santuy', label: 'SANTUY~', category: 'reaction', character: 'Koko', image: '/assets/emotes/santuy.png', description: 'Koko nyantai minum kelapa muda!' },
    { id: 'capekk', label: 'CAPEKK..', category: 'reaction', character: 'Koko', image: '/assets/emotes/capekk.png', description: 'Koko lemas kehabisan stamina!' },
    { id: 'trap', label: 'TRAP!', category: 'gameplay', character: 'Jaya', image: '/assets/emotes/trap.png', description: 'Jaya pasang jebakan pisang licin!' },
    { id: 'sorry', label: 'SORRY!', category: 'reaction', character: 'Jaya', image: '/assets/emotes/sorry.png', description: 'Jaya garuk kepala minta maaf!' },
    { id: 'puyeng', label: 'PUYENG!', category: 'reaction', character: 'Siti', image: '/assets/emotes/puyeng.png', description: 'Siti caping pusing berputar bintang!' },
    { id: 'wush', label: 'WUSH!!', category: 'gameplay', character: 'Siti', image: '/assets/emotes/wush.png', description: 'Siti caping menerobos angin kencang!' },
    // Row 3 - Siti Gamer, Jago, Pole, Ghost
    { id: 'wow', label: 'WOW!', category: 'reaction', character: 'Siti', image: '/assets/emotes/wow.png', description: 'Siti gamer mata bintang terpukau!' },
    { id: 'ampun', label: 'AMPUN!', category: 'reaction', character: 'Siti', image: '/assets/emotes/ampun.png', description: 'Siti gamer menangis mohon ampun!' },
    { id: 'jagoan', label: 'JAGOAN!', category: 'taunt', character: 'Jago', image: '/assets/emotes/jagoan.png', description: 'Jago bermahkota raja pemanjat!' },
    { id: 'licin', label: 'LICIN!', category: 'gameplay', character: 'Jago', image: '/assets/emotes/licin.png', description: 'Jago belepotan oli licin!' },
    { id: 'merosot', label: 'MEROSOT!', category: 'gameplay', image: '/assets/emotes/merosot.png', description: 'Tiang oli licin anjlok ke bawah!' },
    { id: 'rip', label: 'RIP', category: 'taunt', image: '/assets/emotes/rip.png', description: 'Hantu melayang gugur di arena!' },
    // Row 4 - Festival & Item Props
    { id: 'awas', label: 'AWAS!', category: 'gameplay', image: '/assets/emotes/awas.png', description: 'Awas ada kulit pisang jebakan!' },
    { id: 'merdeka', label: 'MERDEKA!', category: 'festival', image: '/assets/emotes/merdeka.png', description: 'Bendera Merah Putih berkibar meriah!' },
    { id: 'juara', label: 'JUARA!', category: 'festival', image: '/assets/emotes/juara.png', description: 'Piala emas sang juara turnamen!' },
    { id: 'dakap', label: 'DAKAP!', category: 'festival', image: '/assets/emotes/dakap.png', description: 'Sepeda impian hadiah panjat pinang!' },
    { id: 'tanya', label: '?!', category: 'reaction', image: '/assets/emotes/tanya.png', description: 'Kaget tanda tanya dan tanda seru!' },
    { id: 'pelicin', label: 'PELICIN!', category: 'gameplay', image: '/assets/emotes/pelicin.png', description: 'Oli pelicin tumpah di tiang pinang!' },
];
exports.IMPOSTOR_CATEGORIES = {
    'pertanian': {
        id: 'pertanian',
        name: 'Pertanian',
        icon: '🌾',
        badge: 'Sawah & Tani',
        description: 'Sawah, alat tani, dan hasil panen pedesaan',
        words: [
            'Sawah', 'Padi', 'Cangkul', 'Traktor', 'Pupuk', 'Panen', 'Jagung', 'Ladang', 'Petani', 'Kerbau',
            'Caping', 'Irigasi', 'Terasering', 'Lumbung', 'Pematang', 'Jerami', 'Orang-orangan sawah', 'Arit', 'Biji padi', 'Garpu tanah',
            'Singkong', 'Ubi jalar', 'Kedelai', 'Kacang tanah', 'Bawang merah', 'Cabai rawit', 'Tembakau', 'Tebu', 'Semangka', 'Mentimun',
            'Musim tanam', 'Bajak singkal', 'Saluran air', 'Hama tikus', 'Pondok sawah',
        ],
    },
    'hewan': {
        id: 'hewan',
        name: 'Hewan Ternak',
        icon: '🐄',
        badge: 'Ternak & Satwa',
        description: 'Hewan peliharaan dan ternak di pedesaan',
        words: [
            'Ayam', 'Bebek', 'Kambing', 'Sapi', 'Kerbau', 'Kelinci', 'Kucing', 'Burung', 'Angsa', 'Kuda',
            'Entog', 'Kalkun', 'Merpati', 'Burung perkutut', 'Ikan lele', 'Ikan nila', 'Ikan mas', 'Belut', 'Kambing etawa', 'Ayam jago',
            'Anjing kampung', 'Bunglon', 'Katak sawah', 'Capung', 'Jangkrik', 'Kunang-kunang', 'Kupu-kupu', 'Tupai', 'Musang', 'Kelelawar',
            'Burung hantu', 'Belalang', 'Semut rangrang', 'Cacing tanah', 'Bebek manila',
        ],
    },
    'pasar-desa': {
        id: 'pasar-desa',
        name: 'Pasar Desa',
        icon: '🏪',
        badge: 'Pasar & Niaga',
        description: 'Komoditas, warung, dan bahan di pasar tradisional',
        words: [
            'Warung', 'Bakso', 'Sayur', 'Cabai', 'Beras', 'Tempe', 'Tahu', 'Kelapa', 'Pisang', 'Singkong',
            'Timbangan bebek', 'Kantung kresek', 'Keranjang anyaman', 'Uang koin', 'Ikan asin', 'Garam kasar', 'Minyak goreng', 'Gula merah', 'Bawang putih', 'Bumbu dapur',
            'Kangkung', 'Bayam', 'Terong', 'Tomat', 'Kacang panjang', 'Labu siam', 'Tauge', 'Krupuk kaleng', 'Es lilin', 'Jajanan pasar',
            'Los pasar', 'Kios kelontong', 'Penjual jamu', 'Kupon undian', 'Becak pasar',
        ],
    },
    'kehidupan-desa': {
        id: 'kehidupan-desa',
        name: 'Kehidupan Desa',
        icon: '🏡',
        badge: 'Warga & Lingkungan',
        description: 'Tempat berkumpul, fasilitas desa, dan alam sekitar',
        words: [
            'Pos ronda', 'Balai desa', 'Sumur', 'Kebun', 'Mushola', 'Sepeda ontel', 'Sungai', 'Jembatan bambu', 'Lapangan desa', 'Gardu listrik',
            'Rumah panggung', 'Lumbung desa', 'Pancuran air', 'Empang ikan', 'Gapura desa', 'Jalan setapak', 'Kandang ternak', 'Dapur pawon', 'Pagar bambu', 'Bale-bale',
            'Kentongan', 'Ronda malam', 'Kerja bakti', 'Pengajian', 'Arisan warga', 'Kenduri', 'Kopdes', 'Rembuk warga', 'Gotong royong', 'Pondok pesantren',
            'Kran umum', 'Kuburan desa', 'Beringin tua', 'Sungai berbatu', 'Warung kopi',
        ],
    },
    'makanan': {
        id: 'makanan',
        name: 'Makanan Khas',
        icon: '🍲',
        badge: 'Kuliner Desa',
        description: 'Kuliner tradisional khas desa yang lezat',
        words: [
            'Rendang', 'Pecel', 'Gudeg', 'Soto', 'Rawon', 'Nasi uduk', 'Gorengan', 'Klepon', 'Getuk', 'Serabi',
            'Nasi liwet', 'Lontong sayur', 'Tahu tempe bacem', 'Sayur lodeh', 'Sayur asem', 'Sambal terasi', 'Ikan bakar', 'Ayam kremes', 'Pepes tahu', 'Urap sayur',
            'Kue cucur', 'Lumpia', 'Lemper', 'Onde-onde', 'Nagasari', 'Tiwul', 'Cenil', 'Ketan serundeng', 'Bakwan jagung', 'Rempeyek',
            'Es dawet', 'Wedang jahe', 'Bajigur', 'Kolak pisang', 'Bubur sumsum',
        ],
    },
    'perkakas-alat': {
        id: 'perkakas-alat',
        name: 'Perkakas & Alat',
        icon: '🔨',
        badge: 'Alat & Perkakas',
        description: 'Peralatan tukang kayu, tani, dan dapur tradisional',
        words: [
            'Cangkul', 'Arit', 'Golok', 'Palu', 'Gergaji kayu', 'Pahat', 'Parutan kelapa', 'Cobek batu', 'Ulekan', 'Tampah beras',
            'Kukusan bambu', 'Centong nasi', 'Dandang nasi', 'Kuali tanah', 'Kendi air', 'Teko seng', 'Cangkir blirik', 'Senter ronda', 'Lampu petromak', 'Lilin malam',
            'Tali tambang', 'Paku payung', 'Meteran gulung', 'Tang jepit', 'Obeng min', 'Kapak kayu', 'Sekop pasir', 'Ayakan pasir', 'Batu asahan', 'Pancing ikan',
            'Jaring jala', 'Bubu bambu', 'Alu penumbuk', 'Lesung batu', 'Sapu lidi',
        ],
    },
    'alam-geografi': {
        id: 'alam-geografi',
        name: 'Alam Pedesaan',
        icon: '🏞️',
        badge: 'Bentang Alam',
        description: 'Sungai, perbukitan, hutan, dan bentang alam pedesaan',
        words: [
            'Sungai', 'Bukit', 'Gunung', 'Lembah', 'Hutan pinus', 'Mata air', 'Air terjun', 'Danau kecil', 'Rawa-rawa', 'Gua batu',
            'Pematang sawah', 'Kebun teh', 'Hutan bambu', 'Jurang', 'Batu kali', 'Pasir kali', 'Muara sungai', 'Padang rumput', 'Lereng gunung', 'Puncak bukit',
            'Kabut pagi', 'Hujan gerimis', 'Pelangi sore', 'Angin sepoi', 'Embun pagi', 'Matahari terbit', 'Senja jingga', 'Tanah merah', 'Bebatuan cadas', 'Semak belukar',
            'Pohon beringin', 'Pohon randu', 'Rumpun bambu', 'Hulu sungai', 'Tebing curam',
        ],
    },
    'permainan-tradisional': {
        id: 'permainan-tradisional',
        name: 'Permainan Tradisional',
        icon: '🪁',
        badge: 'Dolanan Rakyat',
        description: 'Dolanan tradisional anak desa tempo dulu',
        words: [
            'Layangan', 'Gasing', 'Kelereng', 'Egrang', 'Congklak', 'Bakiak', 'Petak umpet', 'Gobak sodor', 'Lompat tali', 'Bentengan',
            'Bekel', 'Engklek', 'Ular naga', 'Mobil bambu', 'Pletokan bambu', 'Ketapel', 'Gundu', 'Balap karung', 'Tarik tambang', 'Panjat pinang',
            'Lari kelereng', 'Gatrik', 'Pocong-pocongan', 'Kite gelasan', 'Bedil bambu', 'Kapal otok-otok', 'Panggal kayu', 'Tepuk kartu', 'Hompimpa', 'Suten jari',
            'Sepak tekong', 'Cublak suweng', 'Gundukan pasir', 'Kuda-kudaan kayu', 'Adu cupang',
        ],
    },
    'kesenian-budaya': {
        id: 'kesenian-budaya',
        name: 'Kesenian & Budaya',
        icon: '🎭',
        badge: 'Seni & Tradisi',
        description: 'Kesenian daerah, alat musik, dan upacara adat desa',
        words: [
            'Gamelan', 'Wayang kulit', 'Kendang', 'Suling bambu', 'Angklung', 'Reog', 'Kuda lumping', 'Tari piring', 'Tari jaipong', 'Batik tulis',
            'Gong perunggu', 'Saron gamelan', 'Calung bambu', 'Rebana', 'Gambus', 'Bedug mushola', 'Topeng kayu', 'Keris pusaka', 'Blangkon', 'Sarung tenun',
            'Kebaya encim', 'Udeng bali', 'Janur kuning', 'Tumpeng selamatan', 'Sesajen bunga', 'Bersih desa', 'Pentas ketoprak', 'Lakon wayang', 'Dalang wayang', 'Sindhen tari',
            'Nyinden lagu', 'Kirab budaya', 'Sedekah bumi', 'Parade obor', 'Festival rakyat',
        ],
    },
    'transportasi-desa': {
        id: 'transportasi-desa',
        name: 'Transportasi Desa',
        icon: '🚲',
        badge: 'Mobilitas Desa',
        description: 'Kendaraan tradisional dan sarana transportasi pedesaan',
        words: [
            'Sepeda ontel', 'Becak', 'Delman', 'Andong', 'Gerobak dorong', 'Gerobak sapi', 'Perahu getek', 'Rakit bambu', 'Perahu dayung', 'Cidomo',
            'Sepeda motor bebek', 'Odong-odong', 'Pick up sayur', 'Truk gabah', 'Angkot desa', 'Dokar kuda', 'Kereta kelinci', 'Perahu sampan', 'Bemo roda tiga', 'Kaisar roda tiga',
            'Kereta mini', 'Sepeda jengki', 'Becak motor', 'Kuda beban', 'Sepeda mini keranjang', 'Perahu tambang', 'Pedati sapi', 'Truk pasir kali', 'Gerobak bakso', 'Gerobak cilok',
            'Sepeda kumbang', 'Truk pupuk', 'Motor trail kebun', 'Ojek pangkalan', 'Stasiun desa kecil',
        ],
    },
};
exports.IMPOSTOR_CAMOUFLAGE_THEMES = {
    'pertanian': ['Luar ruangan', 'Tanah subur', 'Musim & Cuaca', 'Alat kerja', 'Hasil bumi', 'Dikelola petani'],
    'hewan': ['Makhluk hidup', 'Peliharaan/Ternak', 'Suara khas', 'Kandang/Alam', 'Bulu/Kulit', 'Pedesaan'],
    'pasar-desa': ['Jual beli', 'Bahan masakan', 'Kios & Warung', 'Segar/Kering', 'Murah meriah', 'Kebutuhan warga'],
    'kehidupan-desa': ['Fasilitas warga', 'Tempat kumpul', 'Rutinitas desa', 'Gotong royong', 'Suasana tenang', 'Bangunan desa'],
    'makanan': ['Bumbu rempah', 'Cita rasa khas', 'Dimasak hangat', 'Kenyang nikmat', 'Kue tradisional', 'Lauk pauk'],
    'perkakas-alat': ['Alat pertukangan', 'Bahan besi/kayu', 'Benda berguna', 'Dapur & Rumah', 'Butuh keterampilan', 'Alat manual'],
    'alam-geografi': ['Bentang alam', 'Air & Bebatuan', 'Hutan & Bukit', 'Pemandangan asri', 'Udara pedesaan', 'Unsur alam'],
    'permainan-tradisional': ['Dolanan anak', 'Dimainkan di luar', 'Gerak & Taktik', 'Alat sederhana', 'Kebersamaan sore', 'Gelak tawa'],
    'kesenian-budaya': ['Warisan leluhur', 'Alat musik & Tari', 'Pentas hajatan', 'Suara merdu', 'Pakaian adat', 'Kesenian rakyat'],
    'transportasi-desa': ['Alat transportasi', 'Roda & Tenaga', 'Jalan pedesaan', 'Mengangkut muatan', 'Perjalanan santai', 'Tanpa polusi'],
};
exports.IMPOSTOR_PHASE_TIMERS = {
    roleReveal: 12, // 12 seconds
    clueTurn: 90, // 1 menit 30 detik (90 seconds)
    discussion: 120, // 2 menit (120 seconds) discussion
    voting: 25, // 25 seconds secret voting
    revote: 20, // 20 seconds revote if tied
    impostorGuess: 30, // 30 seconds for impostor to guess word
    result: 30,
};
exports.IMPOSTOR_PLAYER_LIMITS = {
    minPlayers: 4,
    maxPlayers: 6,
};
// ==========================================
// HIDDEN TEAM: SECRET ROLE CONSTANTS
// ==========================================
exports.HIDDEN_TEAM_CONFIG = {
    playerCount: 6,
    minPlayers: 6,
    maxPlayers: 6,
    defaultRounds: 5,
    allowedRounds: [4, 5, 6],
    defaultRole2VoteProbability: 0.5,
    defaultRole3BonusWeight: 1,
    voteCardsPerRound: 3,
    defaultTeamDistribution: {
        RED: 2,
        BLUE: 2,
        NEUTRAL: 2,
    },
};
exports.HIDDEN_TEAM_ROLES_INFO = {
    ROLE_1_SWAPPER: {
        id: 'ROLE_1_SWAPPER',
        number: 1,
        name: 'Role Ability Swapper',
        tagline: 'Sang Penukar Peran Rahasia',
        description: 'Tukar ability peran antara dua pemain secara rahasia. Urutan slot giliran pemain tidak akan berubah.',
        badge: '🔄 Swap Role',
        icon: 'Shuffle',
        color: '#8B5CF6',
    },
    ROLE_2_ROLLER: {
        id: 'ROLE_2_ROLLER',
        number: 2,
        name: 'Voting Eligibility Roller',
        tagline: 'Penentu Hak Suara Ronde',
        description: 'Server mengundi status voting pemilik di ronde ini (50% BISA VOTE / 50% TIDAK BISA VOTE). Hasilnya rahasia.',
        badge: '🎲 Eligibility',
        icon: 'Dice6',
        color: '#10B981',
    },
    ROLE_3_MULTIPLIER: {
        id: 'ROLE_3_MULTIPLIER',
        number: 3,
        name: 'Vote Multiplier',
        tagline: 'Pengganda Bobot Suara',
        description: 'Pilih satu pemain target untuk memberikan bonus +1 suara per kartu yang dikirimkannya pada ronde ini.',
        badge: '✨ Multiplier',
        icon: 'Sparkles',
        color: '#F59E0B',
    },
    ROLE_4_INSPECTOR: {
        id: 'ROLE_4_INSPECTOR',
        number: 4,
        name: 'Vote Inspector',
        tagline: 'Inspektur Kotak Suara',
        description: 'Setelah pengumpulan suara, server memilih acak 1 kartu yang diserahkan. Pemilik dapat memilih KEEP atau DISCARD kartu tersebut.',
        badge: '👁️ Inspector',
        icon: 'Eye',
        color: '#EC4899',
    },
    ROLE_5_SELECTOR: {
        id: 'ROLE_5_SELECTOR',
        number: 5,
        name: 'Main Card Selector',
        tagline: 'Pemilih Kartu Takdir',
        description: 'Pilih salah satu dari 2 Kartu Utama sebelum ronde dimulai. Team Flag kartu yang terpilih dirahasiakan hingga akhir ronde.',
        badge: '👑 Selector',
        icon: 'Crown',
        color: '#3B82F6',
    },
    ROLE_6_CARD_SWAPPER: {
        id: 'ROLE_6_CARD_SWAPPER',
        number: 6,
        name: 'Full Vote Card Swapper',
        tagline: 'Penukar Tangan Kartu',
        description: 'Tukar seluruh set 3 kartu vote antara dua pemain sebelum voting diserahkan secara atomik dan rahasia.',
        badge: '🎴 Card Swap',
        icon: 'Repeat',
        color: '#EF4444',
    },
};
exports.HIDDEN_TEAM_PHASE_TIMERS = {
    mainCardSelection: 25, // 25 seconds for Role 5 to pick
    actionPhaseSlot: 22, // 22 seconds per fixed slot
    votingSubmission: 25, // 25 seconds to submit 3 vote cards
    voteManipulation: 22, // 22 seconds for Role 4 inspection
    roundResolution: 12, // 12 seconds to review round votes & winner
    matchFinished: 60, // 60 seconds on final podium & role reveal
};
exports.MAIN_CARDS_DECK = [
    // RED TEAM FLAG CARDS
    {
        id: 'mc_red_01',
        title: 'Operasi Perbatasan Bara',
        scenario: 'Dewan militer menggelar ekspedisi rahasia ke zona terlarang.',
        teamFlag: 'RED',
        description: 'Jika faksi Merah memenangkan suara dominan, pos komando terdepan berhasil dikuasai.',
        illustration: '⚔️',
        roundObjective: 'Menangkan suara faksi RED melebihi Blue dan Neutral.',
    },
    {
        id: 'mc_red_02',
        title: 'Dekrit Darurat Fajar',
        scenario: 'Kekaisaran menetapkan mobilisasi armada utama demi stabilitas benua.',
        teamFlag: 'RED',
        description: 'Dukungan penuh kepada panji Merah akan mengamankan supremasi takhta.',
        illustration: '🔥',
        roundObjective: 'Menangkan suara faksi RED melebihi Blue dan Neutral.',
    },
    {
        id: 'mc_red_03',
        title: 'Peleburan Inti Mahkota',
        scenario: 'Sebuah artefak purba berelemen magma ditemukan di kawah suci.',
        teamFlag: 'RED',
        description: 'Hanya faksi Merah yang mampu mengendalikan energi tak terkendali ini.',
        illustration: '🌋',
        roundObjective: 'Menangkan suara faksi RED melebihi Blue dan Neutral.',
    },
    {
        id: 'mc_red_04',
        title: 'Pakta Benteng Merah',
        scenario: 'Persekutuan serikat besi menyerukan sumpah setia di bawah bendera merah.',
        teamFlag: 'RED',
        description: 'Kemenangan faksi Merah akan memperkokoh pertahanan kota dari invasi.',
        illustration: '🛡️',
        roundObjective: 'Menangkan suara faksi RED melebihi Blue dan Neutral.',
    },
    {
        id: 'mc_red_05',
        title: 'Serangan Sayap Senja',
        scenario: 'Serangan mendadak diluncurkan ke markas logistik musuh.',
        teamFlag: 'RED',
        description: 'Panji merah berkibar tinggi jika misi taktis ini disahkan oleh suara dewan.',
        illustration: '🦅',
        roundObjective: 'Menangkan suara faksi RED melebihi Blue dan Neutral.',
    },
    // BLUE TEAM FLAG CARDS
    {
        id: 'mc_blue_01',
        title: 'Perjanjian Samudera Dingin',
        scenario: 'Armada navigasi Biru merintis jalur maritim lintas samudra terdalam.',
        teamFlag: 'BLUE',
        description: 'Dominasi faksi Biru memastikan hegemoni perdagangan laut dan intelijen.',
        illustration: '🌊',
        roundObjective: 'Menangkan suara faksi BLUE melebihi Red dan Neutral.',
    },
    {
        id: 'mc_blue_02',
        title: 'Protokol Kristal Azure',
        scenario: 'Reaktor energi magis langit memerlukan kalibrasi dari para cendekiawan.',
        teamFlag: 'BLUE',
        description: 'Pemberian mandat ke faksi Biru menyalakan perisai kristal pelindung ibukota.',
        illustration: '💎',
        roundObjective: 'Menangkan suara faksi BLUE melebihi Red dan Neutral.',
    },
    {
        id: 'mc_blue_03',
        title: 'Konvensi Intelijen Kubah',
        scenario: 'Jaringan spionase bayangan mengumpulkan bukti konspirasi rahasia dewan.',
        teamFlag: 'BLUE',
        description: 'Jika faksi Biru memegang mayoritas mutlak, seluruh arsip gelap dibuka.',
        illustration: '🗝️',
        roundObjective: 'Menangkan suara faksi BLUE melebihi Red dan Neutral.',
    },
    {
        id: 'mc_blue_04',
        title: 'Misi Observatorium Langit',
        scenario: 'Bintang komet melintas di atas puncak menara astronomi kekaisaran.',
        teamFlag: 'BLUE',
        description: 'Para peramal faksi Biru menguraikan nubuat kemenangan bila disokong suara terbanyak.',
        illustration: '🔭',
        roundObjective: 'Menangkan suara faksi BLUE melebihi Red dan Neutral.',
    },
    {
        id: 'mc_blue_05',
        title: 'Restorasi Menara Safir',
        scenario: 'Monumen leluhur pelindung bangsa dipulihkan setelah seabad terbengkalai.',
        teamFlag: 'BLUE',
        description: 'Kemenangan faksi Biru membangkitkan kembali kekuatan pelindung kuno.',
        illustration: '🏛️',
        roundObjective: 'Menangkan suara faksi BLUE melebihi Red dan Neutral.',
    },
    // NEUTRAL TEAM FLAG CARDS
    {
        id: 'mc_neu_01',
        title: 'Keseimbangan Timbangan Perak',
        scenario: 'Serikat pedagang bebas dan hakim netral menuntut gencatan senjata total.',
        teamFlag: 'NEUTRAL',
        description: 'Dominasi faksi Netral membatalkan ambisi perang dan menstabilkan kas kekaisaran.',
        illustration: '⚖️',
        roundObjective: 'Menangkan suara faksi NEUTRAL melebihi Red dan Blue.',
    },
    {
        id: 'mc_neu_02',
        title: 'Sabotase Kabut Senyap',
        scenario: 'Kelompok sindikat independen melancarkan operasi pengaburan jejak.',
        teamFlag: 'NEUTRAL',
        description: 'Bila faksi Netral mendominasi kotak suara, keuntungan besar jatuh ke tangan pihak ketiga.',
        illustration: '🌫️',
        roundObjective: 'Menangkan suara faksi NEUTRAL melebihi Red dan Blue.',
    },
    {
        id: 'mc_neu_03',
        title: 'Lelang Pasar Gelap Bayangan',
        scenario: 'Relik kekuatan tertinggi dilelang tanpa memihak kubu kerajaan manapun.',
        teamFlag: 'NEUTRAL',
        description: 'Faksi Netral yang independen akan merebut kendali penuh atas relik ini.',
        illustration: '🪙',
        roundObjective: 'Menangkan suara faksi NEUTRAL melebihi Red dan Blue.',
    },
    {
        id: 'mc_neu_04',
        title: 'Perjanjian Hutan Berkabut',
        scenario: 'Klan rimba purba menolak campur tangan dari faksi Merah maupun Biru.',
        teamFlag: 'NEUTRAL',
        description: 'Suara faksi Netral menegakkan kedaulatan independen wilayah tak bertuan.',
        illustration: '🌲',
        roundObjective: 'Menangkan suara faksi NEUTRAL melebihi Red dan Blue.',
    },
    {
        id: 'mc_neu_05',
        title: 'Deklarasi Otonomi Bebas',
        scenario: 'Aliansi kota pelabuhan merdeka mendeklarasikan kedaulatan netral.',
        teamFlag: 'NEUTRAL',
        description: 'Kemenangan suara Netral membuktikan kekuatan faksi independen tak terbendung.',
        illustration: '🕊️',
        roundObjective: 'Menangkan suara faksi NEUTRAL melebihi Red dan Blue.',
    },
];
// =========================================================================
// SNAKES & LADDERS (ULAR TANGGA 2.5D) BOARD MAP
// =========================================================================
exports.SNAKE_LADDER_LADDERS = [
    { id: 'ladder-1', from: 4, to: 25, name: 'Tangga Bambu Awal' },
    { id: 'ladder-2', from: 13, to: 46, name: 'Tangga Rimba Panjang' },
    { id: 'ladder-3', from: 33, to: 49, name: 'Tangga Bukit Hijau' },
    { id: 'ladder-4', from: 42, to: 63, name: 'Tangga Awan Barat' },
    { id: 'ladder-5', from: 50, to: 69, name: 'Tangga Menara Timur' },
    { id: 'ladder-6', from: 62, to: 81, name: 'Tangga Puncak Utara' },
    { id: 'ladder-7', from: 74, to: 92, name: 'Tangga Emas Juara' },
];
exports.SNAKE_LADDER_SNAKES = [
    {
        id: 'snake-1',
        from: 27,
        to: 5,
        name: 'Ular Koral Cilik',
        bodyColor: '#F97316',
        accentColor: '#FDE047',
        bellyColor: '#FFEDD5',
        pattern: 'stripes',
    },
    {
        id: 'snake-2',
        from: 40,
        to: 3,
        name: 'Piton Zamrud',
        bodyColor: '#10B981',
        accentColor: '#A7F3D0',
        bellyColor: '#D1FAE5',
        pattern: 'diamonds',
    },
    {
        id: 'snake-3',
        from: 43,
        to: 18,
        name: 'Viper Lembayung',
        bodyColor: '#8B5CF6',
        accentColor: '#F472B6',
        bellyColor: '#EDE9FE',
        pattern: 'spots',
    },
    {
        id: 'snake-4',
        from: 54,
        to: 31,
        name: 'Kobra Safir',
        bodyColor: '#0EA5E9',
        accentColor: '#67E8F9',
        bellyColor: '#E0F2FE',
        pattern: 'stripes',
    },
    {
        id: 'snake-5',
        from: 66,
        to: 45,
        name: 'Ular Emas Licin',
        bodyColor: '#EAB308',
        accentColor: '#FEF08A',
        bellyColor: '#FEF9C3',
        pattern: 'diamonds',
    },
    {
        id: 'snake-6',
        from: 89,
        to: 53,
        name: 'Naga Ular Rubi',
        bodyColor: '#E11D48',
        accentColor: '#FDA4AF',
        bellyColor: '#FFE4E6',
        pattern: 'spots',
    },
    {
        id: 'snake-7',
        from: 95,
        to: 75,
        name: 'Mamba Tosca',
        bodyColor: '#14B8A6',
        accentColor: '#5EEAD4',
        bellyColor: '#CCFBF1',
        pattern: 'stripes',
    },
    {
        id: 'snake-8',
        from: 99,
        to: 61,
        name: 'Raja Kobra Puncak',
        bodyColor: '#9333EA',
        accentColor: '#FACC15',
        bellyColor: '#F3E8FF',
        pattern: 'diamonds',
    },
];
// =========================================================================
// UNO PARTY (4 - 10 PLAYERS) CONSTANTS
// =========================================================================
exports.UNO_PLAYER_LIMITS = {
    minPlayers: 4,
    maxPlayers: 10,
    defaultPlayers: 6,
    turnDurationSeconds: 20,
    startingCards: 7,
};
exports.UNO_COLOR_META = {
    red: {
        label: 'Merah',
        hex: '#EF4444',
        glow: 'rgba(239, 68, 68, 0.55)',
        gradient: 'from-rose-500 via-red-600 to-red-800',
        ring: 'ring-red-400',
    },
    blue: {
        label: 'Biru',
        hex: '#3B82F6',
        glow: 'rgba(59, 130, 246, 0.55)',
        gradient: 'from-sky-400 via-blue-600 to-indigo-800',
        ring: 'ring-sky-400',
    },
    green: {
        label: 'Hijau',
        hex: '#10B981',
        glow: 'rgba(16, 185, 129, 0.55)',
        gradient: 'from-emerald-400 via-green-600 to-emerald-800',
        ring: 'ring-emerald-400',
    },
    yellow: {
        label: 'Kuning',
        hex: '#F59E0B',
        glow: 'rgba(245, 158, 11, 0.55)',
        gradient: 'from-amber-300 via-yellow-500 to-amber-700',
        ring: 'ring-amber-300',
    },
};
// =========================================================================
// MONOPOLI NUSANTARA (4 - 6 PLAYERS) CONSTANTS
// =========================================================================
exports.MONOPOLY_PLAYER_LIMITS = {
    minPlayers: 4,
    maxPlayers: 6,
    defaultPlayers: 4,
    startingCashClassic: 1500,
    startingCashFast: 1800,
    goSalary: 200,
    jailBail: 50,
    turnDurationSeconds: 45,
    auctionDurationSeconds: 12,
    totalHouses: 32,
    totalHotels: 12,
};
exports.MONOPOLY_PLAYER_COLOR_META = {
    red: { label: 'Merah', hex: '#ef4444', light: '#fca5a5', dark: '#991b1b' },
    blue: { label: 'Biru', hex: '#3b82f6', light: '#93c5fd', dark: '#1e40af' },
    green: { label: 'Hijau', hex: '#22c55e', light: '#86efac', dark: '#166534' },
    yellow: { label: 'Kuning', hex: '#eab308', light: '#fef08a', dark: '#854d0e' },
    purple: { label: 'Ungu', hex: '#a855f7', light: '#d8b4fe', dark: '#6b21a8' },
    orange: { label: 'Oranye', hex: '#f97316', light: '#fdba74', dark: '#9a3412' },
};
exports.MONOPOLY_GROUP_META = {
    brown: { label: 'Cokelat', hex: '#92400e', border: '#b45309', tileIndices: [1, 3] },
    lightblue: { label: 'Biru Muda', hex: '#38bdf8', border: '#0284c7', tileIndices: [6, 8, 9] },
    pink: { label: 'Merah Muda', hex: '#ec4899', border: '#be185d', tileIndices: [11, 13, 14] },
    orange: { label: 'Oranye', hex: '#f97316', border: '#c2410c', tileIndices: [16, 18, 19] },
    red: { label: 'Merah', hex: '#ef4444', border: '#b91c1c', tileIndices: [21, 23, 24] },
    yellow: { label: 'Kuning', hex: '#eab308', border: '#a16207', tileIndices: [26, 27, 29] },
    green: { label: 'Hijau', hex: '#16a34a', border: '#15803d', tileIndices: [31, 32, 34] },
    darkblue: { label: 'Biru Tua', hex: '#1d4ed8', border: '#1e3a8a', tileIndices: [37, 39] },
};
exports.MONOPOLY_BOARD_TILES = [
    { index: 0, name: 'START (GO)', shortName: 'START', type: 'go' },
    {
        index: 1,
        name: 'Blok M',
        shortName: 'Blok M',
        type: 'property',
        group: 'brown',
        price: 60,
        mortgageValue: 30,
        houseCost: 50,
        rent: [2, 10, 30, 90, 160, 250],
    },
    { index: 2, name: 'Dana Umum', shortName: 'Dana Umum', type: 'community' },
    {
        index: 3,
        name: 'Pasar Baru',
        shortName: 'Ps. Baru',
        type: 'property',
        group: 'brown',
        price: 60,
        mortgageValue: 30,
        houseCost: 50,
        rent: [4, 20, 60, 180, 320, 450],
    },
    { index: 4, name: 'Pajak Penghasilan', shortName: 'Pajak', type: 'tax', taxAmount: 200 },
    {
        index: 5,
        name: 'Stasiun Gambir',
        shortName: 'St. Gambir',
        type: 'railroad',
        price: 200,
        mortgageValue: 100,
        rent: [25, 50, 100, 200],
    },
    {
        index: 6,
        name: 'Kemang',
        shortName: 'Kemang',
        type: 'property',
        group: 'lightblue',
        price: 100,
        mortgageValue: 50,
        houseCost: 50,
        rent: [6, 30, 90, 270, 400, 550],
    },
    { index: 7, name: 'Kesempatan', shortName: 'Kesempatan', type: 'chance' },
    {
        index: 8,
        name: 'Menteng',
        shortName: 'Menteng',
        type: 'property',
        group: 'lightblue',
        price: 100,
        mortgageValue: 50,
        houseCost: 50,
        rent: [6, 30, 90, 270, 400, 550],
    },
    {
        index: 9,
        name: 'Cikini',
        shortName: 'Cikini',
        type: 'property',
        group: 'lightblue',
        price: 120,
        mortgageValue: 60,
        houseCost: 50,
        rent: [8, 40, 100, 300, 450, 600],
    },
    { index: 10, name: 'Penjara / Lewat', shortName: 'Penjara', type: 'jail' },
    {
        index: 11,
        name: 'Dago Bandung',
        shortName: 'Dago',
        type: 'property',
        group: 'pink',
        price: 140,
        mortgageValue: 70,
        houseCost: 100,
        rent: [10, 50, 150, 450, 625, 750],
    },
    {
        index: 12,
        name: 'PLN Listrik',
        shortName: 'PLN',
        type: 'utility',
        price: 150,
        mortgageValue: 75,
    },
    {
        index: 13,
        name: 'Jalan Braga',
        shortName: 'Braga',
        type: 'property',
        group: 'pink',
        price: 140,
        mortgageValue: 70,
        houseCost: 100,
        rent: [10, 50, 150, 450, 625, 750],
    },
    {
        index: 14,
        name: 'Cihampelas',
        shortName: 'Cihampelas',
        type: 'property',
        group: 'pink',
        price: 160,
        mortgageValue: 80,
        houseCost: 100,
        rent: [12, 60, 180, 500, 700, 900],
    },
    {
        index: 15,
        name: 'Stasiun Tugu',
        shortName: 'St. Tugu',
        type: 'railroad',
        price: 200,
        mortgageValue: 100,
        rent: [25, 50, 100, 200],
    },
    {
        index: 16,
        name: 'Malioboro',
        shortName: 'Malioboro',
        type: 'property',
        group: 'orange',
        price: 180,
        mortgageValue: 90,
        houseCost: 100,
        rent: [14, 70, 200, 550, 750, 950],
    },
    { index: 17, name: 'Dana Umum', shortName: 'Dana Umum', type: 'community' },
    {
        index: 18,
        name: 'Prawirotaman',
        shortName: 'Prawiro',
        type: 'property',
        group: 'orange',
        price: 180,
        mortgageValue: 90,
        houseCost: 100,
        rent: [14, 70, 200, 550, 750, 950],
    },
    {
        index: 19,
        name: 'Keraton Yogya',
        shortName: 'Keraton',
        type: 'property',
        group: 'orange',
        price: 200,
        mortgageValue: 100,
        houseCost: 100,
        rent: [16, 80, 220, 600, 800, 1000],
    },
    { index: 20, name: 'Parkir Bebas', shortName: 'Parkir', type: 'free-parking' },
    {
        index: 21,
        name: 'Tunjungan',
        shortName: 'Tunjungan',
        type: 'property',
        group: 'red',
        price: 220,
        mortgageValue: 110,
        houseCost: 150,
        rent: [18, 90, 250, 700, 875, 1050],
    },
    { index: 22, name: 'Kesempatan', shortName: 'Kesempatan', type: 'chance' },
    {
        index: 23,
        name: 'Pakuwon',
        shortName: 'Pakuwon',
        type: 'property',
        group: 'red',
        price: 220,
        mortgageValue: 110,
        houseCost: 150,
        rent: [18, 90, 250, 700, 875, 1050],
    },
    {
        index: 24,
        name: 'Gubeng Raya',
        shortName: 'Gubeng',
        type: 'property',
        group: 'red',
        price: 240,
        mortgageValue: 120,
        houseCost: 150,
        rent: [20, 100, 300, 750, 925, 1100],
    },
    {
        index: 25,
        name: 'Stasiun Gubeng',
        shortName: 'St. Gubeng',
        type: 'railroad',
        price: 200,
        mortgageValue: 100,
        rent: [25, 50, 100, 200],
    },
    {
        index: 26,
        name: 'Seminyak',
        shortName: 'Seminyak',
        type: 'property',
        group: 'yellow',
        price: 260,
        mortgageValue: 130,
        houseCost: 150,
        rent: [22, 110, 330, 800, 975, 1150],
    },
    {
        index: 27,
        name: 'Canggu Bali',
        shortName: 'Canggu',
        type: 'property',
        group: 'yellow',
        price: 260,
        mortgageValue: 130,
        houseCost: 150,
        rent: [22, 110, 330, 800, 975, 1150],
    },
    {
        index: 28,
        name: 'PDAM Air',
        shortName: 'PDAM',
        type: 'utility',
        price: 150,
        mortgageValue: 75,
    },
    {
        index: 29,
        name: 'Ubud Bali',
        shortName: 'Ubud',
        type: 'property',
        group: 'yellow',
        price: 280,
        mortgageValue: 140,
        houseCost: 150,
        rent: [24, 120, 360, 850, 1025, 1200],
    },
    { index: 30, name: 'Masuk Penjara', shortName: 'Ke Penjara', type: 'go-to-jail' },
    {
        index: 31,
        name: 'Kuningan',
        shortName: 'Kuningan',
        type: 'property',
        group: 'green',
        price: 300,
        mortgageValue: 150,
        houseCost: 200,
        rent: [26, 130, 390, 900, 1100, 1275],
    },
    {
        index: 32,
        name: 'Senopati',
        shortName: 'Senopati',
        type: 'property',
        group: 'green',
        price: 300,
        mortgageValue: 150,
        houseCost: 200,
        rent: [26, 130, 390, 900, 1100, 1275],
    },
    { index: 33, name: 'Dana Umum', shortName: 'Dana Umum', type: 'community' },
    {
        index: 34,
        name: 'SCBD Sudirman',
        shortName: 'SCBD',
        type: 'property',
        group: 'green',
        price: 320,
        mortgageValue: 160,
        houseCost: 200,
        rent: [28, 150, 450, 1000, 1200, 1400],
    },
    {
        index: 35,
        name: 'Stasiun Senen',
        shortName: 'St. Senen',
        type: 'railroad',
        price: 200,
        mortgageValue: 100,
        rent: [25, 50, 100, 200],
    },
    { index: 36, name: 'Kesempatan', shortName: 'Kesempatan', type: 'chance' },
    {
        index: 37,
        name: 'Pondok Indah',
        shortName: 'Pd. Indah',
        type: 'property',
        group: 'darkblue',
        price: 350,
        mortgageValue: 175,
        houseCost: 200,
        rent: [35, 175, 500, 1100, 1300, 1500],
    },
    { index: 38, name: 'Pajak Mewah', shortName: 'Pajak Mewah', type: 'tax', taxAmount: 100 },
    {
        index: 39,
        name: 'Bundaran HI',
        shortName: 'Bundaran HI',
        type: 'property',
        group: 'darkblue',
        price: 400,
        mortgageValue: 200,
        houseCost: 200,
        rent: [50, 200, 600, 1400, 1700, 2000],
    },
];
exports.MONOPOLY_CHANCE_CARDS = [
    { id: 'ch-1', deck: 'chance', title: 'Maju ke START', description: 'Langsung maju ke petak START dan terima gaji $200!', effect: 'move_to', targetTile: 0 },
    { id: 'ch-2', deck: 'chance', title: 'Wisata ke Bundaran HI', description: 'Maju langsung menuju Bundaran HI!', effect: 'move_to', targetTile: 39 },
    { id: 'ch-3', deck: 'chance', title: 'Rapat Bisnis di SCBD', description: 'Maju ke SCBD Sudirman. Jika melewati START, terima $200.', effect: 'move_to', targetTile: 34 },
    { id: 'ch-4', deck: 'chance', title: 'Liburan ke Dago Bandung', description: 'Maju ke Dago Bandung. Jika melewati START, terima $200.', effect: 'move_to', targetTile: 11 },
    { id: 'ch-5', deck: 'chance', title: 'Ekspres ke Stasiun Terdekat', description: 'Maju ke Stasiun terdekat! Jika sudah dimiliki, bayar sewa 2x lipat.', effect: 'move_nearest_railroad' },
    { id: 'ch-6', deck: 'chance', title: 'Cek Utilitas Terdekat', description: 'Maju ke PLN/PDAM terdekat. Jika dimiliki, bayar 10x angka dadu!', effect: 'move_nearest_utility' },
    { id: 'ch-7', deck: 'chance', title: 'Dividen Saham Bank', description: 'Bank membayar dividen sebesar $50 kepada Anda.', effect: 'gain_cash', amount: 50 },
    { id: 'ch-8', deck: 'chance', title: 'Kartu Bebas Penjara', description: 'Simpan kartu ini untuk keluar dari penjara secara gratis atau dijual.', effect: 'jail_free' },
    { id: 'ch-9', deck: 'chance', title: 'Salah Arah!', description: 'Mundur 3 petak ke belakang.', effect: 'move_back', amount: 3 },
    { id: 'ch-10', deck: 'chance', title: 'Masuk Penjara!', description: 'Langsung masuk Penjara tanpa melewati START dan tanpa $200.', effect: 'go_to_jail' },
    { id: 'ch-11', deck: 'chance', title: 'Renovasi Properti', description: 'Bayar biaya perbaikan: $25 per Rumah dan $100 per Hotel.', effect: 'repairs', perHouse: 25, perHotel: 100 },
    { id: 'ch-12', deck: 'chance', title: 'Tilang Ngebut', description: 'Bayar denda tilang sebesar $15.', effect: 'pay_cash', amount: 15 },
    { id: 'ch-13', deck: 'chance', title: 'Perjalanan Stasiun Gambir', description: 'Maju ke Stasiun Gambir. Jika melewati START, terima $200.', effect: 'move_to', targetTile: 5 },
    { id: 'ch-14', deck: 'chance', title: 'Ketua Asosiasi Kota', description: 'Anda terpilih sebagai ketua! Bayar $50 kepada setiap pemain aktif.', effect: 'pay_each_player', amount: 50 },
    { id: 'ch-15', deck: 'chance', title: 'Investasi Properti Matang', description: 'Hasil investasi cair! Terima $150 dari Bank.', effect: 'gain_cash', amount: 150 },
    { id: 'ch-16', deck: 'chance', title: 'Bonus Proyek Kota', description: 'Terima bonus proyek infrastruktur sebesar $100.', effect: 'gain_cash', amount: 100 },
];
exports.MONOPOLY_COMMUNITY_CARDS = [
    { id: 'cc-1', deck: 'community', title: 'Maju ke START', description: 'Langsung menuju START dan kumpulkan $200!', effect: 'move_to', targetTile: 0 },
    { id: 'cc-2', deck: 'community', title: 'Kesalahan Pembukuan Bank', description: 'Bank salah transfer menguntungkan Anda! Terima $200.', effect: 'gain_cash', amount: 200 },
    { id: 'cc-3', deck: 'community', title: 'Biaya Dokter', description: 'Bayar tagihan pemeriksaan dokter sebesar $50.', effect: 'pay_cash', amount: 50 },
    { id: 'cc-4', deck: 'community', title: 'Penjualan Saham', description: 'Dari penjualan saham Anda mendapat $50.', effect: 'gain_cash', amount: 50 },
    { id: 'cc-5', deck: 'community', title: 'Kartu Bebas Penjara', description: 'Bebas keluar penjara kapan saja tanpa membayar denda.', effect: 'jail_free' },
    { id: 'cc-6', deck: 'community', title: 'Sidak Pajak — Masuk Penjara!', description: 'Masuk Penjara langsung! Tidak melewati START.', effect: 'go_to_jail' },
    { id: 'cc-7', deck: 'community', title: 'Ulang Tahun Anda!', description: 'Kumpulkan hadiah $10 dari setiap pemain aktif!', effect: 'collect_each_player', amount: 10 },
    { id: 'cc-8', deck: 'community', title: 'Dana Liburan Cair', description: 'Tabungan liburan jatuh tempo! Terima $100.', effect: 'gain_cash', amount: 100 },
    { id: 'cc-9', deck: 'community', title: 'Restitusi Pajak', description: 'Pengembalian kelebihan pajak! Terima $20.', effect: 'gain_cash', amount: 20 },
    { id: 'cc-10', deck: 'community', title: 'Asuransi Jiwa Cair', description: 'Asuransi jiwa jatuh tempo! Terima $100.', effect: 'gain_cash', amount: 100 },
    { id: 'cc-11', deck: 'community', title: 'Tagihan Rumah Sakit', description: 'Bayar biaya perawatan rumah sakit sebesar $100.', effect: 'pay_cash', amount: 100 },
    { id: 'cc-12', deck: 'community', title: 'Biaya Sekolah', description: 'Bayar uang pendidikan sebesar $50.', effect: 'pay_cash', amount: 50 },
    { id: 'cc-13', deck: 'community', title: 'Jasa Konsultasi', description: 'Terima bayaran konsultasi sebesar $25.', effect: 'gain_cash', amount: 25 },
    { id: 'cc-14', deck: 'community', title: 'Perbaikan Jalan Lingkungan', description: 'Bayar iuran jalan: $40 per Rumah dan $115 per Hotel.', effect: 'repairs', perHouse: 40, perHotel: 115 },
    { id: 'cc-15', deck: 'community', title: 'Juara Lomba Kebersihan', description: 'Anda menang lomba kota! Terima hadiah $10.', effect: 'gain_cash', amount: 10 },
    { id: 'cc-16', deck: 'community', title: 'Warisan Keluarga', description: 'Anda menerima warisan sebesar $100.', effect: 'gain_cash', amount: 100 },
];
