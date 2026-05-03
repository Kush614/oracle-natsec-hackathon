// ORACLE — Webcam source. Wraps getUserMedia with sane defaults and
// a clean stop() for tab switches.

export interface CameraHandle {
  stream: MediaStream;
  stop: () => void;
}

export async function startCamera(video: HTMLVideoElement, facing: 'user' | 'environment' = 'environment'): Promise<CameraHandle> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera API not available — use Chrome/Firefox/Safari over HTTPS or localhost.');
  }
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } },
    });
  } catch (err) {
    // Some browsers/cameras reject ideal facingMode — retry without it.
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { width: { ideal: 1280 }, height: { ideal: 720 } },
    });
    void err;
  }
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  await video.play();
  return {
    stream,
    stop: () => {
      try {
        for (const t of stream.getTracks()) t.stop();
      } catch { /* ignore */ }
      video.srcObject = null;
    },
  };
}

// Capture the current video frame as a JPEG data URL.
export function captureFrame(video: HTMLVideoElement, maxEdge = 1024): string {
  const canvas = document.createElement('canvas');
  const ratio = Math.min(1, maxEdge / Math.max(video.videoWidth || maxEdge, video.videoHeight || maxEdge));
  canvas.width = Math.max(1, Math.round((video.videoWidth || 1024) * ratio));
  canvas.height = Math.max(1, Math.round((video.videoHeight || 768) * ratio));
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

// Downscale an already-loaded HTMLImageElement to a JPEG data URL.
// Required because vision providers reject payloads above ~1MB and big
// satellite tiles (5K×5K GOES full-disk) blow that easily.
export function downscaleImage(img: HTMLImageElement, maxEdge = 768, quality = 0.82): string | null {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;
  const ratio = Math.min(1, maxEdge / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * ratio));
  canvas.height = Math.max(1, Math.round(h * ratio));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  try {
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', quality);
  } catch {
    // CORS-tainted canvas — return null so caller falls back to imageUrl
    return null;
  }
}
