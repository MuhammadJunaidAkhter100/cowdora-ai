import '@testing-library/jest-dom';
import { setupServer } from 'msw/node';
import { handlers } from './msw/handlers';
import { beforeAll, afterEach, afterAll } from 'vitest';


// MSW server for integration tests mocking Supabase REST
const server = setupServer(...handlers);

beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// Mock matchMedia for components relying on it
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
});
