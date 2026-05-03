// ORACLE — VISION panel.
// Five input modes: Live Camera | Live Stream (HLS) | Intel Imagery (GDELT) | Image Upload | Video Upload.
// Local TF.js + COCO-SSD bounding boxes (real-time on video).
// "Analyze with AI" button → /api/oracle/vision → ionrouter Qwen2.5-VL.
// Detections of intel-relevant classes auto-spawn IntelClaim objects on the globe.

import { el, clear } from '../lib/dom';
import { detectFromElement, preloadModel, isModelLoaded, CLASS_TO_INTEL_CATEGORY, type Detection } from './tfDetect';
import { startCamera, captureFrame, downscaleImage, type CameraHandle } from './cameraSource';
import { drawDetections, syncOverlaySize } from './boundingBoxes';
import { attachHls, PRESET_LIVE_STREAMS, type HlsHandle } from './hlsSource';
import { buildLiveSatelliteTiles, SATELLITE_REFRESH_MS, type SatelliteTile } from './satelliteSource';
import { createClaim } from '../lib/actions';
import { getState, subscribe } from '../lib/store';

type Mode = 'camera' | 'stream' | 'satellite' | 'intel' | 'image' | 'video';

interface VisionState {
  mode: Mode;
  videoEl: HTMLVideoElement;
  imageEl: HTMLImageElement;
  overlay: HTMLCanvasElement;
  camera: CameraHandle | null;
  hls: HlsHandle | null;
  detections: Detection[];
  rafId: number | null;
  imageSrc: string | null; // last image data URL
}

export function renderVisionPanel(onClose?: () => void): HTMLElement {
  const state: VisionState = {
    mode: 'camera',
    videoEl: el('video', { autoplay: true, muted: true, playsinline: true, style: 'width:100%;height:auto;display:block;background:#000' }) as HTMLVideoElement,
    imageEl: el('img', { style: 'width:100%;height:auto;display:none;background:#000', crossorigin: 'anonymous' }) as HTMLImageElement,
    overlay: el('canvas', { style: 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none' }) as HTMLCanvasElement,
    camera: null,
    hls: null,
    detections: [],
    rafId: null,
    imageSrc: null,
  };

  // Status pills (model state, FPS, detection count)
  const modelStatus = el('span', { className: 'orcl-pill warn' }, 'TF.js loading…');
  const fpsLabel = el('span', { style: 'font-variant-numeric:tabular-nums;color:var(--orcl-text-faint);font-size:10px' }, 'FPS —');
  const countLabel = el('span', { style: 'font-variant-numeric:tabular-nums;color:var(--orcl-text);font-size:11px' }, '0 detections');

  // Mode toggle buttons
  const modeBtnCamera = el('button', { className: 'orcl-btn primary' }, 'Live Camera') as HTMLButtonElement;
  const modeBtnSatellite = el('button', { className: 'orcl-btn' }, 'Satellite') as HTMLButtonElement;
  const modeBtnStream = el('button', { className: 'orcl-btn' }, 'Live Stream') as HTMLButtonElement;
  const modeBtnIntel = el('button', { className: 'orcl-btn' }, 'Intel Imagery') as HTMLButtonElement;
  const modeBtnImage = el('button', { className: 'orcl-btn' }, 'Upload Image') as HTMLButtonElement;
  const modeBtnVideo = el('button', { className: 'orcl-btn' }, 'Upload Video') as HTMLButtonElement;
  const facingBtn = el('button', { className: 'orcl-btn' }, '↺ Flip Camera') as HTMLButtonElement;

  // File inputs (hidden)
  const imageInput = el('input', { type: 'file', accept: 'image/*', style: 'display:none' }) as HTMLInputElement;
  const videoInput = el('input', { type: 'file', accept: 'video/*', style: 'display:none' }) as HTMLInputElement;

  // Stream-mode controls
  const streamSelect = el('select', {
    style: 'background:rgba(0,0,0,0.5);color:var(--orcl-text);border:1px solid var(--orcl-border-strong);padding:4px 8px;font-family:inherit;font-size:11px;border-radius:2px',
  }) as HTMLSelectElement;
  for (const p of PRESET_LIVE_STREAMS) {
    streamSelect.appendChild(el('option', { value: p.url }, p.label) as HTMLOptionElement);
  }
  const streamInput = el('input', {
    type: 'url',
    placeholder: 'or paste a custom .m3u8 URL',
    style: 'flex:1;background:rgba(0,0,0,0.5);color:var(--orcl-text);border:1px solid var(--orcl-border-strong);padding:4px 8px;font-family:inherit;font-size:11px;border-radius:2px',
  }) as HTMLInputElement;
  const streamLoadBtn = el('button', { className: 'orcl-btn primary' }, 'Load') as HTMLButtonElement;
  const streamControls = el(
    'div',
    { style: 'display:none;gap:6px;align-items:center;flex-wrap:wrap' },
    el('span', { style: 'font-size:11px;color:var(--orcl-text-dim);text-transform:uppercase;letter-spacing:0.08em' }, 'HLS:'),
    streamSelect, streamInput, streamLoadBtn,
  );

  // Intel-imagery gallery
  const intelGallery = el('div', {
    style: 'display:none;flex:1;min-width:0;overflow-y:auto;grid-template-columns:repeat(auto-fill, minmax(180px, 1fr));gap:8px;padding:8px;background:rgba(0,0,0,0.3);border:1px solid var(--orcl-border)',
  });

  // Satellite gallery (live NASA + NOAA imagery tied to ORACLE entities)
  const satelliteGallery = el('div', {
    style: 'display:none;flex:1;min-width:0;overflow-y:auto;grid-template-columns:repeat(auto-fill, minmax(220px, 1fr));gap:10px;padding:10px;background:rgba(0,0,0,0.3);border:1px solid var(--orcl-border)',
  });
  const satelliteStatus = el(
    'div',
    { style: 'display:none;font-size:11px;color:var(--orcl-text-dim);padding:4px 0;text-transform:uppercase;letter-spacing:0.06em' },
  );

  // AI analysis section
  const promptInput = el('input', {
    type: 'text',
    value: 'Identify any military, maritime, or geopolitically relevant entities. Note threats and recommended action.',
    style: 'flex:1;background:rgba(0,0,0,0.5);color:var(--orcl-text);border:1px solid var(--orcl-border-strong);padding:6px 8px;font-family:inherit;font-size:11px;border-radius:2px',
  }) as HTMLInputElement;
  const analyzeBtn = el('button', { className: 'orcl-btn primary' }, '◉ Analyze with Qwen2.5-VL') as HTMLButtonElement;
  const aiOutput = el('div', { style: 'margin-top:10px;padding:10px;background:rgba(0,0,0,0.5);border:1px solid var(--orcl-border);font-size:12px;color:var(--orcl-text-dim);min-height:40px;white-space:pre-wrap;line-height:1.5' });

  // Detections list
  const detectionsList = el('div');

  // Frame display container — relative-positioned so canvas overlay sits on top.
  const frameWrap = el(
    'div',
    { style: 'position:relative;background:#000;border:1px solid var(--orcl-border-strong);border-radius:2px;overflow:hidden;max-height:60vh;display:flex;align-items:center;justify-content:center' },
    state.videoEl,
    state.imageEl,
    state.overlay,
  );

  // ---- Mode switching --------------------------------------------------

  const switchMode = async (mode: Mode): Promise<void> => {
    stopLoop();
    if (state.camera) { state.camera.stop(); state.camera = null; }
    if (state.hls)    { state.hls.detach(); state.hls = null; }
    state.videoEl.pause();
    state.videoEl.removeAttribute('src');
    try { state.videoEl.load(); } catch { /* ignore */ }
    state.detections = [];
    state.imageSrc = null;
    state.mode = mode;

    // Visibility — image vs video element vs gallery modes
    const useImage = mode === 'image';
    const galleryMode = mode === 'intel' || mode === 'satellite';
    state.videoEl.style.display = useImage || galleryMode ? 'none' : 'block';
    state.imageEl.style.display = mode === 'image' ? 'block' : 'none';
    frameWrap.style.display = galleryMode ? 'none' : 'flex';
    intelGallery.style.display = mode === 'intel' ? 'grid' : 'none';
    satelliteGallery.style.display = mode === 'satellite' ? 'grid' : 'none';
    satelliteStatus.style.display = mode === 'satellite' ? 'block' : 'none';
    streamControls.style.display = mode === 'stream' ? 'flex' : 'none';
    facingBtn.style.display = mode === 'camera' ? '' : 'none';

    // Highlight active mode button
    const setActive = (btn: HTMLButtonElement, active: boolean) => {
      btn.className = 'orcl-btn' + (active ? ' primary' : '');
    };
    setActive(modeBtnCamera, mode === 'camera');
    setActive(modeBtnSatellite, mode === 'satellite');
    setActive(modeBtnStream, mode === 'stream');
    setActive(modeBtnIntel, mode === 'intel');
    setActive(modeBtnImage, mode === 'image');
    setActive(modeBtnVideo, mode === 'video');

    aiOutput.textContent = '';
    countLabel.textContent = '0 detections';

    if (mode === 'camera') {
      try {
        state.camera = await startCamera(state.videoEl, currentFacing);
        startLoop();
      } catch (err) {
        aiOutput.textContent = 'Camera error: ' + (err instanceof Error ? err.message : String(err));
      }
    } else if (mode === 'stream') {
      // Auto-load first preset.
      void loadStream(PRESET_LIVE_STREAMS[0]!.url);
    } else if (mode === 'satellite') {
      void renderSatelliteGallery();
      startSatelliteRefresh();
    } else if (mode === 'intel') {
      renderIntelGallery();
    } else if (mode === 'image') {
      imageInput.click();
    } else if (mode === 'video') {
      videoInput.click();
    }
  };

  const loadStream = async (url: string): Promise<void> => {
    if (state.hls) { state.hls.detach(); state.hls = null; }
    aiOutput.textContent = 'Connecting to ' + url + '…';
    try {
      state.hls = await attachHls(state.videoEl, url);
      aiOutput.textContent = '';
      startLoop();
    } catch (err) {
      aiOutput.textContent = 'Stream error: ' + (err instanceof Error ? err.message : String(err));
    }
  };
  streamLoadBtn.addEventListener('click', () => {
    const url = streamInput.value.trim() || streamSelect.value;
    if (url) void loadStream(url);
  });
  streamSelect.addEventListener('change', () => { streamInput.value = ''; void loadStream(streamSelect.value); });

  let currentFacing: 'user' | 'environment' = 'environment';
  modeBtnCamera.addEventListener('click', () => switchMode('camera'));
  modeBtnSatellite.addEventListener('click', () => switchMode('satellite'));
  modeBtnStream.addEventListener('click', () => switchMode('stream'));
  modeBtnIntel.addEventListener('click', () => switchMode('intel'));
  modeBtnImage.addEventListener('click', () => switchMode('image'));
  modeBtnVideo.addEventListener('click', () => switchMode('video'));
  facingBtn.addEventListener('click', async () => {
    currentFacing = currentFacing === 'environment' ? 'user' : 'environment';
    if (state.mode === 'camera') await switchMode('camera');
  });

  // ---- Intel-imagery gallery -----------------------------------------

  const renderIntelGallery = (): void => {
    clear(intelGallery);
    const news = getState().newsEvents.filter((n) => n.imageUrl);
    if (news.length === 0) {
      intelGallery.appendChild(
        el(
          'div',
          { style: 'grid-column:1/-1;padding:24px;text-align:center;color:var(--orcl-text-faint);font-size:11px' },
          'Waiting for GDELT articles with imagery — orchestrator polls every 5 minutes. Open another tab to seed faster, or load a Live Stream while you wait.',
        ),
      );
      return;
    }
    for (const n of news.slice(0, 24)) {
      const tile = el('div', {
        style: 'position:relative;aspect-ratio:16/9;background:#000;border:1px solid var(--orcl-border);overflow:hidden;cursor:pointer',
      });
      const img = el('img', {
        src: n.imageUrl!,
        loading: 'lazy',
        crossorigin: 'anonymous',
        style: 'width:100%;height:100%;object-fit:cover;display:block',
      }) as HTMLImageElement;
      const label = el(
        'div',
        { style: 'position:absolute;left:0;right:0;bottom:0;padding:4px 6px;font-size:10px;background:rgba(0,0,0,0.75);color:var(--orcl-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap' },
        n.title,
      );
      tile.appendChild(img);
      tile.appendChild(label);

      // Best-effort detection per tile (image may CORS-block — skip if so).
      img.addEventListener('load', () => {
        void (async () => {
          try {
            const dets = await detectFromElement(img);
            const intelHits = dets.filter((d) => CLASS_TO_INTEL_CATEGORY[d.class] && d.score > 0.5);
            if (intelHits.length > 0) {
              const badge = el(
                'div',
                {
                  style: 'position:absolute;top:4px;right:4px;padding:2px 6px;background:rgba(255,68,85,0.9);color:#000;font-size:10px;font-weight:700;letter-spacing:0.06em;border-radius:2px',
                },
                intelHits.map((h) => h.class).join(' · '),
              );
              tile.appendChild(badge);
            }
          } catch { /* CORS / model not ready — skip */ }
        })();
      });

      tile.addEventListener('click', () => {
        // Load this image as the active frame for AI analysis.
        switchMode('image').then(() => {
          state.imageEl.src = n.imageUrl!;
          state.imageEl.onload = () => {
            state.imageSrc = null; // image is from a remote URL, not data URL
            syncOverlaySize(state.imageEl, state.overlay);
            void detectOnce(state.imageEl);
            // Override prompt with the article title for context
            promptInput.value = `Context — news headline: "${n.title}". Identify any military / maritime / geopolitical entities and assess threat level.`;
          };
        });
      });

      intelGallery.appendChild(tile);
    }
  };

  // Re-render gallery when new GDELT data arrives (orchestrator pushes to store).
  let intelUnsub: (() => void) | null = null;
  intelUnsub = subscribe(() => { if (state.mode === 'intel') renderIntelGallery(); });

  // ---- Satellite gallery -------------------------------------------------

  let satelliteRefreshTimer: number | null = null;
  let satelliteCache: SatelliteTile[] = [];

  const startSatelliteRefresh = (): void => {
    if (satelliteRefreshTimer != null) return;
    satelliteRefreshTimer = window.setInterval(() => {
      // Only re-fetch URLs (each tile has its own refreshUrl with cache-buster).
      for (const tile of satelliteCache) tile.imageUrl = tile.refreshUrl();
      if (state.mode === 'satellite') void renderSatelliteGallery();
    }, SATELLITE_REFRESH_MS);
  };

  const stopSatelliteRefresh = (): void => {
    if (satelliteRefreshTimer != null) { clearInterval(satelliteRefreshTimer); satelliteRefreshTimer = null; }
  };

  const renderSatelliteGallery = async (): Promise<void> => {
    clear(satelliteGallery);
    satelliteStatus.textContent = 'Loading live satellite imagery — NOAA GOES + NASA GIBS + EPIC…';
    if (satelliteCache.length === 0) {
      satelliteCache = await buildLiveSatelliteTiles();
    }
    satelliteStatus.textContent = `${satelliteCache.length} live tiles · auto-refresh ${SATELLITE_REFRESH_MS / 60000} min · NOAA GOES-16 / NASA Worldview / NASA EPIC`;
    clear(satelliteGallery);
    for (const tile of satelliteCache) {
      const card = el('div', {
        style: 'position:relative;display:flex;flex-direction:column;background:#000;border:1px solid var(--orcl-border-strong);overflow:hidden;cursor:pointer',
      });
      const img = el('img', {
        src: tile.imageUrl,
        crossorigin: 'anonymous',
        loading: 'lazy',
        style: 'width:100%;aspect-ratio:4/3;object-fit:cover;display:block;background:#0a0a0a',
      }) as HTMLImageElement;
      const meta = el(
        'div',
        { style: 'padding:6px 8px;background:rgba(0,0,0,0.85)' },
        el('div', { style: 'font-size:11px;color:var(--orcl-text);font-weight:600;line-height:1.3' }, tile.label),
        el('div', { style: 'margin-top:2px;font-size:9px;color:var(--orcl-text-faint);text-transform:uppercase;letter-spacing:0.06em' }, tile.caption),
      );
      const sourcePill = el(
        'span',
        {
          className: 'orcl-pill info',
          style: 'position:absolute;top:6px;left:6px;font-size:9px;background:rgba(0,0,0,0.75)',
        },
        tile.source,
      );
      card.appendChild(img);
      card.appendChild(meta);
      card.appendChild(sourcePill);

      // Best-effort TF.js detection on each tile.
      img.addEventListener('load', () => {
        void (async () => {
          try {
            const dets = await detectFromElement(img);
            const intel = dets.filter((d) => CLASS_TO_INTEL_CATEGORY[d.class] && d.score > 0.4);
            if (intel.length > 0) {
              card.appendChild(
                el(
                  'div',
                  { style: 'position:absolute;top:6px;right:6px;padding:2px 6px;background:rgba(255,68,85,0.92);color:#000;font-size:10px;font-weight:700;letter-spacing:0.06em;border-radius:2px' },
                  intel.map((d) => d.class).slice(0, 3).join(' · '),
                ),
              );
            }
          } catch { /* CORS or model-not-ready — skip */ }
        })();
      });

      img.addEventListener('error', () => {
        card.style.opacity = '0.4';
        card.appendChild(
          el(
            'div',
            { style: 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--orcl-text-faint);font-size:10px;text-align:center;padding:8px;background:rgba(0,0,0,0.7)' },
            'Imagery temporarily unavailable',
          ),
        );
      });

      card.addEventListener('click', () => {
        // Load this satellite tile as the active frame for AI analysis.
        switchMode('image').then(() => {
          state.imageEl.crossOrigin = 'anonymous';
          state.imageEl.src = tile.imageUrl;
          state.imageEl.onload = () => {
            state.imageSrc = null; // remote URL; AI proxy fetches via imageUrl, not data URL
            syncOverlaySize(state.imageEl, state.overlay);
            void detectOnce(state.imageEl);
            promptInput.value = `Live satellite imagery: ${tile.label}. ${tile.caption}. ` +
              'Identify any military, maritime, infrastructure, or weather/conflict-relevant features. ' +
              'Note vessel concentrations, troop signatures, smoke/fire, abnormal traffic, weather patterns.';
            // Pass imageUrl to the AI route too so ionrouter can fetch the original full-res.
            (state as { lastSatelliteUrl?: string }).lastSatelliteUrl = tile.imageUrl;
          };
        });
      });

      satelliteGallery.appendChild(card);
    }
  };

  // Image upload
  imageInput.addEventListener('change', () => {
    const f = imageInput.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const url = reader.result as string;
      state.imageSrc = url;
      state.imageEl.src = url;
      state.imageEl.onload = async () => {
        syncOverlaySize(state.imageEl, state.overlay);
        await detectOnce(state.imageEl);
      };
    };
    reader.readAsDataURL(f);
  });

  // Video upload
  videoInput.addEventListener('change', () => {
    const f = videoInput.files?.[0];
    if (!f) return;
    state.videoEl.style.display = 'block';
    state.imageEl.style.display = 'none';
    state.videoEl.src = URL.createObjectURL(f);
    state.videoEl.muted = true;
    state.videoEl.controls = true;
    state.videoEl.loop = true;
    void state.videoEl.play();
    startLoop();
  });

  // ---- Detection loop --------------------------------------------------

  let lastFrameTime = performance.now();
  let frameCount = 0;
  let detectionInterval = 0;

  const startLoop = (): void => {
    if (state.rafId != null) return;
    const tick = async () => {
      state.rafId = requestAnimationFrame(tick);
      const now = performance.now();
      frameCount++;
      if (now - lastFrameTime > 1000) {
        const fps = frameCount / ((now - lastFrameTime) / 1000);
        fpsLabel.textContent = `FPS ${fps.toFixed(1)}`;
        frameCount = 0;
        lastFrameTime = now;
      }
      // Throttle detection — every ~6th frame keeps us responsive on slow GPUs.
      detectionInterval = (detectionInterval + 1) % 4;
      if (detectionInterval !== 0) return;
      const source = state.mode === 'image' ? state.imageEl : state.videoEl;
      if (state.mode !== 'image' && (state.videoEl.readyState < 2 || state.videoEl.paused)) return;
      try {
        syncOverlaySize(source, state.overlay);
        const dets = await detectFromElement(source);
        state.detections = dets;
        drawDetections(state.overlay, dets);
        countLabel.textContent = `${dets.filter((d) => d.score > 0.5).length} detections`;
        renderDetectionsList();
      } catch { /* swallow — model still loading */ }
    };
    state.rafId = requestAnimationFrame(tick);
  };

  const stopLoop = (): void => {
    if (state.rafId != null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  };

  const detectOnce = async (source: HTMLImageElement): Promise<void> => {
    try {
      const dets = await detectFromElement(source);
      state.detections = dets;
      syncOverlaySize(source, state.overlay);
      drawDetections(state.overlay, dets);
      countLabel.textContent = `${dets.filter((d) => d.score > 0.5).length} detections`;
      renderDetectionsList();
    } catch (err) {
      aiOutput.textContent = 'Detection failed: ' + (err instanceof Error ? err.message : String(err));
    }
  };

  // ---- Detections list -------------------------------------------------

  const renderDetectionsList = (): void => {
    clear(detectionsList);
    if (state.detections.length === 0) {
      detectionsList.appendChild(el('div', { className: 'orcl-empty' }, 'No detections'));
      return;
    }
    const sorted = [...state.detections].sort((a, b) => b.score - a.score);
    for (const d of sorted.slice(0, 10)) {
      const intelCat = CLASS_TO_INTEL_CATEGORY[d.class];
      const row = el(
        'div',
        { style: 'display:grid;grid-template-columns:1fr auto auto;gap:8px;padding:5px 6px;border-bottom:1px solid var(--orcl-border);font-size:11px;align-items:center' },
        el(
          'span',
          { style: 'color:var(--orcl-text)' },
          d.class,
          intelCat ? el('span', { className: 'orcl-pill info', style: 'margin-left:6px;font-size:9px' }, intelCat) : null,
        ),
        el('span', { style: 'font-variant-numeric:tabular-nums;color:var(--orcl-text-faint)' }, `${(d.score * 100).toFixed(0)}%`),
        intelCat
          ? el(
              'button',
              {
                className: 'orcl-btn',
                style: 'font-size:10px;padding:2px 6px',
                onclick: () => spawnIntelClaim(d, intelCat),
              },
              '+ Claim',
            )
          : null,
      );
      detectionsList.appendChild(row);
    }
    if (state.detections.length > 10) {
      detectionsList.appendChild(
        el('div', { style: 'padding:4px;color:var(--orcl-text-faint);font-size:10px;text-align:center' }, `+ ${state.detections.length - 10} more`),
      );
    }
  };

  const spawnIntelClaim = (d: Detection, category: string): void => {
    // Globe pin lat/lon — fall back to camera-target or center-of-globe if no
    // GPS context. The point is the claim is attached to a visual snapshot.
    const target = getState().cameraTarget;
    const lat = target?.lat ?? 0;
    const lon = target?.lon ?? 0;
    createClaim({
      description: `VISION-detected ${category}: "${d.class}" (${(d.score * 100).toFixed(0)}% conf)${state.imageSrc ? ' from uploaded image' : ' from live camera'}`,
      keywords: [category, d.class, 'vision', 'tfjs'],
      lat,
      lon,
      timestamp: new Date().toISOString(),
      verificationScore: d.score,
      sources: [
        { type: 'OSINT', confirmed: true, confidence: d.score, evidence: `TF.js COCO-SSD: ${d.class} @ ${(d.score * 100).toFixed(0)}%` },
      ],
      contradicts: [],
      threatLevel: d.class === 'airplane' || d.class === 'boat' ? 'MEDIUM' : 'LOW',
    });
    aiOutput.textContent = `IntelClaim spawned for ${d.class} (${category}). Switch to PHANTOM or check the globe.`;
  };

  // ---- AI analysis -----------------------------------------------------

  const runAiAnalysis = async (): Promise<void> => {
    const source = state.mode === 'image' ? state.imageEl : state.videoEl;
    const lastSatUrl = (state as { lastSatelliteUrl?: string }).lastSatelliteUrl;

    // Build request body — prefer imageUrl when we have a remote tile (lets
    // ionrouter pull full resolution rather than our downscaled dataURL).
    let body: { imageDataUrl?: string; imageUrl?: string; prompt: string };
    const detectionsText = state.detections
      .filter((d) => d.score > 0.4)
      .map((d) => `${d.class} (${(d.score * 100).toFixed(0)}%)`)
      .join(', ');
    const fullPrompt = [
      promptInput.value,
      detectionsText ? `Local detector flagged: ${detectionsText}.` : null,
      'Output 4 bullets: OBSERVATION / IDENTIFICATION / THREAT / RECOMMENDED ACTION.',
    ].filter(Boolean).join('\n');

    // For loaded images (satellite tiles, intel imagery, uploads), prefer a
    // client-side downscale → small JPEG data URL. ionrouter rejects payloads
    // above ~1MB, so this is required for the larger satellite tiles.
    if (state.mode === 'image') {
      const downscaled = downscaleImage(state.imageEl, 768, 0.82);
      if (downscaled) {
        body = { imageDataUrl: downscaled, prompt: fullPrompt };
      } else if (state.imageSrc) {
        body = { imageDataUrl: state.imageSrc, prompt: fullPrompt };
      } else if (lastSatUrl && state.imageEl.src === lastSatUrl) {
        body = { imageUrl: lastSatUrl, prompt: fullPrompt };
      } else {
        body = { imageUrl: state.imageEl.src, prompt: fullPrompt };
      }
    } else if (state.mode === 'video' || state.mode === 'camera' || state.mode === 'stream') {
      const dataUrl = captureFrame(source as HTMLVideoElement);
      if (!dataUrl) {
        aiOutput.textContent = 'No frame available — start camera or load an image first.';
        return;
      }
      body = { imageDataUrl: dataUrl, prompt: fullPrompt };
    } else {
      aiOutput.textContent = 'Pick a tile or load an image first.';
      return;
    }

    analyzeBtn.disabled = true;
    aiOutput.textContent = 'Calling Qwen2.5-VL via ionrouter…';
    try {
      const res = await fetch('/api/oracle/vision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('proxy ' + res.status);
      const data = (await res.json()) as { text: string; model: string; source: string };
      aiOutput.textContent = data.text + '\n\n— ' + data.model + ' (' + data.source + ')';
    } catch (err) {
      aiOutput.textContent = 'Analysis failed: ' + (err instanceof Error ? err.message : String(err));
    } finally {
      analyzeBtn.disabled = false;
    }
  };
  analyzeBtn.addEventListener('click', () => void runAiAnalysis());

  // ---- Initial state ---------------------------------------------------

  void preloadModel().then(() => {
    if (isModelLoaded()) {
      modelStatus.textContent = 'TF.js + COCO-SSD ready';
      modelStatus.className = 'orcl-pill ok';
    }
  }).catch((err) => {
    modelStatus.textContent = 'Model load failed';
    modelStatus.className = 'orcl-pill crit';
    aiOutput.textContent = 'TF.js failed: ' + (err instanceof Error ? err.message : String(err));
  });

  // Auto-start camera on mount.
  void switchMode('camera');

  const root = el(
    'div',
    { className: 'orcl-panel center-large', style: 'width:min(1100px, 95vw);height:calc(100vh - 180px)' },
    el(
      'div',
      { className: 'orcl-panel-header' },
      el('span', { className: 'orcl-panel-title' }, 'VISION'),
      el('span', { className: 'orcl-panel-sub' }, 'TF.js · COCO-SSD · Qwen2.5-VL'),
      el('span', { style: 'margin-left:auto;display:flex;gap:8px;align-items:center' }, modelStatus, fpsLabel, countLabel),
      onClose ? el('button', { className: 'orcl-close', style: 'margin-left:8px', onclick: onClose }, '✕') : null,
    ),
    el(
      'div',
      { className: 'orcl-panel-body', style: 'display:flex;gap:14px;overflow:hidden' },
      el(
        'div',
        { style: 'flex:1;min-width:0;display:flex;flex-direction:column;gap:8px' },
        el(
          'div',
          { style: 'display:flex;gap:6px;flex-wrap:wrap' },
          modeBtnCamera, modeBtnSatellite, modeBtnStream, modeBtnIntel, modeBtnImage, modeBtnVideo, facingBtn, imageInput, videoInput,
        ),
        streamControls,
        satelliteStatus,
        frameWrap,
        satelliteGallery,
        intelGallery,
        el(
          'div',
          { style: 'display:flex;gap:8px;align-items:center' },
          promptInput,
          analyzeBtn,
        ),
        aiOutput,
      ),
      el(
        'div',
        { style: 'width:300px;flex-shrink:0;display:flex;flex-direction:column;gap:8px;overflow-y:auto' },
        el('div', { style: 'font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:var(--orcl-text-dim);border-bottom:1px solid var(--orcl-border);padding-bottom:6px' }, 'Detections (top 10)'),
        detectionsList,
        el(
          'div',
          { style: 'margin-top:auto;padding:8px;background:rgba(0,0,0,0.3);border:1px solid var(--orcl-border);font-size:10px;color:var(--orcl-text-faint);line-height:1.5' },
          el('div', { style: 'color:var(--orcl-cyan);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:4px' }, 'How this works'),
          'Local: TF.js + COCO-SSD draws boxes at ~30 FPS — no API call.\nSatellite: live NOAA GOES-16 + NASA Worldview/EPIC tied to ORACLE assumption coords + top vessels + ACLED hot events. Auto-refreshed.\nIntel Imagery: GDELT article snapshots, scanned as they arrive.\nRemote: "Analyze" sends the current frame + detector hints to Qwen2.5-VL via ionrouter for higher-level scene reasoning. Satellite tiles pass full-resolution URL.',
        ),
      ),
    ),
  );

  // Cleanup hook — return a destroy function via attribute that OracleOverlay calls.
  (root as HTMLElement & { __destroy?: () => void }).__destroy = () => {
    stopLoop();
    state.camera?.stop();
    state.hls?.detach();
    stopSatelliteRefresh();
    intelUnsub?.();
    intelUnsub = null;
  };

  return root;
}
