# Sketchline Firestore Security Specification

## 1. Data Invariants

1. **Workspace Isolation**: Every `users/{userId}`, `socialAccounts/{accountId}`, and `posts/{postId}` document belongs strictly to a single verified Firebase Auth user (`request.auth.uid`, `request.auth.token.email_verified == true`).
2. **Strict Schema Enforcement**: No shadow/ghost keys may be written to any collection (`hasAll` + `hasOnly` on create; action-scoped `affectedKeys().hasOnly(...)` on update).
3. **Immutable Ownership & Temporal Integrity**: `ownerId` / `uid` and `createdAt` can never change after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
4. **Terminal State Locking**: Once a post reaches `status == "published"`, its caption/content/schedule/status fields are locked; only `metrics` + `updatedAt` may be updated to record engagement analytics.
5. **Path & Payload Volumetric Bounds**: All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string enforces `.size()` limits synchronized with `firebase-blueprint.json`, and arrays are strictly bounded (`peakHours <= 6`, `platforms <= 8`, `variants <= 8`).
6. **Zero Blanket Queries**: `users` list is denied; `socialAccounts` and `posts` list rules enforce `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Collection | Expected Result |
|---|---------------|------------|-----------------|
| 1 | Unverified email token write | `posts/{postId}` | `PERMISSION_DENIED` |
| 2 | Identity spoofing (`ownerId != auth.uid`) | `socialAccounts/{id}` | `PERMISSION_DENIED` |
| 3 | Shadow/ghost field injection (`isAdmin: true`) | `users/{uid}` | `PERMISSION_DENIED` |
| 4 | Oversized ID poisoning (200-char ID) | `posts/{badId}` | `PERMISSION_DENIED` |
| 5 | Client-forged `createdAt` timestamp | `posts/{postId}` | `PERMISSION_DENIED` |
| 6 | Cross-user `get` read on social accounts | `socialAccounts/{otherId}` | `PERMISSION_DENIED` |
| 7 | Blanket collection list without `ownerId` filter | `posts` | `PERMISSION_DENIED` |
| 8 | Mutating `ownerId` during update | `socialAccounts/{id}` | `PERMISSION_DENIED` |
| 9 | Rewriting content/status of a `published` post | `posts/{publishedId}` | `PERMISSION_DENIED` |
| 10 | Value poisoning (`engagementRate: 999` or string) | `socialAccounts/{id}` | `PERMISSION_DENIED` |
| 11 | Array overflow (`platforms` with 25 elements) | `posts/{postId}` | `PERMISSION_DENIED` |
| 12 | Oversized string DoW (`title` > 140 chars) | `posts/{postId}` | `PERMISSION_DENIED` |
