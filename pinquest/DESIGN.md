# PinQuest | Design draft
## Mobile interaction
Collection opens with lifetime progress and jump chips above city albums. Dimmed enamel badges reveal color on first acquisition. Tap any badge for stock controls and photo. Discover presents every design in color. Scan opens photo selection and a design picker. Friends compares local albums. Trading records a pending exchange until both confirmations. Local profiles share browser access and provide no identity checks.

## Prototype hosting
Serve this directory as static files at /pinquest/ or deploy it alone as Cloudflare Pages assets. No build, credentials or external requests. Test from the repository root with python3 -m http.server 8000 and visit /pinquest/. Clearing browser data removes the local collection. Use only pin photos on a trusted device. Sample artwork is illustrative.

## Proposed shared service
Keep the static shell. Add a Cloudflare Worker with authenticated sessions. D1 stores designs, geographic groups, members, guardian approvals, inventory (member, design, count, first acquisition), wishes, friendships, offers, confirmations and reports. Keep stripped, resized photos in private R2 storage with owner checks and deletion. Keep reviewed reference images separate.
- GET /api/designs accepts search and filters. GET /api/me returns the private album. POST /api/acquisitions uses an idempotency key.
- GET /api/compare/:friend requires mutual approval. POST /api/offers creates a proposal. POST /api/offers/:id/confirm binds a confirmation to one participant and revision. Commit transfers in one conditional transaction after rechecking stock, approval and state. Counteroffers reset confirmations.
- Restrict chat and notifications server-side. Rate limit, allow blocking and reporting, expire invites and deny access after revocation. Review retention, abuse handling and parental controls before opening registration.
