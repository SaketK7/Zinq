import type { ContentFormat, PlatformKey, SocialAccount, SocialPost, ToneOption } from '../types';

export const GENERATED_ASSETS = {
  coffee: '/src/assets/images/sample_coffee_editorial_1797231222936.jpg',
  product: '/src/assets/images/sample_product_launch_1797231234486.jpg',
  studioReel: '/src/assets/images/sample_studio_reel_1797231245244.jpg',
  avatar: '/src/assets/images/brand_profile_avatar_1797231255993.jpg',
} as const;

export interface PlatformMeta {
  key: PlatformKey;
  label: string;
  shortLabel: string;
  charLimit: number;
  bestFormats: ContentFormat[];
  defaultPeakHours: string[];
  accentHex: string;
}

export const PLATFORM_OPTIONS: PlatformMeta[] = [
  {
    key: 'instagram',
    label: 'Instagram',
    shortLabel: 'IG',
    charLimit: 2200,
    bestFormats: ['post', 'reel', 'story'],
    defaultPeakHours: ['Tue 11:00', 'Thu 14:00', 'Sat 10:00'],
    accentHex: '#E1306C',
  },
  {
    key: 'linkedin',
    label: 'LinkedIn',
    shortLabel: 'IN',
    charLimit: 3000,
    bestFormats: ['post', 'reel'],
    defaultPeakHours: ['Tue 08:30', 'Wed 10:00', 'Thu 09:00'],
    accentHex: '#0A66C2',
  },
  {
    key: 'x',
    label: 'X',
    shortLabel: 'X',
    charLimit: 280,
    bestFormats: ['post', 'reel'],
    defaultPeakHours: ['Mon 09:00', 'Wed 12:30', 'Fri 09:30'],
    accentHex: '#0F172A',
  },
  {
    key: 'facebook',
    label: 'Facebook',
    shortLabel: 'FB',
    charLimit: 63206,
    bestFormats: ['post', 'reel', 'story'],
    defaultPeakHours: ['Wed 13:00', 'Thu 15:00', 'Sun 11:00'],
    accentHex: '#1877F2',
  },
  {
    key: 'tiktok',
    label: 'TikTok',
    shortLabel: 'TT',
    charLimit: 2200,
    bestFormats: ['reel', 'story'],
    defaultPeakHours: ['Tue 19:00', 'Thu 18:30', 'Fri 17:00'],
    accentHex: '#111827',
  },
  {
    key: 'threads',
    label: 'Threads',
    shortLabel: 'TH',
    charLimit: 500,
    bestFormats: ['post'],
    defaultPeakHours: ['Mon 11:00', 'Thu 12:00'],
    accentHex: '#1E293B',
  },
  {
    key: 'youtube',
    label: 'YouTube Shorts',
    shortLabel: 'YT',
    charLimit: 5000,
    bestFormats: ['reel'],
    defaultPeakHours: ['Wed 16:00', 'Fri 15:00', 'Sat 12:00'],
    accentHex: '#DC2626',
  },
];

export const FORMAT_OPTIONS: Array<{
  key: ContentFormat;
  label: string;
  aspectHint: string;
  description: string;
}> = [
  {
    key: 'post',
    label: 'Post',
    aspectHint: '4:5 / 1:1 Feed',
    description: 'Feed image, carousel outline, caption, and targeted hashtags.',
  },
  {
    key: 'reel',
    label: 'Reel',
    aspectHint: '9:16 Vertical',
    description: '3-second hook, timed shot storyboard, soundtrack vibe, and caption.',
  },
  {
    key: 'story',
    label: 'Story',
    aspectHint: '9:16 Sequence',
    description: '3–4 interactive story frames with poll stickers and link CTAs.',
  },
];

export const TONE_OPTIONS: ToneOption[] = [
  'Editorial',
  'Conversational',
  'Executive',
  'Playful',
  'Direct',
];

export const SAMPLE_STUDIO_PHOTOS = [
  {
    id: 'coffee',
    label: 'Morning Pour-Over',
    aspect: '4:3',
    url: GENERATED_ASSETS.coffee,
  },
  {
    id: 'product',
    label: 'Acoustic Speaker Launch',
    aspect: '1:1',
    url: GENERATED_ASSETS.product,
  },
  {
    id: 'studio',
    label: 'Design Desk Sketchbook',
    aspect: '9:16',
    url: GENERATED_ASSETS.studioReel,
  },
];

export function buildSampleAccounts(ownerId: string): Omit<SocialAccount, 'id' | 'createdAt' | 'updatedAt'>[] {
  return [
    {
      ownerId,
      platform: 'instagram',
      customPlatformName: '',
      handle: '@northfield.studio',
      displayName: 'Northfield Design Studio',
      followers: 42800,
      engagementRate: 4.8,
      avgReach: 18400,
      peakHours: ['Tue 11:00', 'Thu 14:30', 'Sat 10:00'],
      webhookUrl: '',
      autoPublishEnabled: true,
      status: 'connected',
    },
    {
      ownerId,
      platform: 'linkedin',
      customPlatformName: '',
      handle: 'company/northfield-studio',
      displayName: 'Northfield Industrial Design',
      followers: 28900,
      engagementRate: 3.9,
      avgReach: 14200,
      peakHours: ['Tue 08:30', 'Wed 10:00', 'Thu 09:15'],
      webhookUrl: '',
      autoPublishEnabled: true,
      status: 'connected',
    },
    {
      ownerId,
      platform: 'x',
      customPlatformName: '',
      handle: '@northfieldhq',
      displayName: 'Northfield HQ',
      followers: 19400,
      engagementRate: 2.6,
      avgReach: 9600,
      peakHours: ['Mon 09:00', 'Wed 12:30', 'Fri 09:30'],
      webhookUrl: '',
      autoPublishEnabled: true,
      status: 'connected',
    },
    {
      ownerId,
      platform: 'facebook',
      customPlatformName: '',
      handle: 'NorthfieldStudioOfficial',
      displayName: 'Northfield Studio',
      followers: 15100,
      engagementRate: 2.2,
      avgReach: 6800,
      peakHours: ['Wed 13:00', 'Thu 15:00', 'Sun 11:00'],
      webhookUrl: '',
      autoPublishEnabled: true,
      status: 'connected',
    },
  ];
}

export function buildSamplePosts(ownerId: string): Omit<SocialPost, 'id' | 'createdAt' | 'updatedAt'>[] {
  const now = Date.now();
  const in18Hours = new Date(now + 18 * 3600 * 1000).toISOString();
  const in44Hours = new Date(now + 44 * 3600 * 1000).toISOString();
  const threeDaysAgo = new Date(now - 72 * 3600 * 1000).toISOString();
  const sixDaysAgo = new Date(now - 144 * 3600 * 1000).toISOString();

  return [
    {
      ownerId,
      title: 'Aeterna AV010 Portable Speaker Launch',
      prompt: 'Announce our new matte aluminum acoustic speaker resting on travertine, highlighting tactile rotary dial and 18-hour battery life.',
      format: 'post',
      tone: 'Editorial',
      visualSummary: 'Minimalist charcoal-and-aluminum portable audio speaker photographed on a travertine block with crisp side lighting.',
      mediaPreviewUrl: GENERATED_ASSETS.product,
      platforms: ['Instagram', 'LinkedIn', 'X', 'Facebook'],
      variants: [
        {
          platform: 'Instagram',
          platformKey: 'instagram',
          caption:
            'Built to be touched, not hidden behind a menu.\n\nMeet Aeterna AV010—machined brushed aluminum, a weighted analog volume dial, and 18 hours of warm, room-filling acoustic clarity.',
          hashtags: ['#IndustrialDesign', '#AudioDesign', '#ProductLaunch', '#MinimalistTech', '#StudioGear'],
          cta: 'Reserve first-batch units via the link in bio.',
          optimalTimeLabel: 'Thu · 2:30 PM',
          optimalTimeRationale: 'Matches your @northfield.studio afternoon design-audience peak.',
          recommendedIsoOffsetHours: 18,
          formatNotes: 'Lead with 1:1 hero product frame; follow with close-up dial detail.',
          reelScenes: [],
          storyFrames: [],
        },
        {
          platform: 'LinkedIn',
          platformKey: 'linkedin',
          caption:
            'Most consumer audio hardware optimizes for voice assistants and capacitive glass. With the Aeterna AV010, our industrial design team went in the opposite direction: one milled rotary dial, zero screen distractions, and acoustic tuning engineered for architectural living spaces.',
          hashtags: ['#IndustrialDesign', '#HardwareEngineering', '#ProductLaunch'],
          cta: 'Read the full materials and acoustic breakdown in the comments.',
          optimalTimeLabel: 'Tue · 8:30 AM',
          optimalTimeRationale: 'B2B design leaders on your LinkedIn page peak during early weekday commute hours.',
          recommendedIsoOffsetHours: 18,
          formatNotes: 'Single high-resolution product photo with clean architectural framing.',
          reelScenes: [],
          storyFrames: [],
        },
        {
          platform: 'X',
          platformKey: 'x',
          caption:
            'No touchscreens. No app required. Just brushed aluminum, a weighted rotary dial, and 18 hours of warm sound. Introducing Aeterna AV010. #IndustrialDesign #Audio',
          hashtags: ['#IndustrialDesign', '#Audio'],
          cta: 'Pre-order open now.',
          optimalTimeLabel: 'Wed · 12:30 PM',
          optimalTimeRationale: 'Highest link click-through rate on @northfieldhq occurs around midday.',
          recommendedIsoOffsetHours: 18,
          formatNotes: 'Attach square product visual directly to tweet.',
          reelScenes: [],
          storyFrames: [],
        },
        {
          platform: 'Facebook',
          platformKey: 'facebook',
          caption:
            'We spent fourteen months refining the sound chamber and tactile dial on the Aeterna AV010. What is the first album you would play on a quiet Sunday morning?',
          hashtags: ['#HomeAudio', '#MinimalistLiving'],
          cta: 'Tell us your go-to album below.',
          optimalTimeLabel: 'Thu · 3:00 PM',
          optimalTimeRationale: 'Community discussion posts perform 24% higher mid-afternoon on Facebook.',
          recommendedIsoOffsetHours: 18,
          formatNotes: 'Pair with crisp square hero photo.',
          reelScenes: [],
          storyFrames: [],
        },
      ],
      status: 'published',
      scheduledFor: threeDaysAgo,
      publishedAt: threeDaysAgo,
      metrics: {
        impressions: 34200,
        likes: 2180,
        comments: 164,
        shares: 312,
        saves: 645,
        clicks: 890,
      },
    },
    {
      ownerId,
      title: 'Behind the Sketchbook: 30-Second Studio Reel',
      prompt: 'Quick vertical reel showing how we turn rough morning pencil sketches into production prototypes in our sunlit studio.',
      format: 'reel',
      tone: 'Conversational',
      visualSummary: 'Sunlit oak design desk with open architectural sketchbook, brass pen, and espresso cup in 9:16 vertical composition.',
      mediaPreviewUrl: GENERATED_ASSETS.studioReel,
      platforms: ['Instagram', 'LinkedIn'],
      variants: [
        {
          platform: 'Instagram',
          platformKey: 'instagram',
          caption:
            'Every object on your desk started as a messy 90-second pencil sketch before a single CAD file existed. Here is how a morning notebook page becomes a prototype.',
          hashtags: ['#DesignProcess', '#SketchToProduct', '#StudioReel', '#CreativeWorkflow', '#IndustrialDesign'],
          cta: 'Save this for your next sprint kickoff.',
          optimalTimeLabel: 'Tomorrow · 11:00 AM',
          optimalTimeRationale: 'Reels on @northfield.studio get 1.6x completion rate late morning.',
          recommendedIsoOffsetHours: 18,
          formatNotes: 'Warm acoustic lo-fi percussion at 96 BPM; keep text overlays in lower third.',
          reelScenes: [
            '0-3s Hook: Tight overhead shot of brass pen hitting paper — text: "Never open CAD first."',
            '3-10s: Fast cuts flipping through 3 rough layout scribbles in dappled morning light.',
            '10-20s: Side-by-side transition from pencil elevation to matte hardware prototype.',
            '20-28s: Closing desk pan with espresso cup and prompt asking viewers their favorite tool.',
          ],
          storyFrames: [],
        },
        {
          platform: 'LinkedIn',
          platformKey: 'linkedin',
          caption:
            'Why our studio still starts every hardware sprint on paper before touching 3D software. Watch the 28-second breakdown from raw notebook proportions to final industrial sample.',
          hashtags: ['#DesignThinking', '#HardwareDesign', '#CreativeProcess'],
          cta: 'Does your team sketch on paper or start straight in software?',
          optimalTimeLabel: 'Thu · 9:15 AM',
          optimalTimeRationale: 'Native vertical video achieves highest watch time mid-week morning.',
          recommendedIsoOffsetHours: 18,
          formatNotes: 'Upload with burned-in clean captions for silent autoplay feeds.',
          reelScenes: [
            '0-3s Hook: Overhead sketch reveal with caption "Paper catches bad proportions in 60 seconds."',
            '3-14s: Walkthrough of annotated sketch constraints.',
            '14-28s: Final prototype reveal and team takeaway.',
          ],
          storyFrames: [],
        },
      ],
      status: 'scheduled',
      scheduledFor: in18Hours,
      publishedAt: '',
      metrics: {
        impressions: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        saves: 0,
        clicks: 0,
      },
    },
    {
      ownerId,
      title: 'Morning Ritual Pour-Over Interactive Story',
      prompt: 'Three-slide story series featuring our Scandinavian cafe pop-up pour-over bar with a community poll on roast preference.',
      format: 'story',
      tone: 'Playful',
      visualSummary: 'Glass pour-over coffee carafe and stoneware mug on a sunlit limestone counter in a Scandinavian cafe.',
      mediaPreviewUrl: GENERATED_ASSETS.coffee,
      platforms: ['Instagram', 'Facebook'],
      variants: [
        {
          platform: 'Instagram',
          platformKey: 'instagram',
          caption: 'Morning light + slow pour-over at the pop-up tasting bar. Vote on Friday’s single-origin roast.',
          hashtags: ['#MorningRitual', '#CoffeeDesign', '#SlowLiving'],
          cta: 'Tap the poll sticker on slide 2.',
          optimalTimeLabel: 'Sat · 10:00 AM',
          optimalTimeRationale: 'Weekend morning stories see 38% higher sticker tap-through rates.',
          recommendedIsoOffsetHours: 44,
          formatNotes: 'Keep margins clear for Instagram top progress bar and bottom reply field.',
          reelScenes: [],
          storyFrames: [
            'Frame 1: Full-bleed sunlit carafe photo — Headline: "Slow mornings at the studio bar."',
            'Frame 2: Close crop on stoneware mug — Poll Sticker: "Washed Ethiopian vs. Honey-Process Colombia?"',
            'Frame 3: Pop-up hours card + Location tag + Link sticker to RSVP.',
          ],
        },
        {
          platform: 'Facebook',
          platformKey: 'facebook',
          caption: 'Drop by our Saturday tasting bar from 9 AM to 1 PM. Tap to vote on the featured roast.',
          hashtags: ['#WeekendCoffee', '#StudioPopUp'],
          cta: 'See Saturday hours on the final frame.',
          optimalTimeLabel: 'Sun · 11:00 AM',
          optimalTimeRationale: 'Weekend Facebook Story views peak late morning.',
          recommendedIsoOffsetHours: 44,
          formatNotes: 'Cross-post 3-slide vertical story sequence.',
          reelScenes: [],
          storyFrames: [
            'Frame 1: Sunlit cafe counter opener.',
            'Frame 2: Roast vote prompt.',
            'Frame 3: Location and RSVP link.',
          ],
        },
      ],
      status: 'scheduled',
      scheduledFor: in44Hours,
      publishedAt: '',
      metrics: {
        impressions: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        saves: 0,
        clicks: 0,
      },
    },
    {
      ownerId,
      title: 'Q4 Studio Open House Recap',
      prompt: 'Thank everyone who visited our studio open house and share highlights from the ceramic and lighting prototypes.',
      format: 'post',
      tone: 'Editorial',
      visualSummary: 'Warm sunlit studio counter highlighting ceramic craft and Scandinavian minimalism.',
      mediaPreviewUrl: GENERATED_ASSETS.coffee,
      platforms: ['Instagram', 'LinkedIn', 'X'],
      variants: [
        {
          platform: 'Instagram',
          platformKey: 'instagram',
          caption:
            'Thank you to the 240+ designers, founders, and neighbors who stopped by our studio open house for pour-over coffee and early hardware demos.',
          hashtags: ['#DesignCommunity', '#OpenStudio', '#Craftsmanship', '#BehindTheScenes'],
          cta: 'Drop your favorite prototype in the comments.',
          optimalTimeLabel: 'Tue · 11:00 AM',
          optimalTimeRationale: 'Mid-week recap posts sustain high save rates.',
          recommendedIsoOffsetHours: 24,
          formatNotes: 'Editorial lifestyle opener.',
          reelScenes: [],
          storyFrames: [],
        },
      ],
      status: 'published',
      scheduledFor: sixDaysAgo,
      publishedAt: sixDaysAgo,
      metrics: {
        impressions: 27900,
        likes: 1840,
        comments: 118,
        shares: 205,
        saves: 410,
        clicks: 540,
      },
    },
  ];
}
