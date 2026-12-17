# Security Specification — THE DEBATE TIMEKEEPER

## 1. Data Invariants
1. **Capability-Token Isolation (No Google Login Required)**: Every match document lives at `/matches/{matchKey}` where `matchKey == sessionId + "_" + sessionToken` (`>= 41` characters, URL-safe cryptographic ID + token). Collection listing (`allow list`) is strictly forbidden (`if false`), preventing anyone from enumerating or scraping active matches.
2. **Token Binding**: Every match write and subcollection event write must match `sessionId` and `sessionToken` bound to `matchKey`, preventing cross-session spoofing.
3. **Immutable Creation Fields & Terminal Lock**: `sessionId`, `sessionToken`, and `createdAt` cannot change after document creation. Once `revoked == true`, all further mutations to the match or its events are rejected.
4. **Monotonic Revision & Strict Allowlists**: Updates must increment `revision` strictly (`incoming().revision > existing().revision`), keep `sessions.size() <= 12`, enforce strict string length caps on all string fields, and reject unknown shadow fields via `hasAll` + `hasOnly`.
5. **Server Timestamp Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on update.

## 2. Dirty Dozen Payloads (Adversarial Tests)
1. **Collection List Scraping**: `list /matches` -> `PERMISSION_DENIED`.
2. **Short/Guessable MatchKey**: `create /matches/short_key` -> `PERMISSION_DENIED`.
3. **Token-Mismatch Key Spoofing**: `create /matches/sess1234567890123456_tok123456789012345678901234` with mismatched `sessionToken` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Create**: Payload containing `isAdmin: true` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection on Update**: Update payload adding `hacked: true` -> `PERMISSION_DENIED`.
6. **Immutable Field Tampering**: Update changing `sessionToken` or `createdAt` -> `PERMISSION_DENIED`.
7. **Post-Revocation Mutation**: Update on a match where `existing().revoked == true` -> `PERMISSION_DENIED`.
8. **Revision Rollback / Replay**: Update with `revision <= existing().revision` -> `PERMISSION_DENIED`.
9. **Unbounded Sessions Array Exhaustion**: Create/update with `sessions.size() > 12` -> `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: Create with `createdAt` != `request.time` -> `PERMISSION_DENIED`.
11. **Oversized String Poisoning**: `lastCommandId` > 96 chars or event `message` > 240 chars -> `PERMISSION_DENIED`.
12. **Orphaned / Revoked Event Creation**: Creating an event under a nonexistent or revoked `/matches/{matchKey}` or with mismatched `sessionToken` -> `PERMISSION_DENIED`.
