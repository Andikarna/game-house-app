export interface MonopolyTileMedia {
  photo: string;
  locationLabel: string;
  description: string;
}

export const MONOPOLY_TILE_MEDIA: Record<number, MonopolyTileMedia> = {
  0: {
    photo: '/assets/monopoli/tiles/go-monas.jpg',
    locationLabel: 'Monumen Nasional • Jakarta Pusat',
    description: 'Titik awal perjalanan keliling Nusantara. Setiap kali melewati atau berhenti di sini, terima gaji Rp 200.000 dari Bank.',
  },
  1: {
    photo: '/assets/monopoli/tiles/blok-m.jpg',
    locationLabel: 'Kawasan Blok M • Jakarta Selatan',
    description: 'Pusat perbelanjaan legendaris, kuliner Little Tokyo, dan simpul transit MRT ikonik di Jakarta Selatan.',
  },
  2: {
    photo: '/assets/monopoli/tiles/dana-umum.jpg',
    locationLabel: 'Museum Bank Indonesia • Jakarta Kota',
    description: 'Ambil 1 kartu Dana Umum. Bisa berupa bonus kas, pengembalian pajak, warisan, atau biaya tak terduga.',
  },
  3: {
    photo: '/assets/monopoli/tiles/pasar-baru.jpg',
    locationLabel: 'Pasar Baru • Sawah Besar, Jakarta',
    description: 'Kawasan niaga tertua di Jakarta yang berdiri sejak 1820, terkenal dengan tekstil, kuliner klasik, dan arsitektur kolonial.',
  },
  4: {
    photo: '/assets/monopoli/tiles/pajak-penghasilan.jpg',
    locationLabel: 'Gedung Keuangan Negara • Lapangan Banteng',
    description: 'Kewajiban pajak pendapatan properti. Pemain yang berhenti di petak ini wajib menyetor Rp 200.000 ke kas Bank/Parkir.',
  },
  5: {
    photo: '/assets/monopoli/tiles/stasiun-gambir.jpg',
    locationLabel: 'Stasiun Gambir • Jakarta Pusat',
    description: 'Stasiun kereta api eksekutif utama di jantung Ibu Kota yang menghubungkan Jakarta dengan berbagai kota besar di Jawa.',
  },
  6: {
    photo: '/assets/monopoli/tiles/kemang.jpg',
    locationLabel: 'Kemang Raya • Jakarta Selatan',
    description: 'Distrik gaya hidup modern dengan deretan kafe artistik, galeri seni, butik, dan hunian ekspatriat yang ramai.',
  },
  7: {
    photo: '/assets/monopoli/tiles/kesempatan.jpg',
    locationLabel: 'Simpang Semanggi • Jakarta',
    description: 'Ambil 1 kartu Kesempatan! Bersiaplah untuk perjalanan kilat menuju destinasi strategis atau kejutan finansial.',
  },
  8: {
    photo: '/assets/monopoli/tiles/menteng.jpg',
    locationLabel: 'Taman Menteng • Jakarta Pusat',
    description: 'Kawasan taman kota rindang dan hunian prestisius bersejarah di pusat Jakarta dengan jalur hijau ikonik.',
  },
  9: {
    photo: '/assets/monopoli/tiles/cikini.jpg',
    locationLabel: 'Taman Ismail Marzuki • Cikini, Jakarta',
    description: 'Pusat kesenian, budaya, planetarium, dan kuliner legendaris yang menjadi detak jantung kreatif Jakarta Pusat.',
  },
  10: {
    photo: '/assets/monopoli/tiles/penjara.jpg',
    locationLabel: 'Benteng Vredeburg • Kawasan Tahanan',
    description: 'Jika hanya lewat, Anda aman bersantai. Jika berstatus Tahanan, keluar lewat dadu kembar, Kartu Bebas, atau jaminan Rp 50.000.',
  },
  11: {
    photo: '/assets/monopoli/tiles/dago-bandung.jpg',
    locationLabel: 'Jalan Ir. H. Djuanda (Dago) • Bandung',
    description: 'Koridor perbukitan sejuk di utara Bandung yang dipenuhi factory outlet, kafe pemandangan kota, dan kampus ternama.',
  },
  12: {
    photo: '/assets/monopoli/tiles/pln-listrik.jpg',
    locationLabel: 'Gardu & Jaringan Listrik PLN • Indonesia',
    description: 'Utilitas energi listrik nasional. Tarif sewa dihitung 4× angka dadu (× Rp 1.000), atau 10× jika memiliki PLN & PDAM.',
  },
  13: {
    photo: '/assets/monopoli/tiles/jalan-braga.jpg',
    locationLabel: 'Jalan Braga • Pusat Kota Bandung',
    description: 'Jalan heritage paling terkenal di Bandung sejak era Hindia Belanda dengan bangunan art-deco, kafe klasik, dan galeri lukisan.',
  },
  14: {
    photo: '/assets/monopoli/tiles/cihampelas.jpg',
    locationLabel: 'Jalan & Teras Cihampelas • Bandung',
    description: 'Sentra jeans, oleh-oleh khas Bandung, dan skywalk ikonik yang selalu dipadati wisatawan setiap akhir pekan.',
  },
  15: {
    photo: '/assets/monopoli/tiles/stasiun-tugu.jpg',
    locationLabel: 'Stasiun Tugu • DI Yogyakarta',
    description: 'Stasiun bersejarah bergaya art-deco di jantung Kota Yogyakarta, hanya sepelemparan batu dari kawasan Malioboro.',
  },
  16: {
    photo: '/assets/monopoli/tiles/malioboro.jpg',
    locationLabel: 'Jalan Malioboro • DI Yogyakarta',
    description: 'Sumbu filosofis wisata paling ikonik di Yogyakarta — surga batik, bakpia, angkringan, dan pertunjukan seni malam.',
  },
  17: {
    photo: '/assets/monopoli/tiles/dana-umum.jpg',
    locationLabel: 'Museum Bank Indonesia • Jakarta Kota',
    description: 'Ambil 1 kartu Dana Umum. Terima pembagian rezeki, hadiah komunitas, atau selesaikan tagihan layanan kota.',
  },
  18: {
    photo: '/assets/monopoli/tiles/prawirotaman.jpg',
    locationLabel: 'Kawasan Prawirotaman • Yogyakarta',
    description: 'Kampung wisata internasional di selatan Yogyakarta yang terkenal dengan penginapan butik, galeri seni, dan kafe artisan.',
  },
  19: {
    photo: '/assets/monopoli/tiles/keraton-yogya.jpg',
    locationLabel: 'Keraton Ngayogyakarta Hadiningrat • Yogyakarta',
    description: 'Istana resmi Kesultanan Yogyakarta yang menjadi pusat warisan budaya Jawa, gamelan, dan tradisi adi luhung.',
  },
  20: {
    photo: '/assets/monopoli/tiles/parkir-bebas.jpg',
    locationLabel: 'Taman Bungkul • Zona Parkir Bebas',
    description: 'Zona istirahat aman tanpa denda atau sewa! Dalam Mode Cepat, seluruh akumulasi pajak di pot Parkir Bebas jadi milik Anda.',
  },
  21: {
    photo: '/assets/monopoli/tiles/tunjungan.jpg',
    locationLabel: 'Jalan Tunjungan • Surabaya',
    description: 'Koridor komersial bersejarah kebanggaan Arek Suroboyo, rumah bagi bangunan cagar budaya dan pusat kuliner malam.',
  },
  22: {
    photo: '/assets/monopoli/tiles/kesempatan.jpg',
    locationLabel: 'Simpang Semanggi • Jakarta',
    description: 'Ambil 1 kartu Kesempatan untuk melihat langkah kejutan atau bonus proyek kota yang menanti.',
  },
  23: {
    photo: '/assets/monopoli/tiles/pakuwon.jpg',
    locationLabel: 'Pakuwon City & Supermal • Surabaya Barat',
    description: 'Kawasan terpadu modern dan pusat ritel raksasa di Surabaya dengan deretan menara apartemen mewah.',
  },
  24: {
    photo: '/assets/monopoli/tiles/gubeng-raya.jpg',
    locationLabel: 'Gubeng & Ikon Sura-Baya • Surabaya',
    description: 'Kawasan pusat bisnis strategis di tepi Sungai Kalimas yang berdekatan dengan Monumen Kapal Selam dan ikon Surabaya.',
  },
  25: {
    photo: '/assets/monopoli/tiles/stasiun-gubeng.jpg',
    locationLabel: 'Stasiun Surabaya Gubeng • Jawa Timur',
    description: 'Stasiun kereta api tersibuk di Jawa Timur yang menghubungkan koridor selatan dan timur Pulau Jawa.',
  },
  26: {
    photo: '/assets/monopoli/tiles/seminyak.jpg',
    locationLabel: 'Pantai Seminyak • Badung, Bali',
    description: 'Pantai matahari terbenam paling glamor di Bali, dikelilingi beach club kelas dunia, resor, dan butik desainer.',
  },
  27: {
    photo: '/assets/monopoli/tiles/canggu-bali.jpg',
    locationLabel: 'Pesisi Canggu & Tanah Lot • Bali',
    description: 'Surga peselancar, vila tropis kontemporer, dan komunitas digital nomad dengan pemandangan laut Samudra Hindia.',
  },
  28: {
    photo: '/assets/monopoli/tiles/pdam-air.jpg',
    locationLabel: 'Bendungan & Instalasi PDAM • Jatiluhur',
    description: 'Utilitas pengelola air bersih kota. Miliki PLN & PDAM sekaligus untuk melipatgandakan sewa hingga 10× angka dadu!',
  },
  29: {
    photo: '/assets/monopoli/tiles/ubud-bali.jpg',
    locationLabel: 'Terasering Ubud • Gianyar, Bali',
    description: 'Jantung budaya, seni, dan kebugaran Bali yang dikelilingi terasering sawah hijau zamrud dan hutan tropis.',
  },
  30: {
    photo: '/assets/monopoli/tiles/masuk-penjara.jpg',
    locationLabel: 'Pos Patroli Ketertiban • Zona Larangan',
    description: 'Pelanggaran tata kota! Pion langsung dikirim ke Penjara tanpa melewati petak START dan tanpa menerima gaji.',
  },
  31: {
    photo: '/assets/monopoli/tiles/kuningan.jpg',
    locationLabel: 'Mega Kuningan • Jakarta Selatan',
    description: 'Distrik bisnis diplomatik dan pencakar langit modern di Segitiga Emas Jakarta dengan nilai sewa premium.',
  },
  32: {
    photo: '/assets/monopoli/tiles/senopati.jpg',
    locationLabel: 'Koridor Senopati • Kebayoran Baru, Jakarta',
    description: 'Pusat kuliner fine-dining, arsitektur modern, dan kawasan hunian kelas atas paling dicari di Jakarta Selatan.',
  },
  33: {
    photo: '/assets/monopoli/tiles/dana-umum.jpg',
    locationLabel: 'Museum Bank Indonesia • Jakarta Kota',
    description: 'Ambil 1 kartu Dana Umum dari kas komunitas untuk melihat kejutan finansial giliran ini.',
  },
  34: {
    photo: '/assets/monopoli/tiles/scbd-sudirman.jpg',
    locationLabel: 'Sudirman Central Business District • Jakarta',
    description: 'Kawasan bisnis paling bergengsi di Indonesia tempat berdirinya bursa efek, bank utama, dan menara korporasi.',
  },
  35: {
    photo: '/assets/monopoli/tiles/stasiun-senen.jpg',
    locationLabel: 'Stasiun Pasar Senen • Jakarta Pusat',
    description: 'Stasiun legendaris bersejarah sejak 1916 yang menjadi urat nadi perjalanan kereta api antarkota menuju seluruh Jawa.',
  },
  36: {
    photo: '/assets/monopoli/tiles/kesempatan.jpg',
    locationLabel: 'Simpang Semanggi • Jakarta',
    description: 'Ambil 1 kartu Kesempatan! Bisa membawa Anda melesat ke Bundaran HI atau meraup dividen investasi.',
  },
  37: {
    photo: '/assets/monopoli/tiles/pondok-indah.jpg',
    locationLabel: 'Pondok Indah • Jakarta Selatan',
    description: 'Kawasan hunian elite paling prestisius di Jakarta dengan lapangan golf, mal megah, dan properti bernilai tinggi.',
  },
  38: {
    photo: '/assets/monopoli/tiles/pajak-mewah.jpg',
    locationLabel: 'Distrik Ritel Mewah • Thamrin, Jakarta',
    description: 'Pajak barang mewah untuk para taipan properti! Setor Rp 100.000 saat berhenti di petak ini.',
  },
  39: {
    photo: '/assets/monopoli/tiles/bundaran-hi.jpg',
    locationLabel: 'Bundaran Hotel Indonesia • Ikon Jakarta',
    description: 'Properti termahal dan paling prestisius di papan! Monumen Selamat Datang dengan tarif hotel hingga Rp 2.000.000.',
  },
};

export function getMonopolyTileMedia(tileIndex: number): MonopolyTileMedia {
  return (
    MONOPOLY_TILE_MEDIA[tileIndex] || {
      photo: '/assets/monopoli/tiles/go-monas.jpg',
      locationLabel: 'Monopoli Nusantara',
      description: 'Destinasi strategis di papan Monopoli Nusantara.',
    }
  );
}

export const MONOPOLY_BUILDING_ART: Record<number, { src: string; isJpg: boolean; label: string }> = {
  1: { src: '/assets/monopoli/buildings/tile-1.jpg', isJpg: true, label: 'Blok M Plaza Hotel' },
  3: { src: '/assets/monopoli/buildings/tile-3.jpg', isJpg: true, label: 'Batavia Heritage Hotel' },
  5: { src: '/assets/monopoli/buildings/tile-5.jpg', isJpg: true, label: 'Mega Stasiun Gambir' },
  6: { src: '/assets/monopoli/buildings/tile-6.jpg', isJpg: true, label: 'Kemang Rooftop Resort' },
  8: { src: '/assets/monopoli/buildings/tile-8.jpg', isJpg: true, label: 'Menteng Colonial Mansion' },
  9: { src: '/assets/monopoli/buildings/tile-9.jpg', isJpg: true, label: 'Cikini Planetarium & Arts' },
  11: { src: '/assets/monopoli/buildings/tile-11.jpg', isJpg: true, label: 'Dago Highland Villa' },
  12: { src: '/assets/monopoli/buildings/tile-12.jpg', isJpg: true, label: 'Gardu Induk PLN Megawatt' },
  13: { src: '/assets/monopoli/buildings/tile-13.jpg', isJpg: true, label: 'Braga Art-Deco Hotel' },
  14: { src: '/assets/monopoli/buildings/tile-14.jpg', isJpg: true, label: 'Teras Cihampelas Plaza' },
  15: { src: '/assets/monopoli/buildings/tile-15.jpg', isJpg: true, label: 'Mega Stasiun Tugu Yogya' },
  16: { src: '/assets/monopoli/buildings/tile-16.jpg', isJpg: true, label: 'Malioboro Joglo Hotel' },
  18: { src: '/assets/monopoli/buildings/tile-18.jpg', isJpg: true, label: 'Prawirotaman Artisan Villa' },
  19: { src: '/assets/monopoli/buildings/tile-19.svg', isJpg: false, label: 'Keraton Grand Pavilion' },
  21: { src: '/assets/monopoli/buildings/tile-21.svg', isJpg: false, label: 'Tunjungan Heritage Hotel' },
  23: { src: '/assets/monopoli/buildings/tile-23.svg', isJpg: false, label: 'Pakuwon Twin Towers' },
  24: { src: '/assets/monopoli/buildings/tile-24.svg', isJpg: false, label: 'Gubeng Raya Landmark' },
  25: { src: '/assets/monopoli/buildings/tile-25.svg', isJpg: false, label: 'Mega Stasiun Gubeng' },
  26: { src: '/assets/monopoli/buildings/tile-26.svg', isJpg: false, label: 'Seminyak Beach Club' },
  27: { src: '/assets/monopoli/buildings/tile-27.svg', isJpg: false, label: 'Canggu Sunset Eco Villa' },
  28: { src: '/assets/monopoli/buildings/tile-28.svg', isJpg: false, label: 'Menara Bendungan PDAM' },
  29: { src: '/assets/monopoli/buildings/tile-29.svg', isJpg: false, label: 'Ubud Puri Sanctuary' },
  31: { src: '/assets/monopoli/buildings/tile-31.svg', isJpg: false, label: 'Mega Kuningan Towers' },
  32: { src: '/assets/monopoli/buildings/tile-32.svg', isJpg: false, label: 'Senopati Atelier Hotel' },
  34: { src: '/assets/monopoli/buildings/tile-34.svg', isJpg: false, label: 'SCBD Twin Financial Towers' },
  35: { src: '/assets/monopoli/buildings/tile-35.svg', isJpg: false, label: 'Mega Stasiun Pasar Senen' },
  37: { src: '/assets/monopoli/buildings/tile-37.svg', isJpg: false, label: 'Pondok Indah Grand Estate' },
  39: { src: '/assets/monopoli/buildings/tile-39.svg', isJpg: false, label: 'Bundaran HI Grand Tower' },
};

export function getMonopolyBuildingArt(tileIndex: number) {
  return MONOPOLY_BUILDING_ART[tileIndex] || null;
}
