import { LanguageCode } from '../types';

export interface TranslationStrings {
  appName: string;
  tagline: string;
  selectLanguage: string;
  english: string;
  pidgin: string;
  hausa: string;
  yoruba: string;
  igbo: string;
  comingSoon: string;
  voiceTapsLeft: string;
  tapToSpeak: string;
  listening: string;
  processing: string;
  typingFallback: string;
  searchPlaceholder: string;
  availableNow: string;
  busyNow: string;
  offlineNow: string;
  verifiedBadge: string;
  completedJobsCount: string;
  quoteBasedNotice: string;
  requestHelp: string;
  callArtisan: string;
  chatWithArtisan: string;
  askAiAbout: string;
  reportAndBlock: string;
  orderPickup: string;
  orderDelivery: string;
  onTheWay: string;
  delivered: string;
  confirmBooking: string;
  callSummarisedNotice: string;
  emptyAreaTitle: string;
  emptyAreaBody: string;
  notifyWhenSomeoneJoins: string;
  postAnyway: string;
  navMap: string;
  navBookings: string;
  navChats: string;
  navProfile: string;
  demoModeRibbon: string;
  demoModeNotice: string;
  voiceLab: VoiceLabStrings;
}

export interface VoiceLabStrings {
  title: string;
  subtitle: string;
  adminOnly: string;
  checking: string;
  deniedTitle: string;
  deniedBody: string;
  tokenLabel: string;
  tokenHelper: string;
  tokenSubmit: string;
  unconfiguredTitle: string;
  unconfiguredBody: string;
  errorTitle: string;
  errorBody: string;
  retry: string;
  language: string;
  sampleNotice: string;
  phraseLabel: string;
  play: string;
  playing: string;
  record: string;
  recording: string;
  transcribe: string;
  transcribing: string;
  transcript: string;
  noTranscript: string;
  timings: string;
  ttsTime: string;
  sttTime: string;
  notRun: string;
  unsupported: string;
  audioLimit: string;
  backToApp: string;
  micDenied: string;
  serverOffline: string;
}

export const translations: Record<'en' | 'pcm', TranslationStrings> = {
  en: {
    appName: 'Handy Man',
    tagline: 'Voice-first neighbourhood marketplace for Nigeria',
    selectLanguage: 'Choose Language',
    english: 'English',
    pidgin: 'Nigerian Pidgin',
    hausa: 'Hausa',
    yoruba: 'Yorùbá',
    igbo: 'Asụsụ Igbo',
    comingSoon: 'Coming Soon',
    voiceTapsLeft: 'voice taps left this hour',
    tapToSpeak: 'Tap to speak',
    listening: 'Listening to your voice...',
    processing: 'AI thinking...',
    typingFallback: 'Or type your request here',
    searchPlaceholder: 'Search plumber, barber, generator, tomatoes...',
    availableNow: 'Available Now',
    busyNow: 'Busy on Job',
    offlineNow: 'Offline',
    verifiedBadge: 'Verified Artisan',
    completedJobsCount: 'verified jobs',
    quoteBasedNotice: 'Services are quote-based (no fixed prices)',
    requestHelp: 'Request Service',
    callArtisan: 'Call Artisan',
    chatWithArtisan: 'Chat',
    askAiAbout: 'Ask AI',
    reportAndBlock: 'Report or Block',
    orderPickup: 'Pick up at store',
    orderDelivery: 'Doorstep Delivery',
    onTheWay: 'On the way',
    delivered: 'Delivered',
    confirmBooking: 'Confirm Booking',
    callSummarisedNotice: 'This call is summarised by AI',
    emptyAreaTitle: 'Nobody is available in this area right now',
    emptyAreaBody: 'We will notify you the moment an artisan or seller registers here, or you can post your request anyway.',
    notifyWhenSomeoneJoins: 'Notify me when someone joins',
    postAnyway: 'Post request anyway',
    navMap: 'Map',
    navBookings: 'Bookings',
    navChats: 'Chats',
    navProfile: 'Profile',
    demoModeRibbon: 'Demo Mode (Ikorodu, Lagos)',
    demoModeNotice: 'Using local seeded data and browser speech. Add Supabase & Indigenius keys for cloud sync.',
    voiceLab: {
      title: 'Voice lab',
      subtitle: 'Test Eleven v3 speech and Scribe v2 transcription.',
      adminOnly: 'Administrators only',
      checking: 'Checking your admin role...',
      deniedTitle: 'Admin access required',
      deniedBody: 'This page checks profiles.is_admin in Supabase. Sign in as an administrator, then paste your access token.',
      tokenLabel: 'Supabase access token',
      tokenHelper: 'The token is kept in memory only and checked on the server.',
      tokenSubmit: 'Check access',
      unconfiguredTitle: 'Admin checks are not configured',
      unconfiguredBody: 'Set SUPABASE_URL and SUPABASE_ANON_KEY on the server. The lab stays closed until then.',
      errorTitle: 'The voice lab could not load',
      errorBody: 'Check the server log and try again.',
      retry: 'Try again',
      language: 'Language',
      sampleNotice: 'Sample phrases. Change the text to test your own wording.',
      phraseLabel: 'Text to speak',
      play: 'Play',
      playing: 'Playing...',
      record: 'Record',
      recording: 'Recording. Tap to stop.',
      transcribe: 'Transcribe',
      transcribing: 'Transcribing...',
      transcript: 'Transcript',
      noTranscript: 'No transcript yet. Record a phrase, then transcribe it.',
      timings: 'Timings',
      ttsTime: 'Speech to playback finished',
      sttTime: 'Transcription round trip',
      notRun: 'Not run',
      unsupported: 'Not supported by ElevenLabs',
      audioLimit: 'Recordings stop at 20 seconds and 5 MB.',
      backToApp: 'Back to Handy Man',
      micDenied: 'The microphone could not be opened.',
      serverOffline: 'The voice service is not reachable. Ask an administrator to check the server settings.',
    },
  },
  pcm: {
    appName: 'Handy Man',
    tagline: 'Talk with your voice find work or buy market sharp sharp',
    selectLanguage: 'Pick Language wey you want',
    english: 'English',
    pidgin: 'Naija Pidgin',
    hausa: 'Hausa',
    yoruba: 'Yorùbá',
    igbo: 'Asụsụ Igbo',
    comingSoon: 'Dey Come Soon',
    voiceTapsLeft: 'voice taps remain this hour',
    tapToSpeak: 'Press make you talk',
    listening: 'Handy Man dey hear you...',
    processing: 'Handy Man dey arrange am...',
    typingFallback: 'Or type wetin you dey find here',
    searchPlaceholder: 'Find barber, plumber, generator, food...',
    availableNow: 'Dey Available Now',
    busyNow: 'Dey Busy Now',
    offlineNow: 'Don Commot',
    verifiedBadge: 'Verified Artisan',
    completedJobsCount: 'work wey don finish',
    quoteBasedNotice: 'Service na quote by agreement (no fixed price)',
    requestHelp: 'Call for Help',
    callArtisan: 'Call Artisan',
    chatWithArtisan: 'Send Chat',
    askAiAbout: 'Ask AI',
    reportAndBlock: 'Report or Block',
    orderPickup: 'Carry am for shop',
    orderDelivery: 'Bring am come house',
    onTheWay: 'Dey come road',
    delivered: 'I don receive am',
    confirmBooking: 'Confirm Booking',
    callSummarisedNotice: 'AI dey summarise this call',
    emptyAreaTitle: 'Nobody dey this side for now',
    emptyAreaBody: 'We fit send you alert once person join, or you fit drop your request make first person pick am.',
    notifyWhenSomeoneJoins: 'Alert me once person join',
    postAnyway: 'Drop my request anyway',
    navMap: 'Map',
    navBookings: 'Bookings',
    navChats: 'Chats',
    navProfile: 'Profile',
    demoModeRibbon: 'Demo Mode (Ikorodu, Lagos)',
    demoModeNotice: 'Dey run with local Ikorodu data & browser audio. Connect Supabase & Indigenius for cloud sync.',
    voiceLab: {
      title: 'Voice lab',
      subtitle: 'Test Eleven v3 speech and Scribe v2 transcription.',
      adminOnly: 'Na admin only',
      checking: 'We dey check your admin role...',
      deniedTitle: 'Admin access needed',
      deniedBody: 'This page dey check profiles.is_admin for Supabase. Sign in as admin, then paste your access token.',
      tokenLabel: 'Supabase access token',
      tokenHelper: 'We no dey save the token. Server dey check am.',
      tokenSubmit: 'Check access',
      unconfiguredTitle: 'Admin check no dey set',
      unconfiguredBody: 'Set SUPABASE_URL and SUPABASE_ANON_KEY on the server. Lab go stay closed until then.',
      errorTitle: 'Voice lab no fit load',
      errorBody: 'Check the server log, then try again.',
      retry: 'Try again',
      language: 'Language',
      sampleNotice: 'Sample phrases. Change the text to test your own wording.',
      phraseLabel: 'Text wey you wan speak',
      play: 'Play',
      playing: 'E dey play...',
      record: 'Record',
      recording: 'E dey record. Tap to stop.',
      transcribe: 'Transcribe',
      transcribing: 'E dey transcribe...',
      transcript: 'Transcript',
      noTranscript: 'No transcript yet. Record a phrase, then transcribe am.',
      timings: 'Timings',
      ttsTime: 'Speech reach end of playback',
      sttTime: 'Transcription round trip',
      notRun: 'Never run',
      unsupported: 'ElevenLabs no dey support am',
      audioLimit: 'Recording stop at 20 seconds and 5 MB.',
      backToApp: 'Go back to Handy Man',
      micDenied: 'We no fit open the microphone.',
      serverOffline: 'Voice service no dey reachable. Ask an administrator to check the server settings.',
    },
  },
};

export function getTranslation(lang: LanguageCode): TranslationStrings {
  if (lang === 'pcm') return translations.pcm;
  return translations.en;
}
