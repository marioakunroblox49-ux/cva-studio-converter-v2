import type { Locale } from "@/types/audio";

export interface Dictionary {
  brand: string;
  subtitle: string;
  nav: {
    processor: string;
    multilink: string;
    upload: string;
    history: string;
    export: string;
    settings: string;
    guide: string;
  };
  apiBadge: {
    connected: string;
    unconfigured: string;
    error: string;
  };
  dropzone: {
    title: string;
    subtitle: string;
    formats: string;
    browse: string;
  };
  controls: {
    title: string;
    resetDefault: string;
    lockedPreset: string;
    speedMultiplier: string;
    playbackSpeed: string;
    outputFormat: string;
    pitchMode: string;
    pitchClassic: string;
    pitchClassicDesc: string;
    pitchPreserve: string;
    pitchPreserveDesc: string;
    descriptionTemplate: string;
    descriptionHint: string;
  };
  queue: {
    title: string;
    empty: string;
    clearAll: string;
    processAll: string;
    processing: string;
    downloadZip: string;
    zipping: string;
    globalProgress: string;
    columns: {
      track: string;
      duration: string;
      speed: string;
      playback: string;
      output: string;
      status: string;
      preview: string;
      actions: string;
    };
    status: {
      pending: string;
      processing: string;
      done: string;
      error: string;
    };
    remove: string;
    downloadOne: string;
    reprocess: string;
  };
  upload: {
    title: string;
    subtitle: string;
    startUpload: string;
    uploading: string;
    readyCount: string;
    uploadedCount: string;
    missingApiKey: string;
    missingOwnerId: string;
    goToSettings: string;
    noProcessedFiles: string;
    rateLimitInfo: string;
    columns: {
      track: string;
      description: string;
      status: string;
      assetId: string;
      action: string;
    };
    status: {
      idle: string;
      uploading: string;
      polling: string;
      done: string;
      error: string;
    };
    retryOne: string;
    copyId: string;
    copied: string;
  };
  export: {
    title: string;
    subtitle: string;
    includeUnuploaded: string;
    copyCode: string;
    copied: string;
    downloadFile: string;
    formats: {
      luau: string;
      json: string;
      csv: string;
    };
    emptyNotice: string;
  };
  settings: {
    title: string;
    subtitle: string;
    apiKeyLabel: string;
    apiKeyPlaceholder: string;
    ownerTypeLabel: string;
    personalAccount: string;
    groupAccount: string;
    userIdLabel: string;
    groupIdLabel: string;
    targetNameLabel: string;
    targetNamePlaceholder: string;
    concurrencyLabel: string;
    delayLabel: string;
    testConnection: string;
    testing: string;
    saveNotice: string;
    securityNotice: string;
    permissionsHint: string;
    profilesTitle: string;
    noProfiles: string;
    activeBadge: string;
    connectedBadge: string;
    switchBtn: string;
    editBtn: string;
    deleteBtn: string;
    formAddTitle: string;
    formEditTitle: string;
    profileLabel: string;
    profileLabelPlaceholder: string;
    saveAndActivate: string;
    cancelEdit: string;
    quickActivePrefix: string;
    quickManageLink: string;
  };
  multilink: {
    title: string;
    subtitle: string;
    placeholder: string;
    autoUploadToggle: string;
    processAndUpload: string;
    processOnly: string;
    running: string;
    clear: string;
    detectedLinks: string;
    liveResultsTitle: string;
    copyAllResults: string;
    copiedAll: string;
    emptyResults: string;
    missingApiWarning: string;
    columns: {
      platform: string;
      title: string;
      status: string;
      assetId: string;
      playback: string;
      actions: string;
    };
    pipeline: {
      pending: string;
      extracting: string;
      downloading: string;
      converting: string;
      uploading: string;
      done: string;
      error: string;
    };
    copyId: string;
    copyLuauLine: string;
    copied: string;
    retry: string;
    retryFailed: string;
    summary: {
      headerPrefix: string;
      tracksUnit: string;
      completedIn: string;
      seconds: string;
      target: string;
      speedLabel: string;
      formatLabel: string;
      storeLink: string;
      bulkIdsTitle: string;
      copyBulkIds: string;
    };
  };
  moderation: {
    checkButton: string;
    checking: string;
    approved: string;
    reviewing: string;
    moderated: string;
    unknown: string;
    defaultReason: string;
  };
  history: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    filterAll: string;
    filterActive: string;
    filterModerated: string;
    allPlatforms: string;
    bulkCheckModeration: string;
    copyActiveIds: string;
    exportAllLuau: string;
    empty: string;
    columns: {
      title: string;
      assetId: string;
      platform: string;
      params: string;
      target: string;
      uploadedBy: string;
      uploadedAt: string;
      moderation: string;
      actions: string;
    };
    openStore: string;
    recheckModeration: string;
    exportOneLuau: string;
    deleteItem: string;
  };
  auth: {
    memberBadge: string;
    editProfile: string;
    logout: string;
    subtitle: string;
    loginTab: string;
    registerTab: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    usernameLabel: string;
    usernamePlaceholder: string;
    passwordLabel: string;
    passwordLoginPlaceholder: string;
    passwordRegisterPlaceholder: string;
    loginButton: string;
    registerButton: string;
    saveProfile: string;
    processing: string;
    validationError: string;
    passwordLengthError: string;
  };
  errors: {
    ffmpegLoad: string;
    invalidFile: string;
  };
}

const id: Dictionary = {
  brand: "CVA STUDIO CONVERTER V2",
  subtitle: "Roblox Audio Processor & Open Cloud Uploader",
  nav: {
    processor: "Bulk Processor",
    multilink: "Multi-Link Auto",
    upload: "Auto-Upload",
    history: "Riwayat Upload",
    export: "Export Luau",
    settings: "Pengaturan API",
    guide: "Panduan",
  },
  apiBadge: {
    connected: "API Terhubung",
    unconfigured: "API Belum Diatur",
    error: "API Bermasalah",
  },
  dropzone: {
    title: "Tarik dan lepas file audio di sini",
    subtitle: "Mendukung pemrosesan massal puluhan file secara bersamaan di browser",
    formats: "MP3, WAV, OGG, M4A",
    browse: "Pilih File Audio",
  },
  controls: {
    title: "Parameter Konversi Global",
    resetDefault: "Reset Default (2.3x / OGG 256)",
    lockedPreset: "Preset Default Studio",
    speedMultiplier: "Speed Multiplier",
    playbackSpeed: "Roblox PlaybackSpeed",
    outputFormat: "Format & Bitrate Output",
    pitchMode: "Mode Pemrosesan Pitch",
    pitchClassic: "Classic Speed-Up (Bypass Style)",
    pitchClassicDesc: "Ubah sample rate (asetrate) — nada ikut naik, suara bersih tanpa artefak",
    pitchPreserve: "Preserve Pitch (Tempo Only)",
    pitchPreserveDesc: "Ubah tempo (atempo) dengan mempertahankan tinggi nada asli",
    descriptionTemplate: "Template Metadata Description",
    descriptionHint: "Dikirim otomatis ke field description Roblox Open Cloud saat upload",
  },
  queue: {
    title: "Antrean Pemrosesan Audio",
    empty: "Belum ada file audio dalam antrean. Tambahkan file melalui dropzone di atas.",
    clearAll: "Bersihkan Antrean",
    processAll: "Proses Semua",
    processing: "Memproses...",
    downloadZip: "Download Semua (ZIP)",
    zipping: "Mengemas ZIP...",
    globalProgress: "Progres Global",
    columns: {
      track: "Nama Lagu (Judul Roblox)",
      duration: "Durasi",
      speed: "Speed",
      playback: "PlaybackSpeed",
      output: "Output",
      status: "Status",
      preview: "Preview",
      actions: "Aksi",
    },
    status: {
      pending: "Menunggu",
      processing: "Memproses",
      done: "Selesai",
      error: "Error",
    },
    remove: "Hapus",
    downloadOne: "Unduh",
    reprocess: "Proses Ulang",
  },
  upload: {
    title: "Roblox Open Cloud Auto-Upload",
    subtitle: "Unggah massal audio hasil konversi dengan proteksi rate-limit dan polling Asset ID otomatis",
    startUpload: "Mulai Auto-Upload",
    uploading: "Mengunggah...",
    readyCount: "Siap Upload",
    uploadedCount: "Berhasil Upload",
    missingApiKey: "API Key Roblox Open Cloud belum diisi.",
    missingOwnerId: "User ID atau Group ID target kepemilikan belum diisi.",
    goToSettings: "Buka Pengaturan API",
    noProcessedFiles: "Belum ada file yang selesai diproses. Jalankan Bulk Processor terlebih dahulu.",
    rateLimitInfo: "Proteksi Rate-Limit aktif dengan auto-retry hingga 3x per file",
    columns: {
      track: "Judul Asset",
      description: "Metadata Description",
      status: "Status Upload",
      assetId: "Roblox Asset ID",
      action: "Aksi",
    },
    status: {
      idle: "Siap",
      uploading: "Mengirim",
      polling: "Verifikasi ID",
      done: "Terunggah",
      error: "Gagal",
    },
    retryOne: "Coba Lagi",
    copyId: "Salin ID",
    copied: "Tersalin",
  },
  export: {
    title: "Export Modul Luau & Playlist Manager",
    subtitle: "Salin tabel --!strict Luau siap pakai untuk Roblox Studio atau unduh sebagai JSON / CSV",
    includeUnuploaded: "Sertakan lagu yang belum memiliki Asset ID",
    copyCode: "Salin Kode",
    copied: "Tersalin",
    downloadFile: "Unduh File",
    formats: {
      luau: "Luau (--!strict)",
      json: "JSON",
      csv: "CSV",
    },
    emptyNotice: "Belum ada track yang siap diekspor. Unggah audio atau aktifkan opsi sertakan track tanpa Asset ID.",
  },
  settings: {
    title: "Pengaturan Roblox Open Cloud API",
    subtitle: "Konfigurasi kredensial dan batas konkurensi untuk endpoint apis.roblox.com/assets/v1/assets",
    apiKeyLabel: "Roblox Open Cloud API Key",
    apiKeyPlaceholder: "Masukkan x-api-key Roblox Open Cloud Anda",
    ownerTypeLabel: "Target Kepemilikan (Owner Type)",
    personalAccount: "Personal Account (User ID)",
    groupAccount: "Group (Group ID)",
    userIdLabel: "Roblox User ID",
    groupIdLabel: "Roblox Group ID",
    targetNameLabel: "Nama Target (Opsional untuk Summary)",
    targetNamePlaceholder: "Contoh: CVA Studio Audio",
    concurrencyLabel: "Konkurensi Upload Paralel",
    delayLabel: "Jeda Antar Request (ms)",
    testConnection: "Test Connection",
    testing: "Menguji Koneksi...",
    saveNotice: "Pengaturan tersimpan otomatis di localStorage browser Anda.",
    securityNotice: "API Key tidak pernah disimpan di server; hanya diteruskan melalui proxy lokal untuk menghindari CORS.",
    permissionsHint: "Pastikan API Key memiliki permission assets:read dan assets:write.",
    profilesTitle: "Daftar Profil API Key Tersimpan",
    noProfiles: "Belum ada profil API Key tersimpan. Tambahkan profil baru di bawah ini.",
    activeBadge: "Aktif",
    connectedBadge: "Connected",
    switchBtn: "Gunakan",
    editBtn: "Edit",
    deleteBtn: "Hapus",
    formAddTitle: "Tambah Profil API Key Baru",
    formEditTitle: "Edit Profil API Key",
    profileLabel: "Nama / Label Profil",
    profileLabelPlaceholder: "Contoh: Akun Utama atau Group CVA STUDIO",
    saveAndActivate: "Simpan & Aktifkan",
    cancelEdit: "Batal",
    quickActivePrefix: "Active",
    quickManageLink: "+ Kelola / Tambah API Key",
  },
  multilink: {
    title: "Multi-Link Extractor & Auto-Upload",
    subtitle: "Tempel banyak link YouTube, Spotify, SoundCloud, Instagram, TikTok, atau platform lainnya (satu link per baris)",
    placeholder: "https://www.youtube.com/watch?v=...\nhttps://open.spotify.com/track/...\nhttps://soundcloud.com/...\nhttps://www.instagram.com/reel/...",
    autoUploadToggle: "Langsung Auto-Upload ke Roblox setelah konversi",
    processAndUpload: "Proses & Auto-Upload",
    processOnly: "Ekstrak & Konversi Saja",
    running: "Menjalankan Pipeline...",
    clear: "Bersihkan",
    detectedLinks: "Link Terdeteksi",
    liveResultsTitle: "Hasil Upload (Live Results)",
    copyAllResults: "Copy Semua Hasil",
    copiedAll: "Semua Tersalin",
    emptyResults: "Tempel link di atas dan tekan Proses & Auto-Upload untuk memulai pipeline otomatis.",
    missingApiWarning: "API Key atau Target User/Group ID belum diatur. Buka Pengaturan API agar auto-upload berjalan.",
    columns: {
      platform: "Platform",
      title: "Judul Lagu (Real Title)",
      status: "Status Pipeline",
      assetId: "Roblox Asset ID",
      playback: "PlaybackSpeed",
      actions: "Aksi Cepat",
    },
    pipeline: {
      pending: "Menunggu",
      extracting: "Mengambil Judul...",
      downloading: "Mengunduh...",
      converting: "Konversi...",
      uploading: "Uploading ke Roblox...",
      done: "Selesai",
      error: "Error",
    },
    copyId: "Copy ID",
    copyLuauLine: "Copy Line Luau",
    copied: "Tersalin",
    retry: "Retry",
    retryFailed: "Retry Gagal",
    summary: {
      headerPrefix: "Auto-Upload Roblox",
      tracksUnit: "tracks",
      completedIn: "Completed in",
      seconds: "seconds",
      target: "Target",
      speedLabel: "Speed",
      formatLabel: "Format",
      storeLink: "Store",
      bulkIdsTitle: "Bulk Copy Raw IDs",
      copyBulkIds: "Salin Semua ID",
    },
  },
  moderation: {
    checkButton: "Cek Status Moderasi",
    checking: "Memeriksa...",
    approved: "Aktif",
    reviewing: "Menunggu Review",
    moderated: "Moderated",
    unknown: "Belum Dicek",
    defaultReason: "Audio dihapus atau ditolak oleh moderasi Roblox.",
  },
  history: {
    title: "Riwayat Upload Roblox",
    subtitle: "Catatan permanen seluruh aset yang berhasil di-upload beserta status moderasi",
    searchPlaceholder: "Cari judul lagu atau Asset ID...",
    filterAll: "Semua",
    filterActive: "Aktif",
    filterModerated: "Moderasi",
    allPlatforms: "Semua Platform",
    bulkCheckModeration: "Bulk Cek Moderasi",
    copyActiveIds: "Copy Semua ID Aktif",
    exportAllLuau: "Export Semua ke Luau",
    empty: "Belum ada riwayat upload tersimpan.",
    columns: {
      title: "Judul Lagu",
      assetId: "Roblox Asset ID",
      platform: "Platform",
      params: "Parameter",
      target: "Target",
      uploadedBy: "Diunggah Oleh",
      uploadedAt: "Waktu Upload",
      moderation: "Moderasi",
      actions: "Aksi",
    },
    openStore: "Buka di Creator Store",
    recheckModeration: "Cek Status Moderasi Ulang",
    exportOneLuau: "Export ke Luau",
    deleteItem: "Hapus",
  },
  auth: {
    memberBadge: "CVA Member",
    editProfile: "Edit Profil",
    logout: "Keluar",
    subtitle:
      "Masuk atau daftar akun CVA STUDIO untuk menyimpan riwayat upload dan menggunakan seluruh fitur converter.",
    loginTab: "Masuk",
    registerTab: "Daftar",
    fullNameLabel: "Nama Lengkap",
    fullNamePlaceholder: "Masukkan nama lengkap",
    usernameLabel: "Username",
    usernamePlaceholder: "Masukkan username",
    passwordLabel: "Password",
    passwordLoginPlaceholder: "Masukkan password",
    passwordRegisterPlaceholder: "Minimal 6 karakter",
    loginButton: "Masuk",
    registerButton: "Daftar",
    saveProfile: "Simpan Profil",
    processing: "Memproses...",
    validationError: "Semua kolom wajib diisi.",
    passwordLengthError: "Password minimal 6 karakter.",
  },
  errors: {
    ffmpegLoad: "Gagal memuat engine FFmpeg.wasm. Periksa koneksi internet atau coba muat ulang halaman.",
    invalidFile: "Format file tidak didukung. Gunakan MP3, WAV, OGG, atau M4A.",
  },
};

const en: Dictionary = {
  brand: "CVA STUDIO CONVERTER V2",
  subtitle: "Roblox Audio Processor & Open Cloud Uploader",
  nav: {
    processor: "Bulk Processor",
    multilink: "Multi-Link Auto",
    upload: "Auto-Upload",
    history: "Upload History",
    export: "Export Luau",
    settings: "API Settings",
    guide: "Guide",
  },
  apiBadge: {
    connected: "API Connected",
    unconfigured: "API Not Set",
    error: "API Error",
  },
  dropzone: {
    title: "Drag and drop audio files here",
    subtitle: "Supports bulk client-side processing for dozens of files simultaneously",
    formats: "MP3, WAV, OGG, M4A",
    browse: "Select Audio Files",
  },
  controls: {
    title: "Global Conversion Parameters",
    resetDefault: "Reset Default (2.3x / OGG 256)",
    lockedPreset: "Studio Default Preset",
    speedMultiplier: "Speed Multiplier",
    playbackSpeed: "Roblox PlaybackSpeed",
    outputFormat: "Output Format & Bitrate",
    pitchMode: "Pitch Processing Mode",
    pitchClassic: "Classic Speed-Up (Bypass Style)",
    pitchClassicDesc: "Adjust sample rate (asetrate) — shifts pitch up cleanly without artifacts",
    pitchPreserve: "Preserve Pitch (Tempo Only)",
    pitchPreserveDesc: "Adjust tempo (atempo) while preserving original pitch",
    descriptionTemplate: "Metadata Description Template",
    descriptionHint: "Automatically sent to the Roblox Open Cloud description field on upload",
  },
  queue: {
    title: "Audio Processing Queue",
    empty: "No audio files in queue. Add files using the dropzone above.",
    clearAll: "Clear Queue",
    processAll: "Process All",
    processing: "Processing...",
    downloadZip: "Download All (ZIP)",
    zipping: "Packing ZIP...",
    globalProgress: "Global Progress",
    columns: {
      track: "Track Name (Roblox Title)",
      duration: "Duration",
      speed: "Speed",
      playback: "PlaybackSpeed",
      output: "Output",
      status: "Status",
      preview: "Preview",
      actions: "Actions",
    },
    status: {
      pending: "Pending",
      processing: "Processing",
      done: "Done",
      error: "Error",
    },
    remove: "Remove",
    downloadOne: "Download",
    reprocess: "Reprocess",
  },
  upload: {
    title: "Roblox Open Cloud Auto-Upload",
    subtitle: "Bulk upload converted audio with rate-limit protection and automatic Asset ID polling",
    startUpload: "Start Auto-Upload",
    uploading: "Uploading...",
    readyCount: "Ready to Upload",
    uploadedCount: "Uploaded",
    missingApiKey: "Roblox Open Cloud API Key is not configured.",
    missingOwnerId: "Target User ID or Group ID is not configured.",
    goToSettings: "Open API Settings",
    noProcessedFiles: "No processed files ready. Run Bulk Processor first.",
    rateLimitInfo: "Rate-limit protection active with up to 3x auto-retry per file",
    columns: {
      track: "Asset Title",
      description: "Metadata Description",
      status: "Upload Status",
      assetId: "Roblox Asset ID",
      action: "Action",
    },
    status: {
      idle: "Ready",
      uploading: "Uploading",
      polling: "Polling ID",
      done: "Uploaded",
      error: "Failed",
    },
    retryOne: "Retry",
    copyId: "Copy ID",
    copied: "Copied",
  },
  export: {
    title: "Export Luau Module & Playlist Manager",
    subtitle: "Copy ready-to-use --!strict Luau table for Roblox Studio or download as JSON / CSV",
    includeUnuploaded: "Include tracks without an Asset ID",
    copyCode: "Copy Code",
    copied: "Copied",
    downloadFile: "Download File",
    formats: {
      luau: "Luau (--!strict)",
      json: "JSON",
      csv: "CSV",
    },
    emptyNotice: "No tracks ready for export. Upload audio or enable including tracks without an Asset ID.",
  },
  settings: {
    title: "Roblox Open Cloud API Settings",
    subtitle: "Configure credentials and concurrency limits for apis.roblox.com/assets/v1/assets",
    apiKeyLabel: "Roblox Open Cloud API Key",
    apiKeyPlaceholder: "Enter your Roblox Open Cloud x-api-key",
    ownerTypeLabel: "Owner Type",
    personalAccount: "Personal Account (User ID)",
    groupAccount: "Group (Group ID)",
    userIdLabel: "Roblox User ID",
    groupIdLabel: "Roblox Group ID",
    targetNameLabel: "Target Name (Optional for Summary)",
    targetNamePlaceholder: "Example: CVA Studio Audio",
    concurrencyLabel: "Parallel Upload Concurrency",
    delayLabel: "Delay Between Requests (ms)",
    testConnection: "Test Connection",
    testing: "Testing Connection...",
    saveNotice: "Settings are automatically saved in your browser localStorage.",
    securityNotice: "Your API Key is never stored on the server; it is only proxied to bypass CORS.",
    permissionsHint: "Ensure your API Key has assets:read and assets:write permissions.",
    profilesTitle: "Saved API Key Profiles",
    noProfiles: "No API Key profiles saved yet. Add a new profile below.",
    activeBadge: "Active",
    connectedBadge: "Connected",
    switchBtn: "Use",
    editBtn: "Edit",
    deleteBtn: "Delete",
    formAddTitle: "Add New API Key Profile",
    formEditTitle: "Edit API Key Profile",
    profileLabel: "Profile Name / Label",
    profileLabelPlaceholder: "Example: Main Account or CVA STUDIO Group",
    saveAndActivate: "Save & Activate",
    cancelEdit: "Cancel",
    quickActivePrefix: "Active",
    quickManageLink: "+ Manage / Add API Key",
  },
  multilink: {
    title: "Multi-Link Extractor & Auto-Upload",
    subtitle: "Paste multiple YouTube, Spotify, SoundCloud, Instagram, TikTok, or other audio/video links (one per line)",
    placeholder: "https://www.youtube.com/watch?v=...\nhttps://open.spotify.com/track/...\nhttps://soundcloud.com/...\nhttps://www.instagram.com/reel/...",
    autoUploadToggle: "Auto-Upload to Roblox immediately after conversion",
    processAndUpload: "Process & Auto-Upload",
    processOnly: "Extract & Convert Only",
    running: "Running Pipeline...",
    clear: "Clear",
    detectedLinks: "Detected Links",
    liveResultsTitle: "Upload Results (Live Results)",
    copyAllResults: "Copy All Results",
    copiedAll: "All Copied",
    emptyResults: "Paste links above and click Process & Auto-Upload to start the automatic pipeline.",
    missingApiWarning: "API Key or Target User/Group ID is not configured. Open API Settings for auto-upload.",
    columns: {
      platform: "Platform",
      title: "Track Title (Real Title)",
      status: "Pipeline Status",
      assetId: "Roblox Asset ID",
      playback: "PlaybackSpeed",
      actions: "Quick Actions",
    },
    pipeline: {
      pending: "Pending",
      extracting: "Fetching Title...",
      downloading: "Downloading...",
      converting: "Converting...",
      uploading: "Uploading to Roblox...",
      done: "Done",
      error: "Error",
    },
    copyId: "Copy ID",
    copyLuauLine: "Copy Luau Line",
    copied: "Copied",
    retry: "Retry",
    retryFailed: "Retry Failed",
    summary: {
      headerPrefix: "Auto-Upload Roblox",
      tracksUnit: "tracks",
      completedIn: "Completed in",
      seconds: "seconds",
      target: "Target",
      speedLabel: "Speed",
      formatLabel: "Format",
      storeLink: "Store",
      bulkIdsTitle: "Bulk Copy Raw IDs",
      copyBulkIds: "Copy All IDs",
    },
  },
  moderation: {
    checkButton: "Check Moderation",
    checking: "Checking...",
    approved: "Active",
    reviewing: "Pending Review",
    moderated: "Moderated",
    unknown: "Unchecked",
    defaultReason: "Audio removed or rejected by Roblox moderation.",
  },
  history: {
    title: "Roblox Upload History",
    subtitle: "Persistent log of all uploaded audio assets and their moderation status",
    searchPlaceholder: "Search track title or Asset ID...",
    filterAll: "All",
    filterActive: "Active",
    filterModerated: "Moderated",
    allPlatforms: "All Platforms",
    bulkCheckModeration: "Bulk Check Moderation",
    copyActiveIds: "Copy All Active IDs",
    exportAllLuau: "Export All to Luau",
    empty: "No upload history saved yet.",
    columns: {
      title: "Track Title",
      assetId: "Roblox Asset ID",
      platform: "Platform",
      params: "Parameters",
      target: "Target",
      uploadedBy: "Uploaded By",
      uploadedAt: "Uploaded At",
      moderation: "Moderation",
      actions: "Actions",
    },
    openStore: "Open in Creator Store",
    recheckModeration: "Recheck Moderation",
    exportOneLuau: "Export to Luau",
    deleteItem: "Delete",
  },
  auth: {
    memberBadge: "CVA Member",
    editProfile: "Edit Profile",
    logout: "Sign Out",
    subtitle:
      "Sign in or create a CVA STUDIO account to sync your upload history and access all converter tools.",
    loginTab: "Sign In",
    registerTab: "Sign Up",
    fullNameLabel: "Full Name",
    fullNamePlaceholder: "Enter full name",
    usernameLabel: "Username",
    usernamePlaceholder: "Enter username",
    passwordLabel: "Password",
    passwordLoginPlaceholder: "Enter password",
    passwordRegisterPlaceholder: "Minimum 6 characters",
    loginButton: "Sign In",
    registerButton: "Sign Up",
    saveProfile: "Save Profile",
    processing: "Processing...",
    validationError: "All fields are required.",
    passwordLengthError: "Password must be at least 6 characters.",
  },
  errors: {
    ffmpegLoad: "Failed to load FFmpeg.wasm engine. Check your network connection or reload the page.",
    invalidFile: "Unsupported file format. Please use MP3, WAV, OGG, or M4A.",
  },
};

export const dictionaries: Record<Locale, Dictionary> = { id, en };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale] ?? dictionaries.id;
}
