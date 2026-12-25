/**
 * Security Rules Specification Tests (Phase 0 TDD)
 * Run with Firebase Emulator Suite & @firebase/rules-unit-testing when testing locally.
 *
 * Covered Dirty Dozen payloads:
 *  1. Unauthenticated read on /conversations/c1/messages/m1 -> PERMISSION_DENIED
 *  2. Owner spoofing on conversation create -> PERMISSION_DENIED
 *  3. Orphaned conversation create without batched /members/{uid} -> PERMISSION_DENIED
 *  4. Shadow field injection (isAdmin: true) -> PERMISSION_DENIED
 *  5. Cross-user profile read (/users/userB as userA) -> PERMISSION_DENIED
 *  6. Blanket list scraping on /conversations -> PERMISSION_DENIED
 *  7. Invite enumeration (list /invites) -> PERMISSION_DENIED
 *  8. Unauthorized invite hijack -> PERMISSION_DENIED
 *  9. Unauthorized message injection by non-member -> PERMISSION_DENIED
 * 10. Client-forged live timestamp (sentAt != request.time) -> PERMISSION_DENIED
 * 11. Value poisoning / oversized message text (> 4000 chars) -> PERMISSION_DENIED
 * 12. Immutable field mutation (ownerId / platform / createdAt) -> PERMISSION_DENIED
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated message read', path: '/conversations/c1/messages/m1', op: 'get', expect: 'PERMISSION_DENIED' },
  { id: 2, name: 'Owner spoofing on conversation create', path: '/conversations/c2', op: 'create', expect: 'PERMISSION_DENIED' },
  { id: 3, name: 'Orphaned conversation without member doc', path: '/conversations/c3', op: 'create', expect: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow field injection (isAdmin: true)', path: '/users/userA', op: 'update', expect: 'PERMISSION_DENIED' },
  { id: 5, name: 'Cross-user profile read', path: '/users/userB', op: 'get', expect: 'PERMISSION_DENIED' },
  { id: 6, name: 'Blanket list scraping on conversations', path: '/conversations', op: 'list', expect: 'PERMISSION_DENIED' },
  { id: 7, name: 'Invite code enumeration', path: '/invites', op: 'list', expect: 'PERMISSION_DENIED' },
  { id: 8, name: 'Unauthorized invite creation', path: '/invites/HIJACK1234', op: 'create', expect: 'PERMISSION_DENIED' },
  { id: 9, name: 'Non-member message injection', path: '/conversations/c1/messages/m9', op: 'create', expect: 'PERMISSION_DENIED' },
  { id: 10, name: 'Forged live message timestamp', path: '/conversations/c1/messages/m10', op: 'create', expect: 'PERMISSION_DENIED' },
  { id: 11, name: 'Oversized message text (>4000)', path: '/conversations/c1/messages/m11', op: 'create', expect: 'PERMISSION_DENIED' },
  { id: 12, name: 'Immutable ownerId mutation', path: '/conversations/c1', op: 'update', expect: 'PERMISSION_DENIED' },
] as const;
