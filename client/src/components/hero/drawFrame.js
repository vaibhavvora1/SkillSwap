// src/components/hero/drawFrame.js
// Draws one frame "cover"-fitted. If a frame is missing (slow network), falls back to the nearest earlier one.
export function drawFrame(canvas, images, index) {
  let i = Math.round(index);
  let img = images[i];
  while ((!img || !img.naturalWidth) && i > 0) img = images[--i];
  if (!img || !img.naturalWidth) return;

  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  const { width: cw, height: ch } = canvas;
  const scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
}
