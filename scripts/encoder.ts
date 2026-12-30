import { spawnSync } from 'node:child_process';

// Probe an actual encode. Driver support can differ from the FFmpeg build.
const hardware = ['-c:v', 'h264_nvenc', '-preset', 'p5', '-tune', 'hq', '-rc', 'vbr', '-cq', '19', '-b:v', '0',
  '-maxrate', '28M', '-bufsize', '48M', '-spatial-aq', '1', '-temporal-aq', '1'];
const nvenc = process.env.REEL_CPU !== '1' && spawnSync('ffmpeg', [
  '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=s=1920x1080:r=60:d=0.1',
  ...hardware, '-f', 'null', '-',
], { windowsHide: true }).status === 0;
export const encoder = nvenc
  ? hardware
  : ['-c:v', 'libx264', '-crf', '18', '-preset', 'fast'];
