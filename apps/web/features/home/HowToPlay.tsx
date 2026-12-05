'use client';

import React, { useState } from 'react';
import { KeyRound, Users, Dices, Trophy, HelpCircle } from 'lucide-react';
import { StatusBadge } from '../../components/ui/StatusBadge';

type GuideTabId =
  | 'general'
  | 'monopoli'
  | 'uno'
  | 'panjat-pinang'
  | 'ludo'
  | 'snake-ladder'
  | 'impostor-desa'
  | 'hidden-team';

export const HowToPlay: React.FC = () => {
  const [guideTab, setGuideTab] = useState<GuideTabId>('general');

  const generalSteps = [
    {
      step: '01',
      title: 'Buat atau Masuk Room',
      description:
        'Host menekan tombol "Buat Party Room" lalu membagikan kode 5 digit atau menyalin link undangan langsung ke WhatsApp / Discord.',
      icon: <KeyRound className="w-5 h-5 text-[#287BFA]" />,
      accentBg: 'bg-[#EAF3FF] border-[#B6CEF5]',
    },
    {
      step: '02',
      title: 'Pilih Game & Atur Mode',
      description:
        'Pilih Monopoli Nusantara, UNO Party, Ludo Party, atau Ular Tangga 2.5D. Atur mode & kapasitas pemain sesuai tongkronganmu.',
      icon: <Dices className="w-5 h-5 text-[#FF8A26]" />,
      accentBg: 'bg-[#FFF3E6] border-[#FFD3AC]',
    },
    {
      step: '03',
      title: 'Pilih Karakter & Emote',
      description:
        'Gunakan karakter chibi Nusantara favoritmu (Budi, Ujang, Rara, dll) dan siapkan emote animasi seru untuk saling berinteraksi!',
      icon: <Users className="w-5 h-5 text-[#A855F7]" />,
      accentBg: 'bg-[#F5EDFF] border-[#DFC4FE]',
    },
    {
      step: '04',
      title: 'Tanding & Raih Kemenangan!',
      description:
        'Bermain real-time bersama teman di browser. Pemenang akan dinobatkan di podium juara lengkap dengan selebrasi piala!',
      icon: <Trophy className="w-5 h-5 text-[#20B981]" />,
      accentBg: 'bg-[#E7F9F2] border-[#A7EBCE]',
    },
  ];

  const tipsByTab: Record<
    Exclude<GuideTabId, 'general'>,
    { badgeTone: string; borderTone: string; items: { key: string; action: string; tip: string }[] }
  > = {
    monopoli: {
      badgeTone: 'bg-[#FFF3E6] text-[#D46000] border-[#FFD3AC]',
      borderTone: 'border-[#FFD3AC]',
      items: [
        {
          key: 'Beli & Lelang Properti',
          action: 'Kuasai 1 Set Warna',
          tip: 'Berhenti di kota kosong untuk membelinya atau mulai Lelang! Kuasai seluruh kota dalam 1 warna agar sewa naik 2x lipat dan bisa membangun Rumah/Hotel.',
        },
        {
          key: 'Rumah, Hotel & Gadai',
          action: 'Kelola Arus Kas',
          tip: 'Bangun rumah secara merata di kompleks warnamu. Saat butuh dana darurat membayar sewa, jual rumah (50%) atau gadaikan properti!',
        },
        {
          key: 'Trade & Kebangkrutan',
          action: 'Bertahan Hingga Akhir',
          tip: 'Ajukan Trade tukar aset antar pemain. Pemain terakhir yang tidak bangkrut menjadi Taipan Monopoli pemenang!',
        },
      ],
    },
    uno: {
      badgeTone: 'bg-[#FFEAF1] text-[#D63B6F] border-[#FFC0D4]',
      borderTone: 'border-[#FFC0D4]',
      items: [
        {
          key: 'Cocok Warna / Angka',
          action: 'Buang Kartu Cepat',
          tip: 'Mainkan kartu dengan warna, angka, atau simbol yang sama dengan kartu meja, atau keluarkan Wild (+4) untuk mengubah warna!',
        },
        {
          key: 'Teriak UNO! (Tombol U)',
          action: 'Wajib Saat 1-2 Kartu',
          tip: 'Tekan tombol UNO saat tersisa 2 atau 1 kartu! Jika lupa, lawan bisa menekan TANGKAP +2 dan menghukummu menarik 2 kartu!',
        },
        {
          key: 'Turbo Stack & Chaos 7-0',
          action: 'Kombo Serangan',
          tip: 'Di mode Stack, balas +2 dengan +2/+4! Di mode Chaos, angka 7 menukar tangan kartu dengan lawan & angka 0 memutar semua tangan!',
        },
      ],
    },
    'panjat-pinang': {
      badgeTone: 'bg-[#FFF3E6] text-[#D46000] border-[#FFD3AC]',
      borderTone: 'border-[#FFD3AC]',
      items: [
        {
          key: 'W / Panah Atas',
          action: 'Memanjat Tiang',
          tip: 'Tekan berulang untuk naik. Perhatikan stamina bar agar tidak kehabisan napas!',
        },
        {
          key: 'A & D / Kiri-Kanan',
          action: 'Jaga Keseimbangan',
          tip: 'Oli tiang membuat badanmu condong ke samping. Segera tekan arah sebaliknya agar tidak terpeleset!',
        },
        {
          key: 'Q & E & R',
          action: 'Aktifkan Skill & Jebakan',
          tip: 'Gunakan Iron Grip untuk kebal slip, lempar Pisang ke jalur lawan, atau Wind Boost untuk melesat naik!',
        },
      ],
    },
    ludo: {
      badgeTone: 'bg-[#EAF3FF] text-[#1D64D8] border-[#B6CEF5]',
      borderTone: 'border-[#B6CEF5]',
      items: [
        {
          key: 'Dadu Angka 6',
          action: 'Keluar Markas',
          tip: 'Bidak hanya bisa keluar ke jalur jika kamu mendapatkan angka 6. Angka 6 juga memberikan lemparan ekstra!',
        },
        {
          key: 'Makan Bidak',
          action: 'Serang Musuh',
          tip: 'Mendarat di petak yang ditempati bidak lawan akan menendang bidak mereka kembali ke markas awal!',
        },
        {
          key: 'Petak Bintang',
          action: 'Zona Aman',
          tip: 'Petak berbintang adalah zona netral aman. Bidakmu tidak dapat dimakan oleh lawan saat berada di sini.',
        },
      ],
    },
    'snake-ladder': {
      badgeTone: 'bg-[#E7F9F2] text-[#0E8F63] border-[#A7EBCE]',
      borderTone: 'border-[#A7EBCE]',
      items: [
        {
          key: 'Lempar Dadu (Spasi)',
          action: 'Jalan 1 → 100',
          tip: 'Lempar dadu 3D untuk melangkah zig-zag dari petak 1 menuju 100. Mendapat angka 6 memberi bonus lempar dadu lagi!',
        },
        {
          key: 'Tangga & Ular 2.5D',
          action: 'Naik & Meluncur',
          tip: 'Berhenti di kaki tangga akan menerbangkan bidakmu ke atas! Hati-hati dengan kepala ular 2.5D yang siap menjatuhkanmu ke ekornya.',
        },
        {
          key: 'Pantulan Petak 100',
          action: 'Tepat di Puncak',
          tip: 'Di mode Klasik, kamu harus mendarat tepat di petak 100. Jika berlebih, bidak akan memantul mundur!',
        },
      ],
    },
    'impostor-desa': {
      badgeTone: 'bg-[#E7F9F2] text-[#0E8F63] border-[#A7EBCE]',
      borderTone: 'border-[#A7EBCE]',
      items: [
        {
          key: '1. Pembagian Peran',
          action: 'Lihat Role Rahasia',
          tip: 'Warga menerima kata rahasia yang sama (contoh: "Sawah"). 1 Impostor yang terpilih acak tidak tahu kata tersebut!',
        },
        {
          key: '2. Giliran Petunjuk',
          action: 'Kirim 1 Petunjuk Singkat',
          tip: 'Pemain bergiliran mengirim 1 petunjuk (maks 40 huruf). Jangan sebut kata rahasia langsung agar tidak disontek Impostor!',
        },
        {
          key: '3. Diskusi & Voting',
          action: 'Tuduh Siapa Impostor',
          tip: 'Bahas petunjuk mencurigakan dan lakukan voting rahasia. Jika seri, kandidat tertinggi masuk fase revote!',
        },
        {
          key: '4. Tebak Kata',
          action: 'Kesempatan Terakhir',
          tip: 'Jika Impostor tertangkap, ia diberi 1 kesempatan menebak kata rahasia desa. Jika benar, Impostor Menang!',
        },
      ],
    },
    'hidden-team': {
      badgeTone: 'bg-[#F5EDFF] text-[#8B35E0] border-[#DFC4FE]',
      borderTone: 'border-[#DFC4FE]',
      items: [
        {
          key: '1. Tiga Faksi Rahasia',
          action: 'Ketahui Tujuan Tim',
          tip: 'RED ingin memenangkan kubu Merah, BLUE ingin kubu Biru menang, dan NEUTRAL memiliki misi rahasia independen!',
        },
        {
          key: '2. Enam Role Spesial',
          action: 'Gunakan Skill Role',
          tip: 'Setiap peran memiliki kekuatan taktis untuk melihat, memblokir, atau menukar informasi kartu dewan.',
        },
        {
          key: '3. Tukar Peran & Kartu',
          action: 'Manipulasi Dewan',
          tip: 'Aksi giliran memungkinkan pertukaran kartu peran dan kartu meja. Curigai siapapun yang mengubah susunan kartu!',
        },
        {
          key: '4. Voting Kotak Suara',
          action: 'Tentukan Pemenang',
          tip: 'Di fase akhir, satukan suara untuk menentukan kartu utama yang lolos dan menangkan faksi rahasiamu!',
        },
      ],
    },
  };

  const tabs: { id: GuideTabId; label: string; activeCls: string }[] = [
    { id: 'general', label: 'Alur Party Room', activeCls: 'bg-[#FF8A26] text-white shadow-[0_3px_0_0_#C65B00]' },
    { id: 'monopoli', label: 'Tips Monopoli', activeCls: 'bg-[#FF8A26] text-white shadow-[0_3px_0_0_#C65B00]' },
    { id: 'uno', label: 'Tips UNO Party', activeCls: 'bg-[#FF6B9A] text-white shadow-[0_3px_0_0_#BD2657]' },
    { id: 'ludo', label: 'Tips Ludo Party', activeCls: 'bg-[#287BFA] text-white shadow-[0_3px_0_0_#1554BD]' },
    { id: 'snake-ladder', label: 'Tips Ular Tangga', activeCls: 'bg-[#20B981] text-white shadow-[0_3px_0_0_#0D7750]' },
    { id: 'panjat-pinang', label: 'Tips Panjat Pinang', activeCls: 'bg-[#FF8A26] text-white shadow-[0_3px_0_0_#C65B00]' },
    { id: 'impostor-desa', label: "Tips I'amPostor", activeCls: 'bg-[#20B981] text-white shadow-[0_3px_0_0_#0D7750]' },
    { id: 'hidden-team', label: 'Tips Hidden Team', activeCls: 'bg-[#A855F7] text-white shadow-[0_3px_0_0_#6F20BD]' },
  ];

  const activeTabTips = guideTab !== 'general' ? tipsByTab[guideTab] : null;

  return (
    <section id="how-to-play" className="scroll-mt-24 space-y-8">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-2.5">
        <StatusBadge tone="orange" icon={<HelpCircle className="w-3.5 h-3.5" />}>
          Panduan Bermain
        </StatusBadge>
        <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#26324A] tracking-tight">
          Cara Bermain di <span className="text-[#FF8A26]">GameHouse</span>
        </h2>
        <p className="text-sm sm:text-base font-semibold text-[#566582]">
          Mudah dipahami, ramah pemula, dan langsung seru dimainkan bersama teman-teman!
        </p>

        {/* Guide Switcher Tabs */}
        <div className="flex flex-wrap justify-center gap-1.5 p-1.5 bg-white border-2 border-[#D5E3FA] rounded-2xl shadow-[0_4px_0_0_#D5E3FA] mt-4 w-full sm:w-auto sm:inline-flex">
          {tabs.map((tab) => {
            const active = guideTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setGuideTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  active
                    ? tab.activeCls
                    : 'text-[#566582] hover:text-[#26324A] hover:bg-[#EAF3FF]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      {guideTab === 'general' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {generalSteps.map((item) => (
            <div
              key={item.step}
              className="p-6 rounded-3xl bg-white border-2 border-[#C7D8F4] shadow-[0_8px_20px_-6px_rgba(38,50,74,0.08),0_5px_0_0_#D5E3FA] flex flex-col justify-between relative overflow-hidden group hover:border-[#287BFA] transition-colors"
            >
              <span className="font-display text-6xl font-bold text-[#EAF3FF] absolute top-2 right-4 select-none pointer-events-none">
                {item.step}
              </span>

              <div
                className={`w-12 h-12 rounded-2xl border-2 flex items-center justify-center mb-5 z-10 ${item.accentBg}`}
              >
                {item.icon}
              </div>

              <div className="z-10">
                <h4 className="font-display text-lg font-bold text-[#26324A] mb-2">
                  {item.title}
                </h4>
                <p className="text-xs font-semibold text-[#566582] leading-relaxed">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        activeTabTips && (
          <div
            className={`grid grid-cols-1 md:grid-cols-3 ${
              activeTabTips.items.length === 4 ? 'lg:grid-cols-4' : ''
            } gap-5`}
          >
            {activeTabTips.items.map((tip, idx) => (
              <div
                key={idx}
                className={`p-6 rounded-3xl bg-white border-2 ${activeTabTips.borderTone} shadow-[0_8px_20px_-6px_rgba(38,50,74,0.08),0_5px_0_0_#D5E3FA] flex flex-col justify-between`}
              >
                <div>
                  <div
                    className={`inline-block px-3 py-1 rounded-full border text-xs font-black mb-3 ${activeTabTips.badgeTone}`}
                  >
                    {tip.key}
                  </div>
                  <h4 className="font-display text-lg font-bold text-[#26324A] mb-2">
                    {tip.action}
                  </h4>
                  <p className="text-xs font-semibold text-[#566582] leading-relaxed">
                    {tip.tip}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </section>
  );
};
