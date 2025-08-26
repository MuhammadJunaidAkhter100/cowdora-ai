// Sentry initialization for frontend (no-op if DSN not provided)
import * as Sentry from "@sentry/react";

const dsn = (import.meta as any)?.env?.VITE_SENTRY_DSN || (globalThis as any)?.__SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    integrations: [Sentry.browserTracingIntegration(), Sentry.replayIntegration()],
    tracesSampleRate: 0.1,
    replaysSessionSampleRate: 0.05,
    replaysOnErrorSampleRate: 1.0,
    environment: import.meta.env.MODE,
  });
  // Optional: expose for runtime checks
  (globalThis as any).__SENTRY_ACTIVE = true;
} else {
  // eslint-disable-next-line no-console
  console.info("[sentry] DSN not provided; monitoring disabled");
}
