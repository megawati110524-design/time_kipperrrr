import type { AudioCueKind, DebateLanguage, DebateSession, SpeakerRole, TeamSide } from '../types/debate';

export interface Translations {
  appName: string;
  remoteAppName: string;
  loadingCheckingAssets: string;
  loadingPreparingConfig: string;
  loadingAudioReady: string;
  welcomeSubtitle: string;
  startBtn: string;
  monitorDisplayMode: string;
  browserNormal: string;
  fullscreenMode: string;
  themeDark: string;
  themeLight: string;
  deviceTitle: string;
  deviceSubtitle: string;
  deviceMobile: string;
  deviceMobileDesc: string;
  deviceTablet: string;
  deviceTabletDesc: string;
  deviceComputer: string;
  deviceComputerDesc: string;
  detectedLabel: string;
  mobileLayoutTitle: string;
  mobileNormal: string;
  mobileNormalDesc: string;
  mobileSplit: string;
  mobileSplitDesc: string;
  mobileSetupTitle: string;
  mobileSetupSubtitle: string;
  mobileFullScreenCardTitle: string;
  mobileFullScreenCardDesc: string;
  mobileFullScreenOrientationTag: string;
  mobileSplitCardTitle: string;
  mobileSplitCardDesc: string;
  mobileSplitOrientationTag: string;
  mobileOrientationTitle: string;
  mobileOrientationPortrait: string;
  mobileOrientationPortraitDesc: string;
  mobileOrientationLandscape: string;
  mobileOrientationLandscapeDesc: string;
  mobileOrientationApiHint: string;
  mobileLayoutStyleTitle: string;
  mobileStyleMobileLabel: string;
  mobileStyleMobileDesc: string;
  mobileStyleDesktopLabel: string;
  mobileStyleDesktopDesc: string;
  chromeDesktopSiteDetected: string;
  mobileDisplaySettingsSection: string;
  displaySetupBtn: string;
  splitScreenLockedPortraitNote: string;
  languageTitle: string;
  languageSubtitle: string;
  langIndonesian: string;
  langEnglish: string;
  continueBtn: string;
  backBtn: string;
  setupTitle: string;
  setupSubtitle: string;
  launchDashboard: string;
  // Motion Mode & Teams
  sectionMotionMode: string;
  preparedMotionTitle: string;
  preparedMotionDesc: string;
  impromptuMotionTitle: string;
  impromptuMotionDesc: string;
  teamProNameLabel: string;
  teamKontraNameLabel: string;
  team1NameLabel: string;
  team2NameLabel: string;
  teamNamePlaceholderPro: string;
  teamNamePlaceholderKontra: string;
  teamNamePlaceholder1: string;
  teamNamePlaceholder2: string;
  preparedPairValidationError: string;
  impromptuTeamsValidationError: string;
  motionHeading: string;
  motionTextToggleLabel: string;
  motionTextToggleDesc: string;
  motionTextareaPlaceholder: string;
  voiceToTextBtn: string;
  voiceToTextListening: string;
  voiceToTextStop: string;
  voiceToTextUnsupported: string;
  voiceToTextDenied: string;
  caseBuildingDurationLabel: string;
  caseBuildingDurationDesc: string;
  // Sections
  sectionTeams: string;
  sectionSpeechDurations: string;
  sectionPoi: string;
  sectionOvertime: string;
  sectionVoice: string;
  sectionBell: string;
  sectionSummary: string;
  sectionRemote: string;
  teamIntroLabel: string;
  teamIntroDesc: string;
  sharedDurationNote: string;
  speaker1: string;
  speaker2: string;
  speaker3: string;
  closingSpeech: string;
  teamIntro: string;
  teamPro: string;
  teamKontra: string;
  minutes: string;
  seconds: string;
  poiStatusLabel: string;
  poiConfirmationLabel: string;
  poiConfirmationDesc: string;
  on: string;
  off: string;
  poiDurationLabel: string;
  poiOpenAfterLabel: string;
  poiCloseBeforeLabel: string;
  poiAllowedSpeakersLabel: string;
  poiQuotaLabel: string;
  poiQuotaUnlimited: string;
  poiQuotaMaxPrefix: string;
  poiQuotaTimesUnit: string;
  poiCounterPrefix: string;
  poiRemainingPrefix: string;
  poiLimitPrefix: string;
  poiClosingDisabledNote: string;
  poiWindowWarning: string;
  overtimeStatusLabel: string;
  overtimeDurationLabel: string;
  bellTypeElectronic: string;
  bellTypeGavel: string;
  volumeLabel: string;
  previewBell: string;
  poiBuzzerLabel: string;
  poiBuzzerDesc: string;
  previewPoiBuzzer: string;
  voiceProfileLabel: string;
  voiceClassic: string;
  voiceAlto: string;
  voiceBaritone: string;
  previewVoice: string;
  previewAllAnnouncements: string;
  enableRemoteBtn: string;
  resetRemoteBtn: string;
  remoteScanDesc: string;
  remoteTokenActive: string;
  remoteNotEnabled: string;
  copyRemoteLink: string;
  copied: string;
  openRemoteInTab: string;
  sessionSequenceLabel: string;
  // Impromptu Pre-Debate Stages
  spinnerStageTitle: string;
  spinnerStageSubtitle: string;
  spinnerReadyPrompt: string;
  spinnerSpinningStatus: string;
  spinnerWinnerLabel: string;
  spinnerProSide: string;
  spinnerKontraSide: string;
  motionStageTitle: string;
  motionStageSilentBadge: string;
  motionJudgeReadsNotice: string;
  motionEarlyProceedConfirm: string;
  motionExpiredChoicePrompt: string;
  motionKeepViewing: string;
  motionProceedToCaseBuilding: string;
  caseBuildingTitle: string;
  caseBuildingSubtitle: string;
  caseBuildingReadyStatus: string;
  // Monitor & Remote Controls
  statusSpeaking: string;
  statusPaused: string;
  statusIdle: string;
  statusTimeUp: string;
  statusOvertime: string;
  statusCompleted: string;
  statusIntroNoLimit: string;
  poiBeforeOpenTitle: string;
  poiBeforeOpenDesc: string;
  poiClosedTitle: string;
  poiClosedDesc: string;
  poiOpenTitle: string;
  poiOpenDesc: string;
  poiPendingTitle: string;
  poiPendingDesc: string;
  poiActiveTitle: string;
  poiActiveDesc: string;
  poiTimeTitle: string;
  poiQuotaExhaustedTitle: string;
  poiQuotaExhaustedDesc: string;
  poiDisabledTitle: string;
  poiDisabledDesc: string;
  poiUnavailableNotice: string;
  startTimer: string;
  pauseTimer: string;
  resumeTimer: string;
  resetTimer: string;
  startPoi: string;
  landscapePoiLabel: string;
  acceptPoi: string;
  declinePoi: string;
  cancelPoiRequest: string;
  endPoi: string;
  poiUnavailableBtn: string;
  previousSession: string;
  nextSession: string;
  previousSpeakerLabel: string;
  nextSpeakerLabel: string;
  sessionCounter: string;
  menuTime: string;
  menuNavigation: string;
  menuSettings: string;
  menuMore: string;
  landscapeMoreBtn: string;
  addTime: string;
  subtractTime: string;
  setRemainingTime: string;
  restoreInitialDuration: string;
  stopMainTimer: string;
  selectSpeaker: string;
  skipSession: string;
  repeatSession: string;
  returnToActiveSession: string;
  pauseOvertime: string;
  resumeOvertime: string;
  stopOvertime: string;
  setOvertimeRemaining: string;
  activityHistory: string;
  noHistoryYet: string;
  connectionStatus: string;
  online: string;
  offline: string;
  monitorOnline: string;
  remoteConnected: string;
  remoteWaiting: string;
  syncActive: string;
  syncLocalOnly: string;
  endSession: string;
  endMatchManual: string;
  restartMatch: string;
  disconnectRemote: string;
  fullscreenEnter: string;
  fullscreenExit: string;
  activateAudio: string;
  audioReady: string;
  close: string;
  cancel: string;
  apply: string;
  confirm: string;
  confirmEndMatch: string;
  cancelMatchAction: string;
  confirmCancelMatch: string;
  matchCancelledTitle: string;
  matchCancelledDesc: string;
  statsLiveTitle: string;
  statsSessionsDone: string;
  statsSessionsRemaining: string;
  statsSessionsSkipped: string;
  statsPoiPro: string;
  statsPoiKontra: string;
  sessionStateDone: string;
  sessionStateActive: string;
  sessionStateSkipped: string;
  sessionStateUpcoming: string;
  cmdSent: string;
  cmdReceived: string;
  cmdSuccess: string;
  cmdFailed: string;
  cmdFailOffline: string;
  cmdFailTimeout: string;
  cmdFailNoAck: string;
  cmdFailRejected: string;
  cmdFailConflict: string;
  caseBuildingEnterConfirm: string;
  caseBuildingStartConfirm: string;
  durationPanelTitle: string;
  durationCurrent: string;
  durationNew: string;
  durationSave: string;
  durationConfirm: string;
  durationActiveNote: string;
  durationRangeSession: string;
  durationRangePoi: string;
  durationRangeOvertime: string;
  durationCaseBuilding: string;
  durationPoi: string;
  durationOvertime: string;
  durationNextOnly: string;
  durationOfflineNote: string;
  durationSessionLocked: string;
  soundTestPlaying: string;
  soundTestNoMonitor: string;
  soundTestOffline: string;
  bellTypeScopeHint: string;
  cmdWaitingDevice: string;
  cfgErrSpeakerRange: string;
  cfgErrClosingRange: string;
  cfgErrCaseBuildingRange: string;
  cfgErrPoiDuration: string;
  cfgErrPoiWindow: string;
  cfgErrPoiNoSpeaker: string;
  cfgErrOvertimeRange: string;
  settingsFixErrors: string;
  confirmRestartMatch: string;
  confirmResetTimer: string;
  confirmSwitchWhileRunning: string;
  confirmActiveDurationChange: string;
  confirmDisconnectRemote: string;
  applyToCurrentSession: string;
  applyToNextSessions: string;
  // Summary & Report
  summaryTitle: string;
  summarySubtitle: string;
  summarySectionStats: string;
  summarySectionTeamCompare: string;
  summarySectionDetails: string;
  summaryLanguage: string;
  summaryModeLabel: string;
  summaryFinalStatus: string;
  summaryTotalPois: string;
  summaryTotalOvertime: string;
  summaryTotalSpeechTime: string;
  summaryColSession: string;
  summaryColTeam: string;
  summaryColInitial: string;
  summaryColActual: string;
  summaryColRemaining: string;
  summaryColPois: string;
  summaryColOvertime: string;
  summaryColStatus: string;
  summaryExhausted: string;
  statusSelesaiNormal: string;
  statusDihabiskan: string;
  statusUsingOvertime: string;
  statusDilewati: string;
  summaryExportPdf: string;
  summaryRematch: string;
  summaryNewMatch: string;
  summaryHome: string;
  summaryViewHistory: string;
  sourceMonitor: string;
  sourceRemote: string;
  sourceSystem: string;
  installApp: string;
  announcements: Record<AudioCueKind, string>;
}

const ID_TRANSLATIONS: Translations = {
  appName: 'THE DEBATE TIMEKEEPER',
  remoteAppName: 'The Debate Timekeeper Remote Control',
  loadingCheckingAssets: 'Memeriksa aset dan cache aplikasi',
  loadingPreparingConfig: 'Menyiapkan konfigurasi pertandingan',
  loadingAudioReady: 'Memastikan audio lokal siap digunakan',
  welcomeSubtitle: 'Sistem Pengelola Waktu & Kendali Pertandingan Debat Formal',
  startBtn: 'MULAI',
  monitorDisplayMode: 'Mode Tampilan Monitor',
  browserNormal: 'Browser Normal',
  fullscreenMode: 'Layar Penuh',
  themeDark: 'Gelap',
  themeLight: 'Terang',
  deviceTitle: 'Pilih Perangkat',
  deviceSubtitle: 'Sesuaikan tata letak kontrol dengan perangkat yang digunakan.',
  deviceMobile: 'HP / Mobile',
  deviceMobileDesc: 'Remote Control adaptif untuk mode portrait, landscape, maupun split-screen.',
  deviceTablet: 'Tablet',
  deviceTabletDesc: 'Tata letak adaptif dengan panel proporsional untuk layar sentuh.',
  deviceComputer: 'Komputer / TV / Papan Tulis',
  deviceComputerDesc: 'Monitor Control Dashboard layar penuh lanskap 16:9.',
  detectedLabel: 'Terdeteksi otomatis',
  mobileLayoutTitle: 'Mode Tata Letak HP',
  mobileNormal: 'Layar Penuh',
  mobileNormalDesc: 'Gunakan seluruh area layar HP.',
  mobileSplit: 'Layar Terpisah',
  mobileSplitDesc: 'Gunakan 100% area jendela split-screen dengan kontrol 1 baris ringkas.',
  mobileSetupTitle: 'MOBILE DISPLAY SETUP',
  mobileSetupSubtitle: 'Pilih mode tampilan HP dan orientasi layar yang paling nyaman digunakan.',
  mobileFullScreenCardTitle: 'FULL SCREEN MODE',
  mobileFullScreenCardDesc: 'Gunakan seluruh area layar HP.',
  mobileFullScreenOrientationTag: 'Portrait dan Landscape',
  mobileSplitCardTitle: 'SPLIT SCREEN MODE',
  mobileSplitCardDesc: 'Tata letak ringkas satu baris ikon untuk mode jendela terpisah.',
  mobileSplitOrientationTag: 'Multi-Window Adaptif',
  mobileOrientationTitle: 'Pilih Orientasi Layar',
  mobileOrientationPortrait: 'Portrait Mode',
  mobileOrientationPortraitDesc: 'Tampilan vertikal ergonomis yang mudah dijangkau dengan satu tangan.',
  mobileOrientationLandscape: 'Landscape Mode',
  mobileOrientationLandscapeDesc: 'Tampilan horizontal lebar dengan kontrol satu baris dan timer dominan.',
  mobileOrientationApiHint: 'Mengunci orientasi otomatis bila didukung browser, atau menyesuaikan rotasi layar.',
  mobileLayoutStyleTitle: 'Gaya Tampilan HP',
  mobileStyleMobileLabel: 'Mobile Layout',
  mobileStyleMobileDesc: 'Tata letak sentuh satu layar khusus HP.',
  mobileStyleDesktopLabel: 'Mobile Desktop-Style Layout',
  mobileStyleDesktopDesc: 'Karakter antarmuka desktop yang adaptif untuk Chrome Desktop Site & PWA HP.',
  chromeDesktopSiteDetected: 'Mode Chrome Desktop Site terdeteksi — tata letak tetap responsif tanpa zoom kecil.',
  mobileDisplaySettingsSection: 'Tampilan Mobile',
  displaySetupBtn: 'Tampilan HP',
  splitScreenLockedPortraitNote: 'Mode Split Screen menggunakan tata letak ringkas penuh memanfaatkan seluruh ruang jendela yang tersedia.',
  languageTitle: 'Pilih Bahasa Debat',
  languageSubtitle: 'Bahasa menentukan istilah tim, status, pengumuman suara, dan ringkasan.',
  langIndonesian: 'Bahasa Indonesia',
  langEnglish: 'English',
  continueBtn: 'Lanjutkan',
  backBtn: 'Kembali',
  setupTitle: 'Pengaturan Timer & Pertandingan',
  setupSubtitle: 'Atur format Mosi, durasi pidato, jendela interupsi, bel, dan remote control.',
  launchDashboard: 'Buka Monitor Control Dashboard',
  sectionMotionMode: '1. Format Mosi & Tim',
  preparedMotionTitle: 'Prepared Motion',
  preparedMotionDesc: 'Tim PRO & KONTRA sudah ditentukan. Langsung masuk ke tahap debat.',
  impromptuMotionTitle: 'Impromptu Motion',
  impromptuMotionDesc: 'Undi posisi PRO & KONTRA dengan spinner 7 detik, presentasi Mosi 45 detik, lalu Case Building.',
  teamProNameLabel: 'Nama Tim PRO (Opsional)',
  teamKontraNameLabel: 'Nama Tim KONTRA (Opsional)',
  team1NameLabel: 'Nama Tim 1',
  team2NameLabel: 'Nama Tim 2',
  teamNamePlaceholderPro: 'Contoh: Tim A (opsional)',
  teamNamePlaceholderKontra: 'Contoh: Tim B (opsional)',
  teamNamePlaceholder1: 'Masukkan nama Tim 1',
  teamNamePlaceholder2: 'Masukkan nama Tim 2',
  preparedPairValidationError: 'Untuk Prepared Motion, isi kedua nama tim PRO dan KONTRA sebagai pasangan, atau kosongkan keduanya.',
  impromptuTeamsValidationError: 'Untuk Impromptu Motion, isi nama Tim 1 dan Tim 2 sebelum memulai.',
  motionHeading: 'Mosi',
  motionTextToggleLabel: 'Tampilkan Teks Mosi di Layar',
  motionTextToggleDesc: 'Ketik manual atau gunakan pengenalan suara agar Mosi tampil pada sesi presentasi 45 detik.',
  motionTextareaPlaceholder: 'Tuliskan teks Mosi di sini...',
  voiceToTextBtn: 'Rekam Suara ke Teks',
  voiceToTextListening: 'Mendengarkan... silakan ucapkan Mosi',
  voiceToTextStop: 'Hentikan Mikrofon',
  voiceToTextUnsupported: 'Browser ini belum mendukung pengenalan suara otomatis. Silakan ketik Mosi secara manual.',
  voiceToTextDenied: 'Akses mikrofon ditolak. Izinkan mikrofon pada browser atau ketik Mosi secara manual.',
  caseBuildingDurationLabel: 'Durasi Case Building',
  caseBuildingDurationDesc: 'Timer persiapan sebelum debat dimulai (bel otomatis aktif pada ambang waktu tertentu).',
  sectionTeams: '2. Konfigurasi Pengenalan Tim',
  sectionSpeechDurations: '3. Durasi Pidato',
  sectionPoi: '4. Pengaturan Interupsi',
  sectionOvertime: '5. Pengaturan Waktu Tambahan',
  sectionVoice: '6. Sistem Suara Otomatis',
  sectionBell: '7. Sistem Bel',
  sectionSummary: '8. Ringkasan Konfigurasi',
  sectionRemote: '9. Remote Control',
  teamIntroLabel: 'Pengenalan Tim (Opsional)',
  teamIntroDesc: 'Tambahkan sesi pengenalan PRO dan KONTRA tanpa batas waktu sebelum Pembicara Pertama.',
  sharedDurationNote: 'Durasi yang sama berlaku untuk tim PRO dan KONTRA.',
  speaker1: 'Pembicara Pertama (Opening Statement)',
  speaker2: 'Pembicara Kedua (Bidasan Pertama)',
  speaker3: 'Pembicara Ketiga (Bidasan Kedua)',
  closingSpeech: 'Closing Statement',
  teamIntro: 'Pengenalan Tim',
  teamPro: 'PRO',
  teamKontra: 'KONTRA',
  minutes: 'Menit',
  seconds: 'Detik',
  poiStatusLabel: 'Status Interupsi',
  poiConfirmationLabel: 'KONFIRMASI INTERUPSI',
  poiConfirmationDesc: 'Saat ON, menekan ADA INTERUPSI meminta konfirmasi TERIMA / TOLAK tanpa langsung menjeda waktu utama.',
  on: 'ON',
  off: 'OFF',
  poiDurationLabel: 'Durasi Interupsi',
  poiOpenAfterLabel: 'Waktu Mulai Interupsi',
  poiCloseBeforeLabel: 'Penutupan Sebelum Akhir Pidato',
  poiAllowedSpeakersLabel: 'Pembicara & Kuota Interupsi',
  poiQuotaLabel: 'Kuota per Pembicara',
  poiQuotaUnlimited: 'Bebas',
  poiQuotaMaxPrefix: 'Maksimal',
  poiQuotaTimesUnit: 'kali',
  poiCounterPrefix: 'INTERUPSI',
  poiRemainingPrefix: 'TERSISA',
  poiLimitPrefix: 'BATAS',
  poiClosingDisabledNote: 'Closing Statement tidak dapat diinterupsi.',
  poiWindowWarning: 'Waktu mulai + waktu penutupan melebihi durasi pidato terpendek yang dipilih.',
  overtimeStatusLabel: 'Waktu Tambahan',
  overtimeDurationLabel: 'Durasi Waktu Tambahan',
  bellTypeElectronic: 'Bel Elektronik',
  bellTypeGavel: 'Ketukan Palu Sidang',
  volumeLabel: 'Volume',
  previewBell: 'Uji Bunyi Bel',
  poiBuzzerLabel: 'Buzzer Waktu Interupsi Habis',
  poiBuzzerDesc: 'Putar buzzer ketika waktu interupsi berakhir otomatis.',
  previewPoiBuzzer: 'Uji Buzzer',
  voiceProfileLabel: 'Karakter Suara',
  voiceClassic: 'Klasik Formal',
  voiceAlto: 'Jernih Alto',
  voiceBaritone: 'Tegas Bariton',
  previewVoice: 'Uji Suara',
  previewAllAnnouncements: 'Uji Seluruh Pengumuman',
  enableRemoteBtn: 'Aktifkan Remote Control & Buat QR',
  resetRemoteBtn: 'Buat Ulang Token Sesi',
  remoteScanDesc: 'Pindai QR Code dengan kamera HP untuk terhubung otomatis tanpa login atau PIN.',
  remoteTokenActive: 'Sesi Remote Aktif',
  remoteNotEnabled: 'Remote Control belum diaktifkan.',
  copyRemoteLink: 'Salin Tautan',
  copied: 'Tersalin',
  openRemoteInTab: 'Buka Remote',
  sessionSequenceLabel: 'Urutan Sesi Pertandingan',
  spinnerStageTitle: 'PENENTUAN POSISI TIM',
  spinnerStageSubtitle: 'Tekan MULAI untuk memutar spinner alokasi tim PRO & KONTRA selama 7 detik.',
  spinnerReadyPrompt: 'SIAP DIUNDI',
  spinnerSpinningStatus: 'MEMUTAR RODA ALOKASI...',
  spinnerWinnerLabel: 'TIM TERPILIH MENJADI PRO',
  spinnerProSide: 'TIM PRO',
  spinnerKontraSide: 'TIM KONTRA',
  motionStageTitle: 'PRESENTASI MOSI',
  motionStageSilentBadge: 'SENYAP · TANPA BEL & SUARA',
  motionJudgeReadsNotice: 'Dewan juri membacakan Mosi secara langsung kepada peserta.',
  motionEarlyProceedConfirm: 'Waktu baca Mosi masih tersisa. Lanjutkan ke Case Building ({duration})?',
  motionExpiredChoicePrompt: 'Waktu presentasi Mosi 45 detik telah selesai. Tetap melihat Mosi atau lanjut ke Case Building?',
  motionKeepViewing: 'Tetap Lihat Mosi',
  motionProceedToCaseBuilding: 'Lanjut Case Building',
  caseBuildingTitle: 'CASE BUILDING',
  caseBuildingSubtitle: 'Persiapan argumen sebelum debat dimulai.',
  caseBuildingReadyStatus: 'SIAP DIMULAI · TEKAN MULAI',
  statusSpeaking: 'SEDANG BERBICARA',
  statusPaused: 'DIJEDA',
  statusIdle: 'SIAP DIMULAI',
  statusTimeUp: 'WAKTU HABIS',
  statusOvertime: 'WAKTU TAMBAHAN',
  statusCompleted: 'PERTANDINGAN SELESAI',
  statusIntroNoLimit: 'PENGENALAN TIM · TANPA BATAS WAKTU',
  poiBeforeOpenTitle: 'INTERUPSI DITUTUP',
  poiBeforeOpenDesc: 'Waktu interupsi belum dibuka',
  poiClosedTitle: 'INTERUPSI DITUTUP',
  poiClosedDesc: 'Waktu interupsi berakhir',
  poiOpenTitle: 'INTERUPSI DIBUKA',
  poiOpenDesc: 'Interupsi dapat diajukan',
  poiPendingTitle: 'PERMINTAAN INTERUPSI',
  poiPendingDesc: 'Menunggu konfirmasi pembicara: TERIMA atau TOLAK',
  poiActiveTitle: 'INTERUPSI BERLANGSUNG',
  poiActiveDesc: 'Timer utama dijeda sementara interupsi berjalan',
  poiTimeTitle: 'WAKTU INTERUPSI',
  poiQuotaExhaustedTitle: 'KUOTA INTERUPSI HABIS',
  poiQuotaExhaustedDesc: 'Batas maksimal interupsi untuk pembicara ini telah tercapai',
  poiDisabledTitle: 'INTERUPSI NONAKTIF',
  poiDisabledDesc: 'Interupsi dinonaktifkan pada sesi ini',
  poiUnavailableNotice: 'Waktu interupsi belum tersedia',
  startTimer: 'MULAI',
  pauseTimer: 'JEDA',
  resumeTimer: 'LANJUTKAN',
  resetTimer: 'RESET',
  startPoi: 'ADA INTERUPSI',
  landscapePoiLabel: 'INTERUPSI',
  acceptPoi: 'TERIMA',
  declinePoi: 'TOLAK',
  cancelPoiRequest: 'BATALKAN PERMINTAAN',
  endPoi: 'AKHIRI INTERUPSI',
  poiUnavailableBtn: 'INTERUPSI BELUM TERSEDIA',
  previousSession: 'SEBELUMNYA',
  nextSession: 'BERIKUTNYA',
  previousSpeakerLabel: 'Sebelumnya',
  nextSpeakerLabel: 'Berikutnya',
  sessionCounter: 'Sesi',
  menuTime: 'Waktu',
  menuNavigation: 'Navigasi',
  menuSettings: 'Pengaturan',
  menuMore: 'Lainnya',
  landscapeMoreBtn: 'More',
  addTime: 'Tambah Waktu',
  subtractTime: 'Kurangi Waktu',
  setRemainingTime: 'Atur Sisa Waktu',
  restoreInitialDuration: 'Kembali ke Durasi Awal',
  stopMainTimer: 'Hentikan Waktu Utama',
  selectSpeaker: 'Pilih Pembicara',
  skipSession: 'Lewati Sesi',
  repeatSession: 'Ulangi Sesi',
  returnToActiveSession: 'Kembali ke Sesi Aktif',
  pauseOvertime: 'Jeda Waktu Tambahan',
  resumeOvertime: 'Lanjutkan Waktu Tambahan',
  stopOvertime: 'Hentikan Waktu Tambahan',
  setOvertimeRemaining: 'Atur Sisa Waktu Tambahan',
  activityHistory: 'Riwayat Aktivitas',
  noHistoryYet: 'Belum ada aktivitas tercatat.',
  connectionStatus: 'Status Koneksi',
  online: 'Terhubung',
  offline: 'Mode Offline',
  monitorOnline: 'Monitor Aktif',
  remoteConnected: 'Remote Terhubung',
  remoteWaiting: 'Menunggu Remote',
  syncActive: 'Sinkronisasi Realtime Aktif',
  syncLocalOnly: 'Sinkronisasi Lokal',
  endSession: 'Akhiri Sesi',
  endMatchManual: 'Akhiri Pertandingan',
  restartMatch: 'Mulai Ulang Pertandingan',
  disconnectRemote: 'Putuskan Remote Control',
  fullscreenEnter: 'Layar Penuh',
  fullscreenExit: 'Keluar Layar Penuh',
  activateAudio: 'Aktifkan Audio',
  audioReady: 'Audio Siap',
  close: 'Tutup',
  cancel: 'Batal',
  apply: 'Terapkan',
  confirm: 'Ya, Lanjutkan',
  confirmEndMatch: 'Apakah Anda yakin ingin mengakhiri pertandingan?',
  cancelMatchAction: 'Batalkan Pertandingan',
  confirmCancelMatch: 'Batalkan pertandingan ini? Pertandingan dihentikan tanpa hasil dan tidak dapat dilanjutkan.',
  matchCancelledTitle: 'Pertandingan Dibatalkan',
  matchCancelledDesc: 'Pertandingan dihentikan tanpa hasil. Kembali ke persiapan pertandingan.',
  statsLiveTitle: 'Statistik Langsung',
  statsSessionsDone: 'Sesi selesai',
  statsSessionsRemaining: 'Sesi tersisa',
  statsSessionsSkipped: 'Sesi dilewati',
  statsPoiPro: 'Interupsi diterima PRO',
  statsPoiKontra: 'Interupsi diterima KONTRA',
  sessionStateDone: 'Selesai',
  sessionStateActive: 'Aktif',
  sessionStateSkipped: 'Dilewati',
  sessionStateUpcoming: 'Belum',
  cmdSent: 'TERKIRIM',
  cmdReceived: 'DITERIMA',
  cmdSuccess: 'BERHASIL',
  cmdFailed: 'GAGAL',
  cmdFailOffline: 'Tidak ada koneksi internet.',
  cmdFailTimeout: 'Server tidak merespons.',
  cmdFailNoAck: 'Perangkat tujuan tidak mengonfirmasi.',
  cmdFailRejected: 'Perintah tidak dapat diterapkan pada status saat ini.',
  bellTypeScopeHint: 'Pilihan ini berlaku untuk SELURUH pertandingan: jendela interupsi dibuka (1x), ditutup (2x), peringatan waktu, dan waktu habis (3x). Buzzer interupsi habis tetap terpisah.',
  soundTestPlaying: 'Monitor memutar uji suara.',
  soundTestNoMonitor: 'Monitor tidak terhubung — uji suara tidak dapat dilakukan.',
  soundTestOffline: 'Tidak ada koneksi internet — uji suara tidak dapat dikirim.',
  durationPanelTitle: 'Durasi per Sesi & Aturan',
  durationCurrent: 'Saat ini',
  durationNew: 'Baru',
  durationSave: 'Simpan',
  durationConfirm: 'Yakin, simpan',
  durationActiveNote: 'Sesi aktif: sisa waktu bergeser sebesar selisih durasi.',
  durationRangeSession: 'Rentang 00:10 – 60:00',
  durationRangePoi: 'Rentang 00:05 – 05:00',
  durationRangeOvertime: 'Rentang 00:05 – 10:00',
  durationCaseBuilding: 'Durasi Case Building',
  durationPoi: 'Durasi interupsi',
  durationOvertime: 'Durasi waktu tambahan',
  durationNextOnly: 'Berlaku untuk sesi/tahap berikutnya.',
  durationOfflineNote: 'Perubahan baru dianggap berhasil setelah perangkat tujuan mengonfirmasi (lihat status di atas layar).',
  durationSessionLocked: 'Sesi sudah selesai/dilewati',
  caseBuildingEnterConfirm: 'Masuk ke Case Building? Waktu tersedia {duration}. Timer baru berjalan setelah Anda menekan Mulai.',
  caseBuildingStartConfirm: 'Case Building masih berjalan/berjeda. Lanjut ke sesi debat pertama?',
  cmdFailConflict: 'Dibatalkan karena konflik: Remote mengubah pertandingan saat Monitor offline.',
  cmdWaitingDevice: 'menunggu perangkat tujuan',
  cfgErrSpeakerRange: 'Durasi pembicara harus 00:10 – 60:00.',
  cfgErrClosingRange: 'Durasi Closing harus 00:10 – 60:00.',
  cfgErrCaseBuildingRange: 'Durasi Case Building harus 00:10 – 60:00.',
  cfgErrPoiDuration: 'Durasi interupsi harus 5 – 300 detik.',
  cfgErrPoiWindow: 'Jendela interupsi (buka + tutup) harus lebih pendek dari durasi pembicara.',
  cfgErrPoiNoSpeaker: 'Pilih minimal satu pembicara yang boleh diinterupsi.',
  cfgErrOvertimeRange: 'Waktu tambahan harus 5 – 600 detik.',
  settingsFixErrors: 'Perbaiki kesalahan berikut sebelum menyimpan:',
  confirmRestartMatch: 'Apakah Anda yakin ingin memulai ulang seluruh pertandingan dari awal?',
  confirmResetTimer: 'Reset timer sesi ini kembali ke durasi awal?',
  confirmSwitchWhileRunning: 'Timer sedang berjalan. Apakah Anda yakin ingin berpindah sesi?',
  confirmActiveDurationChange: 'Durasi sesi aktif berubah. Pilih cara penerapan perubahan:',
  confirmDisconnectRemote: 'Putuskan koneksi Remote Control saat ini dan nonaktifkan token lama?',
  applyToCurrentSession: 'Terapkan ke Sesi Aktif & Berikutnya',
  applyToNextSessions: 'Terapkan Hanya ke Sesi Berikutnya',
  summaryTitle: 'PERTANDINGAN SELESAI',
  summarySubtitle: 'Ringkasan waktu resmi seluruh pembicara, perbandingan tim, dan catatan interupsi.',
  summarySectionStats: 'STATISTIK PERTANDINGAN',
  summarySectionTeamCompare: 'PERBANDINGAN TIM',
  summarySectionDetails: 'DETAIL SETIAP SESI',
  summaryLanguage: 'Bahasa',
  summaryModeLabel: 'Format Mosi',
  summaryFinalStatus: 'Status',
  summaryTotalPois: 'Total Interupsi',
  summaryTotalOvertime: 'Total Waktu Tambahan',
  summaryTotalSpeechTime: 'Total Durasi Terpakai',
  summaryColSession: 'Sesi',
  summaryColTeam: 'Tim',
  summaryColInitial: 'Durasi Awal',
  summaryColActual: 'Durasi Aktual',
  summaryColRemaining: 'Menyisakan Waktu',
  summaryColPois: 'Interupsi',
  summaryColOvertime: 'Waktu Tambahan',
  summaryColStatus: 'Status Sesi',
  summaryExhausted: 'DIHABISKAN',
  statusSelesaiNormal: 'SELESAI NORMAL',
  statusDihabiskan: 'DIHABISKAN',
  statusUsingOvertime: 'MENGGUNAKAN WAKTU TAMBAHAN',
  statusDilewati: 'DILEWATI',
  summaryExportPdf: 'EKSPOR LAPORAN',
  summaryRematch: 'REMATCH',
  summaryNewMatch: 'PERTANDINGAN BARU',
  summaryHome: 'KEMBALI KE BERANDA',
  summaryViewHistory: 'LIHAT RIWAYAT',
  sourceMonitor: 'Monitor',
  sourceRemote: 'Remote',
  sourceSystem: 'Sistem Otomatis',
  installApp: 'Pasang Aplikasi',
  announcements: {
    POI_WINDOW_OPENED: 'Interupsi dibuka.',
    POI_STARTED: 'Silakan.',
    POI_WINDOW_CLOSED: 'Waktu interupsi berakhir.',
    POI_ENDED: 'Waktu interupsi berakhir.',
    POI_ENDED_AUTO: 'Habis.',
    POI_UNAVAILABLE: 'Waktu interupsi belum tersedia.',
    OVERTIME_STARTED: 'Waktu tambahan dimulai.',
    WARNING_1_BELL: '',
    WARNING_2_BELLS: '',
    CASE_BUILDING_TIME_UP: 'Waktu habis.',
    TIME_UP: 'Waktu habis. Waktu habis.',
    OVERTIME_ENDED: 'Waktu tambahan telah habis. Waktu habis. Waktu habis.',
    FINAL_TIME_UP: 'Waktu habis. Waktu habis. Pertandingan telah selesai.',
    DEBATE_CONCLUDED: 'Pertandingan telah selesai.',
  },
};

const EN_TRANSLATIONS: Translations = {
  appName: 'THE DEBATE TIMEKEEPER',
  remoteAppName: 'The Debate Timekeeper Remote Control',
  loadingCheckingAssets: 'Checking application assets and offline cache',
  loadingPreparingConfig: 'Preparing debate match configuration',
  loadingAudioReady: 'Verifying local audio system availability',
  welcomeSubtitle: 'Formal Debate Timekeeping & Match Control System',
  startBtn: 'START',
  monitorDisplayMode: 'Monitor Display Mode',
  browserNormal: 'Standard Browser',
  fullscreenMode: 'Fullscreen',
  themeDark: 'Dark',
  themeLight: 'Light',
  deviceTitle: 'Select Device',
  deviceSubtitle: 'Choose the interface layout tailored to your hardware.',
  deviceMobile: 'Mobile / Phone',
  deviceMobileDesc: 'Responsive Remote Control for portrait, landscape, and split-screen modes.',
  deviceTablet: 'Tablet',
  deviceTabletDesc: 'Adaptive Desktop Layout with proportional touch-ready controls.',
  deviceComputer: 'Computer / TV / Whiteboard',
  deviceComputerDesc: 'Full-viewport 16:9 landscape Monitor Control Dashboard.',
  detectedLabel: 'Auto-detected',
  mobileLayoutTitle: 'Mobile Layout Mode',
  mobileNormal: 'Full Screen Mode',
  mobileNormalDesc: 'Use the entire mobile screen area.',
  mobileSplit: 'Split Screen Mode',
  mobileSplitDesc: 'Use 100% of the split-screen window with compact single-row icon controls.',
  mobileSetupTitle: 'MOBILE DISPLAY SETUP',
  mobileSetupSubtitle: 'Choose the mobile screen mode and orientation tailored to your workflow.',
  mobileFullScreenCardTitle: 'FULL SCREEN MODE',
  mobileFullScreenCardDesc: 'Use the entire mobile screen area.',
  mobileFullScreenOrientationTag: 'Portrait and Landscape',
  mobileSplitCardTitle: 'SPLIT SCREEN MODE',
  mobileSplitCardDesc: 'Compact single-row icon layout engineered for Android Split Screen windows.',
  mobileSplitOrientationTag: 'Adaptive Multi-Window',
  mobileOrientationTitle: 'Select Screen Orientation',
  mobileOrientationPortrait: 'Portrait Mode',
  mobileOrientationPortraitDesc: 'Vertical one-handed layout keeping timer and speaker details in focus.',
  mobileOrientationLandscape: 'Landscape Mode',
  mobileOrientationLandscapeDesc: 'Wide horizontal layout with single-row controls and oversized clock.',
  mobileOrientationApiHint: 'Locks orientation automatically when supported, or adapts cleanly to device rotation.',
  mobileLayoutStyleTitle: 'Mobile Interface Style',
  mobileStyleMobileLabel: 'Mobile Layout',
  mobileStyleMobileDesc: 'Focused zero-scroll mobile touch layout.',
  mobileStyleDesktopLabel: 'Mobile Desktop-Style Layout',
  mobileStyleDesktopDesc: 'Adaptive desktop-style control dashboard tuned for Chrome Desktop Site & mobile PWAs.',
  chromeDesktopSiteDetected: 'Chrome Desktop Site detected — layout stays scaled for touch without tiny text.',
  mobileDisplaySettingsSection: 'Mobile Display',
  displaySetupBtn: 'Display Mode',
  splitScreenLockedPortraitNote: 'Split Screen adapts cleanly to the full allocated multi-window viewport.',
  languageTitle: 'Select Debate Language',
  languageSubtitle: 'Language governs team terminology, statuses, voice announcements, and match summary.',
  langIndonesian: 'Bahasa Indonesia',
  langEnglish: 'English',
  continueBtn: 'Continue',
  backBtn: 'Back',
  setupTitle: 'Setup Timer & Configuration',
  setupSubtitle: 'Configure Motion format, speech durations, POI rules, bells, and remote pairing.',
  launchDashboard: 'Open Monitor Control Dashboard',
  sectionMotionMode: '1. Motion Format & Teams',
  preparedMotionTitle: 'Prepared Motion',
  preparedMotionDesc: 'PRO & KONTRA teams are pre-assigned. Starts directly at debate stage.',
  impromptuMotionTitle: 'Impromptu Motion',
  impromptuMotionDesc: '7s team allocation spinner, 45s silent Motion presentation, and Case Building.',
  teamProNameLabel: 'PRO Team Name (Optional)',
  teamKontraNameLabel: 'KONTRA Team Name (Optional)',
  team1NameLabel: 'Team 1 Name',
  team2NameLabel: 'Team 2 Name',
  teamNamePlaceholderPro: 'e.g. Team A (optional)',
  teamNamePlaceholderKontra: 'e.g. Team B (optional)',
  teamNamePlaceholder1: 'Enter Team 1 name',
  teamNamePlaceholder2: 'Enter Team 2 name',
  preparedPairValidationError: 'For Prepared Motion, enter both PRO and KONTRA team names as a pair, or leave both empty.',
  impromptuTeamsValidationError: 'For Impromptu Motion, enter both Team 1 and Team 2 names before launching.',
  motionHeading: 'Motion',
  motionTextToggleLabel: 'Display Motion Text On Screen',
  motionTextToggleDesc: 'Type manually or use voice-to-text transcription for the 45-second Motion reveal.',
  motionTextareaPlaceholder: 'Enter Motion text here...',
  voiceToTextBtn: 'Voice to Text',
  voiceToTextListening: 'Listening... speak the Motion clearly',
  voiceToTextStop: 'Stop Microphone',
  voiceToTextUnsupported: 'Speech recognition is unavailable in this browser. Please type the Motion manually.',
  voiceToTextDenied: 'Microphone access denied. Enable mic permission or type the Motion manually.',
  caseBuildingDurationLabel: 'Case Building Duration',
  caseBuildingDurationDesc: 'Preparation countdown prior to speeches (automatic milestone bells enabled).',
  sectionTeams: '2. Team Introduction Setup',
  sectionSpeechDurations: '3. Speech Durations',
  sectionPoi: '4. POI / Interruption Settings',
  sectionOvertime: '5. Overtime Settings',
  sectionVoice: '6. Automatic Voice System',
  sectionBell: '7. Bell System',
  sectionSummary: '8. Configuration Summary',
  sectionRemote: '9. Remote Control',
  teamIntroLabel: 'Team Introduction (Optional)',
  teamIntroDesc: 'Add untimed PRO and KONTRA team introductions before First Speaker.',
  sharedDurationNote: 'The same duration applies equally to both PRO and KONTRA.',
  speaker1: 'First Speaker (Opening Statement)',
  speaker2: 'Second Speaker (First Rebuttal)',
  speaker3: 'Third Speaker (Second Rebuttal)',
  closingSpeech: 'Closing Statement',
  teamIntro: 'Team Introduction',
  teamPro: 'PRO',
  teamKontra: 'KONTRA',
  minutes: 'Min',
  seconds: 'Sec',
  poiStatusLabel: 'POI Status',
  poiConfirmationLabel: 'KONFIRMASI INTERUPSI (Accept/Decline)',
  poiConfirmationDesc: 'When ON, pressing POI OFFERED asks for ACCEPT / DECLINE before pausing the main clock.',
  on: 'ON',
  off: 'OFF',
  poiDurationLabel: 'POI Duration',
  poiOpenAfterLabel: 'POI Opens After',
  poiCloseBeforeLabel: 'POI Closes Before End',
  poiAllowedSpeakersLabel: 'Interruptible Speakers & Quota',
  poiQuotaLabel: 'Quota per Speaker',
  poiQuotaUnlimited: 'Unlimited',
  poiQuotaMaxPrefix: 'Max',
  poiQuotaTimesUnit: 'times',
  poiCounterPrefix: 'POI',
  poiRemainingPrefix: 'REMAINING',
  poiLimitPrefix: 'LIMIT',
  poiClosingDisabledNote: 'Closing Statement cannot be interrupted.',
  poiWindowWarning: 'Open time + closing window exceeds the shortest selected speech duration.',
  overtimeStatusLabel: 'Overtime',
  overtimeDurationLabel: 'Overtime Duration',
  bellTypeElectronic: 'Electronic Bell',
  bellTypeGavel: 'Gavel / Court Hammer Knock',
  volumeLabel: 'Volume',
  previewBell: 'Preview Bell',
  poiBuzzerLabel: 'Interruption Time-Up Buzzer',
  poiBuzzerDesc: 'Play the buzzer when the interruption timer ends automatically.',
  previewPoiBuzzer: 'Preview Buzzer',
  voiceProfileLabel: 'Voice Character',
  voiceClassic: 'Classic Formal',
  voiceAlto: 'Clear Alto',
  voiceBaritone: 'Firm Baritone',
  previewVoice: 'Preview Voice',
  previewAllAnnouncements: 'Preview All Announcements',
  enableRemoteBtn: 'Enable Remote Control & Generate QR',
  resetRemoteBtn: 'Regenerate Session Token',
  remoteScanDesc: 'Scan the QR Code with a phone camera to connect automatically without login or PIN.',
  remoteTokenActive: 'Remote Session Active',
  remoteNotEnabled: 'Remote Control has not been activated.',
  copyRemoteLink: 'Copy Link',
  copied: 'Copied',
  openRemoteInTab: 'Open Remote',
  sessionSequenceLabel: 'Match Speaker Sequence',
  spinnerStageTitle: 'TEAM SIDE ALLOCATION',
  spinnerStageSubtitle: 'Press START to spin the 7-second allocation wheel for PRO & KONTRA.',
  spinnerReadyPrompt: 'READY TO SPIN',
  spinnerSpinningStatus: 'ALLOCATING TEAMS...',
  spinnerWinnerLabel: 'SELECTED AS PRO SIDE',
  spinnerProSide: 'PRO TEAM',
  spinnerKontraSide: 'KONTRA TEAM',
  motionStageTitle: 'MOTION PRESENTATION',
  motionStageSilentBadge: 'SILENT · NO BELLS OR VOICE',
  motionJudgeReadsNotice: 'The adjudicator will announce the Motion directly to participants.',
  motionEarlyProceedConfirm: 'Motion presentation time remains. Proceed to Case Building ({duration})?',
  motionExpiredChoicePrompt: 'The 45-second Motion timer finished. Keep viewing or proceed to Case Building?',
  motionKeepViewing: 'Keep Viewing',
  motionProceedToCaseBuilding: 'Proceed to Case Building',
  caseBuildingTitle: 'CASE BUILDING',
  caseBuildingSubtitle: 'Team preparation period before speeches begin.',
  caseBuildingReadyStatus: 'READY · PRESS START',
  statusSpeaking: 'CURRENTLY SPEAKING',
  statusPaused: 'PAUSED',
  statusIdle: 'READY TO START',
  statusTimeUp: 'TIME IS UP',
  statusOvertime: 'OVERTIME',
  statusCompleted: 'MATCH COMPLETED',
  statusIntroNoLimit: 'TEAM INTRODUCTION · UNTIMED',
  poiBeforeOpenTitle: 'POI CLOSED',
  poiBeforeOpenDesc: 'POI window has not opened yet',
  poiClosedTitle: 'POI CLOSED',
  poiClosedDesc: 'POI has ended',
  poiOpenTitle: 'POI OPEN',
  poiOpenDesc: 'Points of Information may be offered',
  poiPendingTitle: 'POI REQUEST PENDING',
  poiPendingDesc: 'Awaiting confirmation: ACCEPT or DECLINE',
  poiActiveTitle: 'POI ACTIVE',
  poiActiveDesc: 'Point of Information in progress',
  poiTimeTitle: 'POI TIME',
  poiQuotaExhaustedTitle: 'POI QUOTA EXHAUSTED',
  poiQuotaExhaustedDesc: 'Maximum POI limit reached for this speaker',
  poiDisabledTitle: 'POI OFF',
  poiDisabledDesc: 'Points of Information disabled for this speech',
  poiUnavailableNotice: 'POI is not available yet',
  startTimer: 'START',
  pauseTimer: 'PAUSE',
  resumeTimer: 'RESUME',
  resetTimer: 'RESET',
  startPoi: 'POI OFFERED',
  landscapePoiLabel: 'POI',
  acceptPoi: 'ACCEPT',
  declinePoi: 'DECLINE',
  cancelPoiRequest: 'CANCEL REQUEST',
  endPoi: 'END POI',
  poiUnavailableBtn: 'POI NOT AVAILABLE',
  previousSession: 'PREVIOUS',
  nextSession: 'NEXT',
  previousSpeakerLabel: 'Previous',
  nextSpeakerLabel: 'Next',
  sessionCounter: 'Session',
  menuTime: 'Time',
  menuNavigation: 'Navigation',
  menuSettings: 'Settings',
  menuMore: 'More',
  landscapeMoreBtn: 'More',
  addTime: 'Add Time',
  subtractTime: 'Subtract Time',
  setRemainingTime: 'Set Remaining Time',
  restoreInitialDuration: 'Restore Initial Duration',
  stopMainTimer: 'Stop Main Timer',
  selectSpeaker: 'Select Speaker',
  skipSession: 'Skip Session',
  repeatSession: 'Repeat Session',
  returnToActiveSession: 'Return to Active Session',
  pauseOvertime: 'Pause Overtime',
  resumeOvertime: 'Resume Overtime',
  stopOvertime: 'Stop Overtime',
  setOvertimeRemaining: 'Set Overtime Remaining',
  activityHistory: 'Activity History',
  noHistoryYet: 'No match activity recorded yet.',
  connectionStatus: 'Connection Status',
  online: 'Online',
  offline: 'Offline Mode',
  monitorOnline: 'Monitor Active',
  remoteConnected: 'Remote Connected',
  remoteWaiting: 'Waiting for Remote',
  syncActive: 'Realtime Sync Active',
  syncLocalOnly: 'Local Sync',
  endSession: 'End Session',
  endMatchManual: 'End Debate Manually',
  restartMatch: 'Restart Debate',
  disconnectRemote: 'Disconnect Remote Control',
  fullscreenEnter: 'Enter Fullscreen',
  fullscreenExit: 'Exit Fullscreen',
  activateAudio: 'Enable Audio',
  audioReady: 'Audio Ready',
  close: 'Close',
  cancel: 'Cancel',
  apply: 'Apply',
  confirm: 'Confirm',
  confirmEndMatch: 'Are you sure you want to end this debate match?',
  cancelMatchAction: 'Cancel Match',
  confirmCancelMatch: 'Cancel this match? It will stop without a result and cannot be resumed.',
  matchCancelledTitle: 'Match Cancelled',
  matchCancelledDesc: 'The match was stopped without a result. Returning to match setup.',
  statsLiveTitle: 'Live Statistics',
  statsSessionsDone: 'Sessions done',
  statsSessionsRemaining: 'Sessions left',
  statsSessionsSkipped: 'Sessions skipped',
  statsPoiPro: 'POI received by PRO',
  statsPoiKontra: 'POI received by CON',
  sessionStateDone: 'Done',
  sessionStateActive: 'Active',
  sessionStateSkipped: 'Skipped',
  sessionStateUpcoming: 'Upcoming',
  cmdSent: 'SENT',
  cmdReceived: 'RECEIVED',
  cmdSuccess: 'SUCCESS',
  cmdFailed: 'FAILED',
  cmdFailOffline: 'No internet connection.',
  cmdFailTimeout: 'Server did not respond.',
  cmdFailNoAck: 'Target device did not confirm.',
  cmdFailRejected: 'Command cannot be applied in the current state.',
  bellTypeScopeHint: 'This choice applies to the WHOLE match: POI window open (1x), close (2x), time warnings, and time up (3x). The POI-ended buzzer stays separate.',
  soundTestPlaying: 'Monitor is playing the sound test.',
  soundTestNoMonitor: 'Monitor is not connected — the sound test cannot be performed.',
  soundTestOffline: 'No internet connection — the sound test cannot be sent.',
  durationPanelTitle: 'Per-Session Durations & Rules',
  durationCurrent: 'Current',
  durationNew: 'New',
  durationSave: 'Save',
  durationConfirm: 'Confirm & save',
  durationActiveNote: 'Active session: remaining time shifts by the difference.',
  durationRangeSession: 'Range 00:10 – 60:00',
  durationRangePoi: 'Range 00:05 – 05:00',
  durationRangeOvertime: 'Range 00:05 – 10:00',
  durationCaseBuilding: 'Case Building duration',
  durationPoi: 'POI duration',
  durationOvertime: 'Overtime duration',
  durationNextOnly: 'Applies to upcoming sessions/stages.',
  durationOfflineNote: 'A change counts as successful only after the target device confirms it (see the status at the top).',
  durationSessionLocked: 'Session finished/skipped',
  caseBuildingEnterConfirm: 'Enter Case Building? Time available: {duration}. The timer starts only after you press Start.',
  caseBuildingStartConfirm: 'Case Building is still running/paused. Proceed to the first debate session?',
  cmdFailConflict: 'Discarded due to conflict: Remote changed the match while Monitor was offline.',
  cmdWaitingDevice: 'waiting for target device',
  cfgErrSpeakerRange: 'Speaker durations must be 00:10 – 60:00.',
  cfgErrClosingRange: 'Closing duration must be 00:10 – 60:00.',
  cfgErrCaseBuildingRange: 'Case Building duration must be 00:10 – 60:00.',
  cfgErrPoiDuration: 'POI duration must be 5 – 300 seconds.',
  cfgErrPoiWindow: 'POI window (open + close) must be shorter than the speaker duration.',
  cfgErrPoiNoSpeaker: 'Select at least one speaker that can be interrupted.',
  cfgErrOvertimeRange: 'Overtime must be 5 – 600 seconds.',
  settingsFixErrors: 'Fix the following before saving:',
  confirmRestartMatch: 'Are you sure you want to restart the entire debate match?',
  confirmResetTimer: 'Reset the current speaker timer back to its initial duration?',
  confirmSwitchWhileRunning: 'Timer is currently running. Are you sure you want to switch sessions?',
  confirmActiveDurationChange: 'Active session duration changed. Choose how to apply this change:',
  confirmDisconnectRemote: 'Disconnect the current Remote Control and revoke the session token?',
  applyToCurrentSession: 'Apply to Active & Upcoming Sessions',
  applyToNextSessions: 'Apply to Upcoming Sessions Only',
  summaryTitle: 'MATCH COMPLETED',
  summarySubtitle: 'Official timekeeping summary, team comparison, and POI records.',
  summarySectionStats: 'MATCH STATISTICS',
  summarySectionTeamCompare: 'TEAM COMPARISON',
  summarySectionDetails: 'SESSION BREAKDOWN',
  summaryLanguage: 'Language',
  summaryModeLabel: 'Motion Format',
  summaryFinalStatus: 'Status',
  summaryTotalPois: 'Total POIs',
  summaryTotalOvertime: 'Total Overtime',
  summaryTotalSpeechTime: 'Total Elapsed Time',
  summaryColSession: 'Session',
  summaryColTeam: 'Team',
  summaryColInitial: 'Initial',
  summaryColActual: 'Actual',
  summaryColRemaining: 'Remaining Time',
  summaryColPois: 'POIs',
  summaryColOvertime: 'Overtime',
  summaryColStatus: 'Status',
  summaryExhausted: 'EXHAUSTED',
  statusSelesaiNormal: 'COMPLETED NORMAL',
  statusDihabiskan: 'EXHAUSTED',
  statusUsingOvertime: 'OVERTIME USED',
  statusDilewati: 'SKIPPED',
  summaryExportPdf: 'EXPORT REPORT',
  summaryRematch: 'REMATCH',
  summaryNewMatch: 'NEW MATCH',
  summaryHome: 'BACK TO HOME',
  summaryViewHistory: 'VIEW HISTORY',
  sourceMonitor: 'Monitor',
  sourceRemote: 'Remote',
  sourceSystem: 'Automatic System',
  installApp: 'Install App',
  announcements: {
    POI_WINDOW_OPENED: 'POI Open.',
    POI_STARTED: 'Please proceed.',
    POI_WINDOW_CLOSED: 'POI has ended.',
    POI_ENDED: 'POI has ended.',
    POI_ENDED_AUTO: 'Time.',
    POI_UNAVAILABLE: 'POI is not available yet.',
    OVERTIME_STARTED: 'Overtime has started.',
    WARNING_1_BELL: '',
    WARNING_2_BELLS: '',
    CASE_BUILDING_TIME_UP: 'Time is up.',
    TIME_UP: 'Time is up. Time is up.',
    OVERTIME_ENDED: 'Overtime has ended. Time is up. Time is up.',
    FINAL_TIME_UP: 'Time is up. Time is up. The debate has concluded.',
    DEBATE_CONCLUDED: 'The debate has concluded.',
  },
};

export function getTranslations(lang: DebateLanguage): Translations {
  return lang === 'en' ? EN_TRANSLATIONS : ID_TRANSLATIONS;
}

export function getTeamLabel(team: TeamSide, lang: DebateLanguage, customName?: string): string {
  const t = getTranslations(lang);
  const base = team === 'PRO' ? t.teamPro : t.teamKontra;
  const trimmed = customName?.trim();
  return trimmed ? `${base} (${trimmed})` : base;
}

export function getRoleLabel(role: SpeakerRole, lang: DebateLanguage): string {
  const t = getTranslations(lang);
  switch (role) {
    case 'INTRO':
      return t.teamIntro;
    case 'SPEAKER_1':
      return t.speaker1;
    case 'SPEAKER_2':
      return t.speaker2;
    case 'SPEAKER_3':
      return t.speaker3;
    case 'CLOSING':
      return t.closingSpeech;
  }
}

export function formatSessionLabel(
  session: DebateSession,
  lang: DebateLanguage,
  teamNames?: { pro?: string; kontra?: string }
): string {
  const custom = session.team === 'PRO' ? teamNames?.pro : teamNames?.kontra;
  return `${getTeamLabel(session.team, lang, custom)} · ${getRoleLabel(session.role, lang)}`;
}
