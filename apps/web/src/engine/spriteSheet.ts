// Load the PNG sprite sheet (transparent background) and draw each frame on the canvas.
export interface SpriteSheet {
  image: HTMLImageElement;
  frameW: number;
  frameH: number;
  frames: number;
}

export function loadSpriteSheet(url: string, frameW: number, frameH: number, frames: number): Promise<SpriteSheet> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ image, frameW, frameH, frames });
    image.onerror = () => reject(new Error(`Could not load sprite sheet: ${url}`));
    image.src = url;
  });
}

/** Draw a `frame` frame at feet (x, feetY), height `size` pixels; Flip horizontally when facing = 'left'. */ 
export function drawSpriteFrame(
  ctx: CanvasRenderingContext2D,
  sheet: SpriteSheet,
  frame: number,
  x: number,
  feetY: number,
  size: number,
  facing: 'left' | 'right' = 'right',
) {
  const i = ((frame % sheet.frames) + sheet.frames) % sheet.frames;
  const scale = size / sheet.frameH;
  const w = sheet.frameW * scale;
  const h = size;
  ctx.save();
  ctx.translate(x, feetY);
  if (facing === 'left') ctx.scale(-1, 1);
  ctx.drawImage(sheet.image, i * sheet.frameW, 0, sheet.frameW, sheet.frameH, -w / 2, -h, w, h);
  ctx.restore();
}

/** Create animations from separate PNG frames (same size) and return to the running canvas. */ 
export function animateFrames(
  canvas: HTMLCanvasElement,
  urls: string[],
  opts: { fps?: number; fit?: number } = {},
): () => void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const ctx = canvas.getContext('2d');
  const images: HTMLImageElement[] = [];
  let frame = 0;
  let raf = 0;
  let last = 0;
  const fps = opts.fps ?? 5;
  const fit = opts.fit ?? 0.94;

  const paint = () => {
    const w = canvas.clientWidth || 240;
    const h = canvas.clientHeight || 280;
    if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
    if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const img = images[frame];
    if (!img || !img.complete || !img.naturalWidth) return;
    const s = Math.min((w * fit) / img.naturalWidth, (h * fit) / img.naturalHeight);
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    ctx.drawImage(img, (w - dw) / 2, h - dh - 6, dw, dh);
  };

  const tick = (time: number) => {
    if (time - last >= 1000 / fps) {
      last = time;
      frame = (frame + 1) % Math.max(1, images.length);
      paint();
    }
    raf = requestAnimationFrame(tick);
  };

  for (const url of urls) {
    const img = new Image();
    img.onload = paint;
    img.src = url;
    images.push(img);
  }
  paint();
  if (urls.length > 1) raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}
