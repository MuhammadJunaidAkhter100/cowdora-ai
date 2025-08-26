import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react-swc';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: true,
    globals: true,
    alias: {
      '@': new URL('./src/', import.meta.url).pathname,
    },
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://uzpcizqamedncddsluqo.supabase.co'),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV6cGNpenFhbWVkbmNkZHNsdXFvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ0OTE0NjcsImV4cCI6MjA3MDA2NzQ2N30.AvN3Lc_rq1v0lKR3kK_I0OjCVMLmku0z35tFqfVgcrQ'),
      'import.meta.env.MODE': JSON.stringify('test'),
    },
    coverage: {
      reporter: ['text', 'lcov'],
    },
  },
});
