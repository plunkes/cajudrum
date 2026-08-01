import { defineConfig, type UserConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vitest reads the `test` field at runtime; we widen the type so tsc accepts it
// without dragging in vitest's (differently-versioned) Vite types.
const config: UserConfig & { test?: Record<string, unknown> } = {
  plugins: [react()],
  base: './',
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
};

// https://vite.dev/config/
export default defineConfig(config);
