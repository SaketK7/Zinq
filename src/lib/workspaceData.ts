import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { PlatformVariant, PostMetrics, SocialAccount, SocialPost, UserProfile } from '../types';
import { buildSampleAccounts, buildSamplePosts } from './constants';

function sanitizeString(value: unknown, maxLength: number): string {
  return String(value ?? '').trim().slice(0, maxLength);
}

function sanitizeNumber(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

function sanitizeVariants(variants: PlatformVariant[]): PlatformVariant[] {
  return variants.slice(0, 8).map((v) => ({
    platform: sanitizeString(v.platform, 60) || 'Social',
    platformKey: v.platformKey || 'other',
    caption: sanitizeString(v.caption, 3500),
    hashtags: Array.isArray(v.hashtags)
      ? v.hashtags.slice(0, 15).map((h) => sanitizeString(h, 60)).filter(Boolean)
      : [],
    cta: sanitizeString(v.cta, 300),
    optimalTimeLabel: sanitizeString(v.optimalTimeLabel, 80),
    optimalTimeRationale: sanitizeString(v.optimalTimeRationale, 300),
    recommendedIsoOffsetHours: sanitizeNumber(v.recommendedIsoOffsetHours || 12),
    formatNotes: sanitizeString(v.formatNotes, 600),
    reelScenes: Array.isArray(v.reelScenes)
      ? v.reelScenes.slice(0, 8).map((s) => sanitizeString(s, 300))
      : [],
    storyFrames: Array.isArray(v.storyFrames)
      ? v.storyFrames.slice(0, 8).map((f) => sanitizeString(f, 300))
      : [],
  }));
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const profilePayload = {
      uid: sanitizeString(user.uid, 128),
      displayName: sanitizeString(user.displayName || 'Studio Creator', 100),
      brandName: sanitizeString(user.displayName ? `${user.displayName.split(' ')[0]} Studio` : 'Zinq Studio', 100),
      timezone: sanitizeString(tz, 64),
      demoSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profilePayload);
    return {
      ...profilePayload,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserWorkspace(uid: string): Promise<{
  accounts: SocialAccount[];
  posts: SocialPost[];
}> {
  const accountsPath = 'socialAccounts';
  const postsPath = 'posts';

  let accounts: SocialAccount[] = [];
  let posts: SocialPost[] = [];

  try {
    const accountsQ = query(
      collection(db, accountsPath),
      where('ownerId', '==', uid),
      limit(25)
    );
    const accSnap = await getDocs(accountsQ);
    accounts = accSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SocialAccount, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, accountsPath);
  }

  try {
    const postsQ = query(
      collection(db, postsPath),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const postSnap = await getDocs(postsQ);
    posts = postSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SocialPost, 'id'>),
    }));
  } catch (error) {
    // Fallback without orderBy in case composite index is still provisioning
    try {
      const fallbackQ = query(
        collection(db, postsPath),
        where('ownerId', '==', uid),
        limit(50)
      );
      const postSnap = await getDocs(fallbackQ);
      posts = postSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SocialPost, 'id'>),
      }));
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.LIST, postsPath);
    }
  }

  return { accounts, posts };
}

export async function seedSampleWorkspace(uid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    const sampleAccounts = buildSampleAccounts(uid);
    const samplePosts = buildSamplePosts(uid);

    sampleAccounts.forEach((acc) => {
      const ref = doc(collection(db, 'socialAccounts'));
      batch.set(ref, {
        ...acc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    samplePosts.forEach((post) => {
      const ref = doc(collection(db, 'posts'));
      batch.set(ref, {
        ...post,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    batch.update(doc(db, 'users', uid), {
      demoSeeded: true,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch/seedSampleWorkspace');
  }
}

export async function createSocialAccount(
  uid: string,
  input: Omit<SocialAccount, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<SocialAccount> {
  const path = 'socialAccounts';
  const payload = {
    ownerId: sanitizeString(uid, 128),
    platform: input.platform,
    customPlatformName: sanitizeString(input.customPlatformName, 60),
    handle: sanitizeString(input.handle, 80),
    displayName: sanitizeString(input.displayName, 100),
    followers: sanitizeNumber(input.followers),
    engagementRate: Math.min(100, sanitizeNumber(input.engagementRate)),
    avgReach: sanitizeNumber(input.avgReach),
    peakHours: (input.peakHours || ['Tue 10:00']).slice(0, 6).map((h) => sanitizeString(h, 30)),
    webhookUrl: sanitizeString(input.webhookUrl, 300),
    autoPublishEnabled: Boolean(input.autoPublishEnabled),
    status: input.status === 'paused' ? ('paused' as const) : ('connected' as const),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = await addDoc(collection(db, path), payload);
    return { id: ref.id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSocialAccount(
  accountId: string,
  patch: Partial<
    Pick<
      SocialAccount,
      | 'handle'
      | 'displayName'
      | 'followers'
      | 'engagementRate'
      | 'avgReach'
      | 'peakHours'
      | 'webhookUrl'
      | 'autoPublishEnabled'
      | 'status'
    >
  >
): Promise<void> {
  const path = `socialAccounts/${accountId}`;
  const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.handle !== undefined) cleanPatch.handle = sanitizeString(patch.handle, 80);
  if (patch.displayName !== undefined) cleanPatch.displayName = sanitizeString(patch.displayName, 100);
  if (patch.followers !== undefined) cleanPatch.followers = sanitizeNumber(patch.followers);
  if (patch.engagementRate !== undefined) {
    cleanPatch.engagementRate = Math.min(100, sanitizeNumber(patch.engagementRate));
  }
  if (patch.avgReach !== undefined) cleanPatch.avgReach = sanitizeNumber(patch.avgReach);
  if (patch.peakHours !== undefined) {
    cleanPatch.peakHours = patch.peakHours.slice(0, 6).map((h) => sanitizeString(h, 30));
  }
  if (patch.webhookUrl !== undefined) cleanPatch.webhookUrl = sanitizeString(patch.webhookUrl, 300);
  if (patch.autoPublishEnabled !== undefined) {
    cleanPatch.autoPublishEnabled = Boolean(patch.autoPublishEnabled);
  }
  if (patch.status !== undefined) {
    cleanPatch.status = patch.status === 'paused' ? 'paused' : 'connected';
  }

  try {
    await updateDoc(doc(db, 'socialAccounts', accountId), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSocialAccount(accountId: string): Promise<void> {
  const path = `socialAccounts/${accountId}`;
  try {
    await deleteDoc(doc(db, 'socialAccounts', accountId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSocialPost(
  uid: string,
  input: Omit<SocialPost, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<SocialPost> {
  const path = 'posts';
  const safeMedia =
    input.mediaPreviewUrl && input.mediaPreviewUrl.length <= 120000 ? input.mediaPreviewUrl : '';

  const payload = {
    ownerId: sanitizeString(uid, 128),
    title: sanitizeString(input.title || 'Untitled Campaign', 140),
    prompt: sanitizeString(input.prompt, 2000),
    format: input.format,
    tone: sanitizeString(input.tone || 'Editorial', 40),
    visualSummary: sanitizeString(input.visualSummary, 600),
    mediaPreviewUrl: safeMedia,
    platforms: (input.platforms || []).slice(0, 8).map((p) => sanitizeString(p, 60)).filter(Boolean),
    variants: sanitizeVariants(input.variants || []),
    status: input.status,
    scheduledFor: sanitizeString(input.scheduledFor, 40),
    publishedAt: sanitizeString(input.publishedAt, 40),
    metrics: {
      impressions: sanitizeNumber(input.metrics?.impressions),
      likes: sanitizeNumber(input.metrics?.likes),
      comments: sanitizeNumber(input.metrics?.comments),
      shares: sanitizeNumber(input.metrics?.shares),
      saves: sanitizeNumber(input.metrics?.saves),
      clicks: sanitizeNumber(input.metrics?.clicks),
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = await addDoc(collection(db, path), payload);
    return { id: ref.id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePostScheduleOrPublish(
  postId: string,
  patch: {
    status: 'draft' | 'scheduled' | 'published';
    scheduledFor: string;
    publishedAt: string;
  }
): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await updateDoc(doc(db, 'posts', postId), {
      status: patch.status,
      scheduledFor: sanitizeString(patch.scheduledFor, 40),
      publishedAt: sanitizeString(patch.publishedAt, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePostMetrics(postId: string, metrics: PostMetrics): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await updateDoc(doc(db, 'posts', postId), {
      metrics: {
        impressions: sanitizeNumber(metrics.impressions),
        likes: sanitizeNumber(metrics.likes),
        comments: sanitizeNumber(metrics.comments),
        shares: sanitizeNumber(metrics.shares),
        saves: sanitizeNumber(metrics.saves),
        clicks: sanitizeNumber(metrics.clicks),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSocialPost(postId: string): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Compresses a data URL (canvas or uploaded photo) into a lightweight JPEG thumbnail
 * safely under 100KB for Firestore persistence.
 */
export async function compressImageToThumbnail(dataUrl: string, maxDim = 480): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return dataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve('');
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const out = canvas.toDataURL('image/jpeg', 0.72);
      resolve(out.length <= 115000 ? out : '');
    };
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
}

/**
 * Converts a local generated image URL (e.g. /src/assets/images/...) to a base64 data URL
 * so it can be sent to the multimodal Gemini endpoint.
 */
export async function imageUrlToDataUrl(url: string): Promise<string> {
  if (url.startsWith('data:image/')) return url;
  const response = await fetch(url);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
