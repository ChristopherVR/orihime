import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: {
    port: Number(process.env.SILK_WEB_PORT ?? 5173),
    // Fail instead of drifting to another port: the review URL must stay put.
    strictPort: true,
    // Work in progress lives in worktrees; it must not reload the review build.
    watch: { ignored: ['**/.worktrees/**', '**/tools/.cache/**'] },
    proxy: { '/ws': { target: `ws://localhost:${process.env.PORT ?? 8787}`, ws: true } },
  },
  build: { target: 'es2023', chunkSizeWarningLimit: 900 },
  test: { include: ['test/**/*.test.ts'] },
});
