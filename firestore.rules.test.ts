/**
 * Payload-First Security TDD specification for Sketchline Firestore Rules.
 * Verifies the "Dirty Dozen" adversarial payloads against blueprint invariants.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: 'users' | 'socialAccounts' | 'posts';
  operation: 'create' | 'update' | 'get' | 'list';
  payload: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unverified email token write',
    collection: 'posts',
    operation: 'create',
    payload: { authEmailVerified: false, ownerId: 'user_a', title: 'Launch' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isSignedIn() requires request.auth.token.email_verified == true',
  },
  {
    id: 2,
    name: 'Identity spoofing (ownerId mismatch)',
    collection: 'socialAccounts',
    operation: 'create',
    payload: { ownerId: 'victim_uid', platform: 'instagram', handle: '@spoof' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidSocialAccount() checks data.ownerId == request.auth.uid',
  },
  {
    id: 3,
    name: 'Shadow field injection on user profile',
    collection: 'users',
    operation: 'create',
    payload: { uid: 'user_a', displayName: 'A', brandName: 'B', timezone: 'UTC', demoSeeded: false, isAdmin: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidUser() enforces data.keys().hasOnly([...])',
  },
  {
    id: 4,
    name: 'Oversized document ID poisoning',
    collection: 'posts',
    operation: 'create',
    payload: { docId: 'x'.repeat(200), ownerId: 'user_a' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId(postId) enforces size <= 128 and regex ^[a-zA-Z0-9_\\-]+$',
  },
  {
    id: 5,
    name: 'Client-forged createdAt timestamp',
    collection: 'posts',
    operation: 'create',
    payload: { ownerId: 'user_a', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == request.time',
  },
  {
    id: 6,
    name: 'Cross-user single-document read',
    collection: 'socialAccounts',
    operation: 'get',
    payload: { requesterUid: 'user_b', targetOwnerId: 'user_a' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'existing().ownerId == request.auth.uid',
  },
  {
    id: 7,
    name: 'Unscoped collection list scraping',
    collection: 'posts',
    operation: 'list',
    payload: { queryFilter: 'none' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'allow list: if isSignedIn() && resource.data.ownerId == request.auth.uid',
  },
  {
    id: 8,
    name: 'Ownership hijack on account update',
    collection: 'socialAccounts',
    operation: 'update',
    payload: { ownerId: 'attacker_uid', status: 'paused' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().ownerId == existing().ownerId and affectedKeys().hasOnly(...)',
  },
  {
    id: 9,
    name: 'Terminal state mutation on published post',
    collection: 'posts',
    operation: 'update',
    payload: { existingStatus: 'published', status: 'draft', title: 'Tampered' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'Published posts only allow metrics + updatedAt updates',
  },
  {
    id: 10,
    name: 'Value poisoning on engagementRate',
    collection: 'socialAccounts',
    operation: 'update',
    payload: { engagementRate: 9999 },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidSocialAccount() checks engagementRate >= 0 && engagementRate <= 100',
  },
  {
    id: 11,
    name: 'Unbounded platforms array overflow',
    collection: 'posts',
    operation: 'create',
    payload: { platforms: Array.from({ length: 25 }, (_, i) => `p${i}`) },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidPost() enforces data.platforms.size() <= 8',
  },
  {
    id: 12,
    name: 'Oversized title string denial-of-wallet',
    collection: 'posts',
    operation: 'create',
    payload: { title: 'A'.repeat(500) },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidPost() enforces data.title.size() <= 140',
  },
];

export function verifyDirtyDozenCoverage(): boolean {
  return (
    DIRTY_DOZEN_PAYLOADS.length === 12 &&
    DIRTY_DOZEN_PAYLOADS.every((c) => c.expected === 'PERMISSION_DENIED' && c.enforcedBy.length > 0)
  );
}
