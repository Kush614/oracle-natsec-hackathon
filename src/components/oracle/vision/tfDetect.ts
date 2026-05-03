// ORACLE — TF.js + COCO-SSD object detection.
// Lazy-loaded so the model is only fetched when the VISION tab is opened.

let modelPromise: Promise<unknown> | null = null;

export interface Detection {
  class: string;
  score: number;
  bbox: [number, number, number, number]; // [x, y, w, h] in source-pixel coords
}

// Classes we care about for ORACLE's specific intelligence story.
// Everything else gets dimmed/hidden by the panel.
export const TARGET_CLASSES = new Set<string>([
  'person',
  'bicycle',
  'car',
  'motorcycle',
  'airplane',
  'bus',
  'train',
  'truck',
  'boat',
  'backpack',
  'cell phone',
  'laptop',
]);

// Class → ORACLE category for IntelClaim auto-creation.
export const CLASS_TO_INTEL_CATEGORY: Record<string, string> = {
  airplane: 'aircraft',
  boat: 'vessel',
  truck: 'vehicle',
  bus: 'vehicle',
  car: 'vehicle',
  person: 'personnel',
};

async function loadModel(): Promise<unknown> {
  if (!modelPromise) {
    modelPromise = (async () => {
      // Lazy import to keep main bundle slim.
      const tf = await import('@tensorflow/tfjs');
      // Prefer WebGL backend for speed; fall back to CPU.
      try {
        await tf.setBackend('webgl');
        await tf.ready();
      } catch {
        await tf.setBackend('cpu');
        await tf.ready();
      }
      const cocoSsd = await import('@tensorflow-models/coco-ssd');
      return await cocoSsd.load({ base: 'lite_mobilenet_v2' });
    })().catch((err) => {
      modelPromise = null;
      throw err;
    });
  }
  return modelPromise;
}

export async function detectFromElement(
  source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
): Promise<Detection[]> {
  const model = (await loadModel()) as { detect: (s: typeof source) => Promise<Detection[]> };
  return model.detect(source);
}

export async function preloadModel(): Promise<void> {
  await loadModel().catch(() => { /* swallow — UI handles "model loading" state */ });
}

export function isModelLoaded(): boolean {
  return modelPromise !== null;
}
