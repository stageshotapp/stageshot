# StageShot — 3D Screenshot, Code Shot & Framed Demo Studio (v3.0)

![StageShot Preview](./og-image.png)

**StageShot** is a zero-dependency, 100% browser-local visual studio for turning raw screenshots, code snippets, and live screen captures into launch-ready 3D product visuals and 60fps Click-to-Zoom demo videos — with zero signup and `$0` server infrastructure.

**Live App:** [https://app.stageshot.workers.dev/](https://app.stageshot.workers.dev/)

## Key Capabilities
- **100% Browser-Local & Zero Signup:** Runs completely client-side via static files (`index.html` + vanilla JS/CSS + HTML5 Canvas) — paste with `Ctrl+V`, edit, and export without uploading screenshots to any server.
- **3D Screenshot Mockups & Smart Chrome:** 12 curated multi-layer mesh gradients, **Auto-Match** dominant color palette extraction, custom uploaded backdrops, film grain, 9 window/device frames (`MacBook Pro`, `iPhone` with Dynamic Island, `macOS Dark/Light`, `Browser Dark/Light`, `Glass`, `Minimal`, `None`), frosted outer glass bezel, inner inset matte, 2-layer studio shadows, and projective **3D perspective tilt**.
- **Code Shot Mode (`?mode=code`):** Zero-dependency syntax tokenizer supporting 8 languages (`auto`, `typescript`, `javascript`, `python`, `html`, `css`, `rust`, `go`, `sql`), 3 curated themes (`Tokyo Night`, `Synthwave`, `GitHub Light`), 2x Retina canvas rendering, and line-range highlighting (`4-8`).
- **Non-Destructive Crop & Smart Annotations:** Crop (`C`), **Spotlight Focus** (`S`) dimming, arrows (`A`), highlight boxes (`R`), scale-locked **Privacy Blur** (`B`), auto-numbered step badges (`N`), and inline editable text callout pills (`T`), plus top/bottom headline captions.
- **60fps Demo Recorder (`?mode=video`):** Record any screen, tab, or staged image with smooth **Click-to-Zoom** (`1.5×–2.5×`), click ripples, optional **Mic audio**, circular **Webcam PiP**, and direct in-browser `MP4` / `WebM` download.
- **Freemium / Pro Ready:** Polar.sh checkout (`$9/mo` or `$19/yr`) with client-side license verification for 2×/3× Retina exports, watermark removal, and unlimited custom presets.

## Quick Start
1. Double-click `start.bat` (or run `python -m http.server 4173`).
2. Open `http://localhost:4173` in Chrome, Edge, or Firefox.

## Keyboard Shortcuts
- `V` — Select / Click-Zoom
- `C` — Crop Image
- `A` — Arrow Callout
- `R` — Highlight Box
- `S` — Spotlight Focus
- `B` — Privacy Blur
- `N` — Step Badge
- `T` — Text Callout (`Double-Click` to edit existing text)
- `Ctrl+V` — Paste screenshot from clipboard
- `Ctrl+C` / `Ctrl+S` — Copy PNG to clipboard / Export image
- `Ctrl+Z` / `Ctrl+Y` (or `Ctrl+Shift+Z`) — Undo / Redo annotation
- `Delete` / `Backspace` — Remove selected annotation
- `?` — Toggle Keyboard Shortcuts modal
