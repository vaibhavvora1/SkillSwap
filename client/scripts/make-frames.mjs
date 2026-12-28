// scripts/make-frames.mjs
// Usage: node scripts/make-frames.mjs path/to/hero.mp4
// Needs ffmpeg + ffprobe on PATH. Works on Windows, macOS and Linux.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const input = process.argv[2] ?? 'hero.mp4';
const OUT = 'public/frames';

const probe = (args) =>
  execFileSync('ffprobe', ['-v', 'error', ...args, '-of', 'csv=p=0', input]).toString().trim();

const duration = parseFloat(probe(['-show_entries', 'format=duration']));
const [srcW, srcH] = probe(['-select_streams', 'v:0', '-show_entries', 'stream=width,height'])
  .split(',')
  .map(Number);

// name, output width, max frames, webp quality, pin length in viewport heights
const SETS = [
  { name: 'lg', width: 1600, maxFrames: 180, quality: 75, pinVh: 6 },
  { name: 'sm', width: 720, maxFrames: 90, quality: 70, pinVh: 4 },
];

const manifest = {};
for (const s of SETS) {
  const fps = Math.min(24, Math.max(6, Math.floor(s.maxFrames / duration)));
  const width = Math.min(s.width, srcW);
  const height = Math.round((srcH * width) / srcW / 2) * 2;
  const dir = join(OUT, s.name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });

  execFileSync('ffmpeg', [
    '-loglevel', 'error', '-y', '-i', input,
    '-vf', `fps=${fps},scale=${width}:-2:flags=lanczos`,
    '-an', '-c:v', 'libwebp', '-q:v', String(s.quality), '-compression_level', '6',
    join(dir, 'f_%04d.webp'),
  ]);

  const files = readdirSync(dir).filter((f) => f.endsWith('.webp'));
  const bytes = files.reduce((n, f) => n + statSync(join(dir, f)).size, 0);
  manifest[s.name] = { dir: `/frames/${s.name}`, count: files.length, width, height, pinVh: s.pinVh };
  console.log(`${s.name}: ${files.length} frames @ ${fps}fps, ${width}x${height}, ${(bytes / 1e6).toFixed(1)} MB`);
}

mkdirSync('src/config', { recursive: true });
writeFileSync('src/config/frames.json', JSON.stringify(manifest, null, 2));
console.log('wrote src/config/frames.json');
