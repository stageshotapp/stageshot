(function () {
  window.StageShot = window.StageShot || {};

  const BACKGROUNDS = [
    {
      id: 'aurora-mesh',
      name: 'Aurora Mesh',
      type: 'mesh',
      base: ['#101223', '#1c1138'],
      angle: 135,
      glows: [
        { x: 0.18, y: 0.2, r: 0.65, color: 'rgba(124, 92, 255, 0.72)' },
        { x: 0.85, y: 0.22, r: 0.58, color: 'rgba(56, 189, 248, 0.58)' },
        { x: 0.62, y: 0.88, r: 0.6, color: 'rgba(236, 72, 153, 0.44)' }
      ]
    },
    {
      id: 'sunset-silk',
      name: 'Sunset Silk',
      type: 'mesh',
      base: ['#1f1024', '#381629'],
      angle: 135,
      glows: [
        { x: 0.2, y: 0.18, r: 0.68, color: 'rgba(249, 115, 22, 0.72)' },
        { x: 0.8, y: 0.35, r: 0.62, color: 'rgba(244, 63, 94, 0.65)' },
        { x: 0.45, y: 0.88, r: 0.55, color: 'rgba(168, 85, 247, 0.52)' }
      ]
    },
    {
      id: 'hyper-cyan',
      name: 'Hyper Cyan',
      type: 'mesh',
      base: ['#071928', '#0c2d48'],
      angle: 140,
      glows: [
        { x: 0.18, y: 0.22, r: 0.65, color: 'rgba(6, 182, 212, 0.75)' },
        { x: 0.82, y: 0.75, r: 0.65, color: 'rgba(59, 130, 246, 0.68)' },
        { x: 0.52, y: 0.14, r: 0.45, color: 'rgba(16, 185, 129, 0.42)' }
      ]
    },
    {
      id: 'emerald-velvet',
      name: 'Emerald Velvet',
      type: 'mesh',
      base: ['#071c18', '#0d2b24'],
      angle: 135,
      glows: [
        { x: 0.22, y: 0.22, r: 0.62, color: 'rgba(16, 185, 129, 0.68)' },
        { x: 0.82, y: 0.78, r: 0.64, color: 'rgba(20, 184, 166, 0.55)' },
        { x: 0.75, y: 0.18, r: 0.46, color: 'rgba(132, 204, 22, 0.32)' }
      ]
    },
    {
      id: 'obsidian-studio',
      name: 'Obsidian Studio',
      type: 'mesh',
      base: ['#09090b', '#18181b'],
      angle: 150,
      glows: [
        { x: 0.28, y: 0.15, r: 0.6, color: 'rgba(113, 113, 122, 0.28)' },
        { x: 0.78, y: 0.82, r: 0.55, color: 'rgba(82, 82, 91, 0.24)' }
      ]
    },
    {
      id: 'keynote-pearl',
      name: 'Keynote Pearl',
      type: 'mesh',
      base: ['#e4e8f0', '#f5f7fb'],
      angle: 135,
      glows: [
        { x: 0.2, y: 0.2, r: 0.62, color: 'rgba(191, 219, 254, 0.82)' },
        { x: 0.85, y: 0.8, r: 0.62, color: 'rgba(221, 214, 254, 0.78)' }
      ]
    },
    {
      id: 'peach-sorbet',
      name: 'Peach Sorbet',
      type: 'mesh',
      base: ['#ffedd5', '#fecdd3'],
      angle: 130,
      glows: [
        { x: 0.22, y: 0.24, r: 0.6, color: 'rgba(253, 186, 116, 0.85)' },
        { x: 0.8, y: 0.75, r: 0.6, color: 'rgba(251, 113, 133, 0.52)' }
      ]
    },
    {
      id: 'cobalt-flare',
      name: 'Cobalt Flare',
      type: 'mesh',
      base: ['#0f172a', '#1e1b4b'],
      angle: 135,
      glows: [
        { x: 0.2, y: 0.25, r: 0.65, color: 'rgba(79, 70, 229, 0.78)' },
        { x: 0.84, y: 0.72, r: 0.6, color: 'rgba(37, 99, 235, 0.66)' }
      ]
    },
    {
      id: 'magenta-noir',
      name: 'Magenta Noir',
      type: 'mesh',
      base: ['#17091c', '#2b0b2d'],
      angle: 135,
      glows: [
        { x: 0.25, y: 0.2, r: 0.62, color: 'rgba(217, 70, 239, 0.64)' },
        { x: 0.8, y: 0.8, r: 0.62, color: 'rgba(244, 63, 94, 0.56)' }
      ]
    },
    {
      id: 'mint-cloud',
      name: 'Mint Cloud',
      type: 'mesh',
      base: ['#dcfce7', '#e0f2fe'],
      angle: 135,
      glows: [
        { x: 0.2, y: 0.25, r: 0.6, color: 'rgba(110, 231, 183, 0.68)' },
        { x: 0.82, y: 0.76, r: 0.6, color: 'rgba(125, 211, 252, 0.72)' }
      ]
    },
    {
      id: 'amber-ember',
      name: 'Amber Ember',
      type: 'mesh',
      base: ['#1c1108', '#2f1607'],
      angle: 140,
      glows: [
        { x: 0.22, y: 0.25, r: 0.65, color: 'rgba(245, 158, 11, 0.66)' },
        { x: 0.8, y: 0.78, r: 0.6, color: 'rgba(239, 68, 68, 0.55)' }
      ]
    },
    {
      id: 'transparent',
      name: 'Transparent',
      type: 'transparent',
      base: ['transparent', 'transparent'],
      angle: 135,
      glows: []
    }
  ];

  const ASPECT_RATIOS = {
    auto: { label: 'Auto', width: null, height: null },
    '16:9': { label: '16:9', width: 1600, height: 900 },
    '4:3': { label: '4:3', width: 1440, height: 1080 },
    '1:1': { label: '1:1', width: 1200, height: 1200 },
    '9:16': { label: '9:16', width: 900, height: 1600 },
    og: { label: 'OG 1200×630', width: 1200, height: 630 }
  };

  const STYLE_PRESETS = [
    {
      id: 'product-hunt',
      name: 'Product Hunt Launch',
      desc: '16:9 • Aurora Mesh • Hero Tilt',
      swatch: 'linear-gradient(135deg, #7c5cff, #38bdf8)',
      patch: {
        bgId: 'aurora-mesh',
        chrome: 'macos-dark',
        aspectRatio: '16:9',
        padding: 88,
        radius: 16,
        shadow: 75,
        tiltX: -6,
        tiltY: 10,
        rotate: -1,
        noise: 10
      }
    },
    {
      id: 'dev-changelog',
      name: 'Dev Changelog',
      desc: 'Auto • Obsidian • Crisp Flat',
      swatch: 'linear-gradient(135deg, #18181b, #3f3f46)',
      patch: {
        bgId: 'obsidian-studio',
        chrome: 'browser-dark',
        aspectRatio: 'auto',
        padding: 72,
        radius: 14,
        shadow: 65,
        tiltX: 0,
        tiltY: 0,
        rotate: 0,
        noise: 8
      }
    },
    {
      id: 'keynote-light',
      name: 'Keynote Light',
      desc: '4:3 • Pearl • Soft Elevation',
      swatch: 'linear-gradient(135deg, #dbeafe, #ede9fe)',
      patch: {
        bgId: 'keynote-pearl',
        chrome: 'macos-light',
        aspectRatio: '4:3',
        padding: 96,
        radius: 18,
        shadow: 50,
        tiltX: 0,
        tiltY: 0,
        rotate: 0,
        noise: 4
      }
    },
    {
      id: 'neon-social',
      name: 'Neon Social Card',
      desc: '1:1 • Sunset Silk • Dynamic Float',
      swatch: 'linear-gradient(135deg, #f97316, #f43f5e)',
      patch: {
        bgId: 'sunset-silk',
        chrome: 'glass',
        aspectRatio: '1:1',
        padding: 84,
        radius: 20,
        shadow: 82,
        tiltX: 8,
        tiltY: -9,
        rotate: 1,
        noise: 12,
        outerBezel: 0,
        captionEnabled: false
      }
    },
    {
      id: 'launch-banner',
      name: 'Launch Hero Banner',
      desc: '16:9 • Headline • Glass Bezel',
      swatch: 'linear-gradient(135deg, #6366f1, #ec4899)',
      patch: {
        bgId: 'aurora-mesh',
        chrome: 'macos-dark',
        aspectRatio: '16:9',
        padding: 74,
        radius: 14,
        outerBezel: 14,
        shadow: 78,
        tiltX: -6,
        tiltY: 10,
        rotate: -1,
        noise: 10,
        captionEnabled: true,
        captionPosition: 'top',
        captionAlign: 'center'
      }
    },
    {
      id: 'iphone-showcase',
      name: 'iPhone Story Showcase',
      desc: '9:16 • Hyper Cyan • Mobile Mockup',
      swatch: 'linear-gradient(135deg, #06b6d4, #3b82f6)',
      patch: {
        bgId: 'hyper-cyan',
        chrome: 'iphone',
        aspectRatio: '9:16',
        padding: 72,
        radius: 36,
        outerBezel: 0,
        shadow: 80,
        tiltX: 6,
        tiltY: -10,
        rotate: 1,
        noise: 8,
        captionEnabled: false
      }
    },
    {
      id: 'code-card',
      name: 'Code Spotlight',
      desc: '16:9 • Cobalt • Glass Bezel • Tilt',
      swatch: 'linear-gradient(135deg, #4f46e5, #2563eb)',
      patch: {
        bgId: 'cobalt-flare',
        chrome: 'macos-dark',
        aspectRatio: '16:9',
        padding: 78,
        radius: 16,
        outerBezel: 12,
        shadow: 78,
        tiltX: -6,
        tiltY: 10,
        rotate: -1,
        noise: 10,
        captionEnabled: false
      }
    },
    {
      id: 'macbook-hero',
      name: 'MacBook Pro Hero',
      desc: '16:9 • Aurora • MacBook • Caption',
      swatch: 'linear-gradient(135deg, #7c5cff, #38bdf8)',
      patch: {
        bgId: 'aurora-mesh',
        chrome: 'macbook',
        aspectRatio: '16:9',
        padding: 68,
        radius: 16,
        outerBezel: 0,
        shadow: 80,
        tiltX: 0,
        tiltY: 0,
        rotate: 0,
        noise: 10,
        captionEnabled: true,
        captionPosition: 'top',
        captionAlign: 'center'
      }
    }
  ];

  const MONETIZATION = {
    organizationId: '7824be4a-aaa0-4445-87ac-124b4714c127',
    monthlyCheckoutUrl: 'https://buy.polar.sh/polar_cl_hgTZSRdnmPoGiMxhpeaua9dkQSHk7bjYBdZ7Q1vjO0A',
    yearlyCheckoutUrl: 'https://buy.polar.sh/polar_cl_kRt6ln75vZMvWTDPAZ3mjrci2JHQ6jXUmlPGO2sfAcj',
    licenseValidateEndpoint: 'https://api.polar.sh/v1/customer-portal/license-keys/validate',
    launchPromoCode: 'LAUNCH25',
    freeSavedPresetLimit: 2
  };

  const DEFAULT_STATE = {
    mode: 'image',
    bgId: 'aurora-mesh',
    customBgC1: '#7c5cff',
    customBgC2: '#0ea5e9',
    bgAngle: 135,
    autoPalette: null,
    noise: 10,
    chrome: 'macos-dark',
    windowTitle: 'stageshot.app/analytics',
    radius: 16,
    outerBezel: 0,
    inset: 0,
    insetColor: '#0f1117',
    shadow: 65,
    aspectRatio: 'auto',
    padding: 84,
    scale: 100,
    tiltX: 0,
    tiltY: 0,
    rotate: 0,
    captionEnabled: false,
    captionPosition: 'top',
    captionTitle: 'Ship launch visuals in seconds',
    captionSubtitle: '100% browser-local • Zero signup • 3x Retina',
    captionAlign: 'center',
    captionTheme: 'auto',
    zoomLevel: 1.85,
    micEnabled: false,
    webcamEnabled: false,
    codeText: '',
    codeTheme: 'tokyo-night',
    codeLang: 'auto',
    codeFontSize: 15,
    codeLineNumbers: true,
    codeHighlightLines: '4-8',
    watermarkEnabled: true,
    watermarkText: 'Made with StageShot • app.stageshot.workers.dev',
    exportFormat: 'png',
    exportScale: 1
  };

  const STYLE_KEYS = [
    'bgId',
    'customBgC1',
    'customBgC2',
    'bgAngle',
    'noise',
    'chrome',
    'radius',
    'outerBezel',
    'inset',
    'insetColor',
    'shadow',
    'aspectRatio',
    'padding',
    'scale',
    'tiltX',
    'tiltY',
    'rotate',
    'captionEnabled',
    'captionPosition',
    'captionTitle',
    'captionSubtitle',
    'captionAlign',
    'captionTheme',
    'codeTheme',
    'codeLang',
    'codeFontSize',
    'codeLineNumbers',
    'codeHighlightLines',
    'exportFormat',
    'exportScale'
  ];

  const PRO_LICENSE_STORAGE = 'stageshot_pro_license_v2';
  const REVALIDATE_INTERVAL_MS = 24 * 60 * 60 * 1000;

  function readStoredLicense() {
    try {
      const raw = localStorage.getItem(PRO_LICENSE_STORAGE);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function isLicenseRecordActive(rec) {
    if (!rec || rec.status !== 'granted') return false;
    if (rec.expiresAt && new Date(rec.expiresAt).getTime() <= Date.now()) return false;
    return true;
  }

  const License = {
    isPro() {
      return isLicenseRecordActive(readStoredLicense());
    },
    async validateKey(rawKey) {
      const trimmed = (rawKey || '').trim();
      if (!trimmed) {
        return { ok: false, message: 'Enter your Polar license key to unlock Pro.' };
      }

      try {
        const res = await fetch(MONETIZATION.licenseValidateEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            key: trimmed,
            organization_id: MONETIZATION.organizationId
          })
        });

        let data = null;
        try {
          data = await res.json();
        } catch {
          data = null;
        }

        const active = Boolean(
          res.ok &&
          data &&
          data.status === 'granted' &&
          (!data.expires_at || new Date(data.expires_at).getTime() > Date.now())
        );

        if (active) {
          localStorage.setItem(
            PRO_LICENSE_STORAGE,
            JSON.stringify({
              key: trimmed,
              status: data.status,
              expiresAt: data.expires_at || null,
              validatedAt: Date.now()
            })
          );
          return { ok: true, message: 'StageShot Pro unlocked! Thank you for supporting StageShot.' };
        }

        return { ok: false, message: 'Invalid or expired license key. Check your Polar receipt email.' };
      } catch {
        return { ok: false, message: 'Unable to reach Polar license server. Please check your connection.' };
      }
    },
    async revalidateIfStale() {
      const rec = readStoredLicense();
      if (!rec || !rec.key) return false;
      if (Date.now() - (rec.validatedAt || 0) <= REVALIDATE_INTERVAL_MS) return false;

      try {
        const res = await fetch(MONETIZATION.licenseValidateEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            key: rec.key,
            organization_id: MONETIZATION.organizationId
          })
        });

        if (res.status === 404 || res.status === 422) {
          this.clearKey();
          return true;
        }
        if (!res.ok) return false;

        const data = await res.json();
        const stillValid = Boolean(
          data &&
          data.status === 'granted' &&
          (!data.expires_at || new Date(data.expires_at).getTime() > Date.now())
        );

        if (!stillValid) {
          this.clearKey();
          return true;
        }

        localStorage.setItem(
          PRO_LICENSE_STORAGE,
          JSON.stringify({
            key: rec.key,
            status: data.status,
            expiresAt: data.expires_at || null,
            validatedAt: Date.now()
          })
        );
        return false;
      } catch {
        // Keep offline grace on transient network failure
        return false;
      }
    },
    clearKey() {
      localStorage.removeItem(PRO_LICENSE_STORAGE);
    }
  };

  window.StageShot.Presets = {
    BACKGROUNDS,
    ASPECT_RATIOS,
    STYLE_PRESETS,
    MONETIZATION,
    DEFAULT_STATE,
    STYLE_KEYS,
    License
  };
})();
