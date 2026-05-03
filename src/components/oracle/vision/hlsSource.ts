// HLS live-stream loader for the VISION panel.
// Uses hls.js where supported, falls back to native HLS playback (Safari).

export interface HlsHandle {
  detach: () => void;
  recoverable: boolean;
}

interface HlsLike {
  loadSource: (url: string) => void;
  attachMedia: (video: HTMLMediaElement) => void;
  on: (ev: string, cb: (...args: unknown[]) => void) => void;
  destroy: () => void;
  startLoad?: () => void;
  recoverMediaError?: () => void;
}

interface HlsCtor {
  new (config?: Record<string, unknown>): HlsLike;
  isSupported: () => boolean;
  Events: { ERROR: string; MANIFEST_PARSED: string };
  ErrorTypes: { NETWORK_ERROR: string; MEDIA_ERROR: string };
}

let hlsCtorPromise: Promise<HlsCtor> | null = null;

async function getHlsCtor(): Promise<HlsCtor> {
  if (!hlsCtorPromise) {
    hlsCtorPromise = (async () => {
      const mod = await import('hls.js');
      // hls.js is published with `default` export under both ESM and CJS.
      const ctor = (mod as { default?: HlsCtor }).default ?? (mod as unknown as HlsCtor);
      return ctor;
    })();
  }
  return hlsCtorPromise;
}

/** Curated public HLS streams known to work in browsers. Demo-friendly. */
export const PRESET_LIVE_STREAMS: Array<{ label: string; url: string; note?: string }> = [
  {
    label: 'Mux test stream (Big Buck Bunny)',
    url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    note: 'Stable HLS test. Detector will see person + animals.',
  },
  {
    label: 'Akamai Apple BBB 16:9',
    url: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_ts/master.m3u8',
    note: 'Apple HLS reference stream.',
  },
  {
    label: 'Bitmovin Sintel demo',
    url: 'https://bitmovin-a.akamaihd.net/content/sintel/hls/playlist.m3u8',
  },
];

export async function attachHls(video: HTMLVideoElement, url: string): Promise<HlsHandle> {
  // Native HLS (Safari, iOS) — set src directly.
  if (video.canPlayType('application/vnd.apple.mpegurl')) {
    video.src = url;
    video.muted = true;
    video.playsInline = true;
    try { await video.play(); } catch { /* user gesture required — ignore */ }
    return {
      detach: () => { video.removeAttribute('src'); video.load(); },
      recoverable: false,
    };
  }

  const Hls = await getHlsCtor();
  if (!Hls.isSupported()) {
    throw new Error('HLS not supported in this browser');
  }
  const hls = new Hls({
    enableWorker: true,
    lowLatencyMode: true,
    maxBufferLength: 30,
  });
  hls.loadSource(url);
  hls.attachMedia(video);
  video.muted = true;
  video.playsInline = true;

  hls.on(Hls.Events.MANIFEST_PARSED, () => { void video.play().catch(() => {}); });
  hls.on(Hls.Events.ERROR, (...args) => {
    const data = args[1] as { fatal?: boolean; type?: string } | undefined;
    if (!data?.fatal) return;
    if (data.type === Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad?.();
    else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError?.();
    else hls.destroy();
  });

  return {
    detach: () => { try { hls.destroy(); } catch { /* ignore */ } },
    recoverable: true,
  };
}
