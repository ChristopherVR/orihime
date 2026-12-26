import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

// Each game and worktree has its own ports, so their dev builds can run side by side.
const webPort = Number(process.env.SILK_WEB_PORT ?? pkg.config.webPort);
const gamePort = Number(process.env.PORT ?? pkg.config.gamePort);

export default defineConfig(({ mode }) => ({
  server: {
    port: webPort,
    // Fail instead of drifting to another port: the review URL must stay put.
    strictPort: true,
    // Work in progress lives in worktrees; it must not reload the review build.
    watch: { ignored: [`${import.meta.dirname.replaceAll('\\', '/')}/.worktrees/**`, `${import.meta.dirname.replaceAll('\\', '/')}/.claude/**`, '**/tools/.cache/**', '**/public/audio/**'] },
    proxy: { '/ws': { target: `ws://localhost:${gamePort}`, ws: true } },
  },
  // A lone page may not be allowed to load fonts from files, so that build carries them inside its stylesheet.
  // Its file names stay the same, so publishing again replaces the old ones.
  build: { target: 'es2023', chunkSizeWarningLimit: 1200, ...(mode === 'artifact' ? { assetsInlineLimit: 40_000, rolldownOptions: { output: { entryFileNames: 'assets/game.js', assetFileNames: 'assets/game[extname]' } } } : {}) },
  test: { include: ['test/**/*.test.ts'] },
}));
