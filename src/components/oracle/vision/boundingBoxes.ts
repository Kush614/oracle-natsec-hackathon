// Draws bounding boxes from COCO-SSD detections onto a canvas overlay
// that's stacked on top of the source image/video.

import type { Detection } from './tfDetect';
import { TARGET_CLASSES } from './tfDetect';

export function syncOverlaySize(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  overlay: HTMLCanvasElement,
): void {
  const isVideo = source instanceof HTMLVideoElement;
  const w = isVideo ? source.videoWidth : (source as HTMLImageElement).naturalWidth || source.width;
  const h = isVideo ? source.videoHeight : (source as HTMLImageElement).naturalHeight || source.height;
  if (!w || !h) return;
  if (overlay.width !== w) overlay.width = w;
  if (overlay.height !== h) overlay.height = h;
}

export function drawDetections(
  overlay: HTMLCanvasElement,
  detections: Detection[],
  highlightTargets = true,
): void {
  const ctx = overlay.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, overlay.width, overlay.height);

  for (const d of detections) {
    const isTarget = TARGET_CLASSES.has(d.class);
    if (highlightTargets && !isTarget) continue;
    const [x, y, w, h] = d.bbox;
    const color = colorForClass(d.class);
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.strokeRect(x, y, w, h);

    const label = `${d.class} ${(d.score * 100).toFixed(0)}%`;
    ctx.font = '600 14px "IBM Plex Mono", monospace';
    const metrics = ctx.measureText(label);
    const padX = 4, padY = 2;
    const labelH = 16 + padY * 2;
    const labelW = metrics.width + padX * 2;
    ctx.fillRect(x, Math.max(0, y - labelH), labelW, labelH);
    ctx.fillStyle = '#000';
    ctx.fillText(label, x + padX, Math.max(0, y - labelH) + 14);
  }
}

function colorForClass(cls: string): string {
  switch (cls) {
    case 'boat':     return '#00d9ff';
    case 'airplane': return '#ff4455';
    case 'truck':
    case 'bus':
    case 'car':      return '#9966ff';
    case 'person':   return '#00ff88';
    default:         return '#ffb347';
  }
}
