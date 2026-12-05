'use client';

import React, { useEffect, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { StatusBadge, StatusBadgeTone } from '../../components/ui/StatusBadge';
import { GameObjectProp, GameObjectKind } from '../../components/design/DesignAssets';
import { GameId, HIDDEN_TEAM_ROLES_INFO, HiddenTeamRole } from '@gamehouse/shared';
import {
  CheckCircle2,
  Sparkles,
  Users,
  Trophy,
  Zap,
  Shield,
  BookOpen,
} from 'lucide-react';

export type RulesGameId = 'monopoli' | 'uno' | 'ludo' | 'snake-ladder' | 'hidden-team';

interface GameRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialGameId?: GameId;
  onPlayGame?: (gameId: GameId) => void;
}

interface RuleStep {
  num: string;
  title: string;
  desc: string;
  badgeBg: string;
}

interface ModeCard {
  name: string;
  badge: string;
  desc: string;
}

interface GameRulesContent {
  id: RulesGameId;
  emoji: string;
  title: string;
  tagline: string;
  players: string;
  category: string;
  tone: StatusBadgeTone;
  accentHex: string;
  softBg: string;
  borderHex: string;
  objectProp: GameObjectKind;
  playable: boolean;
  steps: RuleStep[];
  modes: ModeCard[];
  keyHighlights: string[];
  winCondition: string;
}

const RULES_DATA: Record<RulesGameId, GameRulesContent> = {
  monopoli: {
    id: 'monopoli',
    emoji: '🎩',
    title: 'Monopoli Nusantara',
    tagline: 'Kuasai kota-kota ikonik Indonesia, kelola arus kas Rupiah, dan jadilah taipan terakhir yang bertahan!',
    players: '4–6 Pemain',
    category: 'Strategy Board',
    tone: 'orange',
    accentHex: '#D46000',
    softBg: 'bg-[#FFF3E6]',
    borderHex: 'border-[#FFD3AC]',
    objectProp: 'coins',
    playable: true,
    steps: [
      {
        num: '01',
        title: 'Lempar Dadu & Beli Kota',
        desc: 'Setiap giliran, lempar 2 dadu untuk berkeliling papan 40 petak. Jika berhenti di kota tak bertuan, kamu bisa langsung membeli atau melelangnya!',
        badgeBg: 'bg-[#FFF3E6] text-[#D46000] border-[#FFD3AC]',
      },
      {
        num: '02',
        title: 'Kuasai Kompleks & Bangun Aset',
        desc: 'Miliki seluruh kota dalam 1 warna yang sama agar tarif sewa berlipat 2x, lalu bangun hingga 4 Rumah dan 1 Hotel megah!',
        badgeBg: 'bg-[#EAF3FF] text-[#1D64D8] border-[#B6CEF5]',
      },
      {
        num: '03',
        title: 'Kartu Kesempatan, Penjara & Trade',
        desc: 'Tarik kartu Kesempatan/Dana Umum, kelola gadai properti saat kas tipis, atau tawarkan tukar aset (Trade) ke lawan.',
        badgeBg: 'bg-[#F5EDFF] text-[#8B35E0] border-[#DFC4FE]',
      },
    ],
    modes: [
      {
        name: 'Monopoli Klasik',
        badge: 'Rp 1,5 Jt',
        desc: 'Modal awal standar Rp 1.500.000 dengan aturan resmi jual-beli, lelang, dan pembangunan bertahap.',
      },
      {
        name: 'Mode Cepat ⚡',
        badge: 'Rp 1,8 Jt',
        desc: 'Mulai permainan dengan modal ekstra, 1 properti acak gratis, serta Jackpot dana di petak Parkir Bebas!',
      },
    ],
    keyHighlights: [
      'Lempar angka kembar (Double) memberi giliran ekstra—tapi hati-hati, 3x double beruntun masuk Penjara!',
      'Lewati petak START untuk mengklaim gaji putaran dan membuka izin membangun Rumah.',
      'Jika kas minus, jual bangunan (50%) atau gadaikan properti sebelum dinyatakan bangkrut.',
    ],
    winCondition:
      'Pemain terakhir yang tidak bangkrut (atau memiliki total kekayaan bersih tertinggi saat batas waktu habis) menjadi Taipan Juara!',
  },
  uno: {
    id: 'uno',
    emoji: '🃏',
    title: 'UNO Party Arena',
    tagline: 'Habiskan seluruh kartu di tangan secepat mungkin lewat kecocokan warna, angka, dan kombo kartu aksi!',
    players: '4–10 Pemain',
    category: 'Party Card',
    tone: 'pink',
    accentHex: '#D63B6F',
    softBg: 'bg-[#FFEAF1]',
    borderHex: 'border-[#FFC0D4]',
    objectProp: 'starsConfetti',
    playable: true,
    steps: [
      {
        num: '01',
        title: 'Cocokkan Warna, Angka, atau Simbol',
        desc: 'Setiap pemain mendapat 7 kartu awal. Pada giliranmu, keluarkan 1 kartu yang cocok warna, angka, atau simbol dengan kartu teratas di meja.',
        badgeBg: 'bg-[#FFEAF1] text-[#D63B6F] border-[#FFC0D4]',
      },
      {
        num: '02',
        title: 'Gunakan Kartu Aksi & Wild (+4)',
        desc: 'Balik arah giliran (Reverse), lompati lawan (Skip), serang dengan +2/+4, atau ubah warna meja dengan kartu Wild.',
        badgeBg: 'bg-[#EAF3FF] text-[#1D64D8] border-[#B6CEF5]',
      },
      {
        num: '03',
        title: 'Wajib Teriak UNO! (Jangan Sampai Kena Tangkap)',
        desc: 'Saat kartu tersisa 2 atau 1 lembar, tekan tombol UNO! Jika lupa, pemain lain bisa menekan TANGKAP +2 untuk menghukummu menarik 2 kartu.',
        badgeBg: 'bg-[#FFF3E6] text-[#D46000] border-[#FFD3AC]',
      },
    ],
    modes: [
      {
        name: 'UNO Klasik (Resmi)',
        badge: 'Standar',
        desc: 'Aturan standar internasional 4–10 pemain dengan 1–2 dek kartu otomatis sesuai jumlah pemain.',
      },
      {
        name: 'Turbo Stack (+2 / +4)',
        badge: 'Seru',
        desc: 'Serangan kartu +2 dapat dibalas dengan +2/+4 untuk menumpuk penalti hingga pemain yang tidak punya balasan menarik semuanya!',
      },
      {
        name: 'Chaos 7-0 + Stack',
        badge: 'Chaos',
        desc: 'Kartu angka 7 menukar seluruh kartu tanganmu dengan lawan pilihan, sedangkan angka 0 memutar kartu seluruh meja!',
      },
    ],
    keyHighlights: [
      'Jika tidak memiliki kartu yang cocok, tarik 1 kartu dari dek—jika langsung cocok, bisa dimainkan saat itu juga.',
      'Tombol UNO muncul menyala saat jumlah kartumu tinggal 1–2 lembar.',
      'Mendukung hingga 10 pemain sekaligus dengan Bot AI pintar untuk latihan atau melengkapi kursi.',
    ],
    winCondition:
      'Pemain pertama yang berhasil menghabiskan seluruh kartu di tangan hingga 0 kartu keluar sebagai Pemenang Ronde!',
  },
  ludo: {
    id: 'ludo',
    emoji: '🎲',
    title: 'Ludo Party',
    tagline: 'Balapan taktis mengeluarkan seluruh bidak dari markas, hindari serangan lawan, dan capai garis tengah!',
    players: '2–6 Pemain',
    category: 'Classic Board',
    tone: 'blue',
    accentHex: '#1D64D8',
    softBg: 'bg-[#EAF3FF]',
    borderHex: 'border-[#B6CEF5]',
    objectProp: 'dice',
    playable: true,
    steps: [
      {
        num: '01',
        title: 'Dapatkan Angka 6 untuk Keluar Markas',
        desc: 'Semua bidak dimulai di markas warna masing-masing. Kamu butuh dadu angka 6 untuk membawa 1 bidak masuk ke jalur lintasan!',
        badgeBg: 'bg-[#EAF3FF] text-[#1D64D8] border-[#B6CEF5]',
      },
      {
        num: '02',
        title: 'Tendang Lawan & Manfaatkan Zona Bintang',
        desc: 'Mendarat tepat di petak bidak lawan akan menendangnya pulang ke markas & memberimu bonus lempar! Petak Bintang (★) adalah zona aman.',
        badgeBg: 'bg-[#FFF3E6] text-[#D46000] border-[#FFD3AC]',
      },
      {
        num: '03',
        title: 'Masuk Jalur Aman Menuju Rumah Tengah',
        desc: 'Setelah memutari lintasan 1 putaran penuh, belok ke jalur warna milikmu menuju segitiga tengah dengan angka dadu pas.',
        badgeBg: 'bg-[#E7F9F2] text-[#0E8F63] border-[#A7EBCE]',
      },
    ],
    modes: [
      {
        name: 'Classic (4 Bidak) — 4 / 6 Board',
        badge: 'Klasik',
        desc: 'Pilih papan 4 sudut (maks 4 pemain) atau papan heksagonal 6 sudut (maks 6 pemain). Masukkan semua 4 bidak untuk menang.',
      },
      {
        name: 'Quick Match (2 Bidak)',
        badge: 'Cepat',
        desc: 'Mode pesta cepat! Cukup masukkan 2 dari 4 bidak ke rumah tengah untuk merebut mahkota juara.',
      },
    ],
    keyHighlights: [
      'Mendapat dadu 6 memberi hak lemparan ekstra! Namun 3x angka 6 beruntun menghanguskan giliran.',
      'Bidak yang berhasil mencapai segitiga finish tengah memberi bonus lemparan ekstra.',
      'Pemilihan ukuran papan (4 Board atau 6 Board) bisa diatur langsung di Create Room atau Lobby.',
    ],
    winCondition:
      'Pemain pertama yang berhasil memasukkan seluruh bidak syarat (4 bidak Classic / 2 bidak Quick) ke rumah tengah!',
  },
  'snake-ladder': {
    id: 'snake-ladder',
    emoji: '🐍',
    title: 'Ular Tangga 2.5D',
    tagline: 'Pacu langkahmu dari petak 1 ke 100! Naiki tangga emas dan hindari terjangan ular 2.5D dinamis!',
    players: '2–6 Pemain',
    category: '2.5D Race',
    tone: 'green',
    accentHex: '#0E8F63',
    softBg: 'bg-[#E7F9F2]',
    borderHex: 'border-[#A7EBCE]',
    objectProp: 'trophy',
    playable: true,
    steps: [
      {
        num: '01',
        title: 'Lempar Dadu & Melangkah Zig-Zag',
        desc: 'Setiap giliran, lempar dadu 3D untuk maju dari petak 1 hingga puncak 100. Mendapat angka 6 memberi bonus lempar dadu lagi!',
        badgeBg: 'bg-[#E7F9F2] text-[#0E8F63] border-[#A7EBCE]',
      },
      {
        num: '02',
        title: 'Panjat Tangga atau Terpeleset Ular',
        desc: 'Berhenti tepat di kaki tangga akan membawamu meloncat jauh ke atas. Waspadai kepala ular yang akan meluncurkanmu turun ke ekornya!',
        badgeBg: 'bg-[#FFF3E6] text-[#D46000] border-[#FFD3AC]',
      },
      {
        num: '03',
        title: 'Taklukkan Petak 100 Sesuai Mode',
        desc: 'Perhatikan aturan akhir mode pilihanmu: apakah harus mendarat angka pas (memantul jika lebih) atau langsung menang saat menyentuh 100.',
        badgeBg: 'bg-[#EAF3FF] text-[#1D64D8] border-[#B6CEF5]',
      },
    ],
    modes: [
      {
        name: 'Klasik (Pantul 100)',
        badge: 'Tradisional',
        desc: 'Harus mendarat tepat di petak 100! Jika angka dadu melebihi 100, bidak akan memantul mundur sesuai kelebihan langkah.',
      },
      {
        name: 'Mode Cepat (Santai)',
        badge: 'Santai',
        desc: 'Mencapai atau melewati petak 100 langsung dinyatakan menang tanpa efek pantulan mundur.',
      },
      {
        name: 'Mode Sulit (Ular Evolusi 🔥)',
        badge: 'Tantangan',
        desc: 'Setiap kelipatan 5 putaran posisi 3 ular berpindah acak, pada >10x muncul Ular Hitam, dan pada >15x ular terus bermutasi tiap roll!',
      },
    ],
    keyHighlights: [
      'Mendapat 3x angka 6 beruntun dalam satu giliran akan membatalkan langkah ketiga & mengoper giliran.',
      'Pada Mode Sulit, pantau pergerakan ular secara real-time di papan karena rintangan terus berevolusi.',
      'Mendukung 2–6 pemain dengan pilihan kursi Bot AI otomatis jika ingin latihan solo.',
    ],
    winCondition:
      'Petualang pertama yang berhasil mencapai puncak petak 100 secara sah keluar sebagai Juara Ular Tangga!',
  },
  'hidden-team': {
    id: 'hidden-team',
    emoji: '🕵️',
    title: 'Hidden Team: Secret Role',
    tagline: 'Dewan rahasia 6 pemain! Kelola 3 faksi tersembunyi, tukar peran taktis, dan menangkan voting kotak suara.',
    players: 'Tepat 6 Pemain',
    category: 'Secret Role',
    tone: 'purple',
    accentHex: '#8B35E0',
    softBg: 'bg-[#F5EDFF]',
    borderHex: 'border-[#DFC4FE]',
    objectProp: 'crown',
    playable: false,
    steps: [
      {
        num: '01',
        title: 'Pembagian Faksi & 6 Role Terurut',
        desc: '6 pemain dibagi rahasia ke 2 RED, 2 BLUE, dan 2 NEUTRAL serta mendapat 1 dari 6 Role Spesial pada slot giliran 1–6.',
        badgeBg: 'bg-[#F5EDFF] text-[#8B35E0] border-[#DFC4FE]',
      },
      {
        num: '02',
        title: 'Aksi Role & Manipulasi Suara',
        desc: 'Role 1–6 beraksi berurutan: tukar skill, undi hak voting, tambah bobot suara, kunci Kartu Takdir Utama, hingga inspeksi buang/simpan kartu.',
        badgeBg: 'bg-[#EAF3FF] text-[#1D64D8] border-[#B6CEF5]',
      },
      {
        num: '03',
        title: 'Pengungkapan Panji & Resolusi',
        desc: 'Panji Kartu Takdir dibuka! Faksi meraih +1 poin ronde hanya jika panjinya cocok DAN total suara validnya tertinggi mutlak.',
        badgeBg: 'bg-[#E7F9F2] text-[#0E8F63] border-[#A7EBCE]',
      },
    ],
    modes: [
      {
        name: '4 / 5 / 6 Ronde Dewan',
        badge: 'Coming Soon',
        desc: 'Match berlangsung selama 4, 5, atau 6 ronde sesuai pilihan host sebelum juara akhir dewan ditentukan.',
      },
    ],
    keyHighlights: [
      'Daftar 6 Peran: Swapper (Role 1), Eligibility Roller (Role 2), Multiplier (Role 3), Inspector (Role 4), Main Card Selector (Role 5), Card Swapper (Role 6).',
      'Jika hasil suara imbang (Tie) atau faksi panji bukan suara tertinggi mutlak, ronde berakhir tanpa pemenang (0 poin).',
      'Semua identitas tim & kartu rahasia dijaga ketat secara server-authoritative.',
    ],
    winCondition:
      'Faksi dengan total kemenangan ronde terbanyak di akhir match dinobatkan sebagai Juara Dewan Rahasia!',
  },
};

const TAB_ORDER: RulesGameId[] = [
  'monopoli',
  'uno',
  'ludo',
  'snake-ladder',
  'hidden-team',
];

export const GameRulesModal: React.FC<GameRulesModalProps> = ({
  isOpen,
  onClose,
  initialGameId = 'monopoli',
  onPlayGame,
}) => {
  const resolveValidTab = (id?: GameId): RulesGameId => {
    if (id && id in RULES_DATA) return id as RulesGameId;
    return 'monopoli';
  };

  const [activeGame, setActiveGame] = useState<RulesGameId>(() =>
    resolveValidTab(initialGameId)
  );

  useEffect(() => {
    if (isOpen) {
      setActiveGame(resolveValidTab(initialGameId));
    }
  }, [isOpen, initialGameId]);

  const content = RULES_DATA[activeGame];
  const hiddenRoles: HiddenTeamRole[] = [
    'ROLE_1_SWAPPER',
    'ROLE_2_ROLLER',
    'ROLE_3_MULTIPLIER',
    'ROLE_4_INSPECTOR',
    'ROLE_5_SELECTOR',
    'ROLE_6_CARD_SWAPPER',
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Detail Aturan Permainan"
      maxWidth="max-w-3xl"
      tone="playful"
    >
      <div className="flex flex-col gap-5 text-[#26324A]">
        {/* Game Switcher Tabs */}
        <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#F3F7FE] border-2 border-[#D5E3FA] overflow-x-auto">
          {TAB_ORDER.map((gid) => {
            const g = RULES_DATA[gid];
            const isActive = activeGame === gid;
            return (
              <button
                key={gid}
                type="button"
                onClick={() => setActiveGame(gid)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-[#287BFA] text-white shadow-[0_3px_0_0_#1554BD]'
                    : 'text-[#566582] hover:text-[#26324A] hover:bg-white'
                }`}
              >
                <span>{g.emoji}</span>
                <span>{g.title.split(':')[0]}</span>
              </button>
            );
          })}
        </div>

        {/* Hero Summary Banner Card */}
        <div
          className={`rounded-3xl border-2 p-4 sm:p-5 flex items-center justify-between gap-4 ${content.softBg} ${content.borderHex}`}
        >
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={content.tone}>
                {content.category}
              </StatusBadge>
              <StatusBadge tone="neutral" icon={<Users className="w-3 h-3" />}>
                {content.players}
              </StatusBadge>
              {!content.playable && (
                <StatusBadge tone="purple">Segera Hadir</StatusBadge>
              )}
            </div>
            <h4 className="font-display text-xl sm:text-2xl font-bold text-[#26324A] flex items-center gap-2">
              <span>{content.emoji}</span>
              <span>{content.title}</span>
            </h4>
            <p className="text-xs sm:text-sm font-bold text-[#566582] leading-relaxed">
              {content.tagline}
            </p>
          </div>

          <div className="hidden sm:flex shrink-0 w-20 h-20 rounded-2xl bg-white border-2 border-white shadow-md items-center justify-center">
            <GameObjectProp kind={content.objectProp} alt="" size={60} />
          </div>
        </div>

        {/* Step-by-Step Gameplay Flow */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#566582]">
            <BookOpen className="w-4 h-4 text-[#287BFA]" />
            <span>Alur & Cara Bermain</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {content.steps.map((step) => (
              <div
                key={step.num}
                className="rounded-2xl bg-white border-2 border-[#D5E3FA] p-4 shadow-[0_4px_0_0_#EAF3FF] flex flex-col gap-2"
              >
                <span
                  className={`self-start px-2.5 py-0.5 rounded-full border text-[11px] font-black ${step.badgeBg}`}
                >
                  Langkah {step.num}
                </span>
                <h5 className="font-display text-base font-bold text-[#26324A]">
                  {step.title}
                </h5>
                <p className="text-xs font-semibold text-[#566582] leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Game Modes */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#566582]">
            <Zap className="w-4 h-4 text-[#FF8A26]" />
            <span>Pilihan Mode Permainan</span>
          </div>

          <div
            className={`grid grid-cols-1 ${
              content.modes.length >= 3
                ? 'sm:grid-cols-3'
                : content.modes.length === 2
                ? 'sm:grid-cols-2'
                : ''
            } gap-3`}
          >
            {content.modes.map((m) => (
              <div
                key={m.name}
                className="rounded-2xl bg-[#F4F8FF] border-2 border-[#D5E3FA] p-3.5 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-black text-[#26324A]">
                    {m.name}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-[#B6CEF5] text-[10px] font-black text-[#287BFA] shrink-0">
                    {m.badge}
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs font-semibold text-[#566582] leading-relaxed">
                  {m.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Hidden Team Role Roster Details when Hidden Team tab is active */}
        {activeGame === 'hidden-team' && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#566582]">
              <Shield className="w-4 h-4 text-[#A855F7]" />
              <span>Daftar 6 Role Rahasia (Slot 1–6)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {hiddenRoles.map((rKey, idx) => {
                const info = HIDDEN_TEAM_ROLES_INFO[rKey];
                return (
                  <div
                    key={rKey}
                    className="rounded-2xl bg-white border-2 border-[#DFC4FE] p-3 flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-[#26324A]">
                        {info.name}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#F5EDFF] border border-[#DFC4FE] text-[10px] font-black text-[#8B35E0]">
                        Slot #{idx + 1}
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-[#566582]">
                      {info.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Important Rules & Tips */}
        <div className="rounded-2xl bg-white border-2 border-[#D5E3FA] p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#26324A]">
            <Sparkles className="w-4 h-4 text-[#FF8A26]" />
            <span>Aturan Penting & Tips Menang</span>
          </div>
          <ul className="space-y-1.5">
            {content.keyHighlights.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-xs font-semibold text-[#566582]"
              >
                <CheckCircle2 className="w-4 h-4 text-[#20B981] shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Win Condition Banner */}
        <div className="rounded-2xl bg-[#E7F9F2] border-2 border-[#A7EBCE] p-4 flex items-center gap-3.5">
          <GameObjectProp kind="trophy" alt="Syarat Menang" size={44} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#0E8F63]">
              <Trophy className="w-3.5 h-3.5" />
              <span>Syarat Kemenangan</span>
            </div>
            <p className="text-xs sm:text-sm font-bold text-[#26324A] mt-0.5 leading-snug">
              {content.winCondition}
            </p>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-2 border-t-2 border-[#EAF3FF]">
          <span className="text-xs font-bold text-[#566582]">
            {content.playable
              ? 'Sudah paham aturannya? Buat room dan ajak temanmu!'
              : 'Mode ini akan segera dibuka pada pembaruan mendatang.'}
          </span>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {content.playable && onPlayGame && (
              <Button
                tone="playful"
                variant="orange"
                size="md"
                onClick={() => {
                  onClose();
                  onPlayGame(content.id);
                }}
              >
                Buat Room {content.emoji}
              </Button>
            )}
            <Button
              tone="playful"
              variant="primary"
              size="md"
              onClick={onClose}
            >
              Mengerti!
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
