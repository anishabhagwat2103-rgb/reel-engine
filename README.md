# Personal AI Reel Engine (iPhone-First PWA)

**Live App:** https://anishabhagwat2103-rgb.github.io/reel-engine/

A zero-build, offline-ready web app designed to live on your **iPhone Home Screen**. It helps you turn raw iPhone video clips into a polished 9:16 Instagram Reel without complicated desktop software.

## What It Does

1. **iPhone Video Upload** — Pick multiple clips directly from your Photos library (no app store or server upload required).
2. **Real On-Device Clip Analysis** — Samples frames from every clip to measure brightness, contrast, motion energy, edge sharpness, color warmth, and a Hook Score.
3. **Reference Reel & Beat-Sync Matching** — Upload a screen-recorded reference Reel to estimate its average shot length and cut tempo, or upload a music track to detect its real BPM (plus a **Tap Tempo** button for trending Instagram sounds).
4. **Smart 9:16 Sequencing** — Automatically arranges your clips into a **Hook → Context/Build → Peak/Drop → Loop Outro** arc with editable trims and reorder buttons.
5. **Transitions, Hooks, Overlays & Captions** — Generates hook variations, per-clip safe-zone text overlays, Instagram captions, hashtags, and downloadable `.srt` subtitle files.
6. **Live 9:16 Preview & High-Quality Export** — Preview transitions and safe zones in real time, then render & share directly to **iPhone Photos** (native MP4 on iOS Safari 18+), or download the `.md` Editing Plan / `.srt` captions / lossless FFmpeg `.sh` script.

> **Optional AI Vision Boost:** Tap **On-Device** in the header and paste your own free Gemini API key to unlock AI frame understanding and custom copywriting. It stays strictly in your iPhone's `localStorage`—never sent to any third-party backend.

## Install on Your iPhone (Safari)

1. Open **https://anishabhagwat2103-rgb.github.io/reel-engine/** in **Safari** on your iPhone.
2. Tap the **Share** button (`↑`).
3. Tap **Add to Home Screen** → **Add**.
4. Launch **Reel Engine** from your Home Screen like a native app!

## Best Practices for Crisp Instagram Reel Quality

- In Instagram: **Settings → Media quality → Upload at highest quality** (ON).
- Record in **1080p or 4K at 30fps** (60fps for fast action).
- Turn off **HDR Video** in iPhone Camera settings if Instagram blows out highlights.
- Toggle **Safe Zone** in Step 5 before exporting so Instagram's buttons never cover your text.
