# Security Specification - Nomads Hostel Tunisie

## Data Invariants
1. A **User** profile can only be read or modified by the owner of that profile (UID match).
2. A **Post** must be linked to a valid **User** (request.auth.uid == userId) and a valid **City** context.
3. **City** metrics (`likes`, `recommendations`) are globally readable but can only be incremented/decremented via atomic operations by signed-in users.
4. **Timestamps** must be server-generated (`request.time`).
5. **ID lengths** and **String sizes** must be strictly bounded to prevent resource exhaustion.

## The "Dirty Dozen" Payloads (Denial Expected)

1. **Identity Spoofing**: Attempt to create a post with someone else's UID.
2. **Ghost Property**: Attempt to inject `isAdmin: true` into a user profile.
3. **Malicious ID**: Use an ID that is 2KB of random characters.
4. **Denial of Wallet**: Update a post with a 1MB string in the content field.
5. **Relational Break**: Create a post for a city ID that doesn't exist.
6. **State Skip**: Directly setting `likes` to 9999 on a city without using increments.
7. **Temporal Fraud**: Providing a fake `createdAt` timestamp from the client.
8. **PII Leak**: Attempting to list all users as a non-admin.
9. **Update Gap**: Changing the `userId` of an existing post to take ownership of it.
10. **Shadow Field**: Adding a `verified: true` field to a post during update.
11. **Negative Increment**: Decrementing `likes` below zero (though application logic might allow 0, rules should be robust).
12. **Anonymous Write**: Attempting to post without being signed in.

## Test Runner (Stub)
`firestore.rules.test.ts` would verify these. (Simulated execution via rule design).
