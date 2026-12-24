import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: {
    port: 5173,
    // Fail instead of drifting to another port: the review URL must stay put.
    strictPort: true,
    proxy: { '/ws': { target: 'ws://localhost:8787', ws: true } },
  },
  build: { target: 'es2023', chunkSizeWarningLimit: 900 },
  test: { include: ['test/**/*.test.ts'] },
});
