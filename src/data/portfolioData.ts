export type CommissionStatus = 'OPEN' | 'WAITLIST' | 'CLOSED'

export type CommissionSlotStatus = 'OPEN' | 'SKETCHING' | 'IN PROGRESS' | 'TAKEN'

export interface CommissionSlotItem {
  slot: number
  label: string
  status: CommissionSlotStatus
  note: string
}

export type RiskLevel = 'ZAYIN' | 'TETH' | 'HE' | 'WAW' | 'ALEPH'

export type WorkType = 'instinct' | 'insight' | 'attachment' | 'repression'

export type GalleryCategory = string

export const DEFAULT_GALLERY_CATEGORIES: string[] = ['Chibi', 'Sketches', 'Animation', '3D']

export type CharacterVoiceTone = 'formant' | 'soft_synth' | 'crisp_retro' | 'raspy_gremlin'

export interface AudioMixConfig {
  master: number
  bgm_neutral: number
  bgm_warning: number
  ui_clicks: number
  sfx_hover: number
  sfx_click: number
  sfx_glass: number
  sfx_warning_click: number
  sfx_all_die: number
  sfx_dont_touch_me: number
  sfx_tv_static: number
  angela_voice_pitch_shift: number
  angela_voice_intonation: number
  angela_voice_variation: number
  angela_voice_vol: number
  angela_voice_tone: CharacterVoiceTone
  laverne_voice_pitch_shift: number
  laverne_voice_intonation: number
  laverne_voice_variation: number
  laverne_voice_vol: number
  laverne_voice_tone: CharacterVoiceTone
}

export type AudioMixKey = keyof AudioMixConfig
export type AudioMixNumericKey = Exclude<
  AudioMixKey,
  'angela_voice_tone' | 'laverne_voice_tone'
>

export const DEFAULT_AUDIO_MIX: AudioMixConfig = {
  master: 0.35,
  bgm_neutral: 0.55,
  bgm_warning: 0.55,
  ui_clicks: 0.85,
  sfx_hover: 0.65,
  sfx_click: 0.85,
  sfx_glass: 0.65,
  sfx_warning_click: 0.7,
  sfx_all_die: 0.6,
  sfx_dont_touch_me: 0.25,
  sfx_tv_static: 0.35,
  angela_voice_pitch_shift: -1.5,
  angela_voice_intonation: 0,
  angela_voice_variation: 0.35,
  angela_voice_vol: 0.65,
  angela_voice_tone: 'formant',
  laverne_voice_pitch_shift: 3.5,
  laverne_voice_intonation: 0,
  laverne_voice_variation: 0.85,
  laverne_voice_vol: 0.7,
  laverne_voice_tone: 'raspy_gremlin',
}

export const AUDIO_MIX_MIN: Record<AudioMixNumericKey, number> = {
  master: 0,
  bgm_neutral: 0,
  bgm_warning: 0,
  ui_clicks: 0,
  sfx_hover: 0,
  sfx_click: 0,
  sfx_glass: 0,
  sfx_warning_click: 0,
  sfx_all_die: 0,
  sfx_dont_touch_me: 0,
  sfx_tv_static: 0,
  angela_voice_pitch_shift: -12,
  angela_voice_intonation: -1,
  angela_voice_variation: 0,
  angela_voice_vol: 0,
  laverne_voice_pitch_shift: -12,
  laverne_voice_intonation: -1,
  laverne_voice_variation: 0,
  laverne_voice_vol: 0,
}

/** Max allowed numeric value per channel (SFX, UI & voice volumes support up to 300% boost via Web Audio GainNode) */
export const AUDIO_MIX_MAX: Record<AudioMixNumericKey, number> = {
  master: 1,
  bgm_neutral: 1,
  bgm_warning: 1,
  ui_clicks: 3,
  sfx_hover: 3,
  sfx_click: 3,
  sfx_glass: 3,
  sfx_warning_click: 3,
  sfx_all_die: 3,
  sfx_dont_touch_me: 3,
  sfx_tv_static: 3,
  angela_voice_pitch_shift: 12,
  angela_voice_intonation: 1,
  angela_voice_variation: 1,
  angela_voice_vol: 3,
  laverne_voice_pitch_shift: 12,
  laverne_voice_intonation: 1,
  laverne_voice_variation: 1,
  laverne_voice_vol: 3,
}

export type DepartmentId =
  | 'control'
  | 'information'
  | 'safety'
  | 'training'
  | 'central'
  | 'welfare'
  | 'disciplinary'
  | 'record'
  | 'extraction'

export interface ArtistStat {
  id: string
  label: string
  grade: string
  level: number // 0-100 percentage bar
  accent: string
  detail: string
}

export interface ArtistProfile {
  artistName: string
  creditHandle: string
  facilityCode: string
  status: CommissionStatus
  statusNote: string
  bio: string
  stats: ArtistStat[]
}

export interface TierPriceOption {
  label: string
  price: string
}

export interface CommissionTier {
  id: string
  unitCode: string
  risk: RiskLevel
  title: string
  subtitle: string
  description: string
  headlinePrice: string
  priceOptions: TierPriceOption[]
  background: string
  /** Total boxes rolled during Containment Work (e.g. ZAYIN 10, TETH 12, HE 16, WAW 20) */
  maxPeBoxes: number
  /** Minimum green PE-Boxes required for a GOOD work result */
  goodMin: number
  /** Minimum green PE-Boxes required for a NORMAL work result (below this = BAD) */
  normalMin: number
  sampleCategory: string
  samplePreviewNote: string
  /** Optional example artwork URL (Supabase Storage or /assets/...) shown inside the Containment Chamber */
  example_image_url?: string | null
  useLaverneRigPreview?: boolean
  locked?: boolean
}

export interface TermsRule {
  number: number
  title: string
  detail: string
}

export interface TermsOfService {
  paymentHeadline: string
  paymentMethods: string[]
  paymentRestrictions: string
  willDraw: string[]
  wontDraw: string[]
  generalRules: TermsRule[]
}

export interface SocialLinkItem {
  id: string
  platform: string
  handle: string
  url: string | null
  copyValue?: string
  badge?: string
  note: string
  accent: string
}

export interface GalleryItem {
  id: string
  code: string
  title: string
  category: string
  riskTag: RiskLevel
  year: string
  medium: string
  description: string
  /** Optional path under /assets/portfolio/ or external Supabase URL */
  imageUrl?: string
  /** Uses Aki's real 24-layer Laverne sprite stack as a live showcase */
  useLaverneComposite?: boolean
  /** Placeholder slot metadata when no file has been uploaded yet */
  placeholderSlot?: string
  dimensions?: string
}

export interface BootLogEntry {
  id: string
  timestamp: string
  module: string
  message: string
  status: 'OK' | 'SYNC' | 'OPEN' | 'READY'
  atPercent: number
}

/**
 * Unified top-level portfolio schema — designed to map cleanly to
 * Supabase `/admin` live editing without modifying UI components.
 */
export interface PortfolioDataset {
  profile: ArtistProfile
  commissionSlots: CommissionSlotItem[]
  commissionTiers: CommissionTier[]
  termsOfService: TermsOfService
  socials: SocialLinkItem[]
  galleryCategories: string[]
  audioMix: AudioMixConfig
  gallery: GalleryItem[]
  angelaWelcome: string[]
  laverneDialogues: {
    personality: string
    idleClick: string[]
    dragged: string[]
    work: string[]
    suppress: string[]
  }
}

export const RISK_STYLES: Record<
  RiskLevel,
  {
    bg: string
    text: string
    border: string
    glow: string
    badgeSrc: string
  }
> = {
  ZAYIN: {
    bg: '#1EF232',
    text: '#0A0A0A',
    border: '#1EF232',
    glow: 'rgba(30, 242, 50, 0.32)',
    badgeSrc: '/assets/lobcorp/ui/risk_zayin.png',
  },
  TETH: {
    bg: '#1AA3FF',
    text: '#0A0A0A',
    border: '#1AA3FF',
    glow: 'rgba(26, 163, 255, 0.32)',
    badgeSrc: '/assets/lobcorp/ui/risk_teth.png',
  },
  HE: {
    bg: '#F7E82B',
    text: '#0A0A0A',
    border: '#F7E82B',
    glow: 'rgba(247, 232, 43, 0.32)',
    badgeSrc: '/assets/lobcorp/ui/risk_he.png',
  },
  WAW: {
    bg: '#9D4EDD',
    text: '#0A0A0A',
    border: '#9D4EDD',
    glow: 'rgba(157, 78, 221, 0.36)',
    badgeSrc: '/assets/lobcorp/ui/risk_waw.png',
  },
  ALEPH: {
    bg: '#E61E2A',
    text: '#0A0A0A',
    border: '#E61E2A',
    glow: 'rgba(230, 30, 42, 0.38)',
    badgeSrc: '/assets/lobcorp/ui/risk_aleph.png',
  },
}

export const WORK_TYPES: {
  id: WorkType
  label: string
  verb: string
  color: string
  shortCode: string
  iconSrc: string
}[] = [
  {
    id: 'instinct',
    label: 'Instinct',
    verb: 'Instinct',
    color: '#E61E2A',
    shortCode: 'INS',
    iconSrc: '/assets/lobcorp/ui/work_instinct.png',
  },
  {
    id: 'insight',
    label: 'Insight',
    verb: 'Insight',
    color: '#F4F39E',
    shortCode: 'ING',
    iconSrc: '/assets/lobcorp/ui/work_insight.png',
  },
  {
    id: 'attachment',
    label: 'Attachment',
    verb: 'Attachment',
    color: '#9D4EDD',
    shortCode: 'ATT',
    iconSrc: '/assets/lobcorp/ui/work_attachment.png',
  },
  {
    id: 'repression',
    label: 'Repression',
    verb: 'Repression',
    color: '#3CE5E0',
    shortCode: 'REP',
    iconSrc: '/assets/lobcorp/ui/work_repression.png',
  },
]

export const GALLERY_CATEGORIES: GalleryCategory[] = [
  'All',
  'Chibi',
  'Sketches',
  'Animation',
  '3D',
]

export const PORTFOLIO_DATA: PortfolioDataset = {
  galleryCategories: [...DEFAULT_GALLERY_CATEGORIES],
  audioMix: { ...DEFAULT_AUDIO_MIX },
  profile: {
    artistName: 'Aki Sato',
    creditHandle: 'Sxtx_Sat0',
    facilityCode: 'X-394 // ASIYAH LAYER',
    status: 'OPEN',
    statusNote: "DM me on Discord if you're interested!",
    bio: "Yo! I'm Aki, I can do 2D - 3D artworks and animation. But I'm better at 2D stuff than 3D, I'm still working on it! English isn't my first language, I might be a bit awkward!",
    stats: [
      {
        id: 'stat-2d',
        label: '2D Art',
        grade: 'LV. V',
        level: 92,
        accent: '#F4F39E',
        detail: 'Primary specialty — expressive bust sketches, clean lineart & full-color chibis.',
      },
      {
        id: 'stat-tween',
        label: 'Tweening',
        grade: 'LV. IV',
        level: 85,
        accent: '#1EF232',
        detail: 'Layered part-rigging & looping chibi tween animations (idle, wave, bounce).',
      },
      {
        id: 'stat-3d',
        label: '3D In-Progress',
        grade: 'LV. II',
        level: 46,
        accent: '#1AA3FF',
        detail: 'Actively leveling up 3D workflows — ALEPH tier unlocks once mastered!',
      },
    ],
  },

  commissionSlots: [
    { slot: 1, label: 'Slot 1', status: 'OPEN', note: 'Available — DM on Discord!' },
    { slot: 2, label: 'Slot 2', status: 'OPEN', note: 'Available — DM on Discord!' },
    { slot: 3, label: 'Slot 3', status: 'OPEN', note: 'Available — DM on Discord!' },
  ],

  commissionTiers: [
    {
      id: 'tier-zayin',
      unitCode: 'O-01-01',
      risk: 'ZAYIN',
      title: 'Bust-Up Sketch',
      subtitle: 'Clean Character Bust Sketch',
      description: 'Clean bust-up sketch of your character.',
      headlinePrice: '100 Robux (or ask!)',
      priceOptions: [{ label: 'Bust-Up Sketch', price: '100 Robux (or ask!)' }],
      background: 'None / Simple flat color',
      maxPeBoxes: 10,
      goodMin: 7,
      normalMin: 4,
      sampleCategory: 'Sketches',
      samplePreviewNote:
        'Fast, expressive bust-up character sketch delivered as a crisp high-res PNG.',
    },
    {
      id: 'tier-teth',
      unitCode: 'O-02-04',
      risk: 'TETH',
      title: 'Mini Chibi',
      subtitle: 'Simplified Cute Mini Chibi',
      description: 'Super simplified, cute mini chibi.',
      headlinePrice: '50 Robux (or Nitro Basic)',
      priceOptions: [{ label: 'Mini Chibi', price: '50 Robux or Discord Nitro Basic' }],
      background: 'Transparent / None',
      maxPeBoxes: 12,
      goodMin: 8,
      normalMin: 5,
      sampleCategory: 'Chibi',
      samplePreviewNote:
        'Compact, adorable mini chibi ideal for Discord avatars, stickers, and stream badges.',
    },
    {
      id: 'tier-he',
      unitCode: 'O-03-07',
      risk: 'HE',
      title: 'Full-Body Chibi',
      subtitle: 'No Background / Transparent PNG',
      description:
        'Full-body chibi character illustration with three finish tiers from clean lineart to full shading.',
      headlinePrice: '100 – 250 Robux',
      priceOptions: [
        { label: 'Lineart', price: '100 Robux' },
        { label: 'Base Color', price: '200 Robux (or Nitro Basic)' },
        { label: 'Full Color', price: '250 Robux (or Nitro Boost)' },
      ],
      background: 'None / Transparent PNG',
      maxPeBoxes: 16,
      goodMin: 11,
      normalMin: 6,
      sampleCategory: 'Chibi',
      samplePreviewNote:
        'Full-body stylized chibi exported with clean transparency — great for OCs & fanart.',
      useLaverneRigPreview: true,
    },
    {
      id: 'tier-waw',
      unitCode: 'O-04-12',
      risk: 'WAW',
      title: 'Full-Body Chibi Tweening Animation',
      subtitle: 'Rigged / Tweened Looping Animation',
      description:
        'Rigged/tweened looping animation of a full-body chibi (idle, wave, bounce, etc.).',
      headlinePrice: '800 – 1,500+ Robux',
      priceOptions: [
        {
          label: 'Looping Chibi Tween',
          price: '800–1,500+ Robux (or Nitro Boost — depends on complexity)',
        },
      ],
      background: 'None / Transparent GIF or MP4',
      maxPeBoxes: 20,
      goodMin: 14,
      normalMin: 8,
      sampleCategory: 'Animation',
      samplePreviewNote:
        'Separated body parts rigged for smooth looping motion (see Agent Laverne 24-layer rig preview).',
      useLaverneRigPreview: true,
    },
    {
      id: 'tier-aleph',
      unitCode: 'O-05-??',
      risk: 'ALEPH',
      title: '??? (CLASSIFIED)',
      subtitle: 'Containment Sealed // Future 3D Tier',
      description:
        'Future 3D / Special Requests — currently locked while Aki levels up 3D skills!',
      headlinePrice: 'CLASSIFIED',
      priceOptions: [{ label: 'Status', price: 'LOCKED — In Research & Development' }],
      background: 'CLASSIFIED',
      maxPeBoxes: 24,
      goodMin: 18,
      normalMin: 10,
      sampleCategory: '3D',
      samplePreviewNote:
        '3D modeling & special anomaly commissions will be declassified in a future facility update.',
      locked: true,
    },
  ],

  termsOfService: {
    paymentHeadline:
      "Robux (Gamepass — please cover Roblox's 30% tax, or adjust as agreed) OR Discord Nitro (Nitro Basic / Nitro Boost). No bank/PayPal payments for now.",
    paymentMethods: [
      'Robux (Gamepass — cover 30% Roblox tax or adjust as agreed)',
      'Discord Nitro (Nitro Basic / Nitro Boost)',
    ],
    paymentRestrictions: 'No bank / PayPal payments for now.',
    willDraw: ['OCs, fanart, casual outfits, simple props, etc.'],
    wontDraw: [
      'Overly detailed or heavily ornate character designs (e.g., Hoyoverse, Wuthering Waves, Silver Palace style).',
      'NSFW / heavy gore / hateful content.',
      'Complex backgrounds (all chibi tiers are no-background).',
    ],
    generalRules: [
      {
        number: 1,
        title: 'Payment',
        detail:
          'Robux or Discord Nitro only. Payment is sent after the rough sketch is approved (before lineart/coloring/tweening starts).',
      },
      {
        number: 2,
        title: 'Revisions',
        detail:
          'Up to 2 free small changes during the sketch phase. Major changes after coloring/rigging starts may cost extra.',
      },
      {
        number: 3,
        title: 'Turnaround Time',
        detail:
          "Usually a few days to 2 weeks depending on school/life (I'll keep you updated!).",
      },
      {
        number: 4,
        title: 'Usage',
        detail:
          'Commissions are for personal use only (profile pics, banners, streams with credit). Please credit "Sxtx_Sat0". Do not use my art for AI training or NFTs.',
      },
      {
        number: 5,
        title: 'Rights',
        detail:
          "I have the right to politely decline a request if it's outside my comfort zone. No refunds once coloring or animation has begun.",
      },
    ],
  },

  socials: [
    {
      id: 'social-discord',
      platform: 'Discord',
      handle: 'afraid_tostart',
      url: null,
      copyValue: 'afraid_tostart',
      badge: 'Most Active — DM to Order',
      note: 'Send a friend request or DM directly to open a commission Work Order.',
      accent: '#5865F2',
    },
    {
      id: 'social-x',
      platform: 'X (Twitter)',
      handle: '@Sxtx_Sat0',
      url: 'https://x.com/Sxtx_Sat0',
      note: 'Artwork drops, WIPs, and credit tag (@Sxtx_Sat0).',
      accent: '#F4F39E',
    },
    {
      id: 'social-tiktok',
      platform: 'TikTok',
      handle: '@heuhue_.',
      url: 'https://www.tiktok.com/@heuhue_.',
      note: 'Speedpaints, tweening loops, and animation clips.',
      accent: '#E63946',
    },
    {
      id: 'social-facebook',
      platform: 'Facebook',
      handle: 'akiakasato',
      url: 'https://www.facebook.com/akiakasato',
      note: 'Portfolio posts and community updates.',
      accent: '#38A8F5',
    },
  ],

  /**
   * Gallery showcase items. Add image files under `public/assets/portfolio/` and set `imageUrl`
   * (or connect Supabase Storage via `/admin` later). Any item without an uploaded file
   * renders a clean L-Corp Specimen Archive slot without broken image icons.
   */
  gallery: [
    {
      id: 'gal-laverne-rig',
      code: 'SPEC-01',
      title: 'Agent Laverne — 24-Layer Rigged OC',
      category: 'Animation',
      riskTag: 'WAW',
      year: '2026',
      medium: '2D Part-Rigged Chibi Sprite (24 PNG Layers)',
      description:
        'Live composite of Aki Sato’s original character Laverne, separated into 24 modular PNG layers (weapon, cloak, limbs, eyes, and lip-sync mouths) ready for tweening animation.',
      useLaverneComposite: true,
      dimensions: '24 Modular PNG Layers',
    },
    {
      id: 'gal-chibi-full',
      code: 'SPEC-02',
      title: 'Full-Body Chibi Showcase Slot',
      category: 'Chibi',
      riskTag: 'HE',
      year: '2026',
      medium: '2D Digital — Full Color Chibi (Transparent PNG)',
      description:
        'Featured [HE] Full-Body Chibi portfolio slot. Drop artwork at public/assets/portfolio/chibi_full_01.png and set imageUrl (or upload via future /admin panel).',
      placeholderSlot: 'public/assets/portfolio/chibi_full_01.png',
    },
    {
      id: 'gal-mini-chibi',
      code: 'SPEC-03',
      title: 'Mini Chibi Pack Slot',
      category: 'Chibi',
      riskTag: 'TETH',
      year: '2026',
      medium: '2D Digital — Simplified Mini Chibi',
      description:
        'Featured [TETH] Mini Chibi specimen slot. Drop artwork at public/assets/portfolio/chibi_mini_01.png.',
      placeholderSlot: 'public/assets/portfolio/chibi_mini_01.png',
    },
    {
      id: 'gal-sketch-bust',
      code: 'SPEC-04',
      title: 'Bust-Up Character Sketch Slot',
      category: 'Sketches',
      riskTag: 'ZAYIN',
      year: '2026',
      medium: '2D Digital — Clean Bust-Up Sketch',
      description:
        'Featured [ZAYIN] Bust-Up Sketch specimen slot. Drop artwork at public/assets/portfolio/sketch_bust_01.png.',
      placeholderSlot: 'public/assets/portfolio/sketch_bust_01.png',
    },
    {
      id: 'gal-tween-loop',
      code: 'SPEC-05',
      title: 'Chibi Tweening Loop Reel Slot',
      category: 'Animation',
      riskTag: 'WAW',
      year: '2026',
      medium: '2D Tweening Animation (GIF / MP4)',
      description:
        'Featured [WAW] looping idle/wave/bounce chibi animation slot. Drop GIF/PNG at public/assets/portfolio/tween_loop_01.gif.',
      placeholderSlot: 'public/assets/portfolio/tween_loop_01.gif',
    },
    {
      id: 'gal-3d-study',
      code: 'SPEC-06',
      title: '3D Modeling Study [WIP]',
      category: '3D',
      riskTag: 'ALEPH',
      year: '2026',
      medium: '3D Study — Research in Progress',
      description:
        'Experimental 3D practice archive while Aki levels up 3D skills for the future [ALEPH] tier. Drop render at public/assets/portfolio/model_3d_wip_01.png.',
      placeholderSlot: 'public/assets/portfolio/model_3d_wip_01.png',
    },
  ],

  angelaWelcome: [
    "Welcome, Manager. You have arrived at Aki Sato's Portfolio Facility.",
    "Commission Containment Status is currently OPEN. Please review the Information Team's Terms of Service before initiating any Work orders.",
    'If you wish to proceed, contact Agent Aki via Discord (afraid_tostart). Also, please ignore Agent Laverne if she offers you... "blessed sap."',
  ],

  laverneDialogues: {
    personality:
      'Unhinged alcoholic gremlin with sharp teeth and snake/tiger slit eyes. Dangerously obsessed with the Parasite Tree—treats its sap and "blessings" like black-market contraband.',
    idleClick: [
      'Psst. Hey, Manager. Want a sip? Found a fresh bottle behind the Information Team terminal.',
      "Heheh... you look stressed. Ever tried the Parasite Tree's sap? Totally legal. Probably. Don't tell Angela.",
      "Yo! Aki's prices are way too cheap—buy a chibi before they realize and raise 'em!",
      "*squints slit eyes* ...You didn't see me hiding a flask in my cloak, alright?",
      'One blessing from the Tree, one commission from Aki. Best deal in the whole facility, trust me.',
    ],
    dragged: [
      "HEY! WATCH THE FLASK!! Put me down or I'm biting your cursor!",
      "WHOA—haha, okay, spin me faster! Wait, no, I'm gonna spill my drink—!",
      "*hisses with sharp teeth* Unhand me, Manager, I've got Tree business to attend to!",
    ],
    work: [
      "Ugh, fine, I'll log the PE-Boxes. Just lemme take one quick swig first...",
      'Clocking in, clocking out—boom, file unlocked! Now let me go check on the Tree!',
    ],
    suppress: [
      "HEHEH! FINALLY! Let's see how fast this Ordeal bleeds!",
      'Nobody interrupts my drinking break!! *unsheathes weapon*',
      'Back off! Only I get to cause chaos on this screen!',
    ],
  },
}

/** Backwards-compatible summary export used by LoadingScreen & TopHudBar */
export const PORTFOLIO_INFO = {
  artistName: PORTFOLIO_DATA.profile.artistName,
  facilityCode: PORTFOLIO_DATA.profile.facilityCode,
  status: PORTFOLIO_DATA.profile.status,
  statusNote: PORTFOLIO_DATA.profile.statusNote,
  bio: PORTFOLIO_DATA.profile.bio,
  socials: {
    discord: 'afraid_tostart',
    twitter: '@Sxtx_Sat0',
    tiktok: '@heuhue_.',
    facebook: 'akiakasato',
  },
  angelaWelcome: PORTFOLIO_DATA.angelaWelcome,
} as const

export const FACILITY_BOOT_LOGS: BootLogEntry[] = [
  {
    id: 'boot-kernel',
    timestamp: '00.14',
    module: 'KERNEL',
    message: 'Initializing L-Corp Management Terminal v4.9.1...',
    status: 'OK',
    atPercent: 10,
  },
  {
    id: 'boot-sephirot',
    timestamp: '00.42',
    module: 'SEPHIROT',
    message: 'Synchronizing Sephirot...',
    status: 'SYNC',
    atPercent: 28,
  },
  {
    id: 'boot-units',
    timestamp: '00.81',
    module: 'CONTAINMENT',
    message: 'Loading Aki Sato Portfolio Containment Units...',
    status: 'OK',
    atPercent: 48,
  },
  {
    id: 'boot-laverne',
    timestamp: '01.19',
    module: 'AGENT-RIG',
    message: 'Verifying Laverne Rig Layers (01_weapon.png -> 20_front_hair.png)...',
    status: 'OK',
    atPercent: 68,
  },
  {
    id: 'boot-status',
    timestamp: '01.62',
    module: 'COMMISSIONS',
    message: `Checking Commission Status: ${PORTFOLIO_DATA.profile.status}...`,
    status: 'OPEN',
    atPercent: 86,
  },
  {
    id: 'boot-ready',
    timestamp: '02.05',
    module: 'PROTOCOL',
    message: 'Day 01 Preparation Complete. Awaiting Manager Authorization.',
    status: 'READY',
    atPercent: 100,
  },
]

export const LAVERNE_LAYERS = [
  '01_weapon.png',
  '02_back_hair.png',
  '03_upper_arm_l.png',
  '04_hand_l.png',
  '05_lower_arm_l.png',
  '06_upper_leg_l.png',
  '07_upper_leg_r.png',
  '08_lower_leg_l.png',
  '09_lower_leg_r.png',
  '10_torso.png',
  '11_cloak_l.png',
  '12_cloak_r.png',
  '13_head.png',
  '14_brows.png',
  '14_brows_panic.png',
  '15_eyes_battle.png',
  '15_eyes_closed.png',
  '15_eyes_dead.png',
  '15_eyes_open.png',
  '15_eyes_panic.png',
  '16_mouth_a.png',
  '16_mouth_battle.png',
  '16_mouth_closed.png',
  '16_mouth_dead.png',
  '16_mouth_e.png',
  '16_mouth_ou.png',
  '16_mouth_panic.png',
  '17_upper_arm_r.png',
  '18_hand_r.png',
  '19_lower_arm_r.png',
  '20_front_hair.png',
] as const

/** Default standing idle layer stack for displaying Laverne as a live composite specimen */
export const LAVERNE_IDLE_STACK = [
  '01_weapon.png',
  '02_back_hair.png',
  '03_upper_arm_l.png',
  '04_hand_l.png',
  '05_lower_arm_l.png',
  '06_upper_leg_l.png',
  '07_upper_leg_r.png',
  '08_lower_leg_l.png',
  '09_lower_leg_r.png',
  '10_torso.png',
  '11_cloak_l.png',
  '12_cloak_r.png',
  '13_head.png',
  '14_brows.png',
  '15_eyes_open.png',
  '16_mouth_closed.png',
  '17_upper_arm_r.png',
  '18_hand_r.png',
  '19_lower_arm_r.png',
  '20_front_hair.png',
] as const

export const LOBCORP_ASSETS = {
  logo: '/assets/lobcorp/lcorp_logo.png',
  angelaPortrait: '/assets/lobcorp/angela_portrait.png',
  backgrounds: {
    asiyah: '/assets/lobcorp/backgrounds/bg_asiyah.jpg',
    briah: '/assets/lobcorp/backgrounds/bg_briah.jpg',
    atziluth: '/assets/lobcorp/backgrounds/bg_atziluth.jpg',
  },
  portraits: {
    malkuth: '/assets/lobcorp/portraits/malkuth.png',
    yesod: '/assets/lobcorp/portraits/yesod.png',
    netzach: '/assets/lobcorp/portraits/netzach.png',
    hod: '/assets/lobcorp/portraits/hod.png',
    tiphereth: '/assets/lobcorp/portraits/tiphereth.png',
    chesed: '/assets/lobcorp/portraits/chesed.png',
    gebura: '/assets/lobcorp/portraits/gebura.png',
    hokma: '/assets/lobcorp/portraits/hokma.png',
    binah: '/assets/lobcorp/portraits/binah.png',
  },
  title: {
    branch: '/assets/lobcorp/title/title-branch.png',
    sky: '/assets/lobcorp/title/title-sky.png',
    city: '/assets/lobcorp/title/title-city.png',
    moon: '/assets/lobcorp/title/title-moon.png',
    logo: '/assets/lobcorp/title/title-logo.png',
    story: '/assets/lobcorp/title/title-story.png',
    codex: '/assets/lobcorp/title/title-codex.png',
    gameLogo: '/assets/lobcorp/title/game-logo.png',
  },
  rooms: {
    control: '/assets/lobcorp/rooms/control.png',
    information: '/assets/lobcorp/rooms/information.png',
    safety: '/assets/lobcorp/rooms/safety.png',
    training: '/assets/lobcorp/rooms/training.png',
    central: '/assets/lobcorp/rooms/central.png',
    welfare: '/assets/lobcorp/rooms/welfare.png',
    disciplinary: '/assets/lobcorp/rooms/disciplinary.png',
    record: '/assets/lobcorp/rooms/record.png',
    extraction: '/assets/lobcorp/rooms/extraction.png',
  } as Record<DepartmentId, string>,
  ui: {
    arrowLeft: '/assets/lobcorp/ui/arrow-left.png',
    arrowRight: '/assets/lobcorp/ui/arrow-right.png',
    workGood: '/assets/lobcorp/ui/work_good.png',
    workNormal: '/assets/lobcorp/ui/work_normal.png',
    workBad: '/assets/lobcorp/ui/work_bad.png',
    workNote: '/assets/lobcorp/ui/work_note.png',
    workPen: '/assets/lobcorp/ui/work_pen.png',
    containmentFrame: '/assets/lobcorp/ui/containment_frame.png',
    containmentFrameYellow: '/assets/lobcorp/ui/containment_frame_yellow.png',
    containmentTopBar: '/assets/lobcorp/ui/containment_top_bar.png',
    peCellYellow: '/assets/lobcorp/ui/pe_cell_yellow.png',
    peCellEmpty: '/assets/lobcorp/ui/pe_cell_empty.png',
    peBoxGreen: '/assets/lobcorp/ui/pe_box_green.png',
    neBoxRed: '/assets/lobcorp/ui/ne_box_red.png',
    peOrbGlow: '/assets/lobcorp/ui/pe_orb_glow.png',
    qliphothBox: '/assets/lobcorp/ui/qliphoth_box.png',
    qliphothPedestal: '/assets/lobcorp/ui/qliphoth_pedestal.png',
    lockIcon: '/assets/lobcorp/ui/lock_icon.png',
    gearDark: '/assets/lobcorp/ui/gear_dark.png',
    gearYellowOutline: '/assets/lobcorp/ui/gear_yellow_outline.png',
    riskUnknown: '/assets/lobcorp/ui/risk_unknown.png',
    isolateRooms: [
      '/assets/lobcorp/ui/isolate_room_1.jpg',
      '/assets/lobcorp/ui/isolate_room_2.jpg',
      '/assets/lobcorp/ui/isolate_room_3.jpg',
    ],
  },
  dontTouchMe: {
    box: '/assets/lobcorp/dont_touch_me/dtm_box.png',
    plunger: '/assets/lobcorp/dont_touch_me/dtm_plunger.png',
    warningAnim: '/assets/lobcorp/dont_touch_me/dtm_warning.webp',
    allDieAnim: '/assets/lobcorp/dont_touch_me/dtm_all_die.webp',
    glassCrack1: '/assets/lobcorp/dont_touch_me/glass_crack_1.png',
    glassCrack2: '/assets/lobcorp/dont_touch_me/glass_crack_2.png',
    glassCrack3: '/assets/lobcorp/dont_touch_me/glass_crack_3.png',
    displacement: '/assets/lobcorp/dont_touch_me/broken_screen_disp.png',
    crashLogoInverted: '/assets/lobcorp/dont_touch_me/crash_logo_inverted.png',
    crashBloodSplatter: '/assets/lobcorp/dont_touch_me/crash_blood_splatter.png',
    tvStaticNoise: '/assets/lobcorp/dont_touch_me/tv_static_noise.jpg',
  },
} as const
