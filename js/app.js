(function () {
  const { Presets, Samples, CodeShot, Annotations, Renderer, Recorder } = window.StageShot;

  const SAVED_PRESETS_KEY = 'stageshot_saved_presets_v1';
  const STUDIO_STATE_KEY = 'stageshot_studio_state_v2';

  const state = Object.assign({}, Presets.DEFAULT_STATE);
  const annotations = new Annotations();
  const recorder = new Recorder();

  let samples = [];
  let sampleIdx = 0;
  let currentSource = null;
  let lastImageSource = null;
  let lastImageTitle = Presets.DEFAULT_STATE.windowTitle;
  let customBgImage = null;
  let currentCrop = null;
  let currentLayout = null;
  let activeTool = 'select';
  let activeColor = '#f43f5e';
  let dragState = null;
  let pendingTextPoint = null;
  let editingTextId = null;
  let lastVideoUrl = null;

  const $ = (id) => document.getElementById(id);

  const canvas = $('stage-canvas');
  const ctx = canvas.getContext('2d');
  const stageArea = $('stage-area');
  const textPopover = $('text-editor-popover');
  const textPopoverInput = $('text-popover-input');

  function toast(msg, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    $('toast-container').appendChild(el);
    setTimeout(() => el.remove(), 2900);
  }

  function saveStateToStorage() {
    try {
      const payload = {};
      Presets.STYLE_KEYS.forEach((k) => {
        payload[k] = state[k];
      });
      localStorage.setItem(STUDIO_STATE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors in private browsing
    }
  }

  function loadStateFromStorage() {
    try {
      const raw = localStorage.getItem(STUDIO_STATE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      Presets.STYLE_KEYS.forEach((k) => {
        if (Object.prototype.hasOwnProperty.call(parsed, k)) {
          state[k] = parsed[k];
        }
      });
      if (!Presets.License.isPro()) {
        if (state.exportFormat === 'webp') state.exportFormat = 'png';
        if (state.exportScale > 1) state.exportScale = 1;
        state.watermarkEnabled = true;
        state.watermarkText = Presets.DEFAULT_STATE.watermarkText;
      }
      if (state.bgId === 'image' && !customBgImage) {
        state.bgId = Presets.DEFAULT_STATE.bgId;
      }
    } catch {
      // Ignore malformed state
    }
  }

  function render(draftAnnotation = null, zoom = null, ripples = null, webcamVideo = null, extraOpts = {}) {
    if (!currentSource) return;
    const isAnimating = Boolean(dragState || zoom || ripples || webcamVideo || state.mode === 'video');
    const previewScale = isAnimating ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);

    currentLayout = Renderer.renderFrame(ctx, currentSource, state, {
      expScale: previewScale,
      isPreview: true,
      annotations,
      draftAnnotation,
      zoom,
      ripples,
      webcamVideo,
      bgImage: customBgImage,
      crop: state.mode === 'code' ? null : currentCrop,
      ignoreCrop: Boolean(extraOpts.ignoreCrop),
      draftCrop: extraOpts.draftCrop || null
    });
    if (currentLayout) {
      const expScale = state.exportScale || 1;
      $('hud-dimensions').textContent = `${currentLayout.baseWidth * expScale} × ${currentLayout.baseHeight * expScale} px`;
    }
  }

  function updatePlanUI() {
    const isPro = Presets.License.isPro();
    const pill = $('btn-plan-pill');
    pill.classList.toggle('pro', isPro);
    $('plan-pill-text').textContent = isPro ? 'Pro Active' : 'Free Plan';
  }

  function openProModal(reason) {
    if (reason) toast(reason, 'warn');
    $('pro-modal').classList.remove('hidden');
  }

  function closeProModal() {
    $('pro-modal').classList.add('hidden');
  }

  function requirePro(featureName) {
    if (Presets.License.isPro()) return true;
    openProModal(`${featureName} is a Pro feature — upgrade for $19/yr to unlock.`);
    return false;
  }

  function setActiveTool(tool) {
    activeTool = tool;
    document.querySelectorAll('.tool-btn[data-tool]').forEach((b) => {
      b.classList.toggle('active', b.dataset.tool === tool);
    });
    canvas.style.cursor = tool === 'select' ? 'default' : 'crosshair';
  }

  function syncControlsFromState() {
    document.querySelectorAll('#bg-swatch-grid .bg-swatch').forEach((b) => {
      b.classList.toggle('active', b.dataset.bg === state.bgId);
    });
    $('btn-auto-match-bg').classList.toggle('active', state.bgId === 'auto-match');
    $('btn-upload-bg').classList.toggle('active', state.bgId === 'image');

    $('bg-custom-c1').value = state.customBgC1;
    $('bg-custom-c2').value = state.customBgC2;
    $('rng-bg-angle').value = state.bgAngle;
    $('val-bg-angle').textContent = `${state.bgAngle}°`;
    $('rng-noise').value = state.noise;
    $('val-noise').textContent = `${state.noise}%`;

    document.querySelectorAll('#chrome-grid .choice-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.chrome === state.chrome);
    });
    $('inp-window-title').value = state.windowTitle;
    $('rng-radius').value = state.radius;
    $('val-radius').textContent = `${state.radius}px`;
    $('rng-outer-bezel').value = state.outerBezel || 0;
    $('val-outer-bezel').textContent = `${state.outerBezel || 0}px`;
    $('rng-inset').value = state.inset;
    $('val-inset').textContent = `${state.inset}px`;
    $('inp-inset-color').value = state.insetColor;
    $('rng-shadow').value = state.shadow;
    $('val-shadow').textContent = `${state.shadow}%`;

    document.querySelectorAll('#ratio-grid .choice-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.ratio === state.aspectRatio);
    });
    $('rng-padding').value = state.padding;
    $('val-padding').textContent = `${state.padding}px`;
    $('rng-scale').value = state.scale;
    $('val-scale').textContent = `${state.scale}%`;
    $('rng-tiltx').value = state.tiltX;
    $('val-tiltx').textContent = `${state.tiltX}°`;
    $('rng-tilty').value = state.tiltY;
    $('val-tilty').textContent = `${state.tiltY}°`;
    $('rng-rotate').value = state.rotate;
    $('val-rotate').textContent = `${state.rotate}°`;

    $('chk-caption').checked = Boolean(state.captionEnabled);
    $('inp-caption-title').value = state.captionTitle || '';
    $('inp-caption-subtitle').value = state.captionSubtitle || '';
    document.querySelectorAll('#cap-pos-group .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.capPos === (state.captionPosition || 'top'));
    });
    document.querySelectorAll('#cap-align-group .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.capAlign === (state.captionAlign || 'center'));
    });

    $('chk-watermark').checked = state.watermarkEnabled;
    $('inp-watermark-text').value = state.watermarkText;

    $('inp-code-source').value = state.codeText || CodeShot.DEFAULT_CODE;
    $('sel-code-theme').value = state.codeTheme || 'tokyo-night';
    $('sel-code-lang').value = state.codeLang || 'auto';
    $('rng-code-size').value = state.codeFontSize || 15;
    $('val-code-size').textContent = `${state.codeFontSize || 15}px`;
    $('chk-code-lines').checked = state.codeLineNumbers !== false;
    $('inp-code-highlight').value = state.codeHighlightLines || '';

    document.querySelectorAll('#format-grid .choice-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.format === state.exportFormat);
    });
    document.querySelectorAll('#scale-grid .choice-chip').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.expScale) === state.exportScale);
    });
    $('btn-export-label').textContent = `Export ${state.exportFormat.toUpperCase()}`;
  }

  function buildBackgroundSwatches() {
    const grid = $('bg-swatch-grid');
    grid.innerHTML = '';
    Presets.BACKGROUNDS.forEach((bg) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `bg-swatch ${bg.type === 'transparent' ? 'checker' : ''}`;
      btn.dataset.bg = bg.id;
      btn.title = bg.name;
      if (bg.type !== 'transparent') {
        btn.style.background = `linear-gradient(${bg.angle || 135}deg, ${bg.base[0]}, ${bg.base[1]})`;
        if (bg.glows && bg.glows[0]) {
          btn.style.backgroundImage = `radial-gradient(circle at 25% 25%, ${bg.glows[0].color}, transparent 65%), linear-gradient(${bg.angle || 135}deg, ${bg.base[0]}, ${bg.base[1]})`;
        }
      }
      btn.addEventListener('click', () => {
        state.bgId = bg.id;
        syncControlsFromState();
        saveStateToStorage();
        render();
      });
      grid.appendChild(btn);
    });
  }

  function buildStylePresets() {
    const list = $('style-presets-list');
    list.innerHTML = '';
    Presets.STYLE_PRESETS.forEach((p) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'preset-card';
      card.innerHTML = `
        <div class="preset-meta">
          <strong>${p.name}</strong>
          <span>${p.desc}</span>
        </div>
        <div class="preset-dot" style="background:${p.swatch}"></div>
      `;
      card.addEventListener('click', () => {
        Object.assign(state, p.patch);
        syncControlsFromState();
        saveStateToStorage();
        render();
        toast(`Applied "${p.name}" preset`, 'success');
      });
      list.appendChild(card);
    });
  }

  function loadSavedPresets() {
    try {
      return JSON.parse(localStorage.getItem(SAVED_PRESETS_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function renderSavedPresets() {
    const list = $('saved-presets-list');
    const saved = loadSavedPresets();
    if (!saved.length) {
      list.innerHTML = '<div style="font-size:11.5px;color:var(--text-dim);">No saved presets yet.</div>';
      return;
    }
    list.innerHTML = '';
    saved.forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = 'preset-card';
      row.innerHTML = `
        <div class="preset-meta">
          <strong>${p.name}</strong>
          <span>${(p.state.aspectRatio || 'auto').toUpperCase()} • ${p.state.chrome}</span>
        </div>
        <button type="button" class="preset-del" title="Delete">&times;</button>
      `;
      row.addEventListener('click', (e) => {
        if (e.target.classList.contains('preset-del')) {
          saved.splice(idx, 1);
          localStorage.setItem(SAVED_PRESETS_KEY, JSON.stringify(saved));
          renderSavedPresets();
          return;
        }
        Presets.STYLE_KEYS.forEach((k) => {
          if (Object.prototype.hasOwnProperty.call(p.state, k)) {
            state[k] = p.state[k];
          }
        });
        if (!Presets.License.isPro()) {
          if (state.exportFormat === 'webp') state.exportFormat = 'png';
          if (state.exportScale > 1) state.exportScale = 1;
        }
        syncControlsFromState();
        saveStateToStorage();
        render();
        toast(`Loaded "${p.name}"`, 'success');
      });
      list.appendChild(row);
    });
  }

  function refreshAutoPaletteIfActive(source) {
    if (state.bgId === 'auto-match' && source) {
      state.autoPalette = Renderer.extractPaletteFromSource(source);
    }
  }

  function setPrimaryImageSource(source, title) {
    currentSource = source;
    lastImageSource = source;
    lastImageTitle = title;
    currentCrop = null;
    $('hud-reset-crop').classList.add('hidden');
    state.windowTitle = title;
    refreshAutoPaletteIfActive(source);
    if (state.mode === 'code') {
      setMode('image');
      return;
    }
    syncControlsFromState();
    render();
  }

  function loadImageBlobOrFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const title = file.name ? file.name.replace(/\.[^.]+$/, '') : 'screenshot.png';
      setPrimaryImageSource(img, title);
      toast('Image loaded onto stage', 'success');
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  function loadCustomBgFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      customBgImage = img;
      state.bgId = 'image';
      syncControlsFromState();
      render();
      toast('Custom background image applied', 'success');
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  function renderCodeSource() {
    const res = CodeShot.renderCodeCanvas({
      code: state.codeText || CodeShot.DEFAULT_CODE,
      language: state.codeLang || 'auto',
      theme: state.codeTheme || 'tokyo-night',
      fontSize: state.codeFontSize || 15,
      lineNumbers: state.codeLineNumbers !== false,
      highlightLines: state.codeHighlightLines || ''
    });
    res.canvas._logicalWidth = res.width;
    res.canvas._logicalHeight = res.height;
    currentSource = res.canvas;
    const extMap = { typescript: 'ts', javascript: 'js', python: 'py', rust: 'rs', go: 'go', html: 'html', css: 'css', sql: 'sql' };
    state.windowTitle = `snippet.${extMap[res.language] || 'ts'}`;
    refreshAutoPaletteIfActive(currentSource);
    syncControlsFromState();
    render();
  }

  function setMode(mode) {
    const prevMode = state.mode;
    state.mode = mode;
    document.querySelectorAll('.mode-btn').forEach((b) => {
      const active = b.dataset.mode === mode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });

    const isVideo = mode === 'video';
    const isCode = mode === 'code';
    $('recorder-bar').classList.toggle('hidden', !isVideo);
    $('hud-hint').classList.toggle('hidden', isVideo);
    $('hud-dimensions').classList.toggle('hidden', isVideo);
    $('code-controls-block').classList.toggle('hidden', !isCode);

    if (prevMode === 'video' && !isVideo) {
      recorder.stopAllMedia();
      $('btn-toggle-mic').classList.remove('active');
      $('btn-toggle-webcam').classList.remove('active');
      $('btn-toggle-record').disabled = false;
      $('btn-toggle-record').classList.remove('recording');
      $('record-btn-label').textContent = 'Start Rec';
      $('rec-timer').textContent = '00:00';
    }

    if (isVideo) {
      const baseSrc = prevMode === 'code' ? currentSource : lastImageSource;
      $('btn-toggle-record').disabled = false;
      recorder.startLoop((vid, zoom, ripples, webcamVid) => {
        currentSource = vid || baseSrc;
        render(null, zoom, ripples, webcamVid);
      });
      toast('Demo mode ready — click stage to zoom or Pick Screen', 'info');
    } else if (isCode) {
      $('hud-reset-crop').classList.add('hidden');
      renderCodeSource();
    } else {
      currentSource = lastImageSource;
      state.windowTitle = lastImageTitle;
      $('hud-reset-crop').classList.toggle('hidden', !currentCrop);
      refreshAutoPaletteIfActive(currentSource);
      syncControlsFromState();
      render();
    }
  }

  async function captureSingleFrame() {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const video = document.createElement('video');
      video.srcObject = stream;
      await video.play();
      await new Promise((r) => setTimeout(r, 140));
      const snap = document.createElement('canvas');
      snap.width = video.videoWidth;
      snap.height = video.videoHeight;
      snap.getContext('2d').drawImage(video, 0, 0);
      stream.getTracks().forEach((t) => t.stop());
      setPrimaryImageSource(snap, 'screen-capture.png');
      toast('Screen frame captured', 'success');
    } catch {
      toast('Screen capture cancelled', 'warn');
    }
  }

  function renderToOffscreen(expScale, opaqueFill = false) {
    const off = document.createElement('canvas');
    const octx = off.getContext('2d');
    Renderer.renderFrame(octx, currentSource, state, {
      expScale,
      isPreview: false,
      annotations,
      bgImage: customBgImage,
      crop: state.mode === 'code' ? null : currentCrop,
      opaqueFill
    });
    return { off };
  }

  async function exportImage() {
    if (!currentSource) return;
    const expScale = state.exportScale || 1;
    if (expScale > 1 && !requirePro(`${expScale}x Retina Export`)) return;
    if (state.exportFormat === 'webp' && !requirePro('WebP Export')) return;

    const { off } = renderToOffscreen(expScale, state.exportFormat === 'jpeg');
    const mime = state.exportFormat === 'jpeg'
      ? 'image/jpeg'
      : state.exportFormat === 'webp'
        ? 'image/webp'
        : 'image/png';
    const quality = state.exportFormat === 'png' ? undefined : 0.94;

    off.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `stageshot-${Date.now()}.${state.exportFormat}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      toast(`Exported ${expScale}x ${state.exportFormat.toUpperCase()}`, 'success');
    }, mime, quality);
  }

  async function copyPngToClipboard() {
    if (!currentSource) return;
    const scale = Presets.License.isPro() ? (state.exportScale || 1) : 1;
    try {
      const { off } = renderToOffscreen(scale, false);
      const blob = await new Promise((resolve) => off.toBlob(resolve, 'image/png'));
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        toast(`Copied ${scale}x PNG to clipboard`, 'success');
      } else {
        toast('Clipboard write unavailable in this browser context', 'warn');
      }
    } catch {
      toast('Clipboard permission denied — use Export PNG', 'warn');
    }
  }

  function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    return { x, y, rect };
  }

  function openTextPopover(clientX, clientY, u, v, existingItem = null) {
    pendingTextPoint = existingItem ? null : { u, v };
    editingTextId = existingItem ? existingItem.id : null;
    $('text-popover-save').textContent = existingItem ? 'Save' : 'Add';

    const wrapRect = canvas.parentElement.getBoundingClientRect();
    textPopover.style.left = `${Math.max(12, Math.min(wrapRect.width - 280, clientX - wrapRect.left))}px`;
    textPopover.style.top = `${Math.max(12, Math.min(wrapRect.height - 54, clientY - wrapRect.top))}px`;
    textPopover.classList.remove('hidden');
    textPopoverInput.value = existingItem ? (existingItem.text || '') : '';
    textPopoverInput.focus();
    textPopoverInput.select();
  }

  function commitTextPopover() {
    const val = textPopoverInput.value.trim();
    textPopover.classList.add('hidden');
    if (val) {
      if (editingTextId != null) {
        if (annotations.updateText(editingTextId, val)) {
          render();
        }
      } else if (pendingTextPoint) {
        annotations.add({
          type: 'text',
          x: pendingTextPoint.u,
          y: pendingTextPoint.v,
          text: val,
          color: activeColor
        });
        render();
      }
    }
    pendingTextPoint = null;
    editingTextId = null;
  }

  function bindEvents() {
    // Mode switcher
    document.querySelectorAll('.mode-btn').forEach((b) => {
      b.addEventListener('click', () => setMode(b.dataset.mode));
    });

    // Inspector tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach((t) => t.classList.remove('active'));
        document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        $(`tab-${btn.dataset.tab}`).classList.add('active');
      });
    });

    // Topbar actions
    $('btn-upload').addEventListener('click', () => $('file-input').click());
    $('file-input').addEventListener('change', (e) => {
      if (e.target.files[0]) loadImageBlobOrFile(e.target.files[0]);
      e.target.value = '';
    });

    $('btn-paste').addEventListener('click', async () => {
      try {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            loadImageBlobOrFile(blob);
            return;
          }
        }
        toast('No image found in clipboard', 'warn');
      } catch {
        toast('Press Ctrl+V directly anywhere on the stage to paste', 'info');
      }
    });

    $('btn-capture-screen').addEventListener('click', captureSingleFrame);
    $('btn-cycle-sample').addEventListener('click', () => {
      sampleIdx = (sampleIdx + 1) % samples.length;
      setPrimaryImageSource(samples[sampleIdx].canvas, samples[sampleIdx].title);
    });

    $('btn-copy-png').addEventListener('click', copyPngToClipboard);
    $('btn-export').addEventListener('click', exportImage);
    $('btn-plan-pill').addEventListener('click', () => openProModal());
    $('btn-close-modal').addEventListener('click', closeProModal);
    $('pro-modal').addEventListener('click', (e) => {
      if (e.target === $('pro-modal')) closeProModal();
    });

    $('btn-buy-monthly').addEventListener('click', () => {
      window.open(Presets.MONETIZATION.monthlyCheckoutUrl, '_blank', 'noopener');
    });

    const openYearlyCheckout = () => {
      window.open(Presets.MONETIZATION.yearlyCheckoutUrl, '_blank', 'noopener');
    };
    $('btn-buy-yearly').addEventListener('click', openYearlyCheckout);
    $('btn-upgrade-cta').addEventListener('click', openYearlyCheckout);

    $('btn-activate-key').addEventListener('click', async () => {
      const btn = $('btn-activate-key');
      btn.disabled = true;
      const res = await Presets.License.validateKey($('inp-license-key').value);
      btn.disabled = false;
      toast(res.message, res.ok ? 'success' : 'warn');
      updatePlanUI();
      if (res.ok) closeProModal();
    });

    $('btn-copy-promo').addEventListener('click', async () => {
      const code = Presets.MONETIZATION.launchPromoCode || 'LAUNCH25';
      try {
        await navigator.clipboard.writeText(code);
        toast(`Copied ${code} — apply at Polar checkout for 25% off!`, 'success');
      } catch {
        toast(`Use code ${code} at Polar checkout`, 'info');
      }
    });

    // Shortcuts modal
    $('btn-shortcuts').addEventListener('click', () => $('shortcuts-modal').classList.remove('hidden'));
    $('btn-close-shortcuts').addEventListener('click', () => $('shortcuts-modal').classList.add('hidden'));
    $('shortcuts-modal').addEventListener('click', (e) => {
      if (e.target === $('shortcuts-modal')) $('shortcuts-modal').classList.add('hidden');
    });

    // Left tool rail
    document.querySelectorAll('.tool-btn[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => setActiveTool(btn.dataset.tool));
    });

    document.querySelectorAll('.swatch-dot').forEach((dot) => {
      dot.addEventListener('click', () => {
        activeColor = dot.dataset.color;
        document.querySelectorAll('.swatch-dot').forEach((d) => d.classList.remove('active'));
        dot.classList.add('active');
        if (annotations.setSelectedColor(activeColor)) {
          render();
        }
      });
    });

    $('btn-undo').addEventListener('click', () => { if (annotations.undo()) render(); });
    $('btn-redo').addEventListener('click', () => { if (annotations.redo()) render(); });
    $('btn-clear-annotations').addEventListener('click', () => {
      annotations.clear();
      render();
    });

    // Text popover
    $('text-popover-save').addEventListener('click', commitTextPopover);
    $('text-popover-cancel').addEventListener('click', () => {
      textPopover.classList.add('hidden');
      pendingTextPoint = null;
      editingTextId = null;
    });
    textPopoverInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') commitTextPopover();
      if (e.key === 'Escape') {
        textPopover.classList.add('hidden');
        pendingTextPoint = null;
        editingTextId = null;
      }
    });

    // Smart Backdrop & Background controls
    $('btn-auto-match-bg').addEventListener('click', () => {
      const src = lastImageSource || currentSource;
      const palette = Renderer.extractPaletteFromSource(src);
      if (!palette) return;
      state.autoPalette = palette;
      state.bgId = 'auto-match';
      syncControlsFromState();
      saveStateToStorage();
      render();
      toast('Matched backdrop to screenshot palette', 'success');
    });

    $('btn-upload-bg').addEventListener('click', () => $('bg-file-input').click());
    $('bg-file-input').addEventListener('change', (e) => {
      if (e.target.files[0]) loadCustomBgFile(e.target.files[0]);
      e.target.value = '';
    });

    const bindCustomBg = () => {
      state.bgId = 'custom';
      state.customBgC1 = $('bg-custom-c1').value;
      state.customBgC2 = $('bg-custom-c2').value;
      state.bgAngle = Number($('rng-bg-angle').value);
      $('val-bg-angle').textContent = `${state.bgAngle}°`;
      syncControlsFromState();
      saveStateToStorage();
      render();
    };
    $('bg-custom-c1').addEventListener('input', bindCustomBg);
    $('bg-custom-c2').addEventListener('input', bindCustomBg);
    $('rng-bg-angle').addEventListener('input', bindCustomBg);

    $('rng-noise').addEventListener('input', (e) => {
      state.noise = Number(e.target.value);
      $('val-noise').textContent = `${state.noise}%`;
      saveStateToStorage();
      render();
    });

    // Frame controls
    document.querySelectorAll('#chrome-grid .choice-chip').forEach((b) => {
      b.addEventListener('click', () => {
        state.chrome = b.dataset.chrome;
        syncControlsFromState();
        saveStateToStorage();
        render();
      });
    });
    $('inp-window-title').addEventListener('input', (e) => {
      state.windowTitle = e.target.value;
      if (state.mode === 'image') lastImageTitle = e.target.value;
      render();
    });

    const bindSlider = (id, key, suffix = '') => {
      $(id).addEventListener('input', (e) => {
        state[key] = Number(e.target.value);
        $(id.replace('rng-', 'val-')).textContent = `${state[key]}${suffix}`;
        saveStateToStorage();
        render();
      });
    };
    bindSlider('rng-radius', 'radius', 'px');
    bindSlider('rng-outer-bezel', 'outerBezel', 'px');
    bindSlider('rng-inset', 'inset', 'px');
    bindSlider('rng-shadow', 'shadow', '%');
    bindSlider('rng-padding', 'padding', 'px');
    bindSlider('rng-scale', 'scale', '%');
    bindSlider('rng-tiltx', 'tiltX', '°');
    bindSlider('rng-tilty', 'tiltY', '°');
    bindSlider('rng-rotate', 'rotate', '°');

    $('inp-inset-color').addEventListener('input', (e) => {
      state.insetColor = e.target.value;
      saveStateToStorage();
      render();
    });

    // Layout controls
    document.querySelectorAll('#ratio-grid .choice-chip').forEach((b) => {
      b.addEventListener('click', () => {
        state.aspectRatio = b.dataset.ratio;
        syncControlsFromState();
        saveStateToStorage();
        render();
      });
    });

    const tiltPresets = {
      flat: { tiltX: 0, tiltY: 0, rotate: 0 },
      'hero-left': { tiltX: -6, tiltY: 12, rotate: -1 },
      'hero-right': { tiltX: -6, tiltY: -12, rotate: 1 },
      float: { tiltX: 10, tiltY: -8, rotate: 2 }
    };
    document.querySelectorAll('[data-tilt-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        Object.assign(state, tiltPresets[b.dataset.tiltPreset]);
        syncControlsFromState();
        saveStateToStorage();
        render();
      });
    });

    $('hud-reset-tilt').addEventListener('click', () => {
      Object.assign(state, tiltPresets.flat);
      syncControlsFromState();
      saveStateToStorage();
      render();
    });

    // Headline / Caption controls
    $('chk-caption').addEventListener('change', (e) => {
      state.captionEnabled = e.target.checked;
      saveStateToStorage();
      render();
    });
    $('inp-caption-title').addEventListener('input', (e) => {
      state.captionTitle = e.target.value;
      saveStateToStorage();
      render();
    });
    $('inp-caption-subtitle').addEventListener('input', (e) => {
      state.captionSubtitle = e.target.value;
      saveStateToStorage();
      render();
    });
    document.querySelectorAll('#cap-pos-group .seg-btn').forEach((b) => {
      b.addEventListener('click', () => {
        state.captionPosition = b.dataset.capPos;
        syncControlsFromState();
        saveStateToStorage();
        render();
      });
    });
    document.querySelectorAll('#cap-align-group .seg-btn').forEach((b) => {
      b.addEventListener('click', () => {
        state.captionAlign = b.dataset.capAlign;
        syncControlsFromState();
        saveStateToStorage();
        render();
      });
    });

    // Watermark (Pro gate to disable or customize)
    $('chk-watermark').addEventListener('change', (e) => {
      if (!e.target.checked && !requirePro('Removing Watermark')) {
        e.target.checked = true;
        return;
      }
      state.watermarkEnabled = e.target.checked;
      render();
    });
    $('inp-watermark-text').addEventListener('input', (e) => {
      if (!Presets.License.isPro()) {
        e.target.value = state.watermarkText;
        requirePro('Custom Watermark Text');
        return;
      }
      state.watermarkText = e.target.value;
      render();
    });

    // Export format & scale
    document.querySelectorAll('#format-grid .choice-chip').forEach((b) => {
      b.addEventListener('click', () => {
        if (b.dataset.format === 'webp' && !requirePro('WebP Format')) return;
        state.exportFormat = b.dataset.format;
        syncControlsFromState();
        saveStateToStorage();
      });
    });
    document.querySelectorAll('#scale-grid .choice-chip').forEach((b) => {
      b.addEventListener('click', () => {
        const s = Number(b.dataset.expScale);
        if (s > 1 && !requirePro(`${s}x Retina Scale`)) return;
        state.exportScale = s;
        syncControlsFromState();
        saveStateToStorage();
        render();
      });
    });

    $('btn-save-preset').addEventListener('click', () => {
      const saved = loadSavedPresets();
      if (saved.length >= Presets.MONETIZATION.freeSavedPresetLimit && !Presets.License.isPro()) {
        requirePro('Unlimited Saved Presets');
        return;
      }
      const customName = $('inp-preset-name').value.trim();
      const name = customName || `${state.chrome} • ${state.aspectRatio.toUpperCase()} #${saved.length + 1}`;
      const styleSnapshot = {};
      Presets.STYLE_KEYS.forEach((k) => {
        styleSnapshot[k] = state[k];
      });
      saved.unshift({ name, state: styleSnapshot });
      localStorage.setItem(SAVED_PRESETS_KEY, JSON.stringify(saved.slice(0, 16)));
      $('inp-preset-name').value = '';
      renderSavedPresets();
      toast(`Saved "${name}"`, 'success');
    });

    $('btn-copy-style-link').addEventListener('click', async () => {
      const styleSnapshot = {};
      Presets.STYLE_KEYS.forEach((k) => {
        styleSnapshot[k] = state[k];
      });
      try {
        const json = JSON.stringify(styleSnapshot);
        const encoded = btoa(unescape(encodeURIComponent(json)));
        const shareUrl = `${window.location.origin}/?style=${encodeURIComponent(encoded)}`;
        await navigator.clipboard.writeText(shareUrl);
        toast('Copied shareable style link to clipboard', 'success');
      } catch {
        toast('Unable to copy style link in this context', 'warn');
      }
    });

    $('btn-reset-studio').addEventListener('click', () => {
      Presets.STYLE_KEYS.forEach((k) => {
        state[k] = Presets.DEFAULT_STATE[k];
      });
      state.autoPalette = null;
      customBgImage = null;
      if (!Presets.License.isPro()) {
        state.watermarkEnabled = true;
        state.watermarkText = Presets.DEFAULT_STATE.watermarkText;
      }
      localStorage.removeItem(STUDIO_STATE_KEY);
      syncControlsFromState();
      render();
      toast('Reset studio to default settings', 'info');
    });

      $('hud-reset-crop').addEventListener('click', () => {
        currentCrop = null;
        $('hud-reset-crop').classList.add('hidden');
        refreshAutoPaletteIfActive(currentSource);
        render();
        toast('Cleared image crop', 'info');
      });

      // Code Shot controls
      $('inp-code-source').addEventListener('input', (e) => {
        state.codeText = e.target.value;
        if (state.mode === 'code') renderCodeSource();
      });
      $('sel-code-theme').addEventListener('change', (e) => {
        state.codeTheme = e.target.value;
        saveStateToStorage();
        if (state.mode === 'code') renderCodeSource();
      });
      $('sel-code-lang').addEventListener('change', (e) => {
        state.codeLang = e.target.value;
        saveStateToStorage();
        if (state.mode === 'code') renderCodeSource();
      });
      $('rng-code-size').addEventListener('input', (e) => {
        state.codeFontSize = Number(e.target.value);
        $('val-code-size').textContent = `${state.codeFontSize}px`;
        saveStateToStorage();
        if (state.mode === 'code') renderCodeSource();
      });
      $('chk-code-lines').addEventListener('change', (e) => {
        state.codeLineNumbers = e.target.checked;
        saveStateToStorage();
        if (state.mode === 'code') renderCodeSource();
      });
      $('inp-code-highlight').addEventListener('input', (e) => {
        state.codeHighlightLines = e.target.value;
        saveStateToStorage();
        if (state.mode === 'code') renderCodeSource();
      });

      // Canvas pointer interactions (Annotations + Crop + Click-to-Zoom in video mode)
    canvas.addEventListener('pointerdown', (e) => {
      if (!currentLayout) return;
      const { x, y } = getCanvasCoords(e);
      const pt = Renderer.canvasToNormalizedImage(x, y, currentLayout, state);
      if (!pt) return;

      if (state.mode === 'video' && activeTool === 'select') {
        recorder.toggleZoomAt(pt.u, pt.v);
        return;
      }

      if (activeTool === 'crop') {
        if (state.mode === 'code') {
          toast('Switch to Screenshot mode to crop images', 'info');
          setActiveTool('select');
          return;
        }
        dragState = {
          mode: 'crop',
          draftCrop: { x1: pt.u, y1: pt.v, x2: pt.u, y2: pt.v }
        };
        render(null, null, null, null, { ignoreCrop: true, draftCrop: dragState.draftCrop });
        return;
      }

      if (activeTool === 'select') {
        const hit = annotations.hitTest(pt.u, pt.v);
        annotations.selectedId = hit ? hit.id : null;
        if (hit) {
          annotations.snapshot();
          dragState = { mode: 'move', item: hit, lastU: pt.u, lastV: pt.v };
        }
        render();
        return;
      }

      if (activeTool === 'badge') {
        annotations.add({ type: 'badge', x: pt.u, y: pt.v, color: activeColor });
        render();
        return;
      }

      if (activeTool === 'text') {
        openTextPopover(e.clientX, e.clientY, pt.u, pt.v);
        return;
      }

      dragState = {
        mode: 'draw',
        draft: {
          type: activeTool,
          x1: pt.u,
          y1: pt.v,
          x2: pt.u,
          y2: pt.v,
          color: activeColor
        }
      };
    });

    canvas.addEventListener('dblclick', (e) => {
      if (!currentLayout || activeTool !== 'select') return;
      const { x, y } = getCanvasCoords(e);
      const pt = Renderer.canvasToNormalizedImage(x, y, currentLayout, state);
      if (!pt) return;
      const hit = annotations.hitTest(pt.u, pt.v);
      if (hit && hit.type === 'text') {
        openTextPopover(e.clientX, e.clientY, hit.x, hit.y, hit);
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!dragState || !currentLayout) return;
      const { x, y } = getCanvasCoords(e);
      const pt = Renderer.canvasToNormalizedImage(x, y, currentLayout, state);
      if (!pt) return;

      if (dragState.mode === 'move') {
        annotations.moveItem(dragState.item, pt.u - dragState.lastU, pt.v - dragState.lastV);
        dragState.lastU = pt.u;
        dragState.lastV = pt.v;
        render();
      } else if (dragState.mode === 'crop') {
        dragState.draftCrop.x2 = pt.u;
        dragState.draftCrop.y2 = pt.v;
        render(null, null, null, null, { ignoreCrop: true, draftCrop: dragState.draftCrop });
      } else if (dragState.mode === 'draw') {
        dragState.draft.x2 = pt.u;
        dragState.draft.y2 = pt.v;
        render(dragState.draft);
      }
    });

    window.addEventListener('pointerup', () => {
      if (!dragState) return;
      if (dragState.mode === 'crop') {
        const c = dragState.draftCrop;
        const minX = Math.min(c.x1, c.x2);
        const maxX = Math.max(c.x1, c.x2);
        const minY = Math.min(c.y1, c.y2);
        const maxY = Math.max(c.y1, c.y2);
        dragState = null;
        if (maxX - minX > 0.04 && maxY - minY > 0.04) {
          currentCrop = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
          $('hud-reset-crop').classList.remove('hidden');
          refreshAutoPaletteIfActive(currentSource);
          toast('Cropped image (non-destructive)', 'success');
        }
        setActiveTool('select');
        render();
        return;
      }
      if (dragState.mode === 'draw') {
        const d = dragState.draft;
        if (Math.hypot(d.x2 - d.x1, d.y2 - d.y1) > 0.015) {
          annotations.add(d);
        }
        render();
      }
      dragState = null;
    });

    // Drag & drop images onto stage
    ['dragenter', 'dragover'].forEach((ev) => {
      stageArea.addEventListener(ev, (e) => {
        e.preventDefault();
        stageArea.classList.add('dragging');
      });
    });
    ['dragleave', 'drop'].forEach((ev) => {
      stageArea.addEventListener(ev, (e) => {
        e.preventDefault();
        if (ev === 'drop') {
          stageArea.classList.remove('dragging');
          const file = e.dataTransfer && e.dataTransfer.files[0];
          if (file) loadImageBlobOrFile(file);
        } else if (!stageArea.contains(e.relatedTarget)) {
          stageArea.classList.remove('dragging');
        }
      });
    });

    // Global paste & keyboard shortcuts
    window.addEventListener('paste', (e) => {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          loadImageBlobOrFile(item.getAsFile());
          e.preventDefault();
          break;
        }
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        $('pro-modal').classList.add('hidden');
        $('shortcuts-modal').classList.add('hidden');
        textPopover.classList.add('hidden');
        pendingTextPoint = null;
        editingTextId = null;
        if (annotations.selectedId != null) {
          annotations.selectedId = null;
          render();
        }
        return;
      }

      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      const hasMod = e.ctrlKey || e.metaKey;

      if (hasMod && key === 'z' && e.shiftKey) {
        e.preventDefault();
        if (annotations.redo()) render();
      } else if (hasMod && key === 'z') {
        e.preventDefault();
        if (annotations.undo()) render();
      } else if (hasMod && key === 'y') {
        e.preventDefault();
        if (annotations.redo()) render();
      } else if (hasMod && key === 'c') {
        e.preventDefault();
        copyPngToClipboard();
      } else if (hasMod && key === 's') {
        e.preventDefault();
        exportImage();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (annotations.removeSelected()) render();
      } else if (!hasMod && !e.altKey) {
        if (e.key === '?') {
          $('shortcuts-modal').classList.toggle('hidden');
          return;
        }
        const toolMap = {
          v: 'select',
          c: 'crop',
          a: 'arrow',
          r: 'rect',
          s: 'spotlight',
          b: 'blur',
          n: 'badge',
          t: 'text'
        };
        if (toolMap[key]) {
          setActiveTool(toolMap[key]);
        }
      }
    });

    // Demo Recorder bar
    $('chk-click-zoom').addEventListener('change', (e) => {
      recorder.clickZoomEnabled = e.target.checked;
      if (!e.target.checked) recorder.resetZoom();
    });

    $('sel-zoom-level').addEventListener('change', (e) => {
      const val = Number(e.target.value) || 1.85;
      state.zoomLevel = val;
      recorder.setZoomLevel(val);
    });

    $('btn-toggle-mic').addEventListener('click', async () => {
      const btn = $('btn-toggle-mic');
      const next = !recorder.hasActiveMic();
      try {
        const on = await recorder.toggleMic(next);
        btn.classList.toggle('active', on);
        toast(on ? 'Microphone armed for recording' : 'Microphone muted', 'info');
      } catch {
        btn.classList.remove('active');
        toast('Microphone permission denied', 'warn');
      }
    });

    $('btn-toggle-webcam').addEventListener('click', async () => {
      const btn = $('btn-toggle-webcam');
      const next = !recorder.hasActiveWebcam();
      try {
        const on = await recorder.toggleWebcam(next);
        btn.classList.toggle('active', on);
        toast(on ? 'Webcam PiP enabled' : 'Webcam PiP disabled', 'info');
      } catch {
        btn.classList.remove('active');
        toast('Webcam permission denied', 'warn');
      }
    });

    $('btn-pick-screen').addEventListener('click', async () => {
      try {
        await recorder.pickScreen(
          (video) => {
            currentSource = video;
            state.windowTitle = 'live-demo-capture';
            syncControlsFromState();
            $('btn-download-webm').classList.add('hidden');
            toast('Screen feed live — click stage to zoom!', 'success');
          },
          () => {
            $('btn-toggle-record').classList.remove('recording');
            $('record-btn-label').textContent = 'Start Rec';
            currentSource = lastImageSource;
            state.windowTitle = lastImageTitle;
            syncControlsFromState();
            render();
          }
        );
      } catch {
        toast('Screen selection cancelled', 'warn');
      }
    });

    $('btn-toggle-record').addEventListener('click', () => {
      if (recorder.isRecording) {
        recorder.stopRecording();
        $('btn-toggle-record').classList.remove('recording');
        $('record-btn-label').textContent = 'Start Rec';
      } else {
        $('btn-download-webm').classList.add('hidden');
        const started = recorder.startRecording(
          canvas,
          (t) => { $('rec-timer').textContent = t; },
          (url, _blob, ext) => {
            if (lastVideoUrl) URL.revokeObjectURL(lastVideoUrl);
            lastVideoUrl = url;
            const fileExt = ext || 'webm';
            const dl = $('btn-download-webm');
            dl.href = url;
            dl.download = `stageshot-demo-${Date.now()}.${fileExt}`;
            dl.textContent = `Download ${fileExt.toUpperCase()}`;
            dl.classList.remove('hidden');
            toast(`Demo ${fileExt.toUpperCase()} ready to download!`, 'success');
          }
        );
        if (started) {
          $('btn-toggle-record').classList.add('recording');
          $('record-btn-label').textContent = 'Stop Rec';
        }
      }
    });
  }

  function init() {
    samples = Samples.getSamples();
    currentSource = samples[0].canvas;
    lastImageSource = samples[0].canvas;
    lastImageTitle = samples[0].title;
    state.windowTitle = samples[0].title;

    loadStateFromStorage();

    const params = new URLSearchParams(window.location.search);
    const presetParam = params.get('preset');
    const styleParam = params.get('style');
    const modeParam = params.get('mode');
    const toolParam = params.get('tool');

    if (presetParam) {
      const preset = Presets.STYLE_PRESETS.find((p) => p.id === presetParam);
      if (preset) {
        Object.assign(state, preset.patch);
        if (presetParam === 'iphone-showcase' && samples[2]) {
          sampleIdx = 2;
          currentSource = samples[2].canvas;
          lastImageSource = samples[2].canvas;
          lastImageTitle = samples[2].title;
          state.windowTitle = samples[2].title;
        }
      }
    }

    if (styleParam) {
      try {
        const decoded = decodeURIComponent(escape(atob(styleParam)));
        const parsed = JSON.parse(decoded);
        Presets.STYLE_KEYS.forEach((k) => {
          if (Object.prototype.hasOwnProperty.call(parsed, k)) {
            state[k] = parsed[k];
          }
        });
        if (!Presets.License.isPro()) {
          if (state.exportFormat === 'webp') state.exportFormat = 'png';
          if (state.exportScale > 1) state.exportScale = 1;
        }
      } catch {
        // Ignore malformed shared style query
      }
    }

    refreshAutoPaletteIfActive(currentSource);

    buildBackgroundSwatches();
    buildStylePresets();
    renderSavedPresets();
    updatePlanUI();
    syncControlsFromState();
    bindEvents();
    render();

    if (modeParam === 'video') {
      setMode('video');
    } else if (modeParam === 'code') {
      setMode('code');
    }

    const validTools = ['select', 'crop', 'arrow', 'box', 'spotlight', 'blur', 'badge', 'text'];
    if (toolParam && validTools.includes(toolParam)) {
      setActiveTool(toolParam);
    }

    Presets.License.revalidateIfStale().then((changed) => {
      if (changed) {
        if (!Presets.License.isPro()) {
          if (state.exportFormat === 'webp') state.exportFormat = 'png';
          if (state.exportScale > 1) state.exportScale = 1;
          state.watermarkEnabled = true;
          state.watermarkText = Presets.DEFAULT_STATE.watermarkText;
        }
        updatePlanUI();
        syncControlsFromState();
        render();
      }
    });

    if (params.get('checkout') === 'success') {
      openProModal();
      toast('Payment received! Paste your Polar license key below to unlock Pro.', 'success');
      $('inp-license-key').focus();
      window.history.replaceState({}, '', window.location.pathname);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
