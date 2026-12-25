# Woven Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. A user profile at `/users/{userId}` can only be read, created, or updated by `request.auth.uid == userId`, with zero `list` access and no PII (`email`, `phone`, `address`) stored.
2. A conversation at `/conversations/{conversationId}` must be created with `ownerId == request.auth.uid`, `memberIds == [request.auth.uid]`, `createdAt == request.time`, and an atomic `/conversations/{conversationId}/members/{request.auth.uid}` document with `role == 'owner'`.
3. A message at `/conversations/{conversationId}/messages/{messageId}` can only be read or created by a current member present in `/conversations/{conversationId}/members/{request.auth.uid}`.
4. Historical imported messages (`source` in `['whatsapp', 'telegram']`) can only be created by the conversation owner, and still require `authorUid == request.auth.uid` and `createdAt == request.time`.
5. Live messages (`source == 'live'`) require `sentAt == request.time` and `createdAt == request.time`.
6. Share invites at `/invites/{inviteCode}` can never be listed/enumerated (`allow list: if false`), and can only be created, updated, or deleted by the conversation owner.
7. Joining a conversation requires an active `/invites/{inviteCode}` doc whose `conversationId` matches the path, and atomically updates `memberIds` by +1 alongside creating `/conversations/{conversationId}/members/{request.auth.uid}`.
8. All document IDs match `^[a-zA-Z0-9_\-]+$` and are `<= 128` chars. All string fields and lists enforce explicit `.size()` bounds.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated read on `/conversations/c1/messages/m1`** — must return `PERMISSION_DENIED`.
2. **Owner spoofing on conversation create**: `ownerId: "victimUid"` by `attackerUid` — must return `PERMISSION_DENIED`.
3. **Orphaned conversation create without member doc**: creating `/conversations/c2` without batched `/members/{uid}` — must return `PERMISSION_DENIED`.
4. **Shadow field injection**: adding `isAdmin: true` to `/users/{uid}` or `/conversations/{id}` — must return `PERMISSION_DENIED`.
5. **Cross-user profile read**: `userA` reading `/users/userB` — must return `PERMISSION_DENIED`.
6. **Blanket list scraping on `/conversations`**: querying without `memberIds array-contains uid` — must return `PERMISSION_DENIED`.
7. **Invite enumeration**: `list` query on `/invites` — must return `PERMISSION_DENIED`.
8. **Unauthorized invite hijack**: non-owner creating `/invites/CODE123456` targeting someone else's conversation — must return `PERMISSION_DENIED`.
9. **Unauthorized message injection**: non-member writing to `/conversations/c1/messages/m2` — must return `PERMISSION_DENIED`.
10. **Client-forged live timestamp**: sending a `source: "live"` message with `sentAt` set in the past — must return `PERMISSION_DENIED`.
11. **Value poisoning / oversized string**: message `text` of 5000 characters or ID containing spaces/symbols — must return `PERMISSION_DENIED`.
12. **Immutable field mutation**: changing `ownerId`, `platform`, or `createdAt` during conversation update — must return `PERMISSION_DENIED`.
