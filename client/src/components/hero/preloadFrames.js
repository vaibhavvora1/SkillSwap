// src/components/hero/preloadFrames.js
// Loads and decodes every frame before the hero unlocks.
// Frame 1 is loaded first (onFirst) so the blurred intro background shows immediately.
export function preloadFrames(set, { onFirst, onProgress, timeoutMs = 15000, concurrency = 6 } = {}) {
  const url = (i) => `${set.dir}/f_${String(i + 1).padStart(4, '0')}.webp`;
  const images = new Array(set.count);
  let done = 0;

  const load = async (i) => {
    const img = new Image();
    img.src = url(i);
    try {
      await img.decode(); // resolves once the file is downloaded and decoded
    } catch {
      /* a failed frame is skipped; drawFrame falls back to the nearest earlier one */
    }
    images[i] = img;
    onProgress?.(++done / set.count);
  };

  const all = (async () => {
    await load(0);
    onFirst?.(images[0]);
    let next = 1;
    const worker = async () => {
      while (next < set.count) await load(next++);
    };
    await Promise.all(Array.from({ length: concurrency }, worker));
  })();

  // On a very slow connection, stop waiting but keep filling `images` in the background.
  const timeout = new Promise((resolve) => setTimeout(resolve, timeoutMs));
  return Promise.race([all, timeout]).then(() => images);
}
