(function () {
  window.StageShot = window.StageShot || {};

  class AnnotationManager {
    constructor() {
      this.items = [];
      this.undoStack = [];
      this.redoStack = [];
      this.selectedId = null;
      this.nextId = 1;
      this.blurScratch = document.createElement('canvas');
    }

    snapshot() {
      this.undoStack.push(JSON.stringify(this.items));
      if (this.undoStack.length > 40) this.undoStack.shift();
      this.redoStack = [];
    }

    add(item, recordUndo = true) {
      if (recordUndo) this.snapshot();
      const created = Object.assign({ id: this.nextId++ }, item);
      if (created.type === 'badge' && !created.label) {
        const count = this.items.filter((i) => i.type === 'badge').length + 1;
        created.label = String(count);
      }
      this.items.push(created);
      this.selectedId = created.id;
      return created;
    }

    getSelected() {
      if (this.selectedId == null) return null;
      return this.items.find((i) => i.id === this.selectedId) || null;
    }

    setSelectedColor(color) {
      const sel = this.getSelected();
      if (!sel) return false;
      if (sel.color === color) return false;
      this.snapshot();
      sel.color = color;
      return true;
    }

    updateText(id, text) {
      const item = this.items.find((i) => i.id === id);
      if (!item || item.type !== 'text') return false;
      const trimmed = (text || '').trim();
      if (!trimmed || trimmed === item.text) return false;
      this.snapshot();
      item.text = trimmed;
      return true;
    }

    removeSelected() {
      if (this.selectedId == null) return false;
      const idx = this.items.findIndex((i) => i.id === this.selectedId);
      if (idx === -1) return false;
      this.snapshot();
      this.items.splice(idx, 1);
      this.selectedId = null;
      return true;
    }

    clear() {
      if (!this.items.length) return;
      this.snapshot();
      this.items = [];
      this.selectedId = null;
    }

    undo() {
      if (!this.undoStack.length) return false;
      this.redoStack.push(JSON.stringify(this.items));
      this.items = JSON.parse(this.undoStack.pop());
      this.selectedId = null;
      return true;
    }

    redo() {
      if (!this.redoStack.length) return false;
      this.undoStack.push(JSON.stringify(this.items));
      this.items = JSON.parse(this.redoStack.pop());
      this.selectedId = null;
      return true;
    }

    hitTest(u, v) {
      for (let i = this.items.length - 1; i >= 0; i--) {
        const a = this.items[i];
        if (a.type === 'badge') {
          if (Math.hypot(u - a.x, v - a.y) < 0.032) return a;
        } else if (a.type === 'text') {
          if (u >= a.x - 0.08 && u <= a.x + 0.14 && v >= a.y - 0.035 && v <= a.y + 0.035) return a;
        } else if (a.type === 'rect' || a.type === 'blur' || a.type === 'spotlight') {
          const minX = Math.min(a.x1, a.x2);
          const maxX = Math.max(a.x1, a.x2);
          const minY = Math.min(a.y1, a.y2);
          const maxY = Math.max(a.y1, a.y2);
          if (u >= minX - 0.015 && u <= maxX + 0.015 && v >= minY - 0.015 && v <= maxY + 0.015) return a;
        } else if (a.type === 'arrow') {
          const d = pointToSegmentDist(u, v, a.x1, a.y1, a.x2, a.y2);
          if (d < 0.025) return a;
        }
      }
      return null;
    }

    moveItem(item, du, dv) {
      if (!item) return;
      if (item.type === 'badge' || item.type === 'text') {
        item.x = clamp01(item.x + du);
        item.y = clamp01(item.y + dv);
      } else {
        item.x1 = clamp01(item.x1 + du);
        item.y1 = clamp01(item.y1 + dv);
        item.x2 = clamp01(item.x2 + du);
        item.y2 = clamp01(item.y2 + dv);
      }
    }

    drawAll(ctx, source, rect, draftItem, showSelection, sourceCrop = null) {
      const list = draftItem ? [...this.items, draftItem] : this.items;
      if (!list.length) return;

      // 1. Privacy blur pass
      for (const a of list) {
        if (a.type === 'blur') {
          this.drawBlur(ctx, source, rect, a, showSelection && a.id === this.selectedId, sourceCrop);
        }
      }

      // 2. Combined Spotlight dim overlay pass
      const spotlights = list.filter((a) => a.type === 'spotlight');
      if (spotlights.length) {
        this.drawSpotlights(ctx, rect, spotlights, showSelection);
      }

      // 3. Callout shapes & labels above spotlight
      for (const a of list) {
        const isSel = showSelection && a.id === this.selectedId;
        if (a.type === 'rect') {
          this.drawRect(ctx, rect, a, isSel);
        } else if (a.type === 'arrow') {
          this.drawArrow(ctx, rect, a, isSel);
        } else if (a.type === 'badge') {
          this.drawBadge(ctx, rect, a, isSel);
        } else if (a.type === 'text') {
          this.drawText(ctx, rect, a, isSel);
        }
      }
    }

    drawSpotlights(ctx, rect, spotlights, showSelection) {
      const valid = spotlights
        .map((a) => ({
          item: a,
          x: rect.x + Math.min(a.x1, a.x2) * rect.w,
          y: rect.y + Math.min(a.y1, a.y2) * rect.h,
          w: Math.abs(a.x2 - a.x1) * rect.w,
          h: Math.abs(a.y2 - a.y1) * rect.h
        }))
        .filter((s) => s.w >= 4 && s.h >= 4);

      if (!valid.length) return;

      ctx.save();
      ctx.beginPath();
      ctx.rect(rect.x, rect.y, rect.w, rect.h);
      for (const s of valid) {
        const rad = Math.min(12, s.w / 4, s.h / 4);
        addRoundSubpath(ctx, s.x, s.y, s.w, s.h, rad);
      }
      ctx.clip('evenodd');
      ctx.fillStyle = 'rgba(5, 7, 15, 0.58)';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.restore();

      const borderW = Math.max(2, rect.w * 0.0024);
      for (const s of valid) {
        const isSel = showSelection && s.item.id === this.selectedId;
        const rad = Math.min(12, s.w / 4, s.h / 4);
        ctx.save();
        ctx.shadowColor = hexToRgba(s.item.color || '#ffffff', 0.45);
        ctx.shadowBlur = Math.max(10, rect.w * 0.012);
        ctx.strokeStyle = s.item.color || '#ffffff';
        ctx.lineWidth = borderW;
        roundPath(ctx, s.x, s.y, s.w, s.h, rad);
        ctx.stroke();

        if (isSel) {
          ctx.shadowBlur = 0;
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(1.5, rect.w * 0.0018);
          ctx.strokeRect(s.x - 4, s.y - 4, s.w + 8, s.h + 8);
        }
        ctx.restore();
      }
    }

    drawBlur(ctx, source, rect, a, isSel, sourceCrop = null) {
      const x1 = rect.x + Math.min(a.x1, a.x2) * rect.w;
      const y1 = rect.y + Math.min(a.y1, a.y2) * rect.h;
      const w = Math.abs(a.x2 - a.x1) * rect.w;
      const h = Math.abs(a.y2 - a.y1) * rect.h;
      if (w < 4 || h < 4) return;

      const srcW = source.videoWidth || source.width;
      const srcH = source.videoHeight || source.height;
      const baseSx = sourceCrop ? sourceCrop.sx : 0;
      const baseSy = sourceCrop ? sourceCrop.sy : 0;
      const baseSw = sourceCrop ? sourceCrop.sw : srcW;
      const baseSh = sourceCrop ? sourceCrop.sh : srcH;

      const sx = baseSx + Math.min(a.x1, a.x2) * baseSw;
      const sy = baseSy + Math.min(a.y1, a.y2) * baseSh;
      const sw = Math.max(1, Math.abs(a.x2 - a.x1) * baseSw);
      const sh = Math.max(1, Math.abs(a.y2 - a.y1) * baseSh);

      // Scale-normalized pixel block size so 1x/2x/3x exports match identically
      const blockSize = Math.max(6, Math.round(rect.w * 0.011));
      const pxW = Math.max(2, Math.round(w / blockSize));
      const pxH = Math.max(2, Math.round(h / blockSize));
      this.blurScratch.width = pxW;
      this.blurScratch.height = pxH;
      const bctx = this.blurScratch.getContext('2d');
      bctx.imageSmoothingEnabled = true;
      bctx.drawImage(source, sx, sy, sw, sh, 0, 0, pxW, pxH);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.blurScratch, 0, 0, pxW, pxH, x1, y1, w, h);
      ctx.strokeStyle = isSel ? '#ffffff' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = isSel ? Math.max(2, rect.w * 0.002) : Math.max(1, rect.w * 0.0012);
      ctx.strokeRect(x1, y1, w, h);
      ctx.restore();
    }

    drawRect(ctx, rect, a, isSel) {
      const x = rect.x + Math.min(a.x1, a.x2) * rect.w;
      const y = rect.y + Math.min(a.y1, a.y2) * rect.h;
      const w = Math.abs(a.x2 - a.x1) * rect.w;
      const h = Math.abs(a.y2 - a.y1) * rect.h;
      if (w < 3 || h < 3) return;

      const lw = Math.max(2.5, rect.w * 0.0032);
      ctx.save();
      ctx.strokeStyle = a.color;
      ctx.lineWidth = lw;
      ctx.fillStyle = hexToRgba(a.color, 0.1);
      roundPath(ctx, x, y, w, h, Math.min(10, w / 4, h / 4));
      ctx.fill();
      ctx.stroke();

      if (isSel) {
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.5, rect.w * 0.0018);
        ctx.strokeRect(x - 4, y - 4, w + 8, h + 8);
      }
      ctx.restore();
    }

    drawArrow(ctx, rect, a, isSel) {
      const x1 = rect.x + a.x1 * rect.w;
      const y1 = rect.y + a.y1 * rect.h;
      const x2 = rect.x + a.x2 * rect.w;
      const y2 = rect.y + a.y2 * rect.h;
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 6) return;

      const lw = Math.max(3, rect.w * 0.004);
      const headLen = Math.max(13, lw * 3.8);
      const angle = Math.atan2(y2 - y1, x2 - x1);

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = Math.max(6, rect.w * 0.008);
      ctx.strokeStyle = a.color;
      ctx.fillStyle = a.color;
      ctx.lineWidth = lw;

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2 - Math.cos(angle) * (headLen * 0.6), y2 - Math.sin(angle) * (headLen * 0.6));
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fill();

      if (isSel) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        const dotR = Math.max(4, rect.w * 0.0045);
        ctx.beginPath();
        ctx.arc(x1, y1, dotR, 0, Math.PI * 2);
        ctx.arc(x2, y2, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawBadge(ctx, rect, a, isSel) {
      const cx = rect.x + a.x * rect.w;
      const cy = rect.y + a.y * rect.h;
      const r = Math.max(14, rect.w * 0.015);

      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = Math.max(8, rect.w * 0.009);
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(2, rect.w * 0.0024);
      ctx.strokeStyle = isSel ? '#ffffff' : 'rgba(255,255,255,0.85)';
      ctx.stroke();

      ctx.fillStyle = isLightColor(a.color) ? '#09090b' : '#ffffff';
      ctx.font = `700 ${Math.round(r * 1.05)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(a.label || '1', cx, cy + 0.5);
      ctx.restore();
    }

    drawText(ctx, rect, a, isSel) {
      const x = rect.x + a.x * rect.w;
      const y = rect.y + a.y * rect.h;
      const fontSize = Math.max(13, Math.round(rect.w * 0.014));

      ctx.save();
      ctx.font = `600 ${fontSize}px Inter, sans-serif`;
      const text = a.text || 'Callout';
      const tw = ctx.measureText(text).width;
      const padX = Math.round(fontSize * 0.75);
      const padY = Math.round(fontSize * 0.45);
      const bw = tw + padX * 2;
      const bh = fontSize + padY * 2;

      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = Math.max(10, rect.w * 0.011);
      ctx.fillStyle = a.color;
      roundPath(ctx, x - padX, y - bh / 2, bw, bh, bh / 2);
      ctx.fill();

      if (isSel) {
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(2, rect.w * 0.002);
        ctx.stroke();
      }

      ctx.shadowBlur = 0;
      ctx.fillStyle = isLightColor(a.color) ? '#09090b' : '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y + 0.5);
      ctx.restore();
    }
  }

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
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

  function roundPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    addRoundSubpath(ctx, x, y, w, h, r);
  }

  function hexToRgba(hex, alpha) {
    const h = hex.replace('#', '');
    const r = parseInt(h.substring(0, 2), 16) || 255;
    const g = parseInt(h.substring(2, 4), 16) || 255;
    const b = parseInt(h.substring(4, 6), 16) || 255;
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function isLightColor(hex) {
    const h = hex.replace('#', '');
    const r = parseInt(h.substring(0, 2), 16) || 0;
    const g = parseInt(h.substring(2, 4), 16) || 0;
    const b = parseInt(h.substring(4, 6), 16) || 0;
    return (r * 299 + g * 587 + b * 114) / 1000 > 180;
  }

  function pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  window.StageShot.Annotations = AnnotationManager;
})();
