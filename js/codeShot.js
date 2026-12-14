(function () {
  window.StageShot = window.StageShot || {};

  const DEFAULT_CODE = `// 100% browser-local 3D screenshot & demo engine
export async function stageVisual(source: ImageBitmap, opts: StageOpts) {
  const palette = extractMeshPalette(source);
  const frame = applyPerspectiveWarp(source, {
    tiltX: -6,
    tiltY: 10,
    glassBezel: 14,
  });

  return await exportRetinaBlob(frame, {
    scale: opts.isPro ? 3 : 1,
    backdrop: palette,
  });
}`;

  const THEMES = {
    'tokyo-night': {
      name: 'Tokyo Night',
      bg: '#131520',
      gutter: '#475569',
      highlightBg: 'rgba(124, 92, 255, 0.16)',
      highlightBorder: '#7c5cff',
      plain: '#e2e8f0',
      keyword: '#c084fc',
      fn: '#38bdf8',
      string: '#34d399',
      number: '#fbbf24',
      comment: '#64748b',
      type: '#f472b6',
      operator: '#94a3b8'
    },
    synthwave: {
      name: 'Synthwave',
      bg: '#1a102b',
      gutter: '#7e639e',
      highlightBg: 'rgba(244, 63, 94, 0.18)',
      highlightBorder: '#f43f5e',
      plain: '#f8fafc',
      keyword: '#ff7edb',
      fn: '#36f9f6',
      string: '#fede5d',
      number: '#ff8b39',
      comment: '#8470a8',
      type: '#72f1b8',
      operator: '#c4b5fd'
    },
    'github-light': {
      name: 'GitHub Light',
      bg: '#f8fafc',
      gutter: '#94a3b8',
      highlightBg: 'rgba(59, 130, 246, 0.11)',
      highlightBorder: '#3b82f6',
      plain: '#0f172a',
      keyword: '#cf222e',
      fn: '#8250df',
      string: '#0a3069',
      number: '#0550ae',
      comment: '#6e7781',
      type: '#953800',
      operator: '#334155'
    }
  };

  const KEYWORDS = new Set([
    'async', 'await', 'export', 'import', 'from', 'default', 'function', 'const', 'let', 'var',
    'return', 'if', 'else', 'for', 'while', 'switch', 'case', 'break', 'continue', 'try', 'catch',
    'finally', 'throw', 'new', 'class', 'extends', 'implements', 'interface', 'type', 'enum',
    'true', 'false', 'null', 'undefined', 'def', 'fn', 'pub', 'struct', 'impl', 'match', 'use',
    'mod', 'mut', 'func', 'package', 'go', 'defer', 'select', 'SELECT', 'FROM', 'WHERE', 'INSERT',
    'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'JOIN', 'LEFT', 'RIGHT', 'ON', 'GROUP', 'BY',
    'ORDER', 'LIMIT', 'AS', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'CREATE', 'TABLE', 'in', 'of',
    'with', 'yield', 'lambda', 'pass', 'raise', 'None', 'True', 'False', 'self', 'this'
  ]);

  function detectLang(code) {
    const s = code || '';
    if (/^\s*</m.test(s) && /<\/[a-zA-Z]/.test(s)) return 'html';
    if (/\b(SELECT|INSERT|UPDATE|CREATE TABLE)\b/i.test(s)) return 'sql';
    if (/\b(def |import |from .+ import|elif |None\b|True\b)/.test(s)) return 'python';
    if (/\b(fn |let mut |impl |pub fn |::)/.test(s)) return 'rust';
    if (/\b(func |package main|:=)/.test(s)) return 'go';
    if (/:\s*[A-Z][a-zA-Z0-9_<>[\]]*|\binterface\s+\w+/.test(s)) return 'typescript';
    if (/[{};]/.test(s) && /:\s*[^;]+;/.test(s) && !/\b(const|let|function)\b/.test(s)) return 'css';
    return 'javascript';
  }

  function tokenizeLine(line, lang) {
    const tokens = [];
    let i = 0;
    const len = line.length;

    while (i < len) {
      const rest = line.slice(i);

      // Line comments
      if (
        ((lang === 'python' && rest.startsWith('#')) ||
         (lang === 'sql' && rest.startsWith('--')) ||
         (lang !== 'python' && lang !== 'sql' && rest.startsWith('//')))
      ) {
        tokens.push({ type: 'comment', text: rest });
        break;
      }

      // Block comment start/segment
      if (rest.startsWith('/*')) {
        const end = rest.indexOf('*/', 2);
        const seg = end === -1 ? rest : rest.slice(0, end + 2);
        tokens.push({ type: 'comment', text: seg });
        i += seg.length;
        continue;
      }

      // HTML tags
      if (lang === 'html' && line[i] === '<') {
        const m = rest.match(/^<\/?[a-zA-Z0-9-]+|\/?>/);
        if (m) {
          tokens.push({ type: 'keyword', text: m[0] });
          i += m[0].length;
          continue;
        }
      }

      // Strings
      if (line[i] === '"' || line[i] === "'" || line[i] === '`') {
        const q = line[i];
        let j = i + 1;
        while (j < len) {
          if (line[j] === '\\') {
            j += 2;
            continue;
          }
          if (line[j] === q) {
            j++;
            break;
          }
          j++;
        }
        tokens.push({ type: 'string', text: line.slice(i, j) });
        i = j;
        continue;
      }

      // Whitespace
      const ws = rest.match(/^\s+/);
      if (ws) {
        tokens.push({ type: 'plain', text: ws[0] });
        i += ws[0].length;
        continue;
      }

      // Numbers / CSS hex
      const num = rest.match(/^(0x[0-9a-fA-F]+|\d+(\.\d+)?(px|rem|em|%)?)/);
      if (num && (i === 0 || !/[a-zA-Z0-9_$]/.test(line[i - 1]))) {
        tokens.push({ type: 'number', text: num[0] });
        i += num[0].length;
        continue;
      }

      // Identifiers
      const id = rest.match(/^[a-zA-Z_$][a-zA-Z0-9_$-]*/);
      if (id) {
        const word = id[0];
        const after = line.slice(i + word.length);
        let type = 'plain';
        if (KEYWORDS.has(word)) {
          type = 'keyword';
        } else if (/^\s*\(/.test(after)) {
          type = 'fn';
        } else if (/^[A-Z][a-zA-Z0-9_]*$/.test(word)) {
          type = 'type';
        } else if (lang === 'css' && /^\s*:/.test(after)) {
          type = 'fn';
        }
        tokens.push({ type, text: word });
        i += word.length;
        continue;
      }

      // Operators / punctuation
      const op = rest.match(/^([=<>!+\-*/%&|^~?:.,;()[\]{}]+|.)/);
      tokens.push({ type: 'operator', text: op[0] });
      i += op[0].length;
    }

    return tokens;
  }

  function parseHighlightSpec(spec) {
    const set = new Set();
    if (!spec) return set;
    String(spec)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((part) => {
        const range = part.match(/^(\d+)\s*-\s*(\d+)$/);
        if (range) {
          const a = Math.min(Number(range[1]), Number(range[2]));
          const b = Math.max(Number(range[1]), Number(range[2]));
          for (let n = a; n <= b && n - a < 200; n++) set.add(n);
        } else if (/^\d+$/.test(part)) {
          set.add(Number(part));
        }
      });
    return set;
  }

  let scratchCanvas = null;

  function renderCodeCanvas(opts = {}) {
    if (!scratchCanvas) scratchCanvas = document.createElement('canvas');

    const code = (opts.code != null && String(opts.code).length > 0) ? String(opts.code) : DEFAULT_CODE;
    const theme = THEMES[opts.theme] || THEMES['tokyo-night'];
    const lang = (!opts.language || opts.language === 'auto') ? detectLang(code) : opts.language;
    const fontSize = Math.max(12, Math.min(24, Number(opts.fontSize) || 15));
    const showLineNumbers = opts.lineNumbers !== false;
    const highlighted = parseHighlightSpec(opts.highlightLines);

    const lines = code.replace(/\r\n/g, '\n').split('\n').slice(0, 80);
    const scale = 2; // Crisp 2x internal resolution
    const lineH = Math.round(fontSize * 1.65);
    const padX = 28;
    const padY = 24;
    const gutterW = showLineNumbers ? (String(lines.length).length * fontSize * 0.62 + 24) : 0;

    const mctx = scratchCanvas.getContext('2d');
    mctx.font = `500 ${fontSize}px "JetBrains Mono", monospace`;

    let maxLineW = 360;
    const tokenized = lines.map((l) => {
      const toks = tokenizeLine(l, lang);
      const w = mctx.measureText(l).width;
      if (w > maxLineW) maxLineW = w;
      return toks;
    });

    const logicalW = Math.min(1240, Math.max(540, Math.ceil(padX * 2 + gutterW + maxLineW + 18)));
    const logicalH = Math.max(220, Math.ceil(padY * 2 + lines.length * lineH));

    scratchCanvas.width = logicalW * scale;
    scratchCanvas.height = logicalH * scale;

    const ctx = scratchCanvas.getContext('2d');
    ctx.save();
    ctx.scale(scale, scale);

    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, logicalW, logicalH);

    ctx.font = `500 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.textBaseline = 'middle';

    tokenized.forEach((tokens, idx) => {
      const lineNo = idx + 1;
      const rowTop = padY + idx * lineH;
      const yMid = rowTop + lineH / 2;

      if (highlighted.has(lineNo)) {
        ctx.fillStyle = theme.highlightBg;
        ctx.fillRect(0, rowTop, logicalW, lineH);
        ctx.fillStyle = theme.highlightBorder;
        ctx.fillRect(0, rowTop, 3, lineH);
      }

      if (showLineNumbers) {
        ctx.fillStyle = theme.gutter;
        ctx.textAlign = 'right';
        ctx.fillText(String(lineNo), padX + gutterW - 18, yMid);
        ctx.textAlign = 'left';
      }

      let x = padX + gutterW;
      for (const tok of tokens) {
        ctx.fillStyle = theme[tok.type] || theme.plain;
        ctx.fillText(tok.text, x, yMid);
        x += ctx.measureText(tok.text).width;
      }
    });

    ctx.restore();
    return {
      canvas: scratchCanvas,
      width: logicalW,
      height: logicalH,
      language: lang
    };
  }

  window.StageShot.CodeShot = {
    DEFAULT_CODE,
    THEMES,
    renderCodeCanvas
  };
})();
