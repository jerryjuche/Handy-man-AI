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
  },
};

export function getTranslation(lang: LanguageCode): TranslationStrings {
  if (lang === 'pcm') return translations.pcm;
  return translations.en;
}
