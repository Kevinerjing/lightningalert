# PinQuest mobile and family pilot

## Collection

The static entry point at /pinquest/ loads catalog.js, series2.js and series3.js. The 114 catalog entries contain individual designs. Keep the guide, source photos and collector scans private. Local artwork uses SVG clipping, with a grayscale filter until acquisition. IndexedDB stores personal images and counts in a versioned album. Moving custom IDs requires migrating inventory, wishes and all pending trade references. Clearing browser storage removes the local data.

The scanner compares normalized color and structure at five crop sizes and seven angles. A second photograph of each of 15 pins gave nine first choices and 12 matches among the first three during tuning. These were manually cropped examples and informed the algorithm. They cannot establish general camera accuracy. Manual confirmation is the default. An opt-in live camera beta checks two frames, rejects ambiguous matches and allows three seconds to cancel a first unlock. Scores are heuristic, not calibrated probabilities. Validate against unseen physical pins before enabling by default. Unknown photos can wait in a private review list. A duplicate file check only discourages exact repeat uploads. All inventories and exchanges are self-reported.

## Accounts and discovery

Sign up supports registration without invitations. Handles are case-insensitive and should be pseudonymous. Choose an unused password and save the private recovery key. Existing code-based accounts can add credentials under My profile. City, exact username search and collection visibility are independently optional. A listed album exposes catalog titles, wishlist, extra counts for the requested pin and the chosen city. Photos, private custom designs and recovery data stay out of search responses. A trade inquiry attaches a pin to a friend request. Trades and preset messages still require mutual friendship. Sign-out retains a device copy, so use a trusted browser. There is no fixed account-count cap. Authentication uses a client-side password derivation followed by a server-side salted verifier. Never log request bodies or store the client proof. The short-term throttle uses a time-bucketed hash of the connecting address.

## Deployment

Bind the dedicated pinquest-friends D1 database as PINQUEST_DB in Pages production and redeploy. GET /pinquest/club initializes one record and checks that it is readable. For the optional legacy flow the database generates a private, single-use first invitation. Only the operator should run the following in the D1 console.

```sql
SELECT json_extract(data,'$.entry') AS first_invite FROM pinquest_pilot WHERE id=1;
```

Enter this code privately in Friends → Play with friends → Friend code, then choose Join with code. It is removed atomically on first use. A null result after signup is expected. Save the recovery key privately. Subsequent players use 10-minute invitations. No organizer password is required. The legacy PINQUEST_PILOT secret is optional and should stay unset for this rollout.

Run node pinquest/tests/family.mjs with Node 24 from the repository root. This uses SQLite in memory. Before involving families, repeat the checks with synthetic accounts and separate browsers on the deployed service. Check failed invitations, concurrent confirmations, deletion, revoked sessions and the absence of images in requests.

## Access and data

Legacy family accounts can still restore or pair a device. Store it privately. A parent can optionally import current catalog counts, wishes and up to 300 file fingerprints. New catalog scans send the design ID and file fingerprint. Photos and private designs remain on the device. Local practice albums are independent. Disconnecting leaves a local copy.

Parents create one-time device or friendship codes valid for ten minutes. A second parent enters the friendship invitation and the first approves the request. Both families share inventory and wishlists with approved friends. Preset chat and broad region are optional. Reporting blocks contact and saves recent received phrases for both parents. Refresh to get updated information. Anonymous owner totals require ten participating albums and at least five owners and five nonowners per design.

Sessions use a secure HTTP-only cookie for 90 days. Paired child sessions can be revoked. Parent recovery replaces the parent session. Parent deletion removes server records for that account. Local copies must be managed separately. Disappearing chat history is filtered at seven days and trimmed on subsequent sends. Reports persist until an involved account is deleted.

## Operational limits

A single D1 record with optimistic revision checks commits both inventory changes together. Conflicting writes require refreshing. Each replacement offer gets a new ID. Transfers always retain the last copy. Limits include 1,500 fingerprints per account and 800,000 serialized characters for the pilot. Monitor capacity. Before public rollout, isolate the app origin, normalize storage, add service-level rate limits, verify guardian consent and review retention, moderation and recovery. No public child directory, precise locations, open messaging or real-world verification.

## Optional friend codes

After creating the first album, choose Get friend code for each new player. A code expires after ten minutes or one use. A new player joins with that code and an animal nickname. Existing players use Add friend. Refresh and check the nickname together before accepting. No parent approval is required in this mode. Family accounts remain separate. Only confirmed friends see catalog counts and wishes, send preset phrases or propose swaps. Each side must confirm the physical handoff. Removing a friend cancels pending swaps. Blocking also prevents reconnecting those accounts. Participants can invite others, so codes should only be shared privately. Keep recovery keys private.
