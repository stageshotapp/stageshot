(function () {
  window.StageShot = window.StageShot || {};

  function rrect(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function buildSaasDashboard() {
    const c = document.createElement('canvas');
    c.width = 1180;
    c.height = 740;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#0c0e14';
    ctx.fillRect(0, 0, c.width, c.height);

    // Sidebar
    ctx.fillStyle = '#10131c';
    ctx.fillRect(0, 0, 224, c.height);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(224, 0, 1, c.height);

    // Logo in sidebar
    const lg = ctx.createLinearGradient(26, 26, 54, 54);
    lg.addColorStop(0, '#7c5cff');
    lg.addColorStop(1, '#38bdf8');
    ctx.fillStyle = lg;
    rrect(ctx, 26, 26, 28, 28, 8);
    ctx.fill();

    ctx.fillStyle = '#f4f4f5';
    ctx.font = '700 15px Inter, sans-serif';
    ctx.fillText('PulseMetrics', 64, 45);

    const navItems = ['Overview', 'MRR & Churn', 'Customers', 'Funnels', 'Billing', 'API Keys'];
    navItems.forEach((label, idx) => {
      const y = 92 + idx * 42;
      if (idx === 0) {
        ctx.fillStyle = 'rgba(124, 92, 255, 0.18)';
        rrect(ctx, 18, y - 22, 188, 34, 8);
        ctx.fill();
        ctx.fillStyle = '#c4b5fd';
      } else {
        ctx.fillStyle = '#94a3b8';
      }
      ctx.font = '500 13px Inter, sans-serif';
      ctx.fillText(label, 34, y);
    });

    // Header
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 22px Inter, sans-serif';
    ctx.fillText('Revenue Overview', 262, 54);
    ctx.fillStyle = '#64748b';
    ctx.font = '400 13px Inter, sans-serif';
    ctx.fillText('Last 30 days • Real-time Stripe & Polar sync', 262, 76);

    // Pill button
    ctx.fillStyle = '#181c28';
    rrect(ctx, 976, 32, 168, 34, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 12px Inter, sans-serif';
    ctx.fillText('Export Q4 Report', 1006, 53);

    // KPI Cards
    const kpis = [
      { title: 'Monthly Recurring Revenue', val: '$14,820', delta: '+24.8%', color: '#10b981' },
      { title: 'Active Pro Customers', val: '1,284', delta: '+142 this wk', color: '#38bdf8' },
      { title: 'Net Revenue Retention', val: '112.4%', delta: 'Top 5% SaaS', color: '#a78bfa' }
    ];
    kpis.forEach((k, i) => {
      const x = 262 + i * 302;
      const y = 104;
      ctx.fillStyle = '#131722';
      rrect(ctx, x, y, 282, 114, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 12px Inter, sans-serif';
      ctx.fillText(k.title, x + 20, y + 32);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 28px Inter, sans-serif';
      ctx.fillText(k.val, x + 20, y + 72);

      ctx.fillStyle = k.color;
      ctx.font = '600 12px Inter, sans-serif';
      ctx.fillText(k.delta, x + 20, y + 96);
    });

    // Chart Panel
    ctx.fillStyle = '#131722';
    rrect(ctx, 262, 240, 886, 260, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 14px Inter, sans-serif';
    ctx.fillText('MRR Growth Trajectory', 284, 272);

    // Grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    for (let g = 0; g < 4; g++) {
      const gy = 308 + g * 44;
      ctx.beginPath();
      ctx.moveTo(284, gy);
      ctx.lineTo(1124, gy);
      ctx.stroke();
    }

    // Smooth Area Chart
    const pts = [
      [284, 448], [380, 434], [476, 412], [572, 420], [668, 382],
      [764, 362], [860, 344], [956, 318], [1052, 298], [1124, 282]
    ];
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const cx = (pts[i - 1][0] + pts[i][0]) / 2;
      ctx.bezierCurveTo(cx, pts[i - 1][1], cx, pts[i][1], pts[i][0], pts[i][1]);
    }
    ctx.strokeStyle = '#7c5cff';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.lineTo(1124, 476);
    ctx.lineTo(284, 476);
    ctx.closePath();
    const areaGrad = ctx.createLinearGradient(0, 280, 0, 476);
    areaGrad.addColorStop(0, 'rgba(124, 92, 255, 0.34)');
    areaGrad.addColorStop(1, 'rgba(124, 92, 255, 0.0)');
    ctx.fillStyle = areaGrad;
    ctx.fill();

    // Recent Checkouts Table
    ctx.fillStyle = '#131722';
    rrect(ctx, 262, 520, 886, 188, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 14px Inter, sans-serif';
    ctx.fillText('Recent Pro Upgrades', 284, 550);

    const rows = [
      ['linear-labs.io', 'Lifetime Pro License', '$19.00', 'Just now'],
      ['kestrel.design', 'Pro Monthly Plan', '$9.00', '4m ago'],
      ['acme-devtools.dev', 'Team Pack (5 seats)', '$45.00', '18m ago']
    ];
    rows.forEach((r, idx) => {
      const ry = 588 + idx * 42;
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(284, ry - 20, 842, 1);
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '500 13px Inter, sans-serif';
      ctx.fillText(r[0], 284, ry);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(r[1], 540, ry);
      ctx.fillStyle = '#34d399';
      ctx.font = '600 13px JetBrains Mono, monospace';
      ctx.fillText(r[2], 870, ry);
      ctx.fillStyle = '#64748b';
      ctx.font = '400 12px Inter, sans-serif';
      ctx.fillText(r[3], 1030, ry);
    });

    return { title: 'stageshot.app/analytics', canvas: c };
  }

  function buildCodeIde() {
    const c = document.createElement('canvas');
    c.width = 1120;
    c.height = 700;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#0d1017';
    ctx.fillRect(0, 0, c.width, c.height);

    ctx.fillStyle = '#121620';
    ctx.fillRect(0, 0, 210, c.height);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(210, 0, 1, c.height);

    ctx.fillStyle = '#64748b';
    ctx.font = '600 11px Inter, sans-serif';
    ctx.fillText('WORKSPACE', 22, 34);

    const files = ['src/renderer.ts', 'src/presets.ts', 'src/recorder.ts', 'src/license.ts', 'package.json'];
    files.forEach((f, i) => {
      const y = 66 + i * 32;
      if (i === 0) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        rrect(ctx, 12, y - 19, 186, 28, 6);
        ctx.fill();
        ctx.fillStyle = '#7dd3fc';
      } else {
        ctx.fillStyle = '#94a3b8';
      }
      ctx.font = '500 12.5px JetBrains Mono, monospace';
      ctx.fillText(f, 22, y);
    });

    const lines = [
      [{ t: 'export async function ', c: '#c084fc' }, { t: 'renderStageFrame', c: '#38bdf8' }, { t: '(source: ImageBitmap, opts: StageOpts) {', c: '#e2e8f0' }],
      [{ t: '  const ', c: '#c084fc' }, { t: 'layout ', c: '#e2e8f0' }, { t: '= computeRatio(source.width, source.height, opts.ratio);', c: '#94a3b8' }],
      [{ t: '  paintMeshBackdrop(ctx, layout, opts.theme, opts.grain);', c: '#e2e8f0' }],
      [{ t: '', c: '#e2e8f0' }],
      [{ t: '  // Apply GPU-sharp perspective & dynamic ambient shadow', c: '#64748b' }],
      [{ t: '  ctx.save();', c: '#e2e8f0' }],
      [{ t: '  ctx.shadowBlur = opts.shadow * 1.4;', c: '#fbbf24' }],
      [{ t: '  ctx.shadowColor = ', c: '#e2e8f0' }, { t: '"rgba(5, 6, 14, 0.62)"', c: '#34d399' }, { t: ';', c: '#e2e8f0' }],
      [{ t: '  drawFramedCard(ctx, source, opts.chrome, opts.radius);', c: '#38bdf8' }],
      [{ t: '  ctx.restore();', c: '#e2e8f0' }],
      [{ t: '', c: '#e2e8f0' }],
      [{ t: '  return ', c: '#c084fc' }, { t: 'await ', c: '#c084fc' }, { t: 'canvas.convertToBlob({ type: ', c: '#e2e8f0' }, { t: '"image/png"', c: '#34d399' }, { t: ' });', c: '#e2e8f0' }],
      [{ t: '}', c: '#e2e8f0' }]
    ];

    lines.forEach((tokens, idx) => {
      const y = 66 + idx * 31;
      ctx.fillStyle = '#475569';
      ctx.font = '400 13px JetBrains Mono, monospace';
      ctx.fillText(String(idx + 1).padStart(2, ' '), 238, y);

      let x = 282;
      tokens.forEach((tok) => {
        ctx.fillStyle = tok.c;
        ctx.fillText(tok.t, x, y);
        x += ctx.measureText(tok.t).width;
      });
    });

    // Terminal Panel
    ctx.fillStyle = '#090b10';
    ctx.fillRect(211, 500, 909, 200);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(211, 500, 909, 1);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 11px Inter, sans-serif';
    ctx.fillText('TERMINAL', 240, 528);

    ctx.font = '400 13px JetBrains Mono, monospace';
    ctx.fillStyle = '#34d399';
    ctx.fillText('✓ Built StageShot zero-dependency bundle in 14ms', 240, 566);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('→ Ready at http://localhost:4173 (0 external runtime deps)', 240, 594);
    ctx.fillStyle = '#a78bfa';
    ctx.fillText('★ 60fps WebM Demo Recorder & 3x Retina PNG active', 240, 622);

    return { title: 'src/renderer.ts — StageShot', canvas: c };
  }

  function buildMobileWallet() {
    const c = document.createElement('canvas');
    c.width = 440;
    c.height = 800;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#0a0b10';
    ctx.fillRect(0, 0, c.width, c.height);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 13px Inter, sans-serif';
    ctx.fillText('Total Balance', 32, 62);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 36px Inter, sans-serif';
    ctx.fillText('$48,920.40', 32, 106);

    const cardGrad = ctx.createLinearGradient(32, 140, 408, 340);
    cardGrad.addColorStop(0, '#7c5cff');
    cardGrad.addColorStop(0.55, '#6366f1');
    cardGrad.addColorStop(1, '#0ea5e9');
    ctx.fillStyle = cardGrad;
    rrect(ctx, 32, 140, 376, 200, 22);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 14px Inter, sans-serif';
    ctx.fillText('STAGESHOT TREASURY', 56, 178);
    ctx.font = '500 18px JetBrains Mono, monospace';
    ctx.fillText('••••  ••••  ••••  4092', 56, 276);
    ctx.font = '500 12px Inter, sans-serif';
    ctx.fillText('VALID THRU 12/29', 56, 312);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 15px Inter, sans-serif';
    ctx.fillText('Recent Payouts', 32, 392);

    const txs = [
      ['Polar.sh Payout', '+$342.00', '#10b981', 'Today'],
      ['LemonSqueezy Settlement', '+$618.00', '#10b981', 'Yesterday'],
      ['Cloudflare Pages', '$0.00', '#38bdf8', 'Free Tier'],
      ['Google AI Ultra', '-₺4,750', '#f43f5e', 'Covered!']
    ];
    txs.forEach((tx, idx) => {
      const y = 426 + idx * 74;
      ctx.fillStyle = '#131622';
      rrect(ctx, 32, y, 376, 60, 14);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 13.5px Inter, sans-serif';
      ctx.fillText(tx[0], 50, y + 26);
      ctx.fillStyle = '#64748b';
      ctx.font = '400 11.5px Inter, sans-serif';
      ctx.fillText(tx[3], 50, y + 45);
      ctx.fillStyle = tx[2];
      ctx.font = '600 13.5px JetBrains Mono, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(tx[1], 390, y + 35);
      ctx.textAlign = 'left';
    });

    return { title: 'Treasury Mobile App', canvas: c };
  }

  let cache = null;
  function getSamples() {
    if (!cache) {
      cache = [buildSaasDashboard(), buildCodeIde(), buildMobileWallet()];
    }
    return cache;
  }

  window.StageShot.Samples = { getSamples };
})();
