(() => {
  'use strict';

  // ---------- Constants & State ----------
  const TRANSITIONS = [
    { id: 'cut', label: 'Hard Cut', desc: 'Instant cut on the beat' },
    { id: 'zoom', label: 'Zoom Punch', desc: 'Dynamic punch-in cut' },
    { id: 'dissolve', label: 'Cross Dissolve', desc: 'Smooth blend' },
    { id: 'flash', label: 'Flash Cut', desc: 'Brief bright pop on drop' },
    { id: 'whip', label: 'Whip Slide', desc: 'Directional swipe motion' },
    { id: 'fade', label: 'Fade Dip', desc: 'Subtle dip through black' },
  ];

  const NICHE_COPY = {
    travel: {
      hooks: [
        (t) => `POV: ${t || 'You finally booked the trip'}`,
        (t) => `Save this for your next ${t || 'escape'}`,
        (t) => `3 moments from ${t || 'a day I wish lasted longer'}`,
      ],
      overlays: ['Golden hour hits different', 'Every frame feels like a postcard', 'Slow down & take it in', 'Adding this to core memories', 'Wait for the final view'],
      hashtags: '#travelreels #cinematictravel #wanderlust #aestheticreels #traveldiaries #exploremore #shotoniphone #visualstorytelling',
      cta: 'Save this for your travel board & send to your trip partner.'
    },
    food: {
      hooks: [
        (t) => `Wait until you see the ${t || 'first pour'}`,
        (t) => `The ${t || 'ritual'} I look forward to all morning`,
        (t) => `This ${t || 'spot'} deserves a spot on your list`,
      ],
      overlays: ['Start with the details', 'Texture check', 'Pure comfort in a frame', 'Would you try this?', 'Save for the weekend'],
      hashtags: '#foodreels #cafehopping #espressoaesthetic #morningritual #foodiefinds #reelitfeelit #shotoniphone #cozyvibes',
      cta: 'Save this recipe/spot for your next craving.'
    },
    fashion: {
      hooks: [
        (t) => `Putting together ${t || 'today’s effortless fit'}`,
        (t) => `3 details that elevate ${t || 'a simple look'}`,
        (t) => `Get ready with me: ${t || 'clean minimal vibe'}`,
      ],
      overlays: ['The base layer', 'Key silhouette', 'Details make the outfit', 'Full look check', 'Rate this fit 1–10'],
      hashtags: '#grwm #outfitreels #minimalstyle #streetstyle #fashioninspo #capsulewardrobe #ootdreel #styleedit',
      cta: 'Which piece would you wear? Tell me in the comments.'
    },
    fitness: {
      hooks: [
        (t) => `No excuses — just ${t || 'showing up today'}`,
        (t) => `POV: You never regret ${t || 'finishing the session'}`,
        (t) => `My go-to ${t || 'routine for steady energy'}`,
      ],
      overlays: ['Warm up & lock in', 'Keep the tempo steady', 'Focus on form', 'Last push — finish strong', 'Save for your next session'],
      hashtags: '#fitnessreels #gymmotivation #dailyroutine #wellnessjourney #consistencyiskey #workoutreel #healthyhabits #trainhard',
      cta: 'Save this for your next workout & tag an accountability partner.'
    },
    tutorial: {
      hooks: [
        (t) => `How to nail ${t || 'this in 30 seconds'}`,
        (t) => `Stop scrolling — try this ${t || 'simple tip'}`,
        (t) => `The exact steps for ${t || 'cleaner results'}`,
      ],
      overlays: ['Step 1: Set the base', 'Step 2: Nail the timing', 'Step 3: Keep it clean', 'Here is the final result', 'Save this so you don’t forget'],
      hashtags: '#tutorialreels #howto #creatortips #learnontiktok #quicktips #contentcreator #iphonetips #stepbystep',
      cta: 'Save this guide for later & share it with someone who needs it.'
    },
    product: {
      hooks: [
        (t) => `Up close with ${t || 'the new drop'}`,
        (t) => `Why ${t || 'everyone is switching to this'}`,
        (t) => `Designed for ${t || 'everyday simplicity'}`,
      ],
      overlays: ['Crafted in every detail', 'Clean finish & texture', 'Built for daily use', 'See it in motion', 'Tap the link in bio'],
      hashtags: '#productreel #designminimal #smallbusiness #brandstory #productvideo #shotoniphone #aestheticproduct #unboxing',
      cta: 'Tap the link in bio to explore more details.'
    }
  };

  const state = {
    step: 0,
    clips: [],
    refStats: null,
    audio: null,
    prefs: {
      niche: 'travel',
      vibe: 'beat-drop',
      goal: 'views',
      duration: 15,
      topic: '',
      refNotes: '',
      beatSync: true,
      bpm: 120,
      beatStep: 4,
      fit: 'cover',
    },
    overlayStyle: 'pill',
    selectedHookIdx: 0,
    hooks: [],
    geminiKey: '',
    engineUsed: 'On-Device Analysis',
    playing: false,
    playTime: 0,
    lastFrameTs: 0,
    rafId: null,
    safeZone: false,
    beatTick: true,
    audioCtx: null,
    lastTickBeat: -1,
    audioPlayNode: null,
    lastExportBlob: null,
    lastExportName: null,
    tapTimes: [],
  };

  try {
    const savedKey = localStorage.getItem('reel_engine_gemini_key');
    if (savedKey) state.geminiKey = savedKey;
    const savedTheme = localStorage.getItem('reel_engine_theme');
    if (savedTheme === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
    }
  } catch (_) {}

  // Register offline Service Worker for iPhone PWA use
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // ---------- DOM Helpers ----------
  const $ = (id) => document.getElementById(id);
  const escapeHtml = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let toastTimer = null;
  function showToast(msg) {
    $('toast-msg').textContent = msg;
    $('toast').classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.add('hidden'), 3800);
  }

  function syncThemeButton() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    $('btn-theme').textContent = isLight ? 'Dark' : 'Light';
  }

  // ---------- Step Navigation ----------
  function setStep(idx) {
    if (idx < 0 || idx > 4) return;
    if (idx >= 2 && state.clips.length === 0) {
      showToast('Upload at least 1 video clip (or tap "Try with Demo Clips") first.');
      return;
    }
    if (idx >= 2 && !state.clips.some((c) => c.segDuration)) {
      generateSmartPlan();
    }
    state.step = idx;
    if (idx !== 4) stopPlayback();

    document.querySelectorAll('[data-panel]').forEach((el) => {
      el.classList.toggle('hidden', Number(el.dataset.panel) !== idx);
    });
    document.querySelectorAll('.step-pill').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.step) === idx);
    });

    $('footer-step-label').textContent = `Step ${idx + 1} of 5`;
    $('btn-prev').disabled = idx === 0;
    $('btn-next').textContent = idx === 4 ? 'Done' : (idx === 1 ? 'Build Plan →' : 'Next →');
    $('btn-next').disabled = idx === 4;

    if (idx === 2) renderSequenceStep();
    if (idx === 3) renderCutsAndTextStep();
    if (idx === 4) {
      updatePreviewScrubBounds();
      drawPreviewAt(state.playTime);
      updateCodecNote();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function syncAiStatus() {
    const hasKey = Boolean(state.geminiKey);
    $('ai-status-dot').classList.toggle('ready', hasKey);
    $('ai-status-label').textContent = hasKey ? 'Gemini Ready' : 'On-Device';
    $('btn-run-gemini').classList.toggle('hidden', !hasKey);
  }

  // ---------- Signal Analysis ----------
  function computeFrameStats(imageData, w, h) {
    const d = imageData.data;
    const n = w * h;
    const luma = new Float32Array(n);
    let sum = 0, sumR = 0, sumB = 0;
    for (let i = 0; i < n; i++) {
      const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      luma[i] = y; sum += y; sumR += r; sumB += b;
    }
    const mean = sum / n;
    let sq = 0;
    for (let i = 0; i < n; i++) sq += (luma[i] - mean) ** 2;
    const std = Math.sqrt(sq / n);

    let edgeSum = 0;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        edgeSum += Math.abs(luma[idx + 1] - luma[idx - 1]) + Math.abs(luma[idx + w] - luma[idx - w]);
      }
    }
    return {
      luma,
      brightness: Math.round((mean / 255) * 100),
      contrast: Math.min(100, Math.round((std / 80) * 100)),
      sharpness: Math.min(100, Math.round((edgeSum / n) * 2.2)),
      warmthVal: (sumR - sumB) / n,
    };
  }

  function computeFrameDiff(a, b) {
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff += Math.abs(a[i] - b[i]);
    return (diff / a.length) / 255;
  }

  function waitEvent(el, evt, ms = 4500) {
    return new Promise((resolve) => {
      let done = false;
      const finish = () => { if (!done) { done = true; el.removeEventListener(evt, finish); resolve(); } };
      el.addEventListener(evt, finish);
      setTimeout(finish, ms);
    });
  }

  function getHiddenVideoPool() {
    let pool = document.getElementById('safari-video-pool');
    if (!pool) {
      pool = document.createElement('div');
      pool.id = 'safari-video-pool';
      pool.setAttribute('aria-hidden', 'true');
      pool.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;overflow:hidden;pointer-events:none;bottom:0;right:0;z-index:-1;';
      document.body.appendChild(pool);
    }
    return pool;
  }

  function prepareSafariVideo(url) {
    const video = document.createElement('video');
    video.src = url;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.setAttribute('muted', '');
    video.preload = 'auto';
    video.load();
    getHiddenVideoPool().appendChild(video);
    return video;
  }

  async function analyzeVideoFile(file) {
    const url = URL.createObjectURL(file);
    const video = prepareSafariVideo(url);

    await waitEvent(video, 'loadedmetadata', 7000);
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 4;
    const width = video.videoWidth || 1080;
    const height = video.videoHeight || 1920;
    const isPortrait = height >= width;

    const sw = 96, sh = Math.max(54, Math.round(96 * (height / width)));
    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = sw; sampleCanvas.height = sh;
    const sctx = sampleCanvas.getContext('2d', { willReadFrequently: true });

    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = 216; thumbCanvas.height = 384;
    const tctx = thumbCanvas.getContext('2d');

    const samples = 5;
    const lumas = [], stats = [], thumbs = [];
    for (let i = 0; i < samples; i++) {
      video.currentTime = Math.min(duration - 0.05, Math.max(0.02, (duration * (i + 0.5)) / samples));
      await waitEvent(video, 'seeked', 2800);
      try {
        sctx.drawImage(video, 0, 0, sw, sh);
        const st = computeFrameStats(sctx.getImageData(0, 0, sw, sh), sw, sh);
        lumas.push(st.luma); stats.push(st);
        drawCover(tctx, video, width, height, 0, 0, 216, 384);
        thumbs.push(thumbCanvas.toDataURL('image/jpeg', 0.72));
      } catch (_) {}
    }

    let motionSum = 0;
    for (let i = 1; i < lumas.length; i++) motionSum += computeFrameDiff(lumas[i - 1], lumas[i]);
    const motion = lumas.length > 1 ? Math.min(100, Math.round((motionSum / (lumas.length - 1)) * 420)) : 50;
    const avgB = stats.length ? Math.round(stats.reduce((a, b) => a + b.brightness, 0) / stats.length) : 50;
    const avgC = stats.length ? Math.round(stats.reduce((a, b) => a + b.contrast, 0) / stats.length) : 50;
    const avgS = stats.length ? Math.round(stats.reduce((a, b) => a + b.sharpness, 0) / stats.length) : 50;
    const avgW = stats.length ? stats.reduce((a, b) => a + b.warmthVal, 0) / stats.length : 0;
    const warmth = avgW > 12 ? 'Warm' : (avgW < -10 ? 'Cool' : 'Neutral');
    const exposureScore = 100 - Math.min(100, Math.abs(avgB - 58) * 1.8);
    const hookScore = Math.max(25, Math.min(99, Math.round(
      motion * 0.34 + avgC * 0.24 + avgS * 0.22 + exposureScore * 0.14 + (isPortrait ? 6 : 0)
    )));

    video.currentTime = 0;
    return {
      id: `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: file.name.replace(/\.[^.]+$/, ''),
      file, url, videoEl: video, isDemo: false,
      duration: Number(duration.toFixed(2)),
      width, height, isPortrait,
      thumb: thumbs[Math.floor(thumbs.length / 2)] || thumbs[0] || '',
      thumbs,
      metrics: { brightness: avgB, contrast: avgC, motion, sharpness: avgS, warmth, hookScore },
      note: '', role: '', reason: '',
      trimIn: 0, trimOut: Number(duration.toFixed(2)),
      segDuration: 0, transitionOut: 'cut', overlayText: '',
    };
  }

  async function analyzeReferenceVideo(file) {
    const url = URL.createObjectURL(file);
    const video = prepareSafariVideo(url);
    await waitEvent(video, 'loadedmetadata', 6500);
    const dur = Math.min(45, Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 15);
    const sw = 64, sh = 114;
    const c = document.createElement('canvas'); c.width = sw; c.height = sh;
    const ctx = c.getContext('2d', { willReadFrequently: true });

    const frames = Math.min(28, Math.max(10, Math.floor(dur * 1.5)));
    const lumas = [];
    let bSum = 0;
    for (let i = 0; i < frames; i++) {
      video.currentTime = (dur * i) / frames;
      await waitEvent(video, 'seeked', 2200);
      ctx.drawImage(video, 0, 0, sw, sh);
      const st = computeFrameStats(ctx.getImageData(0, 0, sw, sh), sw, sh);
      lumas.push(st.luma); bSum += st.brightness;
    }
    let cuts = 0, diffSum = 0;
    for (let i = 1; i < lumas.length; i++) {
      const df = computeFrameDiff(lumas[i - 1], lumas[i]);
      diffSum += df;
      if (df > 0.21) cuts++;
    }
    const avgShotLen = cuts > 0 ? Number((dur / (cuts + 1)).toFixed(2)) : Number((dur / 4).toFixed(2));
    const motion = Math.min(100, Math.round((diffSum / Math.max(1, lumas.length - 1)) * 450));
    const estimatedBpm = Math.max(85, Math.min(150, Math.round(60 / Math.max(0.4, avgShotLen / 2))));
    video.remove();
    URL.revokeObjectURL(url);
    return { name: file.name, duration: Number(dur.toFixed(1)), cuts, avgShotLen, motion, brightness: Math.round(bSum / frames), estimatedBpm };
  }

  async function analyzeAudioFile(file) {
    const arrayBuf = await file.arrayBuffer();
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const audioBuffer = await ctx.decodeAudioData(arrayBuf.slice(0));
    const data = audioBuffer.getChannelData(0);
    const sr = audioBuffer.sampleRate;
    const winSize = Math.floor(sr * 0.043);
    const maxSamples = Math.min(data.length, sr * 45);
    const energies = [];
    for (let i = 0; i + winSize < maxSamples; i += winSize) {
      let sum = 0;
      for (let j = 0; j < winSize; j++) sum += data[i + j] * data[i + j];
      energies.push(Math.sqrt(sum / winSize));
    }
    const flux = [];
    for (let i = 1; i < energies.length; i++) flux.push(Math.max(0, energies[i] - energies[i - 1]));
    const mean = flux.reduce((a, b) => a + b, 0) / Math.max(1, flux.length);
    const std = Math.sqrt(flux.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, flux.length));
    const thresh = mean + std * 1.15;

    const peaks = [];
    let last = -10;
    for (let i = 0; i < flux.length; i++) {
      if (flux[i] > thresh && i - last > 6) { peaks.push(i * 0.043); last = i; }
    }
    const bins = {};
    for (let i = 1; i < peaks.length; i++) {
      const dt = peaks[i] - peaks[i - 1];
      if (dt <= 0.18 || dt > 1.8) continue;
      let bpm = 60 / dt;
      while (bpm < 78) bpm *= 2;
      while (bpm > 160) bpm /= 2;
      const b = Math.round(bpm / 2) * 2;
      bins[b] = (bins[b] || 0) + 1;
    }
    let bestBpm = 120, bestCnt = 0;
    for (const [k, v] of Object.entries(bins)) {
      if (v > bestCnt) { bestCnt = v; bestBpm = Number(k); }
    }
    try { await ctx.close(); } catch (_) {}
    return { name: file.name, file, url: URL.createObjectURL(file), audioBuffer, bpm: bestBpm, duration: Number(audioBuffer.duration.toFixed(1)), peaksCount: peaks.length };
  }

  // ---------- Demo Procedural Scenes ----------
  const DEMO_SCENES = [
    { id: 'demo_sunset', name: 'Sunset Coastline Walk', theme: 'sunset', duration: 4.5, note: 'golden hour ocean walk', metrics: { brightness: 68, contrast: 76, motion: 82, sharpness: 88, warmth: 'Warm', hookScore: 89 } },
    { id: 'demo_coffee', name: 'Morning Espresso Pour', theme: 'coffee', duration: 3.8, note: 'latte art café morning', metrics: { brightness: 54, contrast: 72, motion: 64, sharpness: 84, warmth: 'Warm', hookScore: 76 } },
    { id: 'demo_city', name: 'Twilight City Lights', theme: 'city', duration: 5.0, note: 'fast street crossing blur', metrics: { brightness: 42, contrast: 86, motion: 91, sharpness: 78, warmth: 'Cool', hookScore: 85 } },
    { id: 'demo_palm', name: 'Palm Breeze Establishing', theme: 'ocean', duration: 4.2, note: 'calm coastal breeze', metrics: { brightness: 74, contrast: 62, motion: 48, sharpness: 81, warmth: 'Cool', hookScore: 68 } },
    { id: 'demo_flatlay', name: 'Minimalist Table Outro', theme: 'minimal', duration: 4.0, note: 'clean calm ending frame', metrics: { brightness: 71, contrast: 58, motion: 38, sharpness: 90, warmth: 'Neutral', hookScore: 65 } },
  ];

  function renderDemoFrame(ctx, theme, t, w, h) {
    const p = (t % 4) / 4;
    const grad = ctx.createLinearGradient(0, 0, w * 0.4, h);
    if (theme === 'sunset') {
      grad.addColorStop(0, '#1f2937'); grad.addColorStop(0.45, '#d97757'); grad.addColorStop(0.75, '#f6b26b'); grad.addColorStop(1, '#2c3e50');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      const sy = h * (0.48 + Math.sin(t * 0.7) * 0.03);
      ctx.fillStyle = 'rgba(255,244,214,0.92)'; ctx.beginPath(); ctx.arc(w * 0.52, sy, w * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,214,165,0.38)';
      for (let i = 0; i < 14; i++) {
        const y = h * 0.68 + i * (h * 0.022);
        const lw = w * (0.14 + Math.sin(t * 2.5 + i) * 0.08 + i * 0.015);
        ctx.fillRect(w * 0.52 - lw / 2, y, lw, 3);
      }
      ctx.fillStyle = 'rgba(24,24,32,0.55)'; ctx.fillRect(0, h * 0.66, w, 4);
    } else if (theme === 'coffee') {
      grad.addColorStop(0, '#3b2416'); grad.addColorStop(0.55, '#6f4528'); grad.addColorStop(1, '#26170e');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ede0d4'; ctx.beginPath(); ctx.arc(w * 0.5, h * 0.54, w * 0.28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7f4f24'; ctx.beginPath(); ctx.arc(w * 0.5, h * 0.54, w * 0.23, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,248,238,0.85)'; ctx.lineWidth = w * 0.022;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        const rr = w * (0.06 + i * 0.05 + Math.sin(t * 1.4 + i) * 0.012);
        ctx.arc(w * 0.5, h * 0.54, rr, t * 0.6 + i, t * 0.6 + i + Math.PI * 1.15);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = w * 0.015;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        const bx = w * (0.5 + i * 0.11);
        ctx.moveTo(bx, h * 0.42);
        ctx.bezierCurveTo(bx + Math.sin(t * 2 + i) * 18, h * 0.34, bx - Math.sin(t * 2) * 18, h * 0.26, bx + Math.cos(t + i) * 12, h * 0.18);
        ctx.stroke();
      }
    } else if (theme === 'city') {
      grad.addColorStop(0, '#0c1220'); grad.addColorStop(0.6, '#1f2d46'); grad.addColorStop(1, '#10151e');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 18; i++) {
        const x = ((i * 97 + t * (70 + (i % 5) * 30)) % (w + 80)) - 40;
        const y = h * (0.28 + (i % 6) * 0.1);
        const r = w * (0.03 + (i % 4) * 0.022);
        ctx.fillStyle = i % 3 === 0 ? 'rgba(251,191,36,0.34)' : (i % 2 === 0 ? 'rgba(56,189,248,0.28)' : 'rgba(248,113,113,0.25)');
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      for (let i = 0; i < 5; i++) {
        const tx = ((t * 280 + i * 160) % (w + 200)) - 150;
        ctx.fillRect(tx, h * (0.72 + i * 0.045), w * 0.32, 4);
      }
    } else if (theme === 'ocean') {
      grad.addColorStop(0, '#0f4c5c'); grad.addColorStop(0.5, '#2b93a8'); grad.addColorStop(1, '#e8f1f2');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      for (let layer = 0; layer < 5; layer++) {
        ctx.fillStyle = `rgba(255,255,255,${0.12 + layer * 0.08})`;
        ctx.beginPath();
        const base = h * (0.45 + layer * 0.11);
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 24) ctx.lineTo(x, base + Math.sin(x * 0.015 + t * (1.2 + layer * 0.3) + layer) * 18);
        ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      }
    } else {
      grad.addColorStop(0, '#f3efe8'); grad.addColorStop(1, '#dfd6c7');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      ctx.save(); ctx.translate(w * (0.1 + p * 0.06), 0);
      ctx.fillStyle = 'rgba(65,58,48,0.12)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.35, 0); ctx.lineTo(w * 0.75, h); ctx.lineTo(w * 0.25, h); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(55,48,40,0.45)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, w * 0.24, 0, Math.PI * 2); ctx.stroke();
    }
    const vg = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, h * 0.65);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }

  function loadDemoClips() {
    clearClips();
    const tc = document.createElement('canvas'); tc.width = 216; tc.height = 384;
    const tctx = tc.getContext('2d');
    state.clips = DEMO_SCENES.map((s) => {
      renderDemoFrame(tctx, s.theme, 1.2, 216, 384);
      const thumb = tc.toDataURL('image/jpeg', 0.8);
      return {
        id: s.id, name: s.name, file: null, url: null, videoEl: null,
        isDemo: true, demoTheme: s.theme, duration: s.duration,
        width: 1080, height: 1920, isPortrait: true, thumb, thumbs: [thumb],
        metrics: { ...s.metrics }, note: s.note, role: '', reason: '',
        trimIn: 0, trimOut: s.duration, segDuration: 0, transitionOut: 'cut', overlayText: '',
      };
    });
    state.prefs.topic = state.prefs.topic || 'golden hour weekend escape';
    $('pref-topic').value = state.prefs.topic;
    renderClipList();
    showToast('Loaded 5 demo clips! Tap Next to set your style.');
  }

  function clearClips() {
    stopPlayback();
    state.clips.forEach((c) => {
      if (c.videoEl) { try { c.videoEl.pause(); c.videoEl.src = ''; c.videoEl.remove(); } catch (_) {} }
      if (c.url) URL.revokeObjectURL(c.url);
    });
    state.clips = [];
    renderClipList();
  }

  // ---------- Smart Sequencing ----------
  function getBeatInterval() {
    return 60 / Math.max(60, Math.min(180, Number(state.prefs.bpm) || 120));
  }

  function readPrefsFromForm() {
    state.prefs.niche = $('pref-niche').value;
    state.prefs.vibe = $('pref-vibe').value;
    state.prefs.goal = $('pref-goal').value;
    state.prefs.duration = Number($('pref-duration').value) || 15;
    state.prefs.topic = $('pref-topic').value.trim();
    state.prefs.refNotes = $('pref-ref-notes').value.trim();
    state.prefs.beatSync = $('pref-beatsync').checked;
    state.prefs.bpm = Number($('pref-bpm').value) || 120;
    state.prefs.beatStep = Number($('pref-beat-step').value) || 4;
    state.prefs.fit = $('pref-fit').value;
  }

  function generateSmartPlan(keepOrder = false) {
    readPrefsFromForm();
    if (!state.clips.length) return;

    if (!keepOrder) {
      const sorted = [...state.clips].sort((a, b) => b.metrics.hookScore - a.metrics.hookScore);
      const ordered = [];
      if (sorted.length === 1) ordered.push(sorted[0]);
      else {
        const hook = sorted.shift();
        const peak = sorted.shift();
        const outro = sorted.length ? sorted.pop() : null;
        sorted.sort((a, b) => a.metrics.motion - b.metrics.motion);
        const middle = [];
        while (sorted.length) {
          middle.push(sorted.shift());
          if (sorted.length) middle.push(sorted.pop());
        }
        ordered.push(hook, ...middle, peak);
        if (outro) ordered.push(outro);
      }
      state.clips = ordered;
    }

    const beatSec = getBeatInterval();
    const vibeMult = { fast: 0.65, 'beat-drop': 1.0, story: 1.2, minimal: 1.35, cinematic: 1.6 }[state.prefs.vibe] || 1.0;
    const baseSeg = Math.max(1.0, (state.prefs.duration / state.clips.length) * (state.prefs.vibe === 'fast' ? 0.85 : 1.0));
    const copyPack = NICHE_COPY[state.prefs.niche] || NICHE_COPY.travel;
    state.hooks = copyPack.hooks.map((fn) => fn(state.prefs.topic));

    state.clips.forEach((clip, i) => {
      const isFirst = i === 0, isLast = i === state.clips.length - 1;
      const isPeak = state.clips.length >= 3 && i === state.clips.length - 2;

      if (isFirst) {
        clip.role = 'Hook';
        clip.reason = `Strongest scroll-stopper (${clip.metrics.hookScore}/100 hook score, ${clip.metrics.motion} motion). Trimmed tight to grab attention in the first 2 seconds.`;
      } else if (isPeak) {
        clip.role = 'Peak / Drop';
        clip.reason = `High visual impact (${clip.metrics.contrast} contrast, ${clip.metrics.warmth.toLowerCase()} tone). Placed near the climax for maximum retention.`;
      } else if (isLast) {
        clip.role = 'Loop / Outro';
        clip.reason = `Clean closing pace (${clip.metrics.motion} motion, ${clip.metrics.sharpness} sharpness) to loop smoothly back into your opening shot.`;
      } else {
        clip.role = i % 2 === 1 ? 'Context' : 'Build';
        clip.reason = `Balanced ${clip.metrics.warmth.toLowerCase()} frame (${clip.metrics.brightness}% brightness) providing visual contrast and pacing variety.`;
      }

      let rawDur = baseSeg * (isFirst ? 0.78 : (isPeak ? 1.18 : 1.0)) * Math.min(1.3, Math.max(0.75, vibeMult));
      if (state.prefs.beatSync) {
        const beats = Math.max(2, Math.round(rawDur / beatSec));
        const targetBeats = state.prefs.beatStep;
        const snappedBeats = isFirst
          ? Math.max(2, Math.round(targetBeats * 0.75))
          : (isPeak ? targetBeats : Math.max(2, Math.round((beats + targetBeats) / 2)));
        rawDur = snappedBeats * beatSec;
      }
      const finalDur = Math.max(0.8, Math.min(clip.duration, Number(rawDur.toFixed(2))));
      clip.segDuration = finalDur;
      const maxStart = Math.max(0, clip.duration - finalDur);
      clip.trimIn = Number((isFirst ? Math.min(0.4, maxStart) : maxStart * 0.35).toFixed(2));
      clip.trimOut = Number((clip.trimIn + finalDur).toFixed(2));

      if (isLast) clip.transitionOut = 'cut';
      else {
        const next = state.clips[i + 1];
        const motionDiff = Math.abs(clip.metrics.motion - next.metrics.motion);
        if (state.prefs.vibe === 'cinematic') clip.transitionOut = i % 2 === 0 ? 'dissolve' : 'fade';
        else if (state.prefs.vibe === 'minimal') clip.transitionOut = i % 2 === 0 ? 'cut' : 'dissolve';
        else if (isFirst) clip.transitionOut = 'zoom';
        else if (next.role === 'Peak / Drop') clip.transitionOut = 'flash';
        else if (motionDiff < 20 && clip.metrics.motion > 68) clip.transitionOut = 'whip';
        else clip.transitionOut = 'cut';
      }

      clip.overlayText = isFirst
        ? (state.hooks[state.selectedHookIdx] || state.hooks[0])
        : copyPack.overlays[(i - 1) % copyPack.overlays.length];
    });

    populateCaptionAndHashtags();
    state.engineUsed = state.engineUsed === 'Gemini Vision AI' && keepOrder ? state.engineUsed : 'On-Device Analysis';
    state.playTime = 0;
  }

  function populateCaptionAndHashtags() {
    const copyPack = NICHE_COPY[state.prefs.niche] || NICHE_COPY.travel;
    const hook = state.hooks[state.selectedHookIdx] || state.hooks[0] || '';
    const topic = state.prefs.topic ? ` — ${state.prefs.topic}` : '';
    const totalDur = getTotalDuration().toFixed(0);
    const goalLine = {
      views: 'Watch till the end for the final frame.',
      saves: 'Bookmark this so you can come back to it anytime.',
      shares: 'Send this to someone who needs to see it today.',
      portfolio: `Captured & sequenced in ${totalDur}s • ${state.prefs.bpm} BPM.`
    }[state.prefs.goal] || '';
    $('ig-caption').value = `${hook}${topic}\n\n${goalLine}\n\n${copyPack.cta}`;
    $('ig-hashtags').value = copyPack.hashtags;
  }

  // ---------- Optional Gemini Vision API ----------
  async function runGeminiAnalysis() {
    if (!state.geminiKey || !state.clips.length) return;
    const btn = $('btn-run-gemini');
    btn.disabled = true; btn.textContent = 'Analysing with Gemini...';
    try {
      const clipMeta = state.clips.map((c, idx) => ({ index: idx, name: c.name, duration: c.duration, note: c.note, metrics: c.metrics }));
      const parts = [{
        text: `You are an expert Instagram Reels editor. Return ONLY valid JSON (no markdown) with shape:
{"order":[indices], "reasons":["short reason per clip"], "hooks":["hook1","hook2","hook3"], "overlays":["short text per clip"], "transitions":["cut|zoom|dissolve|flash|whip|fade"], "caption":"IG caption", "hashtags":"#tag1 #tag2"}
Clips: ${JSON.stringify(clipMeta)}.
Preferences: niche=${state.prefs.niche}, vibe=${state.prefs.vibe}, goal=${state.prefs.goal}, targetDuration=${state.prefs.duration}s, topic=${state.prefs.topic || 'general'}, refNotes=${state.prefs.refNotes || 'none'}.`
      }];
      state.clips.forEach((c) => {
        if (c.thumb && c.thumb.startsWith('data:image/jpeg;base64,')) {
          parts.push({ inline_data: { mime_type: 'image/jpeg', data: c.thumb.split(',')[1] } });
        }
      });
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(state.geminiKey)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: 'application/json' } }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const parsed = JSON.parse(raw.replace(/^```json|```$/g, '').trim());
      if (Array.isArray(parsed.order) && parsed.order.length === state.clips.length && parsed.order.every((i) => Number.isInteger(i) && i >= 0 && i < state.clips.length)) {
        const old = [...state.clips];
        state.clips = parsed.order.map((i) => old[i]);
      }
      state.engineUsed = 'Gemini Vision AI';
      generateSmartPlan(true);
      if (Array.isArray(parsed.reasons)) state.clips.forEach((c, i) => { if (parsed.reasons[i]) c.reason = parsed.reasons[i]; });
      if (Array.isArray(parsed.hooks) && parsed.hooks.length) state.hooks = parsed.hooks.slice(0, 3);
      if (Array.isArray(parsed.overlays)) state.clips.forEach((c, i) => { if (parsed.overlays[i]) c.overlayText = parsed.overlays[i]; });
      if (Array.isArray(parsed.transitions)) state.clips.forEach((c, i) => { if (TRANSITIONS.some((t) => t.id === parsed.transitions[i])) c.transitionOut = parsed.transitions[i]; });
      if (parsed.caption) $('ig-caption').value = parsed.caption;
      if (parsed.hashtags) $('ig-hashtags').value = parsed.hashtags;
      showToast('Gemini Vision AI sequenced your clips & wrote captions!');
      setStep(2);
    } catch (err) {
      showToast(`Gemini call failed (${err.message}). Using On-Device Engine.`);
    } finally {
      btn.disabled = false; btn.textContent = 'Run AI Vision Analysis';
    }
  }

  // ---------- UI Renderers ----------
  function renderClipList() {
    $('clip-count').textContent = state.clips.length;
    $('clip-list-wrap').classList.toggle('hidden', state.clips.length === 0);
    $('clip-list').innerHTML = state.clips.map((c, idx) => `
      <div class="clip-card">
        <img src="${c.thumb}" alt="${escapeHtml(c.name)}" class="clip-thumb" />
        <div class="clip-body">
          <div class="row-between" style="flex-wrap:nowrap;">
            <div style="min-width:0;">
              <div class="clip-name">${escapeHtml(c.name)}</div>
              <div class="muted mono">${c.duration}s • ${c.width}×${c.height} • ${c.metrics.warmth}</div>
            </div>
            <button data-remove-idx="${idx}" type="button" class="btn-ghost" aria-label="Remove clip">✕</button>
          </div>
          <div class="chip-row">
            <span class="chip">Hook <strong>${c.metrics.hookScore}</strong></span>
            <span class="chip">Motion ${c.metrics.motion}</span>
            ${!c.isPortrait ? '<span class="chip chip-warn">Auto-crop 9:16</span>' : ''}
          </div>
          <input data-note-idx="${idx}" type="text" class="input" style="min-height:36px; font-size:0.8rem; padding:6px 10px;" value="${escapeHtml(c.note)}" placeholder="Optional note (e.g., coffee pour, reveal)" />
        </div>
      </div>
    `).join('');

    $('clip-list').querySelectorAll('[data-remove-idx]').forEach((b) => {
      b.onclick = () => {
        const i = Number(b.dataset.removeIdx);
        const clip = state.clips[i];
        if (clip?.videoEl) { try { clip.videoEl.pause(); clip.videoEl.src = ''; clip.videoEl.remove(); } catch (_) {} }
        if (clip?.url) URL.revokeObjectURL(clip.url);
        state.clips.splice(i, 1);
        renderClipList();
      };
    });
    $('clip-list').querySelectorAll('[data-note-idx]').forEach((inp) => {
      inp.oninput = () => { state.clips[Number(inp.dataset.noteIdx)].note = inp.value; };
    });
  }

  function getTotalDuration() {
    return state.clips.reduce((acc, c) => acc + (c.segDuration || 0), 0);
  }

  function renderEnergyChart() {
    const host = $('energy-chart');
    if (!state.clips.length) { host.innerHTML = ''; return; }
    const w = Math.max(320, state.clips.length * 88);
    const h = 118, padX = 24, padY = 20;
    const plotW = w - padX * 2, plotH = h - padY * 2 - 14;
    const pts = state.clips.map((c, i) => ({
      x: state.clips.length === 1 ? w / 2 : padX + (plotW * i) / (state.clips.length - 1),
      y: padY + plotH * (1 - c.metrics.hookScore / 100),
      score: c.metrics.hookScore,
      role: c.role || `#${i + 1}`,
    }));
    const line = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const area = `${pts[0].x.toFixed(1)},${(padY + plotH).toFixed(1)} ${line} ${pts[pts.length - 1].x.toFixed(1)},${(padY + plotH).toFixed(1)}`;
    host.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}">
        <polygon points="${area}" fill="var(--accent)" fill-opacity="0.16" />
        <polyline points="${line}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
        ${pts.map((p) => `
          <circle cx="${p.x}" cy="${p.y}" r="4.5" fill="var(--accent)" />
          <text x="${p.x}" y="${p.y - 8}" text-anchor="middle" font-size="12" fill="var(--text)" font-weight="700">${p.score}</text>
          <text x="${p.x}" y="${h - 4}" text-anchor="middle" font-size="12" fill="var(--text-muted)">${escapeHtml(p.role.split(' ')[0])}</text>
        `).join('')}
      </svg>`;
  }

  function renderSequenceStep() {
    $('seq-total-dur').textContent = `${getTotalDuration().toFixed(1)}s`;
    $('seq-beat-info').textContent = state.prefs.beatSync ? `${state.prefs.bpm} BPM Beat-Sync` : 'Freeform';
    $('seq-engine-label').textContent = state.engineUsed;
    renderEnergyChart();

    let cursor = 0;
    $('sequence-list').innerHTML = state.clips.map((c, idx) => {
      const start = cursor; cursor += c.segDuration;
      const maxTrimIn = Math.max(0, c.duration - 0.8);
      return `
        <div class="subcard stack-sm">
          <div style="display:flex; gap:12px; align-items:flex-start;">
            <img src="${c.thumb}" alt="${escapeHtml(c.name)}" class="clip-thumb" style="width:54px;" />
            <div style="flex:1; min-width:0;" class="stack-sm">
              <div class="row-between">
                <div style="display:flex; align-items:center; gap:8px; min-width:0;">
                  <span class="chip chip-accent">${idx + 1}. ${escapeHtml(c.role || 'Scene')}</span>
                  <strong class="clip-name">${escapeHtml(c.name)}</strong>
                </div>
                <span class="muted mono">${start.toFixed(1)}–${cursor.toFixed(1)}s (${c.segDuration.toFixed(1)}s)</span>
              </div>
              <p class="muted" style="margin:0;">${escapeHtml(c.reason)}</p>
            </div>
          </div>
          <div class="grid-2" style="padding-top:8px; border-top:1px solid var(--border);">
            <label class="field" style="flex-direction:row; align-items:center; gap:10px;">
              <span class="muted mono" style="min-width:74px;">In ${c.trimIn.toFixed(1)}s</span>
              <input data-trim-in="${idx}" type="range" min="0" max="${maxTrimIn.toFixed(2)}" step="0.1" value="${c.trimIn}" />
            </label>
            <label class="field" style="flex-direction:row; align-items:center; gap:10px;">
              <span class="muted mono" style="min-width:74px;">Len ${c.segDuration.toFixed(1)}s</span>
              <input data-seg-dur="${idx}" type="range" min="0.8" max="${Math.max(0.8, c.duration - c.trimIn).toFixed(2)}" step="0.1" value="${c.segDuration}" />
            </label>
          </div>
          <div style="display:flex; gap:8px;">
            <button data-move-up="${idx}" type="button" class="btn btn-sm" ${idx === 0 ? 'disabled' : ''}>↑ Move Up</button>
            <button data-move-dn="${idx}" type="button" class="btn btn-sm" ${idx === state.clips.length - 1 ? 'disabled' : ''}>↓ Move Down</button>
          </div>
        </div>`;
    }).join('');

    $('sequence-list').querySelectorAll('[data-move-up]').forEach((b) => {
      b.onclick = () => { const i = Number(b.dataset.moveUp); if (i > 0) { [state.clips[i - 1], state.clips[i]] = [state.clips[i], state.clips[i - 1]]; renderSequenceStep(); } };
    });
    $('sequence-list').querySelectorAll('[data-move-dn]').forEach((b) => {
      b.onclick = () => { const i = Number(b.dataset.moveDn); if (i < state.clips.length - 1) { [state.clips[i + 1], state.clips[i]] = [state.clips[i], state.clips[i + 1]]; renderSequenceStep(); } };
    });
    $('sequence-list').querySelectorAll('[data-trim-in]').forEach((inp) => {
      inp.oninput = () => {
        const c = state.clips[Number(inp.dataset.trimIn)];
        c.trimIn = Number(inp.value);
        c.segDuration = Number(Math.min(c.segDuration, Math.max(0.8, c.duration - c.trimIn)).toFixed(2));
        c.trimOut = Number((c.trimIn + c.segDuration).toFixed(2));
        renderSequenceStep();
      };
    });
    $('sequence-list').querySelectorAll('[data-seg-dur]').forEach((inp) => {
      inp.oninput = () => {
        const c = state.clips[Number(inp.dataset.segDur)];
        c.segDuration = Number(inp.value);
        c.trimOut = Number((c.trimIn + c.segDuration).toFixed(2));
        $('seq-total-dur').textContent = `${getTotalDuration().toFixed(1)}s`;
        renderEnergyChart();
      };
      inp.onchange = () => renderSequenceStep();
    });
  }

  function renderCutsAndTextStep() {
    const beatSec = getBeatInterval();
    let cursor = 0;
    const parts = [];
    state.clips.forEach((c, idx) => {
      const wPx = Math.max(106, Math.round(c.segDuration * 38));
      const beats = Math.round(c.segDuration / beatSec);
      parts.push(`
        <div class="timeline-clip" style="width:${wPx}px;">
          <div class="timeline-clip-head">
            <img src="${c.thumb}" class="timeline-mini-thumb" alt="" />
            <div style="min-width:0;">
              <div style="font-size:0.78rem; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${idx + 1}. ${escapeHtml(c.role || 'Clip')}</div>
              <div class="muted mono">${cursor.toFixed(1)}s</div>
            </div>
          </div>
          <div class="muted mono">${c.segDuration.toFixed(1)}s • ~${beats} beats</div>
        </div>`);
      cursor += c.segDuration;
      if (idx < state.clips.length - 1) {
        const tr = TRANSITIONS.find((t) => t.id === c.transitionOut) || TRANSITIONS[0];
        parts.push(`<button data-trans-idx="${idx}" type="button" class="btn btn-sm" title="${escapeHtml(tr.desc)}">⇄ ${escapeHtml(tr.label)}</button>`);
      }
    });
    $('timeline-track').innerHTML = parts.join('');
    $('timeline-track').querySelectorAll('[data-trans-idx]').forEach((b) => {
      b.onclick = () => {
        const i = Number(b.dataset.transIdx);
        const cur = TRANSITIONS.findIndex((t) => t.id === state.clips[i].transitionOut);
        state.clips[i].transitionOut = TRANSITIONS[(cur + 1) % TRANSITIONS.length].id;
        renderCutsAndTextStep();
      };
    });
    $('timeline-summary').textContent = `${state.clips.length} cuts across ${cursor.toFixed(1)}s at ${state.prefs.bpm} BPM (${beatSec.toFixed(2)}s per beat).`;

    $('hook-options').innerHTML = state.hooks.map((h, i) => `
      <button data-hook-idx="${i}" type="button" class="hook-btn ${i === state.selectedHookIdx ? 'active' : ''}">"${escapeHtml(h)}"</button>
    `).join('');
    $('hook-options').querySelectorAll('[data-hook-idx]').forEach((b) => {
      b.onclick = () => {
        state.selectedHookIdx = Number(b.dataset.hookIdx);
        if (state.clips[0]) state.clips[0].overlayText = state.hooks[state.selectedHookIdx];
        populateCaptionAndHashtags();
        renderCutsAndTextStep();
      };
    });

    let ts = 0;
    $('overlay-editor').innerHTML = state.clips.map((c, idx) => {
      const label = `${ts.toFixed(1)}–${(ts + c.segDuration).toFixed(1)}s`;
      ts += c.segDuration;
      return `<div class="overlay-row"><span class="muted mono">${label}</span><input data-overlay-idx="${idx}" type="text" class="input" style="min-height:40px;" value="${escapeHtml(c.overlayText)}" placeholder="Leave blank for clean frame" /></div>`;
    }).join('');
    $('overlay-editor').querySelectorAll('[data-overlay-idx]').forEach((inp) => {
      inp.oninput = () => { state.clips[Number(inp.dataset.overlayIdx)].overlayText = inp.value; };
    });
    $('overlay-style').value = state.overlayStyle;
  }

  // ---------- Canvas Preview & Export ----------
  function drawCover(ctx, src, sw, sh, dx, dy, dw, dh, zoom = 1, offsetX = 0) {
    const sRatio = sw / sh, dRatio = dw / dh;
    let rw, rh, sx, sy;
    if (sRatio > dRatio) { rh = sh; rw = sh * dRatio; sx = (sw - rw) / 2; sy = 0; }
    else { rw = sw; rh = sw / dRatio; sx = 0; sy = (sh - rh) / 2; }
    ctx.save();
    ctx.beginPath(); ctx.rect(dx, dy, dw, dh); ctx.clip();
    ctx.translate(dx + dw / 2 + offsetX, dy + dh / 2); ctx.scale(zoom, zoom);
    ctx.drawImage(src, sx, sy, rw, rh, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }

  function drawFitBlur(ctx, src, sw, sh, dx, dy, dw, dh, zoom = 1, offsetX = 0) {
    ctx.save();
    ctx.beginPath(); ctx.rect(dx, dy, dw, dh); ctx.clip();
    ctx.filter = 'blur(18px) brightness(0.62)';
    drawCover(ctx, src, sw, sh, dx - 20, dy - 20, dw + 40, dh + 40, 1.08, offsetX);
    ctx.filter = 'none';
    const scale = Math.min(dw / sw, dh / sh) * zoom;
    const rw = sw * scale, rh = sh * scale;
    ctx.drawImage(src, dx + (dw - rw) / 2 + offsetX, dy + (dh - rh) / 2, rw, rh);
    ctx.restore();
  }

  function drawClipFrame(ctx, clip, localTime, w, h, zoom = 1, offsetX = 0) {
    if (clip.isDemo) {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
      ctx.translate(w / 2 + offsetX, h / 2); ctx.scale(zoom, zoom); ctx.translate(-w / 2, -h / 2);
      renderDemoFrame(ctx, clip.demoTheme, clip.trimIn + localTime, w, h);
      ctx.restore();
    } else if (clip.videoEl && clip.videoEl.readyState >= 2) {
      if (state.prefs.fit === 'blur' && !clip.isPortrait) drawFitBlur(ctx, clip.videoEl, clip.width, clip.height, 0, 0, w, h, zoom, offsetX);
      else drawCover(ctx, clip.videoEl, clip.width, clip.height, 0, 0, w, h, zoom, offsetX);
    } else {
      ctx.fillStyle = '#111'; ctx.fillRect(0, 0, w, h);
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function drawOverlayText(ctx, text, style, w, h, alpha = 1) {
    if (!text || style === 'none') return;
    ctx.save();
    ctx.globalAlpha = alpha;
    const maxW = w * 0.78;
    const fontSize = Math.round(w * (style === 'cinema' ? 0.045 : 0.056));
    ctx.font = `700 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

    const words = text.split(/\s+/);
    const lines = []; let line = '';
    words.forEach((wd) => {
      const test = line ? `${line} ${wd}` : wd;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = wd; } else line = test;
    });
    if (line) lines.push(line);

    const lineH = fontSize * 1.28;
    const yBase = style === 'cinema' ? h * 0.73 : h * 0.48;
    const startY = yBase - ((lines.length - 1) * lineH) / 2;
    lines.forEach((ln, i) => {
      const y = startY + i * lineH;
      if (style === 'pill') {
        const mw = ctx.measureText(ln).width;
        const px = fontSize * 0.52, py = fontSize * 0.24;
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        roundRect(ctx, w / 2 - mw / 2 - px, y - fontSize / 2 - py * 0.75, mw + px * 2, fontSize + py * 1.4, fontSize * 0.28);
        ctx.fill();
        ctx.fillStyle = '#141413'; ctx.fillText(ln, w / 2, y);
      } else if (style === 'bold') {
        ctx.shadowColor = 'rgba(0,0,0,0.68)'; ctx.shadowBlur = Math.round(fontSize * 0.35); ctx.shadowOffsetY = 2;
        ctx.fillStyle = '#ffffff'; ctx.fillText(ln, w / 2, y);
      } else if (style === 'minimal') {
        ctx.font = `500 ${Math.round(fontSize * 0.88)}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
        ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 8;
        ctx.fillStyle = '#ffffff'; ctx.fillText(ln, w / 2, y);
      } else if (style === 'cinema') {
        const mw = ctx.measureText(ln).width;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        roundRect(ctx, w / 2 - mw / 2 - 12, y - lineH * 0.45, mw + 24, lineH * 0.9, 8);
        ctx.fill();
        ctx.fillStyle = '#fde68a'; ctx.fillText(ln, w / 2, y);
      }
    });
    ctx.restore();
  }

  function locateClipAt(t) {
    let acc = 0;
    for (let i = 0; i < state.clips.length; i++) {
      const d = state.clips[i].segDuration;
      if (t < acc + d || i === state.clips.length - 1) return { idx: i, clip: state.clips[i], localTime: Math.max(0, t - acc), remaining: Math.max(0, acc + d - t) };
      acc += d;
    }
    return null;
  }

  function renderCompositeFrame(ctx, t, w, h) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
    const loc = locateClipAt(t); if (!loc) return;
    const { idx, clip, localTime, remaining } = loc;
    const kenBurns = 1.0 + (localTime / Math.max(0.5, clip.segDuration)) * 0.045;
    const transDur = 0.28;
    const nextClip = idx < state.clips.length - 1 ? state.clips[idx + 1] : null;
    const tr = clip.transitionOut;

    if (nextClip && remaining < transDur && tr !== 'cut') {
      const p = 1 - remaining / transDur;
      if (tr === 'dissolve') {
        drawClipFrame(ctx, clip, localTime, w, h, kenBurns);
        ctx.save(); ctx.globalAlpha = p; drawClipFrame(ctx, nextClip, 0.01, w, h, 1.0); ctx.restore();
      } else if (tr === 'flash') {
        drawClipFrame(ctx, p < 0.5 ? clip : nextClip, p < 0.5 ? localTime : 0.01, w, h, p < 0.5 ? kenBurns : 1.06);
        ctx.fillStyle = `rgba(255,255,255,${Math.sin(p * Math.PI) * 0.85})`; ctx.fillRect(0, 0, w, h);
      } else if (tr === 'zoom') {
        drawClipFrame(ctx, clip, localTime, w, h, kenBurns + p * 0.26);
        ctx.save(); ctx.globalAlpha = Math.max(0, (p - 0.35) / 0.65);
        drawClipFrame(ctx, nextClip, 0.01, w, h, 1.18 - p * 0.18); ctx.restore();
      } else if (tr === 'whip') {
        drawClipFrame(ctx, clip, localTime, w, h, kenBurns, -p * w);
        drawClipFrame(ctx, nextClip, 0.01, w, h, 1.02, (1 - p) * w);
      } else if (tr === 'fade') {
        drawClipFrame(ctx, p < 0.5 ? clip : nextClip, p < 0.5 ? localTime : 0.01, w, h, kenBurns);
        ctx.fillStyle = `rgba(0,0,0,${Math.sin(p * Math.PI) * 0.92})`; ctx.fillRect(0, 0, w, h);
      }
    } else {
      drawClipFrame(ctx, clip, localTime, w, h, kenBurns);
    }
    const textAlpha = Math.min(1, localTime / 0.16, remaining / 0.18);
    drawOverlayText(ctx, clip.overlayText, state.overlayStyle, w, h, Math.max(0, textAlpha));
  }

  function updatePreviewScrubBounds() {
    const total = Math.max(0.1, getTotalDuration());
    $('preview-scrub').max = total.toFixed(1);
    $('preview-time').textContent = `${state.playTime.toFixed(1)} / ${total.toFixed(1)}s`;
  }

  function syncVideoElements(t) {
    const loc = locateClipAt(t); if (!loc) return;
    state.clips.forEach((c, i) => {
      if (c.isDemo || !c.videoEl) return;
      if (i === loc.idx) {
        const target = c.trimIn + loc.localTime;
        if (Math.abs(c.videoEl.currentTime - target) > 0.25) c.videoEl.currentTime = target;
        if (state.playing && c.videoEl.paused) c.videoEl.play().catch(() => {});
        if (!state.playing && !c.videoEl.paused) c.videoEl.pause();
      } else if (!c.videoEl.paused) c.videoEl.pause();
    });
  }

  function drawPreviewAt(t) {
    const canvas = $('preview-canvas');
    renderCompositeFrame(canvas.getContext('2d'), t, canvas.width, canvas.height);
    $('preview-scrub').value = t;
    $('preview-time').textContent = `${t.toFixed(1)} / ${getTotalDuration().toFixed(1)}s`;
  }

  function playBeatTick() {
    if (!state.beatTick || state.audio) return;
    try {
      if (!state.audioCtx) state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const ctx = state.audioCtx;
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(55, ctx.currentTime + 0.045);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.055);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.06);
    } catch (_) {}
  }

  function startAudioTrackAt(offset) {
    stopAudioTrack();
    if (!state.audio?.audioBuffer) return;
    try {
      if (!state.audioCtx) state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (state.audioCtx.state === 'suspended') state.audioCtx.resume();
      const src = state.audioCtx.createBufferSource();
      src.buffer = state.audio.audioBuffer;
      src.connect(state.audioCtx.destination);
      src.start(0, offset % state.audio.audioBuffer.duration);
      state.audioPlayNode = src;
    } catch (_) {}
  }

  function stopAudioTrack() {
    if (state.audioPlayNode) { try { state.audioPlayNode.stop(); } catch (_) {} state.audioPlayNode = null; }
  }

  function togglePlayback() {
    if (state.playing) { stopPlayback(); return; }
    const total = getTotalDuration(); if (total <= 0) return;
    if (state.playTime >= total - 0.1) state.playTime = 0;
    state.playing = true; state.lastTickBeat = -1; state.lastFrameTs = performance.now();
    $('btn-play-pause').textContent = '⏸ Pause';
    startAudioTrackAt(state.playTime);
    syncVideoElements(state.playTime);

    const loop = (now) => {
      if (!state.playing) return;
      state.playTime += (now - state.lastFrameTs) / 1000;
      state.lastFrameTs = now;
      if (state.playTime >= total) { state.playTime = 0; state.lastTickBeat = -1; if (state.audio) startAudioTrackAt(0); }
      const bIdx = Math.floor(state.playTime / getBeatInterval());
      if (bIdx !== state.lastTickBeat) { state.lastTickBeat = bIdx; playBeatTick(); }
      syncVideoElements(state.playTime);
      drawPreviewAt(state.playTime);
      state.rafId = requestAnimationFrame(loop);
    };
    state.rafId = requestAnimationFrame(loop);
  }

  function stopPlayback() {
    state.playing = false;
    if (state.rafId) cancelAnimationFrame(state.rafId);
    state.rafId = null; stopAudioTrack();
    state.clips.forEach((c) => { if (c.videoEl && !c.videoEl.paused) c.videoEl.pause(); });
    if ($('btn-play-pause')) $('btn-play-pause').textContent = '▶ Play';
  }

  function detectBestMime() {
    if (typeof MediaRecorder === 'undefined') return { mime: '', ext: 'mp4' };
    const list = [
      { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
      { mime: 'video/mp4;codecs=avc1', ext: 'mp4' },
      { mime: 'video/mp4', ext: 'mp4' },
      { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
      { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
      { mime: 'video/webm', ext: 'webm' },
    ];
    return list.find((c) => MediaRecorder.isTypeSupported(c.mime)) || { mime: '', ext: 'webm' };
  }

  function updateCodecNote() {
    const best = detectBestMime();
    $('export-codec-note').textContent = best.ext === 'mp4'
      ? 'Ready to export native MP4 (H.264) directly in this browser.'
      : `Records WebM (${best.mime || 'default'}) here. On iPhone Safari 18+ it exports native MP4; or run the FFmpeg script for lossless H.264 MP4.`;
  }

  async function exportVideo() {
    stopPlayback();
    if (typeof MediaRecorder === 'undefined') {
      showToast('Use iPhone Safari 18+ or download the Plan/FFmpeg script.');
      return;
    }
    const total = getTotalDuration(); if (total <= 0) return;
    const resW = Number($('export-res').value) === 720 ? 720 : 1080;
    const resH = resW === 720 ? 1280 : 1920;
    const bitrate = Number($('export-bitrate').value) || 12000000;
    const best = detectBestMime();

    const expCanvas = document.createElement('canvas'); expCanvas.width = resW; expCanvas.height = resH;
    const ectx = expCanvas.getContext('2d');
    if (typeof expCanvas.captureStream !== 'function') {
      showToast('Canvas video export is unavailable in this browser. Update to iOS 18+ Safari or use the FFmpeg script.');
      return;
    }
    const stream = expCanvas.captureStream(30);
    let exportAudioSrc = null, exportAudioCtx = null;

    if (state.audio?.audioBuffer) {
      try {
        exportAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const dest = exportAudioCtx.createMediaStreamDestination();
        exportAudioSrc = exportAudioCtx.createBufferSource();
        exportAudioSrc.buffer = state.audio.audioBuffer;
        exportAudioSrc.connect(dest);
        dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
      } catch (_) {}
    }

    const opts = { videoBitsPerSecond: bitrate };
    if (best.mime) opts.mimeType = best.mime;
    let recorder;
    try {
      recorder = new MediaRecorder(stream, opts);
    } catch (_) {
      try {
        recorder = new MediaRecorder(stream, { videoBitsPerSecond: bitrate });
      } catch (__) {
        recorder = new MediaRecorder(stream);
      }
    }
    const actualExt = (recorder.mimeType || best.mime || '').includes('mp4') ? 'mp4' : best.ext;
    const chunks = [];
    recorder.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };

    const btn = $('btn-export-video'); btn.disabled = true;
    $('export-progress-wrap').classList.remove('hidden');
    $('export-status').textContent = `Rendering ${resW}×${resH}... keep screen open`;
    $('export-pct').textContent = '0%'; $('export-bar').style.width = '0%';
    state.clips.forEach((c) => { if (c.videoEl) { c.videoEl.currentTime = c.trimIn; c.videoEl.muted = true; } });

    const done = new Promise((resolve) => { recorder.onstop = resolve; });
    recorder.start(250);
    if (exportAudioSrc) { try { exportAudioSrc.start(0); } catch (_) {} }

    const startTs = performance.now();
    await new Promise((resolve) => {
      function tick(now) {
        const elapsed = (now - startTs) / 1000;
        const pct = Math.min(100, Math.round((elapsed / total) * 100));
        $('export-pct').textContent = `${pct}%`; $('export-bar').style.width = `${pct}%`;
        const loc = locateClipAt(elapsed);
        if (loc?.clip.videoEl && !loc.clip.isDemo) {
          const target = loc.clip.trimIn + loc.localTime;
          if (Math.abs(loc.clip.videoEl.currentTime - target) > 0.3) loc.clip.videoEl.currentTime = target;
          if (loc.clip.videoEl.paused) loc.clip.videoEl.play().catch(() => {});
        }
        renderCompositeFrame(ectx, Math.min(elapsed, total - 0.01), resW, resH);
        if (elapsed >= total) { resolve(); return; }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });

    recorder.stop();
    if (exportAudioSrc) { try { exportAudioSrc.stop(); } catch (_) {} }
    if (exportAudioCtx) { try { await exportAudioCtx.close(); } catch (_) {} }
    state.clips.forEach((c) => { if (c.videoEl) c.videoEl.pause(); });
    await done;

    const actualMime = recorder.mimeType || best.mime || `video/${actualExt}`;
    const blob = new Blob(chunks, { type: actualMime });
    const fileName = `reel-${Date.now()}.${actualExt}`;
    state.lastExportBlob = blob; state.lastExportName = fileName;
    downloadBlob(blob, fileName);

    $('export-status').textContent = `Done! Saved ${fileName} (${(blob.size / (1024 * 1024)).toFixed(1)} MB)`;
    $('export-pct').textContent = '100%'; $('export-bar').style.width = '100%';
    btn.disabled = false;

    if (navigator.canShare && navigator.canShare({ files: [new File([blob], fileName, { type: blob.type })] })) {
      $('btn-share-video').classList.remove('hidden');
    }
    showToast('Your 9:16 Reel video is ready!');
  }

  // ---------- Downloads ----------
  function downloadBlob(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function formatSrtTime(sec) {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
    const ms = Math.round((sec - Math.floor(sec)) * 1000);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
  }

  function buildSrt() {
    let t = 0, idx = 1;
    return state.clips.map((c) => {
      const start = formatSrtTime(t), end = formatSrtTime(t + c.segDuration); t += c.segDuration;
      return c.overlayText ? `${idx++}\n${start} --> ${end}\n${c.overlayText}\n` : '';
    }).filter(Boolean).join('\n');
  }

  function buildPlanMarkdown() {
    let t = 0;
    const rows = state.clips.map((c, i) => {
      const range = `${t.toFixed(1)}–${(t + c.segDuration).toFixed(1)}s`; t += c.segDuration;
      return `| ${i + 1} | ${c.role} | ${c.name} | ${c.trimIn.toFixed(1)}–${c.trimOut.toFixed(1)}s | ${range} | ${c.transitionOut} | ${c.overlayText || '—'} |`;
    }).join('\n');
    return `# Instagram Reel Editing Plan (9:16)\n\n- **Niche:** ${state.prefs.niche}\n- **Vibe:** ${state.prefs.vibe}\n- **BPM:** ${state.prefs.bpm} (${state.prefs.beatSync ? 'Beat-Sync ON' : 'OFF'})\n- **Total Duration:** ${getTotalDuration().toFixed(1)}s\n- **Engine:** ${state.engineUsed}\n\n## Shot-by-Shot Sequence\n\n| # | Role | Clip | Source Trim | Timeline | Transition Out | Text Overlay |\n|---|---|---|---|---|---|---|\n${rows}\n\n## Caption\n\n${$('ig-caption').value}\n\n## Hashtags\n\n${$('ig-hashtags').value}\n`;
  }

  function buildFfmpegScript() {
    const inputs = state.clips.map((c) => `-i "${c.isDemo ? `${c.id}.mp4` : (c.file?.name || `${c.name}.mp4`)}"`).join(' ');
    const filters = state.clips.map((c, i) =>
      `[${i}:v]trim=start=${c.trimIn.toFixed(2)}:duration=${c.segDuration.toFixed(2)},setpts=PTS-STARTPTS,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=30[v${i}]`
    ).join(';');
    const concatIn = state.clips.map((_, i) => `[v${i}]`).join('');
    return `#!/usr/bin/env bash\nset -e\nffmpeg -y ${inputs} \\\n  -filter_complex "${filters};${concatIn}concat=n=${state.clips.length}:v=1:a=0[outv]" \\\n  -map "[outv]" -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -movflags +faststart reel_final_1080x1920.mp4\n`;
  }

  // ---------- Handle File Uploads ----------
  async function handleVideoFiles(files) {
    if (!files.length) return;
    if (state.clips.some((c) => c.isDemo)) clearClips();
    $('upload-progress').classList.remove('hidden');
    for (let i = 0; i < files.length; i++) {
      $('upload-progress-text').textContent = `Analysing ${files[i].name} (${i + 1}/${files.length})...`;
      const pct = Math.round((i / files.length) * 100);
      $('upload-progress-pct').textContent = `${pct}%`; $('upload-progress-bar').style.width = `${pct}%`;
      try { state.clips.push(await analyzeVideoFile(files[i])); } catch (_) { showToast(`Could not read ${files[i].name}`); }
    }
    $('upload-progress-pct').textContent = '100%'; $('upload-progress-bar').style.width = '100%';
    setTimeout(() => $('upload-progress').classList.add('hidden'), 600);
    renderClipList();
    showToast(`Analysed ${files.length} video clip${files.length > 1 ? 's' : ''}!`);
  }

  // ---------- Events ----------
  $('btn-theme').onclick = () => {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    if (isLight) { document.documentElement.removeAttribute('data-theme'); localStorage.setItem('reel_engine_theme', 'dark'); }
    else { document.documentElement.setAttribute('data-theme', 'light'); localStorage.setItem('reel_engine_theme', 'light'); }
    syncThemeButton();
  };
  $('btn-toggle-ai').onclick = () => $('ai-drawer').classList.toggle('hidden');
  $('btn-close-ai').onclick = () => $('ai-drawer').classList.add('hidden');
  $('btn-save-key').onclick = () => {
    state.geminiKey = $('gemini-key-input').value.trim();
    try { localStorage.setItem('reel_engine_gemini_key', state.geminiKey); } catch (_) {}
    syncAiStatus(); $('ai-drawer').classList.add('hidden');
    showToast(state.geminiKey ? 'Gemini API key saved on this device.' : 'No key entered.');
  };
  $('btn-clear-key').onclick = () => {
    state.geminiKey = ''; $('gemini-key-input').value = '';
    try { localStorage.removeItem('reel_engine_gemini_key'); } catch (_) {}
    syncAiStatus(); showToast('Gemini key cleared.');
  };
  $('toast-close').onclick = () => $('toast').classList.add('hidden');

  document.querySelectorAll('.step-pill').forEach((btn) => { btn.onclick = () => setStep(Number(btn.dataset.step)); });
  $('btn-prev').onclick = () => setStep(state.step - 1);
  $('btn-next').onclick = () => { if (state.step === 1) { generateSmartPlan(); setStep(2); } else setStep(state.step + 1); };
  $('btn-load-demo').onclick = loadDemoClips;
  $('btn-clear-clips').onclick = clearClips;

  $('video-upload').onchange = (e) => { handleVideoFiles(Array.from(e.target.files || [])); e.target.value = ''; };
  const dz = $('dropzone');
  dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
  dz.addEventListener('drop', (e) => {
    e.preventDefault(); dz.classList.remove('dragover');
    handleVideoFiles(Array.from(e.dataTransfer?.files || []).filter((f) => f.type.startsWith('video/')));
  });

  $('ref-upload').onchange = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    showToast('Analysing reference reel pacing...');
    try {
      const s = await analyzeReferenceVideo(file);
      state.refStats = s;
      $('ref-badge').classList.remove('hidden');
      $('ref-result').classList.remove('hidden');
      $('ref-result').innerHTML = `<strong>${escapeHtml(s.name)}</strong><br/>${s.cuts} cuts • ~${s.avgShotLen}s avg shot • Est. <strong>${s.estimatedBpm} BPM</strong>`;
      $('pref-bpm').value = s.estimatedBpm; $('bpm-readout').textContent = `${s.estimatedBpm} BPM`;
      $('pref-vibe').value = s.avgShotLen < 1.5 ? 'fast' : (s.avgShotLen > 3 ? 'cinematic' : 'beat-drop');
      showToast(`Reference matched! Suggested ${s.estimatedBpm} BPM.`);
    } catch (_) { showToast('Could not analyse reference video.'); }
    e.target.value = '';
  };

  $('audio-upload').onchange = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    showToast('Detecting BPM from audio track...');
    try {
      const a = await analyzeAudioFile(file);
      state.audio = a;
      $('audio-badge').classList.remove('hidden');
      $('audio-result').classList.remove('hidden');
      $('audio-result').innerHTML = `<strong>${escapeHtml(a.name)}</strong><br/>${a.duration}s • Detected <strong>${a.bpm} BPM</strong> (${a.peaksCount} peaks)`;
      $('pref-bpm').value = a.bpm; $('bpm-readout').textContent = `${a.bpm} BPM`; state.prefs.bpm = a.bpm;
      showToast(`Audio ready! Detected ${a.bpm} BPM.`);
    } catch (_) { showToast('Could not decode audio file.'); }
    e.target.value = '';
  };

  $('pref-bpm').oninput = () => { $('bpm-readout').textContent = `${$('pref-bpm').value} BPM`; state.prefs.bpm = Number($('pref-bpm').value); };
  $('btn-tap-tempo').onclick = () => {
    const now = performance.now();
    if (state.tapTimes.length && now - state.tapTimes[state.tapTimes.length - 1] > 2200) state.tapTimes = [];
    state.tapTimes.push(now);
    if (state.tapTimes.length > 6) state.tapTimes.shift();
    if (state.tapTimes.length >= 2) {
      let sum = 0; for (let i = 1; i < state.tapTimes.length; i++) sum += state.tapTimes[i] - state.tapTimes[i - 1];
      const bpm = Math.max(70, Math.min(160, Math.round(60000 / (sum / (state.tapTimes.length - 1)))));
      $('pref-bpm').value = bpm; $('bpm-readout').textContent = `${bpm} BPM`; state.prefs.bpm = bpm;
    }
  };

  $('btn-generate-plan').onclick = () => { generateSmartPlan(); setStep(2); };
  $('btn-run-gemini').onclick = runGeminiAnalysis;
  $('btn-resequence').onclick = () => { generateSmartPlan(false); renderSequenceStep(); showToast('Sequence refreshed!'); };
  $('overlay-style').onchange = () => { state.overlayStyle = $('overlay-style').value; };
  $('btn-regen-copy').onclick = () => {
    const copyPack = NICHE_COPY[state.prefs.niche] || NICHE_COPY.travel;
    state.selectedHookIdx = (state.selectedHookIdx + 1) % copyPack.hooks.length;
    state.hooks = copyPack.hooks.map((fn) => fn(state.prefs.topic));
    if (state.clips[0]) state.clips[0].overlayText = state.hooks[state.selectedHookIdx];
    populateCaptionAndHashtags(); renderCutsAndTextStep();
  };
  $('btn-copy-caption').onclick = async () => { await navigator.clipboard.writeText($('ig-caption').value).catch(() => {}); showToast('Caption copied!'); };
  $('btn-copy-hashtags').onclick = async () => { await navigator.clipboard.writeText($('ig-hashtags').value).catch(() => {}); showToast('Hashtags copied!'); };

  $('btn-play-pause').onclick = togglePlayback;
  $('btn-toggle-safe').onclick = () => { state.safeZone = !state.safeZone; $('safe-zone-guide').classList.toggle('hidden', !state.safeZone); };
  $('btn-toggle-tick').onclick = () => { state.beatTick = !state.beatTick; $('btn-toggle-tick').textContent = `Tick: ${state.beatTick ? 'ON' : 'OFF'}`; };
  $('preview-scrub').oninput = () => { stopPlayback(); state.playTime = Number($('preview-scrub').value); syncVideoElements(state.playTime); drawPreviewAt(state.playTime); };

  $('btn-export-video').onclick = exportVideo;
  $('btn-share-video').onclick = async () => {
    if (!state.lastExportBlob) return;
    const f = new File([state.lastExportBlob], state.lastExportName || 'reel.mp4', { type: state.lastExportBlob.type });
    try { await navigator.share({ files: [f], title: 'My Instagram Reel' }); } catch (_) {}
  };
  $('btn-dl-plan-md').onclick = () => downloadBlob(new Blob([buildPlanMarkdown()], { type: 'text/markdown' }), 'reel-editing-plan.md');
  $('btn-dl-srt').onclick = () => downloadBlob(new Blob([buildSrt()], { type: 'text/plain' }), 'reel-captions.srt');
  $('btn-dl-plan-json').onclick = () => {
    const clean = {
      prefs: state.prefs, engine: state.engineUsed, totalDuration: getTotalDuration(),
      caption: $('ig-caption').value, hashtags: $('ig-hashtags').value,
      clips: state.clips.map(({ name, role, duration, trimIn, trimOut, segDuration, transitionOut, overlayText, metrics, reason }) => ({ name, role, duration, trimIn, trimOut, segDuration, transitionOut, overlayText, metrics, reason }))
    };
    downloadBlob(new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json' }), 'reel-plan.json');
  };
  $('btn-dl-ffmpeg').onclick = () => downloadBlob(new Blob([buildFfmpegScript()], { type: 'text/x-shellscript' }), 'render-reel-ffmpeg.sh');

  // ---------- Init ----------
  syncThemeButton();
  if (state.geminiKey) $('gemini-key-input').value = state.geminiKey;
  syncAiStatus();
  setStep(0);
})();
