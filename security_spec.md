# Clearflow Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}`, `/users/{userId}/categories/{categoryId}`, and `/users/{userId}/transactions/{transactionId}` belongs exclusively to `userId`. Cross-user reads, lists, creates, updates, and deletes must be rejected.
2. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, `id`, and `createdAt` can never be mutated after creation. `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
4. **Master Gate Relational Sync**: Subcollection writes (`categories`, `transactions`) verify the parent `/users/{userId}` document exists and belongs to `request.auth.uid` (or atomically created in the same batch via `existsAfter` during onboarding).
5. **PII Isolation**: User email is stored solely in `/users/{userId}` and readable only by `request.auth.uid == userId` (never blanket `isSignedIn()` reads or `list` queries on `/users`).
6. **Strict Schema Enforcement**: Unknown/shadow keys are rejected on both `create` (`hasAll` + `hasOnly`) and `update` (`affectedKeys().hasOnly(...)`). All strings have explicit `.size()` bounds; amounts are strictly positive (`> 0 && <= 100000000`); IDs match `^[a-zA-Z0-9_-]+$`.
7. **Month/Date Consistency**: Every transaction's `month` (`YYYY-MM`) must match the first 7 characters of `date` (`YYYY-MM-DD`).

## 2. The "Dirty Dozen" Attack Payloads
1. **Cross-user read (`GET /users/victimUid`)**: Attacker queries victim's private profile email -> `PERMISSION_DENIED`.
2. **Blanket user enumeration (`LIST /users`)**: Attacker lists `/users` collection -> `PERMISSION_DENIED`.
3. **Unverified email write**: User with `email_verified: false` creates a transaction -> `PERMISSION_DENIED`.
4. **Identity spoofing on create**: Attacker creates `/users/attackerUid/transactions/tx1` with `ownerId: "victimUid"` -> `PERMISSION_DENIED`.
5. **Shadow/ghost field injection on create**: Payload adds `isAdmin: true` or `role: "owner"` -> `PERMISSION_DENIED`.
6. **Shadow/ghost field injection on update**: Updating `limit` while also sending `ownerId` or `extraField` -> `PERMISSION_DENIED`.
7. **Value poisoning on amount**: Expense transaction created with `amount: -500` or `amount: "100"` -> `PERMISSION_DENIED`.
8. **Resource poisoning on ID**: Document path ID contains spaces or 200-char junk string -> `PERMISSION_DENIED`.
9. **Resource poisoning on string length**: `merchant` string with 5,000 characters -> `PERMISSION_DENIED`.
10. **Client-spoofed timestamp**: `createdAt` sent as a client `new Date('2020-01-01')` instead of `request.time` -> `PERMISSION_DENIED`.
11. **Month/date mismatch**: `date: "2026-12-24"` paired with `month: "2026-10"` -> `PERMISSION_DENIED`.
12. **Orphaned subcollection write**: Writing a transaction under `/users/newUid/transactions/tx1` when parent `/users/newUid` does not exist -> `PERMISSION_DENIED`.
