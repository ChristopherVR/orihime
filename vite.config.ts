import { execFileSync } from 'node:child_process';
import { pagePolicy } from './src/server/headers.ts';
import { packModels } from './scripts/pack.ts';
import { defineConfig } from 'vitest/config';
import type { PreviewServer, ViteDevServer } from 'vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import pkg from './package.json' with { type: 'json' };

// Each game and worktree has its own ports, so their dev builds can run side by side.
const webPort = Number(process.env.SILK_WEB_PORT ?? pkg.config.webPort);
const gamePort = Number(process.env.PORT ?? pkg.config.gamePort);

/** Match the game server's explicit inline disposition for music and dialogue. */
function inlineAudio(server: ViteDevServer | PreviewServer) {
  server.middlewares.use(`${server.config.base}audio`, (_request, response, next) => {
    response.setHeader('Content-Disposition', 'inline');
    next();
  });
}

/** The voice, score and phone pack names are stable. A changed cut must not
 * play yesterday's short overture against today's longer picture. */
function soundtrackVersion() {
  const root = join(import.meta.dirname, 'public/audio');
  const version = createHash('sha256');
  for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ogg')).sort()) {
    version.update(file.replaceAll('\\', '/')).update(readFileSync(join(root, file)));
  }
  return version.digest('hex').slice(0, 16);
}

export default defineConfig(({ command, mode }) => ({
  plugins: [{
    name: 'static-page-policy',
    apply: 'build',
    transformIndexHtml(html) {
      // The live server sends the policy in its HTTP response instead.
      if (mode === 'phone' || mode === 'artifact') {
        return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: pagePolicy(html) }, injectTo: 'head-prepend' }];
      }
    },
  }, {
    // Emit an ES module in the same build as the game. Both contexts
    // resolve the exact same code, compressed rigs and painted assets.
    name:'court-rehearsal', apply:'build', enforce:'pre',
    load(id){
      if(!id.endsWith('/court.worker.ts?url'))return;
      const entry=this.emitFile({type:'chunk',id:id.slice(0,-4),name:'rehearse'});
      return `export default import.meta.ROLLUP_FILE_URL_${entry};`;
    },
  },{
    name: 'verify-voice-cast',
    apply: 'build',
    buildStart() {
      // Read the current dialogue on every release path, including phone
      // and portable builds. No private sessions required.
      execFileSync(process.execPath, ['scripts/cast.ts'], {cwd:import.meta.dirname, stdio:'inherit', windowsHide:true});
    },
  }, packModels(),{ name: 'inline-audio', configureServer: inlineAudio, configurePreviewServer: inlineAudio }],
  define: { 'import.meta.env.AUDIO_VERSION': JSON.stringify(command === 'build' ? soundtrackVersion() : '') },
  server: {
    port: webPort,
    // Fail instead of drifting to another port: the review URL must stay put.
    strictPort: true,
    // Work in progress lives in worktrees; it must not reload the review build.
    // Vite indexes public files at startup. Keep audio in the watch list so new cues
    // can be fetched from the running preview as soon as they are installed.
    watch: { ignored: [`${import.meta.dirname.replaceAll('\\', '/')}/.worktrees/**`, `${import.meta.dirname.replaceAll('\\', '/')}/.claude/**`, '**/tools/.cache/**', '**/shots/**', '**/dist-artifact/**'] },
    proxy: { '/ws': { target: `ws://localhost:${gamePort}`, ws: true } },
  },
  // A lone page may not be allowed to load fonts from files, so that build carries them inside its stylesheet.
  // Its file names stay the same, so publishing again replaces the old ones.
  build: {
    target: 'es2023',
    chunkSizeWarningLimit: 1200,
    ...(mode === 'artifact' ? { assetsInlineLimit: (file:string) => /\.woff2?$/.test(file) ? true : undefined } : {}),
    rolldownOptions: {
      output: {
        // Keep the renderer cacheable between script and mission edits.
        codeSplitting: { groups: [
          { name: 'three', test: /[\\/]node_modules[\\/]three[\\/]/ },
          { name: 'voyage', test: /[\\/]src[\\/](sim|story|net)[\\/]/ },
          // Declare the common character rigs first so changes to an
          // individual film do not invalidate the entire wardrobe.
          { name: 'actors', test: /[\\/]src[\\/]client[\\/]three[\\/](people|fitting|swordplay|regalia)\.ts$/ },
          // The second entry has no DOM. Include only modules also used by
          // the rehearsal, keeping menus and player input in the game.
          { name: 'stages', minShareCount: 2, test: /[\\/]src[\\/]client[\\/]three[\\/]/ },
        ] },
        // Keep Vite's content hashes on Pages. Different paintings share a
        // basename, and runtime, styles and images must update together.
        ...(mode === 'artifact' ? {
          entryFileNames: 'assets/game.js',
          chunkFileNames: 'assets/[name].js',
          assetFileNames: 'assets/game[extname]',
        } : {}),
      },
    },
  },
  test: { include: ['test/**/*.test.ts'] },
}));
