# Final QA Checklist

Use this checklist before submitting the Twitch Extension and deploying updates.

## Cross-Browser Compatibility
- Chrome (latest), Firefox (latest), Safari 14+, Edge 100+
- Verify key pages: `/`, `/dashboard`, `/ext/panel`, `/ext/overlay`
- Check: routing, toasts, charts, gradients, focus states, and CSS variables
- Confirm no console errors. Verify legacy bundle served (Vite legacy plugin).

## Twitch Sandbox Test
- Panel: open https://<your-app-domain>/ext/panel
- Overlay: open https://<your-app-domain>/ext/overlay
- Validate degraded mode without Twitch (shows demo/empty states, no crashes)
- In Twitch dev rig/sandbox: ensure authorization events are handled, theme propagates, and visibility changes pause polling

## Rate-Limit UX
- Simulate rate limits (toggle AI features rapidly)
- Expect: subtle toast + cooldown, no blocking errors; app remains responsive

## Accessibility (A11y)
- Keyboard navigation across primary flows
- One H1 per page; form labels, aria attributes present
- Sufficient color contrast via design tokens
- Dev-only: react-axe logs show 0 critical violations

## Monitoring
- Frontend: set DSN via Settings or <meta name="sentry-dsn">
- Verify an intentional error is captured by Sentry
- Edge functions: DSN guard enabled; errors captured when DSN set

## Submission Artifacts
- Docs: `docs/twitch-review.md` (URLs, scopes, data flow, sandbox behavior)
- QA: `docs/qa-checklist.md` (this file)

