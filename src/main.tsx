import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

async function bootstrap() {
  if (typeof window !== 'undefined') {
    try {
      // Cross-browser inert polyfill (Safari 14/15, older Firefox)
      if (typeof document !== 'undefined' && !('inert' in HTMLElement.prototype)) {
        await import('wicg-inert');
        console.info('[a11y] inert polyfill loaded');
      }
    } catch (e) {
      console.warn('[a11y] inert polyfill failed to load', e);
    }
    try {
      const meta = document.querySelector('meta[name="sentry-dsn"]') as HTMLMetaElement | null;
      const ls = localStorage.getItem('sentry_dsn');
      if (ls || meta?.content) {
        (globalThis as any).__SENTRY_DSN = ls || meta?.content;
      }
      await import('./sentry');
    } catch (e) {
      console.info('[sentry] init skipped', e);
    }
  }

  if (import.meta.env.DEV && typeof window !== 'undefined') {
    try {
      const [{ default: axe }, React, ReactDOM] = await Promise.all([
        import('@axe-core/react'),
        import('react'),
        import('react-dom'),
      ]);
      axe(React, ReactDOM, 1000);
      console.info('[a11y] react-axe enabled');
    } catch (e) {
      console.warn('[a11y] react-axe failed to load', e);
    }
  }

  createRoot(document.getElementById('root')!).render(<App />);
}

bootstrap();
