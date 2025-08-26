# Twitch Extension Review Package

This package describes how to test and review the Crowdora Twitch Extension surfaces and backend.

## Surfaces and URLs

- Panel (viewer surface)
  - Demo URL: https://<your-app-domain>/ext/panel
  - Notes: Runs without write scopes. Uses cached public data. If the broadcaster is not authenticated, the UI loads with a read-only demo state.

- Overlay (sentiment overlay)
  - Demo URL: https://<your-app-domain>/ext/overlay
  - Notes: Renders sentiment and basic engagement metrics. Degrades gracefully when no live stream is present.

## Required Scopes (broadcaster OAuth)

- moderator:read:followers — Needed to fetch followers count (optional; if missing, the UI shows “N/A”).
- user:read:email — Optional (for profile completeness in dashboards; not required for the extension).

No chat write permissions are requested. The extension reads analytics the broadcaster owns.

## Data Flow Summary

- The extension authenticates using Twitch-signed JWT (verified by our edge function `twitch-ext-config`).
- Broadcaster OAuth (out-of-band) grants API access for Helix endpoints (e.g., followers, live status).
- Supabase handles persistence and realtime. RLS ensures broadcaster-only access where appropriate.

## Sandbox/Degraded Mode

- If broadcaster tokens are missing or a stream isn’t live, the UI degrades gracefully and shows demo/empty states.
- The panel/overlay can be loaded without Twitch and will still render non-auth portions for review.

## Rate Limiting UX

- When AI suggestions hit limits, the UI applies a cooldown with subtle toasts and local fallbacks. No hard failures are shown to viewers.

## Accessibility

- Keyboard navigation supported across controls.
- Buttons have accessible labels.
- Color usage follows design tokens with sufficient contrast.

## How to Review

1. Open the Panel URL and Overlay URL above.
2. Verify that toggles in the dashboard (Twitch Extension card) reflect in the preview (leaderboard/sentiment visibility and theme).
3. Confirm graceful behavior when no stream is live (no crashes, empty states).
4. Open the QA harness at https://<your-app-domain>/qa and click "Run Checks" to validate CORS/reachability and send Sentry test events.

## Dev Rig / Sandbox Tips

- The extension surfaces work without Twitch; they render demo/empty states for review.
- Authorization errors (401) from edge functions in the QA harness indicate protection is working; the goal is reachability, not a 200.
- For full auth flows, connect a broadcaster account via Settings and re-run the tests.

## Contact

For any issues during review, please reach out via the project’s support channel.
