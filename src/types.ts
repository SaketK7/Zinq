export type PlatformKey =
  | 'instagram'
  | 'linkedin'
  | 'x'
  | 'facebook'
  | 'tiktok'
  | 'threads'
  | 'youtube'
  | 'other';

export type ContentFormat = 'post' | 'reel' | 'story';

export type PostStatus = 'draft' | 'scheduled' | 'published';

export type ToneOption = 'Editorial' | 'Conversational' | 'Executive' | 'Playful' | 'Direct';

export interface UserProfile {
  uid: string;
  displayName: string;
  brandName: string;
  timezone: string;
  demoSeeded: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SocialAccount {
  id: string;
  ownerId: string;
  platform: PlatformKey;
  customPlatformName: string;
  handle: string;
  displayName: string;
  followers: number;
  engagementRate: number;
  avgReach: number;
  peakHours: string[];
  webhookUrl: string;
  autoPublishEnabled: boolean;
  status: 'connected' | 'paused';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlatformVariant {
  platform: string;
  platformKey: PlatformKey;
  caption: string;
  hashtags: string[];
  cta: string;
  optimalTimeLabel: string;
  optimalTimeRationale: string;
  recommendedIsoOffsetHours: number;
  formatNotes: string;
  reelScenes?: string[];
  storyFrames?: string[];
}

export interface PostMetrics {
  impressions: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  clicks: number;
}

export interface SocialPost {
  id: string;
  ownerId: string;
  title: string;
  prompt: string;
  format: ContentFormat;
  tone: string;
  visualSummary: string;
  mediaPreviewUrl: string;
  platforms: string[];
  variants: PlatformVariant[];
  status: PostStatus;
  scheduledFor: string;
  publishedAt: string;
  metrics: PostMetrics;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GeneratedContentResponse {
  title: string;
  visualSummary: string;
  bestUnifiedSlot: {
    label: string;
    isoOffsetHours: number;
    rationale: string;
  };
  variants: PlatformVariant[];
}

export interface PublishDispatchResult {
  platform: string;
  handle: string;
  status: 'dispatched_webhook' | 'published_studio' | 'failed';
  detail: string;
}

export type WorkspaceTab = 'studio' | 'schedule' | 'analytics' | 'accounts';
