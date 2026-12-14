(function () {
  window.StageShot = window.StageShot || {};

  const cardCanvas = document.createElement('canvas');
  const frameCanvas = document.createElement('canvas');
  const warpTempCanvas = document.createElement('canvas');
  const warpFinalCanvas = document.createElement('canvas');
  const paletteScratch = document.createElement('canvas');
  let noisePatternCanvas = null;

  function getNoiseTile() {
    if (noisePatternCanvas) return noisePatternCanvas;
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 160;
    const nctx = c.getContext('2d');
    const img = nctx.createImageData(160, 160);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = Math.random() > 0.5 ? 255 : 0;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = Math.floor(Math.random() * 28);
    }
    nctx.putImageData(img, 0, 0);
    noisePatternCanvas = c;
    return c;
  }

  function addRoundSubpath(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    addRoundSubpath(ctx, x, y, w, h, r);
  }

  function topRoundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function bottomRoundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h));
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h - rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.closePath();
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return [h * 360, s * 100, l * 100];
  }

  function hslStr(h, s, l, a = 1) {
    const hh = ((Math.round(h) % 360) + 360) % 360;
    const ss = Math.max(0, Math.min(100, Math.round(s)));
    const ll = Math.max(0, Math.min(100, Math.round(l)));
    return a < 1 ? `hsla(${hh}, ${ss}%, ${ll}%, ${a})` : `hsl(${hh}, ${ss}%, ${ll}%)`;
  }

  function extractPaletteFromSource(source) {
    if (!source) return null;
    const sw = source.videoWidth || source.width;
    const sh = source.videoHeight || source.height;
    if (!sw || !sh) return null;

    paletteScratch.width = 24;
    paletteScratch.height = 24;
    const pctx = paletteScratch.getContext('2d', { willReadFrequently: true });
    pctx.clearRect(0, 0, 24, 24);
    pctx.drawImage(source, 0, 0, 24, 24);
    const data = pctx.getImageData(0, 0, 24, 24).data;

    let lumSum = 0;
    let count = 0;
    const buckets = new Array(12).fill(0).map(() => ({ weight: 0, hSum: 0, sSum: 0, lSum: 0 }));

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 40) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      lumSum += (r * 299 + g * 587 + b * 114) / 1000;
      count++;
      const [h, s, l] = rgbToHsl(r, g, b);
      if (s > 14 && l > 12 && l < 90) {
        const idx = Math.floor((h % 360) / 30);
        const w = (s / 100) * (1 - Math.abs(l - 55) / 60);
        buckets[idx].weight += Math.max(0.1, w);
        buckets[idx].hSum += h * Math.max(0.1, w);
        buckets[idx].sSum += s * Math.max(0.1, w);
        buckets[idx].lSum += l * Math.max(0.1, w);
      }
    }

    const avgLum = count ? lumSum / count : 40;
    const isLightSrc = avgLum > 165;

    const sorted = buckets
      .filter((b) => b.weight > 0)
      .sort((a, b) => b.weight - a.weight);

    const h1 = sorted[0] ? sorted[0].hSum / sorted[0].weight : 252;
    const s1 = sorted[0] ? Math.max(48, Math.min(82, sorted[0].sSum / sorted[0].weight)) : 72;
    let h2 = sorted[1] ? sorted[1].hSum / sorted[1].weight : (h1 + 52) % 360;
    if (Math.abs(h2 - h1) < 25) {
      h2 = (h1 + 48) % 360;
    }
    const s2 = sorted[1] ? Math.max(46, Math.min(80, sorted[1].sSum / sorted[1].weight)) : 68;

    const baseL1 = isLightSrc ? 88 : 11;
    const baseL2 = isLightSrc ? 93 : 16;

    return {
      id: 'auto-match',
      name: 'Auto-Match',
      type: 'mesh',
      isLight: isLightSrc,
      base: [hslStr(h1, Math.min(45, s1 * 0.6), baseL1), hslStr(h2, Math.min(45, s2 * 0.6), baseL2)],
      angle: 135,
      glows: [
        { x: 0.2, y: 0.2, r: 0.68, color: hslStr(h1, s1, isLightSrc ? 72 : 56, isLightSrc ? 0.62 : 0.7) },
        { x: 0.82, y: 0.26, r: 0.62, color: hslStr(h2, s2, isLightSrc ? 74 : 54, isLightSrc ? 0.56 : 0.62) },
        { x: 0.54, y: 0.86, r: 0.58, color: hslStr((h1 + h2) / 2, 65, isLightSrc ? 78 : 50, 0.42) }
      ]
    };
  }

  function isLightBackground(state) {
    if (state.bgId === 'auto-match' && state.autoPalette) {
      return Boolean(state.autoPalette.isLight);
    }
    if (state.bgId === 'keynote-pearl' || state.bgId === 'peach-sorbet' || state.bgId === 'mint-cloud') {
      return true;
    }
    if (state.bgId === 'custom') {
      const hex = (state.customBgC1 || '#000000').replace('#', '');
      const r = parseInt(hex.substring(0, 2), 16) || 0;
      const g = parseInt(hex.substring(2, 4), 16) || 0;
      const b = parseInt(hex.substring(4, 6), 16) || 0;
      return (r * 299 + g * 587 + b * 114) / 1000 > 165;
    }
    return false;
  }

  function getChromeMetrics(chrome, expScale) {
    if (chrome === 'iphone') {
      return {
        top: Math.round(44 * expScale),
        bottom: Math.round(28 * expScale),
        side: Math.round(14 * expScale),
        lidMargin: 0
      };
    }
    if (chrome === 'macbook') {
      const lidMargin = Math.round(26 * expScale);
      return {
        top: Math.round(26 * expScale),
        bottom: Math.round(34 * expScale),
        side: lidMargin + Math.round(12 * expScale),
        lidMargin
      };
    }
    if (chrome === 'none') return { top: 0, bottom: 0, side: 0, lidMargin: 0 };
    if (chrome === 'minimal') return { top: Math.round(28 * expScale), bottom: 0, side: 0, lidMargin: 0 };
    if (chrome === 'browser-dark' || chrome === 'browser-light') {
      return { top: Math.round(44 * expScale), bottom: 0, side: 0, lidMargin: 0 };
    }
    return { top: Math.round(38 * expScale), bottom: 0, side: 0, lidMargin: 0 };
  }

  function computeLayout(state, srcW, srcH, expScale = 1) {
    const { ASPECT_RATIOS } = window.StageShot.Presets;
    const ratio = ASPECT_RATIOS[state.aspectRatio] || ASPECT_RATIOS.auto;
    const pad = state.padding * expScale;
    const bezel = state.chrome === 'macbook' ? 0 : (state.outerBezel || 0) * expScale;
    const inset = state.inset * expScale;
    const userScale = (state.scale || 100) / 100;
    const chromeMetrics = getChromeMetrics(state.chrome, expScale);

    const hasTitle = Boolean(state.captionTitle && state.captionTitle.trim());
    const hasSub = Boolean(state.captionSubtitle && state.captionSubtitle.trim());
    const hasCaption = Boolean(state.captionEnabled && (hasTitle || hasSub));
    const captionBandH = hasCaption ? Math.round((hasTitle && hasSub ? 92 : 58) * expScale) : 0;
    const captionGap = hasCaption ? Math.round(20 * expScale) : 0;

    let canvasW, canvasH, cardW, cardH;

    if (!ratio.width) {
      const baseW = srcW * expScale * userScale;
      const baseH = srcH * expScale * userScale;
      cardW = Math.round(baseW + inset * 2 + chromeMetrics.side * 2);
      cardH = Math.round(baseH + inset * 2 + chromeMetrics.top + chromeMetrics.bottom);
      canvasW = Math.max(360, Math.round(cardW + bezel * 2 + pad * 2));
      canvasH = Math.max(260, Math.round(cardH + bezel * 2 + pad * 2 + captionBandH + captionGap));
    } else {
      canvasW = Math.round(ratio.width * expScale);
      canvasH = Math.round(ratio.height * expScale);
      const availW = Math.max(120, canvasW - pad * 2 - bezel * 2);
      const availH = Math.max(120, canvasH - pad * 2 - bezel * 2 - captionBandH - captionGap);

      const contentRatio = srcW / Math.max(1, srcH);
      let fitW = availW * userScale - inset * 2 - chromeMetrics.side * 2;
      let fitH = fitW / contentRatio;
      if (fitH + chromeMetrics.top + chromeMetrics.bottom + inset * 2 > availH * userScale) {
        fitH = Math.max(60, availH * userScale - chromeMetrics.top - chromeMetrics.bottom - inset * 2);
        fitW = fitH * contentRatio;
      }
      cardW = Math.round(fitW + inset * 2 + chromeMetrics.side * 2);
      cardH = Math.round(fitH + inset * 2 + chromeMetrics.top + chromeMetrics.bottom);
    }

    const frameW = cardW + bezel * 2;
    const frameH = cardH + bezel * 2;
    const captionAtBottom = state.captionPosition === 'bottom';
    const stageTop = pad + (hasCaption && !captionAtBottom ? captionBandH + captionGap : 0);
    const stageAvailH = Math.max(frameH, canvasH - pad * 2 - (hasCaption ? captionBandH + captionGap : 0));

    const frameX = Math.round((canvasW - frameW) / 2);
    const frameY = Math.round(stageTop + (stageAvailH - frameH) / 2);
    const cardX = frameX + bezel;
    const cardY = frameY + bezel;

    const captionRect = hasCaption
      ? {
          x: pad,
          y: captionAtBottom ? canvasH - pad - captionBandH : pad,
          w: canvasW - pad * 2,
          h: captionBandH
        }
      : null;

    const contentRect = {
      x: chromeMetrics.side + inset,
      y: chromeMetrics.top + inset,
      w: Math.max(1, cardW - chromeMetrics.side * 2 - inset * 2),
      h: Math.max(1, cardH - chromeMetrics.top - chromeMetrics.bottom - inset * 2)
    };

    const cardRadius = state.chrome === 'iphone'
      ? Math.max(24 * expScale, state.radius * expScale)
      : state.chrome === 'macbook'
        ? Math.max(14 * expScale, state.radius * expScale)
        : state.radius * expScale;

    return {
      width: canvasW,
      height: canvasH,
      frameRect: { x: frameX, y: frameY, w: frameW, h: frameH },
      cardRect: { x: cardX, y: cardY, w: cardW, h: cardH },
      bezel,
      chromeMetrics,
      chromeHeight: chromeMetrics.top,
      contentRect,
      captionRect,
      radius: cardRadius,
      expScale
    };
  }

  function paintBackground(ctx, w, h, state, isPreview, options = {}) {
    const { BACKGROUNDS } = window.StageShot.Presets;

    if (state.bgId === 'image' && options.bgImage) {
      const img = options.bgImage;
      const iw = img.videoWidth || img.width;
      const ih = img.videoHeight || img.height;
      if (iw && ih) {
        const scale = Math.max(w / iw, h / ih);
        const dw = iw * scale;
        const dh = ih * scale;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
        if (state.noise > 0) {
          ctx.save();
          ctx.globalAlpha = state.noise / 45;
          ctx.fillStyle = ctx.createPattern(getNoiseTile(), 'repeat');
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }
        return;
      }
    }

    let bg = BACKGROUNDS.find((b) => b.id === state.bgId) || BACKGROUNDS[0];
    if (state.bgId === 'auto-match') {
      bg = state.autoPalette || BACKGROUNDS[0];
    }

    if (bg.type === 'transparent' && state.bgId === 'transparent') {
      ctx.clearRect(0, 0, w, h);
      if (options.opaqueFill) {
        ctx.fillStyle = '#09090b';
        ctx.fillRect(0, 0, w, h);
      } else if (isPreview) {
        const size = 24;
        for (let y = 0; y < h; y += size) {
          for (let x = 0; x < w; x += size) {
            ctx.fillStyle = ((x / size + y / size) % 2 === 0) ? '#18181b' : '#202025';
            ctx.fillRect(x, y, size, size);
          }
        }
      }
      return;
    }

    const angleDeg = state.bgId === 'custom' ? state.bgAngle : (bg.angle || 135);
    const rad = (angleDeg * Math.PI) / 180;
    const cx = w / 2;
    const cy = h / 2;
    const reach = Math.hypot(w, h) / 2;
    const grad = ctx.createLinearGradient(
      cx - Math.cos(rad) * reach,
      cy - Math.sin(rad) * reach,
      cx + Math.cos(rad) * reach,
      cy + Math.sin(rad) * reach
    );

    if (state.bgId === 'custom') {
      grad.addColorStop(0, state.customBgC1);
      grad.addColorStop(1, state.customBgC2);
    } else {
      grad.addColorStop(0, bg.base[0]);
      grad.addColorStop(1, bg.base[1]);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (state.bgId !== 'custom' && bg.glows) {
      const diag = Math.max(w, h);
      for (const g of bg.glows) {
        const gx = g.x * w;
        const gy = g.y * h;
        const gr = g.r * diag;
        const rg = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
        rg.addColorStop(0, g.color);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, w, h);
      }
    }

    if (state.noise > 0) {
      ctx.save();
      ctx.globalAlpha = state.noise / 45;
      const pattern = ctx.createPattern(getNoiseTile(), 'repeat');
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  function paintChrome(ctx, w, h, metrics, state, expScale, cardRadius) {
    const ch = state.chrome;
    if (ch === 'none') return;

    if (ch === 'macbook') {
      const lidX = metrics.lidMargin;
      const lidW = w - lidX * 2;
      const baseH = Math.round(22 * expScale);
      const lidH = h - baseH;

      // Lid outer dark aluminum bezel
      const lidRim = ctx.createLinearGradient(lidX, 0, lidX + lidW, lidH);
      lidRim.addColorStop(0, '#2e323d');
      lidRim.addColorStop(0.5, '#191b22');
      lidRim.addColorStop(1, '#262934');
      topRoundRectPath(ctx, lidX, 0, lidW, lidH, cardRadius);
      ctx.fillStyle = lidRim;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = Math.max(1.2, 1.3 * expScale);
      ctx.stroke();

      // Inner black display glass bezel
      const bPad = Math.max(3, Math.round(3.5 * expScale));
      topRoundRectPath(ctx, lidX + bPad, bPad, lidW - bPad * 2, lidH - bPad, Math.max(6, cardRadius - bPad));
      ctx.fillStyle = '#07080c';
      ctx.fill();

      // MacBook Pro webcam notch at top center
      const notchW = Math.min(lidW * 0.16, 76 * expScale);
      const notchH = Math.round(14 * expScale);
      const notchX = (w - notchW) / 2;
      bottomRoundRectPath(ctx, notchX, bPad, notchW, notchH, 5 * expScale);
      ctx.fillStyle = '#050608';
      ctx.fill();

      ctx.fillStyle = '#1b2840';
      ctx.beginPath();
      ctx.arc(w / 2, bPad + notchH * 0.5, Math.max(2, 2.5 * expScale), 0, Math.PI * 2);
      ctx.fill();

      // Aluminum base chassis lip
      const baseGrad = ctx.createLinearGradient(0, lidH, w, lidH);
      baseGrad.addColorStop(0, '#3a3f4b');
      baseGrad.addColorStop(0.08, '#7a8091');
      baseGrad.addColorStop(0.5, '#9ea5b5');
      baseGrad.addColorStop(0.92, '#7a8091');
      baseGrad.addColorStop(1, '#363b47');

      ctx.save();
      bottomRoundRectPath(ctx, 0, lidH, w, baseH, Math.round(12 * expScale));
      ctx.fillStyle = baseGrad;
      ctx.fill();

      // Top highlight on aluminum lip
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.fillRect(0, lidH, w, Math.max(1, Math.round(1.5 * expScale)));

      // Center thumb-indent groove
      const grooveW = Math.min(w * 0.16, 128 * expScale);
      const grooveH = Math.round(7 * expScale);
      bottomRoundRectPath(ctx, (w - grooveW) / 2, lidH, grooveW, grooveH, 4 * expScale);
      ctx.fillStyle = 'rgba(15, 18, 26, 0.42)';
      ctx.fill();
      ctx.restore();
      return;
    }

    if (ch === 'iphone') {
      const rim = ctx.createLinearGradient(0, 0, w, h);
      rim.addColorStop(0, '#2a2d36');
      rim.addColorStop(0.5, '#181920');
      rim.addColorStop(1, '#2f323d');
      ctx.fillStyle = rim;
      ctx.fillRect(0, 0, w, h);

      const pad = Math.max(3, Math.round(4 * expScale));
      ctx.fillStyle = '#07080c';
      roundRectPath(ctx, pad, pad, w - pad * 2, h - pad * 2, Math.max(8, cardRadius - pad));
      ctx.fill();

      const islandW = Math.min(w * 0.3, 108 * expScale);
      const islandH = Math.round(22 * expScale);
      const islandX = (w - islandW) / 2;
      const islandY = Math.round(13 * expScale);
      ctx.fillStyle = '#030305';
      roundRectPath(ctx, islandX, islandY, islandW, islandH, islandH / 2);
      ctx.fill();
      ctx.fillStyle = '#182438';
      ctx.beginPath();
      ctx.arc(islandX + islandW - islandH * 0.55, islandY + islandH / 2, Math.max(2.5, 3.2 * expScale), 0, Math.PI * 2);
      ctx.fill();

      const barW = Math.min(w * 0.34, 128 * expScale);
      const barH = Math.max(3, Math.round(4 * expScale));
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      roundRectPath(ctx, (w - barW) / 2, h - Math.round(14 * expScale), barW, barH, barH / 2);
      ctx.fill();
      return;
    }

    const chromeH = metrics.top;
    if (chromeH <= 0) return;

    const isLight = ch === 'macos-light' || ch === 'browser-light';
    const isGlass = ch === 'glass';

    if (isGlass) {
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
    } else if (isLight) {
      ctx.fillStyle = '#f1f5f9';
    } else {
      ctx.fillStyle = '#181a22';
    }
    ctx.fillRect(0, 0, w, chromeH);

    ctx.fillStyle = isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, chromeH - 1, w, 1);

    const dotY = chromeH / 2;
    const dotR = Math.max(4, 5.2 * expScale);
    const startX = 18 * expScale;
    const gap = 17 * expScale;

    const colors = ch === 'minimal'
      ? ['rgba(255,255,255,0.22)', 'rgba(255,255,255,0.22)', 'rgba(255,255,255,0.22)']
      : ['#ff5f56', '#ffbd2e', '#27c93f'];

    colors.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(startX + i * gap, dotY, dotR, 0, Math.PI * 2);
      ctx.fill();
    });

    if (ch === 'browser-dark' || ch === 'browser-light') {
      const barW = Math.min(w * 0.5, 380 * expScale);
      const barH = Math.round(chromeH * 0.58);
      const barX = (w - barW) / 2;
      const barY = (chromeH - barH) / 2;
      ctx.fillStyle = isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.07)';
      roundRectPath(ctx, barX, barY, barW, barH, 7 * expScale);
      ctx.fill();

      const lockSize = Math.round(9 * expScale);
      const lockX = barX + 12 * expScale;
      const lockY = dotY - lockSize * 0.35;
      ctx.strokeStyle = isLight ? '#64748b' : '#71717a';
      ctx.lineWidth = Math.max(1.2, 1.3 * expScale);
      ctx.strokeRect(lockX, lockY + lockSize * 0.35, lockSize * 0.85, lockSize * 0.65);
      ctx.beginPath();
      ctx.arc(lockX + lockSize * 0.425, lockY + lockSize * 0.35, lockSize * 0.28, Math.PI, 0);
      ctx.stroke();

      ctx.fillStyle = isLight ? '#475569' : '#a1a1aa';
      ctx.font = `500 ${Math.round(11.5 * expScale)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.windowTitle || 'stageshot.app', w / 2 + 4 * expScale, dotY + 0.5, barW - 34 * expScale);
      ctx.textAlign = 'left';
    } else if (ch !== 'minimal') {
      ctx.fillStyle = isLight ? '#64748b' : '#94a3b8';
      ctx.font = `500 ${Math.round(12 * expScale)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.windowTitle || '', w / 2, dotY + 0.5, w * 0.55);
      ctx.textAlign = 'left';
    }
  }

  function paintCaption(ctx, layout, state) {
    const r = layout.captionRect;
    if (!r) return;

    const lightBg = state.captionTheme === 'dark'
      ? true
      : state.captionTheme === 'light'
        ? false
        : isLightBackground(state);

    const titleColor = lightBg ? '#0f172a' : '#f8fafc';
    const subColor = lightBg ? 'rgba(15, 23, 42, 0.72)' : 'rgba(226, 232, 240, 0.78)';
    const s = layout.expScale;
    const isLeft = state.captionAlign === 'left';
    const textX = isLeft ? r.x : r.x + r.w / 2;
    const title = (state.captionTitle || '').trim();
    const sub = (state.captionSubtitle || '').trim();

    ctx.save();
    ctx.textAlign = isLeft ? 'left' : 'center';
    ctx.textBaseline = 'middle';
    if (!lightBg) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
      ctx.shadowBlur = 14 * s;
    }

    const titleSize = Math.round(32 * s);
    const subSize = Math.round(16 * s);

    if (title && sub) {
      ctx.fillStyle = titleColor;
      ctx.font = `700 ${titleSize}px Inter, sans-serif`;
      ctx.fillText(title, textX, r.y + r.h * 0.36, r.w);

      ctx.shadowBlur = 0;
      ctx.fillStyle = subColor;
      ctx.font = `500 ${subSize}px Inter, sans-serif`;
      ctx.fillText(sub, textX, r.y + r.h * 0.76, r.w);
    } else if (title) {
      ctx.fillStyle = titleColor;
      ctx.font = `700 ${titleSize}px Inter, sans-serif`;
      ctx.fillText(title, textX, r.y + r.h * 0.5, r.w);
    } else if (sub) {
      ctx.fillStyle = subColor;
      ctx.font = `500 ${subSize}px Inter, sans-serif`;
      ctx.fillText(sub, textX, r.y + r.h * 0.5, r.w);
    }
    ctx.restore();
  }

  function paintDraftCrop(ctx, rect, draft) {
    if (!draft) return;
    const x1 = Math.min(draft.x1, draft.x2);
    const x2 = Math.max(draft.x1, draft.x2);
    const y1 = Math.min(draft.y1, draft.y2);
    const y2 = Math.max(draft.y1, draft.y2);

    const cx = rect.x + x1 * rect.w;
    const cy = rect.y + y1 * rect.h;
    const cw = (x2 - x1) * rect.w;
    const ch = (y2 - y1) * rect.h;

    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    if (cw > 2 && ch > 2) {
      ctx.rect(cx, cy, cw, ch);
    }
    ctx.clip('evenodd');
    ctx.fillStyle = 'rgba(4, 6, 12, 0.64)';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.restore();

    if (cw > 2 && ch > 2) {
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx, cy, cw, ch);

      const hs = 8;
      ctx.fillStyle = '#ffffff';
      [
        [cx - hs / 2, cy - hs / 2],
        [cx + cw - hs / 2, cy - hs / 2],
        [cx - hs / 2, cy + ch - hs / 2],
        [cx + cw - hs / 2, cy + ch - hs / 2]
      ].forEach(([hx, hy]) => ctx.fillRect(hx, hy, hs, hs));
      ctx.restore();
    }
  }

  function paintClickRipples(ctx, rect, ripples) {
    if (!ripples || !ripples.length) return;
    const now = performance.now();
    for (const rp of ripples) {
      const t = (now - rp.start) / 620;
      if (t < 0 || t > 1) continue;
      const cx = rect.x + rp.u * rect.w;
      const cy = rect.y + rp.v * rect.h;
      const maxR = Math.max(24, rect.w * 0.045);
      const radius = 6 + t * maxR;
      const alpha = (1 - t) * 0.85;

      ctx.save();
      ctx.strokeStyle = `rgba(124, 92, 255, ${alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(2, (1 - t) * 5);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.35).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /**
   * Two-pass 1D projective strip warp for sharp, artifact-free 3D tilt.
   */
  function warpPerspective(sourceCanvas, tiltXDeg, tiltYDeg, isPreview) {
    const W = sourceCanvas.width;
    const H = sourceCanvas.height;
    const padScale = 1.18;
    const outW = Math.ceil(W * padScale);
    const outH = Math.ceil(H * padScale);
    const D = Math.max(W, H) * 2.2;
    const step = isPreview ? 2 : 1;
    const overlap = step > 1 ? 0.65 : 0.35;

    const tiltYRad = (tiltYDeg * Math.PI) / 180;
    const cosY = Math.cos(tiltYRad);
    const sinY = Math.sin(tiltYRad);

    const tiltXRad = (tiltXDeg * Math.PI) / 180;
    const cosX = Math.cos(tiltXRad);
    const sinX = Math.sin(tiltXRad);

    warpTempCanvas.width = outW;
    warpTempCanvas.height = outH;
    const tctx = warpTempCanvas.getContext('2d');
    tctx.clearRect(0, 0, outW, outH);
    tctx.imageSmoothingEnabled = true;

    if (Math.abs(tiltYDeg) < 0.2) {
      tctx.drawImage(sourceCanvas, (outW - W) / 2, (outH - H) / 2);
    } else {
      for (let dx = 0; dx < outW; dx += step) {
        const x0 = dx - outW / 2;
        const x1 = x0 + step;
        const u0 = (x0 * D) / (cosY * D - x0 * sinY);
        const u1 = (x1 * D) / (cosY * D - x1 * sinY);
        const sx0 = u0 + W / 2;
        const sx1 = u1 + W / 2;
        if (sx1 <= 0 || sx0 >= W) continue;

        const cSx0 = Math.max(0, sx0);
        const cSx1 = Math.min(W, sx1);
        const sw = cSx1 - cSx0;
        if (sw <= 0.05) continue;

        const uMid = (u0 + u1) * 0.5;
        const scaleY = D / (D + uMid * sinY);
        const dh = H * scaleY;
        const dy = (outH - dh) / 2;
        tctx.drawImage(sourceCanvas, cSx0, 0, sw, H, dx, dy, step + overlap, dh);
      }
    }

    if (Math.abs(tiltXDeg) < 0.2) {
      return warpTempCanvas;
    }

    warpFinalCanvas.width = outW;
    warpFinalCanvas.height = outH;
    const fctx = warpFinalCanvas.getContext('2d');
    fctx.clearRect(0, 0, outW, outH);
    fctx.imageSmoothingEnabled = true;

    for (let dy = 0; dy < outH; dy += step) {
      const y0 = dy - outH / 2;
      const y1 = y0 + step;
      const v0 = (y0 * D) / (cosX * D - y0 * sinX);
      const v1 = (y1 * D) / (cosX * D - y1 * sinX);
      const sy0 = v0 + outH / 2;
      const sy1 = v1 + outH / 2;
      if (sy1 <= 0 || sy0 >= outH) continue;

      const cSy0 = Math.max(0, sy0);
      const cSy1 = Math.min(outH, sy1);
      const sh = cSy1 - cSy0;
      if (sh <= 0.05) continue;

      const vMid = (v0 + v1) * 0.5;
      const scaleX = D / (D + vMid * sinX);
      const dw = outW * scaleX;
      const dx = (outW - dw) / 2;
      fctx.drawImage(warpTempCanvas, 0, cSy0, outW, sh, dx, dy, dw, step + overlap);
    }

    return warpFinalCanvas;
  }

  function renderFrame(ctx, source, state, options = {}) {
    if (!source) return null;
    const srcW = source.videoWidth || source.width;
    const srcH = source.videoHeight || source.height;
    if (!srcW || !srcH) return null;

    const activeCrop = (!options.ignoreCrop && options.crop && options.crop.w > 0.02 && options.crop.h > 0.02)
      ? options.crop
      : null;

    const baseLogicalW = options.logicalWidth || source._logicalWidth || srcW;
    const baseLogicalH = options.logicalHeight || source._logicalHeight || srcH;
    const effW = Math.max(1, Math.round(baseLogicalW * (activeCrop ? activeCrop.w : 1)));
    const effH = Math.max(1, Math.round(baseLogicalH * (activeCrop ? activeCrop.h : 1)));

    const sourceCrop = activeCrop
      ? { sx: activeCrop.x * srcW, sy: activeCrop.y * srcH, sw: activeCrop.w * srcW, sh: activeCrop.h * srcH }
      : { sx: 0, sy: 0, sw: srcW, sh: srcH };

    const expScale = options.expScale || 1;
    const isPreview = Boolean(options.isPreview);
    const layout = computeLayout(state, effW, effH, expScale);
    layout.logicalWidth = effW;
    layout.logicalHeight = effH;
    layout.baseWidth = Math.round(layout.width / expScale);
    layout.baseHeight = Math.round(layout.height / expScale);

    const { width, height, frameRect, cardRect, bezel, chromeMetrics, contentRect, radius } = layout;

    if (ctx.canvas.width !== width || ctx.canvas.height !== height) {
      ctx.canvas.width = width;
      ctx.canvas.height = height;
    }

    paintBackground(ctx, width, height, state, isPreview, options);
    paintCaption(ctx, layout, state);

    // 1. Compose inner window card offscreen
    cardCanvas.width = cardRect.w;
    cardCanvas.height = cardRect.h;
    const cctx = cardCanvas.getContext('2d');
    cctx.clearRect(0, 0, cardRect.w, cardRect.h);

    const isMacbook = state.chrome === 'macbook';

    cctx.save();
    if (!isMacbook) {
      roundRectPath(cctx, 0, 0, cardRect.w, cardRect.h, radius);
      cctx.clip();

      cctx.fillStyle = state.chrome === 'glass' ? 'rgba(255,255,255,0.12)' : (state.insetColor || '#0f1117');
      cctx.fillRect(0, 0, cardRect.w, cardRect.h);
    }

    paintChrome(cctx, cardRect.w, cardRect.h, chromeMetrics, state, expScale, radius);

    if (isMacbook && state.inset > 0) {
      cctx.fillStyle = state.insetColor || '#0f1117';
      cctx.fillRect(
        chromeMetrics.side,
        chromeMetrics.top,
        cardRect.w - chromeMetrics.side * 2,
        cardRect.h - chromeMetrics.top - chromeMetrics.bottom
      );
    }

    // Draw source image or video inside contentRect (with optional crop, zoom camera + ripples)
    cctx.save();
    const innerRadius = state.chrome === 'iphone'
      ? Math.max(12 * expScale, radius - 10 * expScale)
      : isMacbook
        ? Math.round(4 * expScale)
        : state.inset > 0
          ? Math.max(4, radius - 4 * expScale)
          : 0;
    if (innerRadius > 0) {
      roundRectPath(cctx, contentRect.x, contentRect.y, contentRect.w, contentRect.h, innerRadius);
      cctx.clip();
    } else {
      cctx.beginPath();
      cctx.rect(contentRect.x, contentRect.y, contentRect.w, contentRect.h);
      cctx.clip();
    }

    const zoom = options.zoom;
    if (zoom && zoom.scale > 1.005) {
      const z = zoom.scale;
      const anchorX = contentRect.x + zoom.x * contentRect.w;
      const anchorY = contentRect.y + zoom.y * contentRect.h;
      cctx.translate(anchorX, anchorY);
      cctx.scale(z, z);
      cctx.translate(-anchorX, -anchorY);
    }

    cctx.imageSmoothingEnabled = true;
    cctx.imageSmoothingQuality = 'high';
    cctx.drawImage(
      source,
      sourceCrop.sx,
      sourceCrop.sy,
      sourceCrop.sw,
      sourceCrop.sh,
      contentRect.x,
      contentRect.y,
      contentRect.w,
      contentRect.h
    );

    if (options.annotations && !options.draftCrop) {
      options.annotations.drawAll(cctx, source, contentRect, options.draftAnnotation, isPreview, sourceCrop);
    }
    if (options.draftCrop) {
      paintDraftCrop(cctx, contentRect, options.draftCrop);
    }
    if (options.ripples) {
      paintClickRipples(cctx, contentRect, options.ripples);
    }
    cctx.restore();

    if (!isMacbook) {
      cctx.strokeStyle = state.chrome === 'macos-light' || state.chrome === 'browser-light'
        ? 'rgba(15,23,42,0.14)'
        : 'rgba(255,255,255,0.18)';
      cctx.lineWidth = Math.max(1.5, 1.5 * expScale);
      roundRectPath(cctx, 0.5, 0.5, cardRect.w - 1, cardRect.h - 1, radius);
      cctx.stroke();

      if (Math.abs(state.tiltX) > 1 || Math.abs(state.tiltY) > 1) {
        const sheen = cctx.createLinearGradient(0, 0, cardRect.w, cardRect.h);
        sheen.addColorStop(0, 'rgba(255,255,255,0.09)');
        sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
        sheen.addColorStop(1, 'rgba(0,0,0,0.08)');
        cctx.fillStyle = sheen;
        cctx.fillRect(0, 0, cardRect.w, cardRect.h);
      }
    }
    cctx.restore();

    // 2. Wrap in optional frosted outer glass bezel
    let drawSource = cardCanvas;
    if (bezel > 0) {
      frameCanvas.width = frameRect.w;
      frameCanvas.height = frameRect.h;
      const fctx = frameCanvas.getContext('2d');
      fctx.clearRect(0, 0, frameRect.w, frameRect.h);
      const outerRad = radius + bezel * 0.72;
      const lightBg = isLightBackground(state);

      fctx.save();
      roundRectPath(fctx, 0, 0, frameRect.w, frameRect.h, outerRad);
      fctx.fillStyle = lightBg ? 'rgba(255, 255, 255, 0.42)' : 'rgba(255, 255, 255, 0.11)';
      fctx.fill();
      fctx.strokeStyle = lightBg ? 'rgba(255, 255, 255, 0.7)' : 'rgba(255, 255, 255, 0.24)';
      fctx.lineWidth = Math.max(1.5, 1.5 * expScale);
      fctx.stroke();
      fctx.drawImage(cardCanvas, bezel, bezel);
      fctx.restore();
      drawSource = frameCanvas;
    }

    // 3. Apply true 3D projective warp if tilted
    const hasTilt = Math.abs(state.tiltX || 0) >= 0.2 || Math.abs(state.tiltY || 0) >= 0.2;
    const finalCard = hasTilt
      ? warpPerspective(drawSource, state.tiltX || 0, state.tiltY || 0, isPreview)
      : drawSource;

    // 4. Draw onto stage with rotation + 2-layer studio shadows
    ctx.save();
    const cx = frameRect.x + frameRect.w / 2;
    const cy = frameRect.y + frameRect.h / 2;
    ctx.translate(cx, cy);
    ctx.rotate(((state.rotate || 0) * Math.PI) / 180);

    const shadowAmt = (state.shadow || 0) / 100;
    const dxDraw = -finalCard.width / 2;
    const dyDraw = -finalCard.height / 2;

    if (shadowAmt > 0) {
      ctx.shadowColor = `rgba(3, 5, 16, ${(0.22 + shadowAmt * 0.32).toFixed(2)})`;
      ctx.shadowBlur = (34 + shadowAmt * 84) * expScale;
      ctx.shadowOffsetX = -(state.tiltY || 0) * 1.3 * expScale;
      ctx.shadowOffsetY = (18 + shadowAmt * 32 + (state.tiltX || 0) * 1.1) * expScale;
      ctx.drawImage(finalCard, dxDraw, dyDraw);

      ctx.shadowColor = `rgba(3, 5, 16, ${(0.18 + shadowAmt * 0.28).toFixed(2)})`;
      ctx.shadowBlur = (10 + shadowAmt * 22) * expScale;
      ctx.shadowOffsetX = -(state.tiltY || 0) * 0.45 * expScale;
      ctx.shadowOffsetY = (6 + shadowAmt * 10 + (state.tiltX || 0) * 0.4) * expScale;
      ctx.drawImage(finalCard, dxDraw, dyDraw);
    } else {
      ctx.drawImage(finalCard, dxDraw, dyDraw);
    }
    ctx.restore();

    // 5. Optional Webcam PiP overlay (Demo Recorder)
    if (options.webcamVideo && options.webcamVideo.readyState >= 2) {
      const vw = options.webcamVideo.videoWidth;
      const vh = options.webcamVideo.videoHeight;
      if (vw && vh) {
        const pipSize = Math.round(Math.min(width, height) * 0.17);
        const px = 22 * expScale;
        const py = height - pipSize - 22 * expScale;
        const r = pipSize / 2;
        const cxPip = px + r;
        const cyPip = py + r;

        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.55)';
        ctx.shadowBlur = 18 * expScale;
        ctx.beginPath();
        ctx.arc(cxPip, cyPip, r, 0, Math.PI * 2);
        ctx.fillStyle = '#09090b';
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cxPip, cyPip, r, 0, Math.PI * 2);
        ctx.clip();
        const side = Math.min(vw, vh);
        const sx = (vw - side) / 2;
        const sy = (vh - side) / 2;
        ctx.translate(cxPip * 2, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(options.webcamVideo, sx, sy, side, side, px, py, pipSize, pipSize);
        ctx.restore();

        ctx.beginPath();
        ctx.arc(cxPip, cyPip, r, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = Math.max(2, 2.5 * expScale);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 6. Watermark pill
    if (state.watermarkEnabled && state.watermarkText) {
      ctx.save();
      const fs = Math.round(12 * expScale);
      ctx.font = `600 ${fs}px Inter, sans-serif`;
      const text = state.watermarkText;
      const tw = ctx.measureText(text).width;
      const px = 12 * expScale;
      const bh = 26 * expScale;
      const bw = tw + px * 2;
      const bx = width - bw - 18 * expScale;
      const by = height - bh - 14 * expScale;

      ctx.fillStyle = 'rgba(9, 9, 11, 0.56)';
      roundRectPath(ctx, bx, by, bw, bh, bh / 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = Math.max(1, expScale);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx + px, by + bh / 2 + 0.5);
      ctx.restore();
    }

    return layout;
  }

  function canvasToNormalizedImage(canvasX, canvasY, layout, state) {
    if (!layout) return null;
    const { frameRect, bezel, contentRect } = layout;
    const cx = frameRect.x + frameRect.w / 2;
    const cy = frameRect.y + frameRect.h / 2;

    const dx = canvasX - cx;
    const dy = canvasY - cy;

    const rotRad = -((state.rotate || 0) * Math.PI) / 180;
    const rx = dx * Math.cos(rotRad) - dy * Math.sin(rotRad);
    const ry = dx * Math.sin(rotRad) + dy * Math.cos(rotRad);

    const D = Math.max(frameRect.w, frameRect.h) * 2.2;
    const tiltXRad = ((state.tiltX || 0) * Math.PI) / 180;
    const tiltYRad = ((state.tiltY || 0) * Math.PI) / 180;
    const cosX = Math.cos(tiltXRad);
    const sinX = Math.sin(tiltXRad);
    const cosY = Math.cos(tiltYRad);
    const sinY = Math.sin(tiltYRad);

    let rx1 = rx;
    let ry1 = ry;
    if (Math.abs(state.tiltX || 0) >= 0.2) {
      const v = (ry * D) / (cosX * D - ry * sinX);
      const sx = D / (D + v * sinX);
      rx1 = rx / sx;
      ry1 = v;
    }

    let uFrame = rx1;
    let vFrame = ry1;
    if (Math.abs(state.tiltY || 0) >= 0.2) {
      const uCard = (rx1 * D) / (cosY * D - rx1 * sinY);
      const sy = D / (D + uCard * sinY);
      uFrame = uCard;
      vFrame = ry1 / sy;
    }

    const fx = uFrame + frameRect.w / 2;
    const fy = vFrame + frameRect.h / 2;
    const lx = fx - bezel;
    const ly = fy - bezel;

    const u = (lx - contentRect.x) / contentRect.w;
    const v = (ly - contentRect.y) / contentRect.h;

    return {
      u: Math.max(0, Math.min(1, u)),
      v: Math.max(0, Math.min(1, v)),
      inside: u >= 0 && u <= 1 && v >= 0 && v <= 1
    };
  }

  window.StageShot.Renderer = {
    computeLayout,
    renderFrame,
    canvasToNormalizedImage,
    extractPaletteFromSource
  };
})();
