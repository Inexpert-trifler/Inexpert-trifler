import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT, 'README.md');

const FONT_400_PATH = path.join(
  ROOT,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'
);
const FONT_700_PATH = path.join(
  ROOT,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'
);

// ---------------------------------------------------------------------------
// Custom simple line icons (used when simple-icons does not ship an icon)
// ---------------------------------------------------------------------------
const CUSTOM_ICONS = {
  linkedin: {
    type: 'stroke',
    body: '<rect x="3" y="3" width="18" height="18" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.9"/><line x1="8" y1="10.2" x2="8" y2="16.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="8" cy="7.2" r="1.15" fill="currentColor"/><path d="M12 16.5v-3.4a2.3 2.3 0 0 1 4.6 0v3.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><line x1="12" y1="10.2" x2="12" y2="16.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  },
  email: {
    type: 'stroke',
    body: '<rect x="2.5" y="4.5" width="19" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M3.5 6.5L12 13l8.5-6.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  fallback: {
    type: 'stroke',
    body: '<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M9 12l2 2 4-4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  },
};

const ICON_MAP = new Map();
for (const [key, icon] of Object.entries(simpleIcons)) {
  if (key.startsWith('si') && icon && typeof icon === 'object' && icon.slug && icon.path) {
    ICON_MAP.set(icon.slug.toLowerCase(), icon);
  }
}

function getIconMarkup(slug, size, color) {
  const normalized = (slug || '').toLowerCase().trim();
  const si = ICON_MAP.get(normalized);
  if (si) {
    return `<svg x="0" y="0" width="${size}" height="${size}" viewBox="0 0 24 24"><path fill="${color}" d="${si.path}"/></svg>`;
  }
  const custom = CUSTOM_ICONS[normalized] || CUSTOM_ICONS.fallback;
  const body = custom.body.replaceAll('currentColor', color);
  return `<svg x="0" y="0" width="${size}" height="${size}" viewBox="0 0 24 24">${body}</svg>`;
}

// ---------------------------------------------------------------------------
// 5x7 Pixel Font (uppercase A-Z, 0-9, punctuation)
// ---------------------------------------------------------------------------
const PIXEL_FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  '_': ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

// ---------------------------------------------------------------------------
// Helpers: escaping, hashing, seeded PRNG, dates, wrapping
// ---------------------------------------------------------------------------
function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function unescXml(value) {
  return String(value)
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'");
}

function shortHash(text) {
  return crypto.createHash('sha1').update(String(text)).digest('hex').slice(0, 7);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function fmtDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso + (iso.length === 10 ? 'T00:00:00Z' : ''));
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function fmtDateYear(iso) {
  if (!iso) return '—';
  const d = new Date(iso + (iso.length === 10 ? 'T00:00:00Z' : ''));
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function wrapText(text, maxChars, maxLines = 2) {
  const words = String(text || '').trim().split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length <= maxChars) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (line && lines.length < maxLines) {
    // append remaining words to last line if truncated
    const usedWords = lines.join(' ').split(/\s+/).filter(Boolean).length;
    const rest = words.slice(usedWords).join(' ');
    if (rest.length > maxChars) {
      lines.push(rest.slice(0, maxChars - 1).trimEnd() + '…');
    } else {
      lines.push(rest);
    }
  }
  return lines;
}

// Largest-remainder rounding so percentages sum to exactly 100
function allocate100Squares(languages) {
  const top = languages.slice(0, 6);
  const restBytes = languages.slice(6).reduce((s, l) => s + (l.bytes || 0), 0);
  const entries = top.map((l) => ({ name: l.name, bytes: l.bytes || 0 }));
  if (restBytes > 0) entries.push({ name: 'Other', bytes: restBytes });

  const total = entries.reduce((s, e) => s + e.bytes, 0) || 1;
  const raw = entries.map((e, i) => {
    const exact = (e.bytes / total) * 100;
    const floor = Math.floor(exact);
    return { i, name: e.name, bytes: e.bytes, exact, floor, rem: exact - floor };
  });

  let remaining = 100 - raw.reduce((s, r) => s + r.floor, 0);
  const order = [...raw].sort((a, b) => b.rem - a.rem);
  for (let k = 0; k < remaining; k++) {
    order[k % order.length].floor += 1;
  }

  return raw
    .map((r) => ({ name: r.name, count: r.floor, pct: Number(r.exact.toFixed(1)) }))
    .filter((r) => r.count > 0);
}

// Deterministic sample data (ONLY used when profile/data/github.json is missing)
function buildSampleData() {
  const rng = mulberry32(20261229);
  const weeks = [];
  const endDate = new Date('2026-12-27T00:00:00Z');
  const startDate = new Date(endDate);
  startDate.setUTCDate(startDate.getUTCDate() - (53 * 7 - 1));

  // Force a clear 14-day longest streak ending 2026-10-18 and a 4-day current streak ending 2026-12-27
  const longestStart = new Date('2026-10-05T00:00:00Z');
  const longestEnd = new Date('2026-10-18T00:00:00Z');
  const currentStart = new Date('2026-12-24T00:00:00Z');

  let totalContributions = 0;
  for (let w = 0; w < 53; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      const cur = new Date(startDate);
      cur.setUTCDate(startDate.getUTCDate() + w * 7 + d);
      const iso = cur.toISOString().slice(0, 10);

      let count = 0;
      if (cur >= longestStart && cur <= longestEnd) {
        count = 2 + Math.floor(rng() * 7);
      } else if (cur >= currentStart && cur <= endDate) {
        count = 2 + Math.floor(rng() * 5);
      } else if (cur.getUTCDate() === 19 && cur.getUTCMonth() === 9) {
        count = 0;
      } else {
        const r = rng();
        if (r > 0.48) count = 1 + Math.floor(rng() * 2);
        if (r > 0.72) count = 3 + Math.floor(rng() * 4);
        if (r > 0.90) count = 7 + Math.floor(rng() * 6);
      }

      const level = count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : count <= 7 ? 3 : 4;
      totalContributions += count;
      week.push({ date: iso, count, level });
    }
    weeks.push(week);
  }

  return {
    isSampleData: true,
    stats: {
      commits: 412,
      prs: 28,
      issues: 19,
      stars: 14,
      repos: 24,
      followers: 10,
    },
    languages: [
      { name: 'TypeScript', bytes: 420000 },
      { name: 'JavaScript', bytes: 260000 },
      { name: 'Python', bytes: 150000 },
      { name: 'Go', bytes: 80000 },
      { name: 'HTML', bytes: 50000 },
      { name: 'CSS', bytes: 40000 },
    ],
    calendar: {
      totalContributions,
      weeks,
    },
    streaks: {
      totalContributions,
      rangeStart: startDate.toISOString().slice(0, 10),
      rangeEnd: endDate.toISOString().slice(0, 10),
      current: { count: 4, start: '2026-12-24', end: '2026-12-27' },
      longest: { count: 14, start: '2026-10-05', end: '2026-10-18' },
    },
  };
}

// ---------------------------------------------------------------------------
// Font Subsetting with cache
// ---------------------------------------------------------------------------
let font400Buf;
let font700Buf;
const subsetCache = new Map();

async function getSubsetFontBase64(weight, chars) {
  const unique = [...new Set([...chars, ' '])].sort().join('');
  const key = `${weight}:${unique}`;
  if (subsetCache.has(key)) return subsetCache.get(key);

  const srcBuf = weight >= 600 ? font700Buf : font400Buf;
  const subset = await subsetFont(srcBuf, unique, { targetFormat: 'woff2' });
  const b64 = Buffer.from(subset).toString('base64');
  subsetCache.set(key, b64);
  return b64;
}

function extractCharsByWeight(svgBody) {
  const weights = { 400: new Set(), 700: new Set() };
  // Parse <text ...>...</text> elements, handling nested <tspan> tags
  const textBlocks = svgBody.match(/<text\b[^>]*>[\s\S]*?<\/text>/g) || [];
  for (const block of textBlocks) {
    const openMatch = block.match(/^<text\b([^>]*)>/);
    const parentAttrs = openMatch ? openMatch[1] : '';
    const parentBold = /font-weight=["']?(600|700|800|bold)["']?/.test(parentAttrs);

    // Tokenize into tags and text runs to respect nested <tspan font-weight="...">
    let stack = [parentBold ? 700 : 400];
    const parts = block.split(/(<[^>]+>)/);
    for (const part of parts) {
      if (!part) continue;
      if (part.startsWith('<tspan')) {
        const isBold = /font-weight=["']?(600|700|800|bold)["']?/.test(part);
        const isNorm = /font-weight=["']?(400|normal)["']?/.test(part);
        const cur = stack[stack.length - 1];
        stack.push(isBold ? 700 : isNorm ? 400 : cur);
      } else if (part.startsWith('</tspan')) {
        if (stack.length > 1) stack.pop();
      } else if (!part.startsWith('<')) {
        const decoded = unescXml(part);
        const w = stack[stack.length - 1];
        for (const ch of decoded) {
          if (ch !== '\n' && ch !== '\r' && ch !== '\t') weights[w].add(ch);
        }
      }
    }
  }
  return weights;
}

async function wrapSvg({ width, height, title, css, defs = '', body, bg, border, radius = 14 }) {
  const weights = extractCharsByWeight(body);
  const fontRules = [];
  if (weights[400].size > 0) {
    const b64 = await getSubsetFontBase64(400, weights[400]);
    fontRules.push(
      `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400;src:url(data:font/woff2;base64,${b64}) format('woff2');}`
    );
  }
  if (weights[700].size > 0) {
    const b64 = await getSubsetFontBase64(700, weights[700]);
    fontRules.push(
      `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:700;src:url(data:font/woff2;base64,${b64}) format('woff2');}`
    );
  }

  const baseCss = [
    ...fontRules,
    `text{font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace;}`,
    `@media (prefers-reduced-motion:reduce){*{animation:none!important;}}`,
    css,
  ].join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style><![CDATA[
${baseCss}
  ]]></style>
  ${defs ? `<defs>${defs}</defs>` : ''}
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="${radius}" fill="${bg}" stroke="${border}" stroke-width="1.5"/>
  ${body}
</svg>
`;
}

function sampleBadge(x, y, c) {
  const w = 104;
  const h = 22;
  return `<g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="11" fill="${c.chipBg}" stroke="${c.chipBorder}" stroke-width="1"/>
    <circle cx="${x + 12}" cy="${y + h / 2}" r="3" fill="${c.accent}"/>
    <text x="${x + 21}" y="${y + 14.5}" fill="${c.secondary}" font-size="10.2" font-weight="400">Sample data</text>
  </g>`;
}

// ---------------------------------------------------------------------------
// Photo -> 40x40 rounded-square face mosaic (7 shades + empty background)
// ---------------------------------------------------------------------------
async function loadPortraitGrid(config) {
  const photoPath = path.join(ROOT, config.photo);
  const meta = await sharp(photoPath).metadata();
  const imgW = meta.width || 1000;
  const imgH = meta.height || 1000;

  let crop;
  if (config.photoCrop && config.photoCrop.size) {
    const size = Math.min(config.photoCrop.size, imgW, imgH);
    const left = Math.max(0, Math.min(imgW - size, config.photoCrop.left ?? 0));
    const top = Math.max(0, Math.min(imgH - size, config.photoCrop.top ?? 0));
    crop = { left: Math.round(left), top: Math.round(top), width: Math.round(size), height: Math.round(size) };
  } else {
    const size = Math.min(imgW, imgH);
    crop = { left: Math.round((imgW - size) / 2), top: 0, width: size, height: size };
  }

  const { data, info } = await sharp(photoPath)
    .extract(crop)
    .resize(40, 40, { fit: 'cover', kernel: sharp.kernel.lanczos3 })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const ch = info.channels;
  // Detect whether image has meaningful transparency
  let transparentCount = 0;
  for (let i = 0; i < 1600; i++) {
    if (ch >= 4 && data[i * ch + 3] < 64) transparentCount++;
  }
  const hasAlphaBg = transparentCount > 40;

  // Corner reference color if no alpha cutout
  const corners = [0, 39, 39 * 40, 39 * 40 + 39].map((idx) => [
    data[idx * ch],
    data[idx * ch + 1],
    data[idx * ch + 2],
  ]);
  const bgRef = [0, 1, 2].map((k) => corners.map((c) => c[k]).sort((a, b) => a - b)[1]);

  const lums = [];
  const rawPixels = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const i = (y * 40 + x) * ch;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = ch >= 4 ? data[i + 3] : 255;

      let isBg = false;
      if (hasAlphaBg) {
        isBg = a < 72;
      } else {
        const dist = Math.hypot(r - bgRef[0], g - bgRef[1], b - bgRef[2]);
        isBg = dist < 24;
      }

      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      rawPixels.push({ x, y, isBg, lum });
      if (!isBg) lums.push(lum);
    }
  }

  lums.sort((a, b) => a - b);
  const pLow = lums[Math.floor(lums.length * 0.04)] ?? 0;
  const pHigh = lums[Math.floor(lums.length * 0.96)] ?? 255;
  const span = Math.max(1, pHigh - pLow);

  // Store shade 0 = empty background, 1..7 = bright (1) to dark (7) ink density
  return rawPixels.map(({ x, y, isBg, lum }) => {
    if (isBg) return { x, y, shade: 0 };
    const norm = Math.max(0, Math.min(1, (lum - pLow) / span));
    const adjusted = Math.pow(norm, 0.96);
    // dark pixels -> 7 (deepest shade in light mode), bright pixels -> 1
    const ink = Math.min(7, Math.max(1, Math.floor((1 - adjusted) * 7) + 1));
    return { x, y, shade: ink };
  });
}

// ---------------------------------------------------------------------------
// Card 1: Header (1280 x 420)
// ---------------------------------------------------------------------------
async function renderHeaderCard(config, portrait, mode) {
  const c = config.colors[mode];
  const W = 1280;
  const H = 420;
  const dur = 13;

  // Left: 40x40 portrait mosaic
  const pCell = 8;
  const pGap = 1.25;
  const pSize = pCell - pGap;
  const pGridW = 40 * pCell - pGap;
  const pX = 48;
  const pY = Math.round((H - pGridW) / 2);

  // Group portrait squares into 16 diagonal wave groups so CSS stays compact
  const waveBuckets = Array.from({ length: 16 }, () => []);
  for (const px of portrait) {
    let fill;
    if (px.shade === 0) {
      fill = c.squares[0];
    } else if (mode === 'light') {
      // light mode: shade 1 (brightest skin) -> palette[0] (lightest vermilion), shade 7 (hair/glasses) -> palette[6] (deepest)
      fill = c.portrait[px.shade - 1];
    } else {
      // dark mode: flip shades so bright skin glows warm coral-cream and dark hair/shadows sit deep ember against #140A0B
      fill = c.portrait[7 - px.shade];
    }
    const bucket = Math.min(15, Math.floor(((px.x + px.y) / 78) * 16));
    const rx = (pX + px.x * pCell).toFixed(2);
    const ry = (pY + px.y * pCell).toFixed(2);
    waveBuckets[bucket].push(
      `<rect x="${rx}" y="${ry}" width="${pSize.toFixed(2)}" height="${pSize.toFixed(2)}" rx="1.6" fill="${fill}"/>`
    );
  }

  const portraitSvg = waveBuckets
    .map((rects, b) => `<g class="pw-${b}">${rects.join('')}</g>`)
    .join('\n');

  // Subtle frame around portrait
  const portraitFrame = `<rect x="${pX - 10}" y="${pY - 10}" width="${pGridW + 20}" height="${pGridW + 20}" rx="12" fill="${c.cardAlt}" stroke="${c.border}" stroke-width="1"/>`;

  // Right: 5x7 pixel font name on a contribution-style grid
  const word = (config.headerName || 'SARANSH').toUpperCase().slice(0, 8);
  const letterW = 5;
  const letterH = 7;
  const letterGap = 1;
  const nameCols = word.length * letterW + Math.max(0, word.length - 1) * letterGap;
  const padX = 2;
  const padY = 2;
  const gridCols = nameCols + padX * 2;
  const gridRows = letterH + padY * 2;

  const gridAreaX = 428;
  const gridAreaMaxW = 804;
  const gCell = Math.floor((gridAreaMaxW / gridCols) * 10) / 10;
  const gGap = 2.6;
  const gSize = gCell - gGap;
  const gTotalW = gridCols * gCell - gGap;
  const gTotalH = gridRows * gCell - gGap;
  const gX = gridAreaX + Math.round((gridAreaMaxW - gTotalW) / 2);
  const gY = 108;

  // Build bitmap lookup
  const isNameCell = new Set();
  for (let li = 0; li < word.length; li++) {
    const ch = word[li];
    const glyph = PIXEL_FONT_5X7[ch] || PIXEL_FONT_5X7[' '];
    const baseCol = padX + li * (letterW + letterGap);
    for (let r = 0; r < letterH; r++) {
      for (let col = 0; col < letterW; col++) {
        if (glyph[r][col] === '1') {
          isNameCell.add(`${baseCol + col},${padY + r}`);
        }
      }
    }
  }

  // Deterministic random contribution graph background
  const rng = mulberry32(1337 + word.length * 97);
  const bgCols = Array.from({ length: gridCols }, () => []);
  const fgCols = Array.from({ length: gridCols }, () => []);
  const nameClipRects = [];

  for (let col = 0; col < gridCols; col++) {
    for (let row = 0; row < gridRows; row++) {
      const rx = (gX + col * gCell).toFixed(2);
      const ry = (gY + row * gCell).toFixed(2);
      const sz = gSize.toFixed(2);
      const key = `${col},${row}`;
      const rv = rng();
      const randLvl = rv < 0.28 ? 0 : rv < 0.56 ? 1 : rv < 0.78 ? 2 : rv < 0.92 ? 3 : 4;

      // Permanent empty base square so resting grid always looks crisp
      bgCols[col].push(
        `<rect x="${rx}" y="${ry}" width="${sz}" height="${sz}" rx="3" fill="${c.squares[0]}"/>`
      );
      if (randLvl > 0) {
        bgCols[col].push(
          `<rect class="rg" x="${rx}" y="${ry}" width="${sz}" height="${sz}" rx="3" fill="${c.squares[randLvl]}"/>`
        );
      }

      if (isNameCell.has(key)) {
        const litFill = mode === 'dark' ? c.squares[4] : c.accent;
        fgCols[col].push(
          `<rect x="${rx}" y="${ry}" width="${sz}" height="${sz}" rx="3" fill="${litFill}"/>`
        );
        nameClipRects.push(
          `<rect x="${rx}" y="${ry}" width="${sz}" height="${sz}" rx="3"/>`
        );
      }
    }
  }

  // Name columns grouped for crisp left-to-right lighting wave
  const bgGridSvg = bgCols
    .map((items, col) => `<g class="gc-${col}">${items.join('')}</g>`)
    .join('\n');
  const fgGridSvg = fgCols
    .map((items, col) => (items.length ? `<g class="nc-${col}">${items.join('')}</g>` : ''))
    .filter(Boolean)
    .join('\n');

  const sweepColor = mode === 'dark' ? '#FFF0EB' : '#FFF8F4';
  const defs = `
    <clipPath id="name-clip">${nameClipRects.join('')}</clipPath>
    <linearGradient id="sweep-grad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${sweepColor}" stop-opacity="0"/>
      <stop offset="45%" stop-color="${sweepColor}" stop-opacity="${mode === 'dark' ? '0.62' : '0.76'}"/>
      <stop offset="55%" stop-color="${sweepColor}" stop-opacity="${mode === 'dark' ? '0.62' : '0.76'}"/>
      <stop offset="100%" stop-color="${sweepColor}" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="grid-bounds"><rect x="${gX}" y="${gY}" width="${gTotalW}" height="${gTotalH}"/></clipPath>
  `;

  // Top metadata eyebrow & divider
  const rightX = gX;
  const body = `
    ${portraitFrame}
    <g>${portraitSvg}</g>

    <line x1="400" y1="48" x2="400" y2="${H - 48}" stroke="${c.border}" stroke-width="1"/>

    <text x="${rightX}" y="76" fill="${c.accentText}" font-size="12" font-weight="700" letter-spacing="1.6">00 · PROFILE</text>
    <text x="${gX + gTotalW}" y="76" fill="${c.secondary}" font-size="12" text-anchor="end">@${esc(config.username)}</text>

    <g>${bgGridSvg}</g>
    <g>${fgGridSvg}</g>
    <g clip-path="url(#name-clip)">
      <rect class="sweep" x="${gX - 180}" y="${gY - 12}" width="210" height="${gTotalH + 24}" fill="url(#sweep-grad)" transform="skewX(-18)"/>
    </g>

    <g class="meta">
      <line x1="${rightX}" y1="${gY + gTotalH + 28}" x2="${gX + gTotalW}" y2="${gY + gTotalH + 28}" stroke="${c.border}" stroke-width="1"/>
      <text x="${rightX}" y="${gY + gTotalH + 62}" fill="${c.text}" font-size="16" font-weight="700">${esc(config.role)}</text>
      <g transform="translate(${rightX}, ${gY + gTotalH + 81})">
        <path d="M7 1.5a4.5 4.5 0 0 0-4.5 4.5c0 3.4 4.5 8.5 4.5 8.5s4.5-5.1 4.5-8.5A4.5 4.5 0 0 0 7 1.5zm0 6.2a1.7 1.7 0 1 1 0-3.4 1.7 1.7 0 0 1 0 3.4z" fill="none" stroke="${c.accent}" stroke-width="1.35"/>
        <text x="20" y="12.5" fill="${c.secondary}" font-size="13.5" font-weight="400">${esc(config.location)}</text>
      </g>
      <g transform="translate(${gX + gTotalW - 140}, ${gY + gTotalH + 81})">
        <circle cx="6" cy="8" r="3.5" fill="${c.accent}"/>
        <text x="16" y="12" fill="${c.secondary}" font-size="11.5" font-weight="400">Open to building</text>
      </g>
    </g>
  `;

  // CSS keyframes: Hold (0..58%) -> Clear & Random Graph (62..68%) -> Left-to-right name build (68..86%) -> Sweep (86..96%) -> Rest (100%)
  const portraitDelayRules = Array.from({ length: 16 }, (_, b) => {
    const d = (b * 0.095).toFixed(3);
    return `.pw-${b}{animation:pPop ${dur}s ease-in-out ${d}s infinite;}`;
  }).join('\n');

  const colDelayRules = Array.from({ length: gridCols }, (_, col) => {
    const d = (col * 0.025).toFixed(3);
    return `.gc-${col} .rg{animation:randFlash ${dur}s ease-in-out ${d}s infinite;}.nc-${col}{animation:nameLit ${dur}s cubic-bezier(.22,1,.36,1) ${d}s infinite;}`;
  }).join('\n');

  const css = `
    .rg{opacity:0;}
    .sweep{opacity:0;}
    ${portraitDelayRules}
    ${colDelayRules}
    .sweep{animation:lightSweep ${dur}s ease-in-out infinite;}
    .meta{animation:metaCycle ${dur}s ease-out infinite;}
    @keyframes pPop{
      0%,60%{opacity:1;}
      65%{opacity:0.08;}
      72%,100%{opacity:1;}
    }
    @keyframes randFlash{
      0%,60%{opacity:0;}
      65%,71%{opacity:0.95;}
      77%,100%{opacity:0;}
    }
    @keyframes nameLit{
      0%,60%{opacity:1;}
      65%,70%{opacity:0;}
      75%,100%{opacity:1;}
    }
    @keyframes lightSweep{
      0%,84%{opacity:0;transform:translateX(0px) skewX(-18deg);}
      86%{opacity:1;}
      95%{opacity:1;transform:translateX(${gTotalW + 460}px) skewX(-18deg);}
      97%,100%{opacity:0;transform:translateX(${gTotalW + 460}px) skewX(-18deg);}
    }
    @keyframes metaCycle{
      0%,60%{opacity:1;transform:translateY(0);}
      65%,72%{opacity:0;transform:translateY(6px);}
      80%,100%{opacity:1;transform:translateY(0);}
    }
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: `${config.fullName} — ${config.role}`,
    css,
    defs,
    body,
    bg: c.card,
    border: c.border,
  });
}

// ---------------------------------------------------------------------------
// Card 2: About — git log --graph panel (1280 x 308)
// ---------------------------------------------------------------------------
async function renderAboutCard(config, mode) {
  const c = config.colors[mode];
  const W = 1280;
  const commits = config.about || [];
  const rowH = 52;
  const topOffset = 88;
  const H = topOffset + commits.length * rowH + 28;
  const dur = 12;

  const lineX = 64;
  const yFirst = topOffset + 22;
  const yLast = topOffset + (commits.length - 1) * rowH + 22;
  const lineLen = Math.max(1, yLast - yFirst);

  const rows = commits
    .map((item, idx) => {
      const y = topOffset + idx * rowH + 22;
      const hash = shortHash(item.message);
      const isHead = idx === 0;
      const node = isHead
        ? `<circle cx="${lineX}" cy="${y}" r="6.5" fill="${c.accent}"/>
           <circle cx="${lineX}" cy="${y}" r="11" fill="none" stroke="${c.accent}" stroke-opacity="0.32" stroke-width="1.5"/>`
        : `<circle cx="${lineX}" cy="${y}" r="5.5" fill="${c.card}" stroke="${c.accent}" stroke-width="2.2"/>`;

      const headDecor = isHead
        ? `<tspan dx="10" fill="${c.secondary}">(</tspan><tspan fill="${c.accentText}" font-weight="700">HEAD -&gt; main</tspan><tspan fill="${c.secondary}">)</tspan>`
        : '';

      return `<g class="cm-${idx}">
        ${node}
        <text x="96" y="${y + 5}" font-size="14.5" font-weight="700" fill="${c.accentText}">${hash}</text>
        <text x="174" y="${y + 5}" font-size="14.5" font-weight="400" fill="${c.text}">${esc(item.message)}${headDecor}</text>
        <text x="${W - 44}" y="${y + 5}" font-size="13" font-weight="400" fill="${c.secondary}" text-anchor="end">${esc(item.date)}</text>
      </g>`;
    })
    .join('\n');

  const body = `
    <rect x="1.5" y="1.5" width="${W - 3}" height="52" rx="13" fill="${c.cardAlt}"/>
    <rect x="1.5" y="38" width="${W - 3}" height="15.5" fill="${c.cardAlt}"/>
    <line x1="1.5" y1="53.5" x2="${W - 1.5}" y2="53.5" stroke="${c.border}" stroke-width="1"/>
    <circle cx="30" cy="27" r="5" fill="${c.accent}"/>
    <circle cx="48" cy="27" r="5" fill="${c.squares[2]}"/>
    <circle cx="66" cy="27" r="5" fill="${c.squares[1]}"/>
    <text x="92" y="31.5" fill="${c.secondary}" font-size="12.5" font-weight="400">$ git log --graph --oneline --decorate</text>
    <text x="${W - 44}" y="31.5" fill="${c.accentText}" font-size="12" font-weight="700" letter-spacing="1.2" text-anchor="end">01 · ABOUT</text>

    <path class="branch" d="M ${lineX} ${yFirst} L ${lineX} ${yLast}" fill="none" stroke="${c.accent}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="${lineLen}" stroke-dashoffset="0"/>
    ${rows}
  `;

  const commitCss = commits
    .map((_, idx) => {
      const pOn = 69 + idx * 4;
      return `.cm-${idx}{animation:cmPop${idx} ${dur}s ease-out infinite;}
@keyframes cmPop${idx}{0%,58%{opacity:1;transform:translateX(0);}64%,${pOn}%{opacity:0;transform:translateX(-12px);}${pOn + 5}%,100%{opacity:1;transform:translateX(0);}}`;
    })
    .join('\n');

  const css = `
    .branch{animation:drawLine ${dur}s ease-in-out infinite;}
    ${commitCss}
    @keyframes drawLine{
      0%,58%{stroke-dashoffset:0;opacity:1;}
      64%{stroke-dashoffset:${lineLen};opacity:0;}
      68%{stroke-dashoffset:${lineLen};opacity:1;}
      86%,100%{stroke-dashoffset:0;opacity:1;}
    }
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: `About ${config.fullName} — git log`,
    css,
    body,
    bg: c.card,
    border: c.border,
  });
}

// ---------------------------------------------------------------------------
// Card 3: Stack — 8 square tiles per row, flipping in one by one (1280 x 356)
// ---------------------------------------------------------------------------
async function renderStackCard(config, mode) {
  const c = config.colors[mode];
  const W = 1280;
  const tools = (config.stack || []).slice(0, 16);
  const cols = 8;
  const rowsCount = Math.max(1, Math.ceil(tools.length / cols));
  const padX = 40;
  const gap = 16;
  const tileW = Math.floor((W - padX * 2 - gap * (cols - 1)) / cols);
  const tileH = 114;
  const startY = 78;
  const H = startY + rowsCount * tileH + (rowsCount - 1) * gap + 32;
  const dur = 12.5;

  const tileCss = [];
  const tiles = tools
    .map((tool, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = padX + col * (tileW + gap);
      const y = startY + row * (tileH + gap);
      const cx = x + tileW / 2;
      const cy = y + tileH / 2;
      const iconSize = 36;
      const ix = x + Math.round((tileW - iconSize) / 2);
      const iy = y + 22;
      const delay = (i * 0.085).toFixed(3);
      tileCss.push(
        `.tk-${i}{transform-origin:${cx}px ${cy}px;animation:tileFlip ${dur}s cubic-bezier(.22,1,.36,1) ${delay}s infinite;}`
      );

      return `<g class="tk-${i}">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${c.cardAlt}" stroke="${c.border}" stroke-width="1.2"/>
        <g transform="translate(${ix}, ${iy})">${getIconMarkup(tool.icon, iconSize, c.text)}</g>
        <text x="${cx}" y="${y + tileH - 22}" fill="${c.secondary}" font-size="12" font-weight="400" text-anchor="middle">${esc(tool.name)}</text>
      </g>`;
    })
    .join('\n');

  const body = `
    <text x="${padX}" y="46" fill="${c.accentText}" font-size="12" font-weight="700" letter-spacing="1.6">02 · STACK</text>
    <text x="152" y="46" fill="${c.text}" font-size="14" font-weight="700">Tools &amp; Technologies</text>
    <text x="${W - padX}" y="46" fill="${c.secondary}" font-size="12" text-anchor="end">${tools.length} tools · 8 per row</text>
    ${tiles}
  `;

  const css = `
    ${tileCss.join('\n')}
    @keyframes tileFlip{
      0%,60%{opacity:1;transform:scaleX(1);}
      65%,68%{opacity:0;transform:scaleX(0.06);}
      73%,100%{opacity:1;transform:scaleX(1);}
    }
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: `${config.fullName}'s tech stack`,
    css,
    body,
    bg: c.card,
    border: c.border,
  });
}

// ---------------------------------------------------------------------------
// Card 4: Stats — Half width (630 x 356), log-scale stacked block towers
// ---------------------------------------------------------------------------
async function renderStatsCard(config, data, mode) {
  const c = config.colors[mode];
  const W = 630;
  const H = 356;
  const dur = 11.5;
  const s = data.stats;

  const items = [
    { label: 'Commits', value: s.commits || 0 },
    { label: 'PRs', value: s.prs || 0 },
    { label: 'Issues', value: s.issues || 0 },
    { label: 'Stars', value: s.stars || 0 },
    { label: 'Repos', value: s.repos || 0 },
  ];

  // Log scale so small numbers still show clearly
  const maxLog = Math.max(1, ...items.map((it) => Math.log10(it.value + 1)));
  const maxBlocks = 12;
  const baseY = 286;
  const blockW = 74;
  const blockH = 12;
  const blockGap = 4;
  const colSpan = W - 80;
  const colStep = colSpan / items.length;

  const blockCss = [];
  const towers = items
    .map((it, colIdx) => {
      const cx = Math.round(40 + colStep * colIdx + colStep / 2);
      const bx = cx - Math.round(blockW / 2);
      const blocks =
        it.value === 0
          ? 0
          : Math.max(1, Math.round((Math.log10(it.value + 1) / maxLog) * maxBlocks));

      const stack = [];
      for (let b = 0; b < blocks; b++) {
        const by = baseY - (b + 1) * blockH - b * blockGap;
        const ratio = blocks === 1 ? 1 : b / (blocks - 1);
        const sqIdx = ratio < 0.25 ? 1 : ratio < 0.55 ? 2 : ratio < 0.85 ? 3 : 4;
        const fill = c.squares[sqIdx];
        const delay = (colIdx * 0.14 + b * 0.055).toFixed(3);
        const cls = `sb-${colIdx}-${b}`;
        blockCss.push(
          `.${cls}{animation:blkDrop ${dur}s cubic-bezier(.2,1.25,.35,1) ${delay}s infinite;}`
        );
        stack.push(
          `<rect class="${cls}" x="${bx}" y="${by}" width="${blockW}" height="${blockH}" rx="3.5" fill="${fill}"/>`
        );
      }

      // Faint baseline slot if value is 0
      if (blocks === 0) {
        stack.push(
          `<rect x="${bx}" y="${baseY - 6}" width="${blockW}" height="6" rx="2.5" fill="${c.squares[0]}"/>`
        );
      }

      const numY = blocks > 0 ? baseY - blocks * (blockH + blockGap) - 10 : baseY - 18;
      const numDelay = (colIdx * 0.14 + blocks * 0.055 + 0.06).toFixed(3);
      blockCss.push(
        `.sn-${colIdx}{animation:numFade ${dur}s ease-out ${numDelay}s infinite;}`
      );

      return `<g>
        ${stack.join('\n')}
        <text class="sn-${colIdx}" x="${cx}" y="${numY}" fill="${c.text}" font-size="16" font-weight="700" text-anchor="middle">${fmtNum(it.value)}</text>
        <text x="${cx}" y="${baseY + 24}" fill="${c.secondary}" font-size="12" font-weight="400" text-anchor="middle">${esc(it.label)}</text>
      </g>`;
    })
    .join('\n');

  const body = `
    <text x="36" y="42" fill="${c.accentText}" font-size="12" font-weight="700" letter-spacing="1.6">03 · STATS</text>
    <text x="36" y="64" fill="${c.secondary}" font-size="11.5">Log scale · @${esc(config.username)}</text>
    ${data.isSampleData ? sampleBadge(W - 140, 28, c) : ''}

    <line x1="36" y1="${baseY + 2}" x2="${W - 36}" y2="${baseY + 2}" stroke="${c.border}" stroke-width="1.2"/>
    ${towers}
  `;

  const css = `
    ${blockCss.join('\n')}
    @keyframes blkDrop{
      0%,58%{opacity:1;transform:translateY(0);}
      64%,67%{opacity:0;transform:translateY(-22px);}
      72%,100%{opacity:1;transform:translateY(0);}
    }
    @keyframes numFade{
      0%,58%{opacity:1;transform:translateY(0);}
      64%,68%{opacity:0;transform:translateY(-8px);}
      74%,100%{opacity:1;transform:translateY(0);}
    }
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: `GitHub stats for ${config.username}${data.isSampleData ? ' (Sample data)' : ''}`,
    css,
    body,
    bg: c.card,
    border: c.border,
  });
}

// ---------------------------------------------------------------------------
// Card 5: Languages — Half width (630 x 356), 10x10 waffle grid (1% per square)
// ---------------------------------------------------------------------------
async function renderLanguagesCard(config, data, mode) {
  const c = config.colors[mode];
  const W = 630;
  const H = 356;
  const dur = 12;
  const allocated = allocate100Squares(data.languages || []);

  // Expand to 100 cells
  const cells = [];
  for (const lang of allocated) {
    const color = c.languages[lang.name] || c.languages.Other || c.accent;
    for (let k = 0; k < lang.count; k++) {
      cells.push({ name: lang.name, color });
    }
  }
  while (cells.length < 100) cells.push({ name: 'Other', color: c.squares[0] });

  const gX = 40;
  const gY = 92;
  const cell = 22.5;
  const gap = 3.5;
  const sz = cell - gap;

  const waveBuckets = Array.from({ length: 20 }, () => []);
  for (let i = 0; i < 100; i++) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    const x = (gX + col * cell).toFixed(2);
    const y = (gY + row * cell).toFixed(2);
    const b = Math.floor(i / 5);
    waveBuckets[b].push(
      `<rect x="${x}" y="${y}" width="${sz.toFixed(2)}" height="${sz.toFixed(2)}" rx="4" fill="${cells[i].color}"/>`
    );
  }

  const gridBg = [];
  for (let i = 0; i < 100; i++) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    gridBg.push(
      `<rect x="${(gX + col * cell).toFixed(2)}" y="${(gY + row * cell).toFixed(2)}" width="${sz.toFixed(2)}" height="${sz.toFixed(2)}" rx="4" fill="${c.squares[0]}"/>`
    );
  }

  const waveCss = waveBuckets
    .map((_, b) => {
      const d = (b * 0.085).toFixed(3);
      return `.lw-${b}{animation:lPop ${dur}s ease-out ${d}s infinite;}`;
    })
    .join('\n');

  const gridFg = waveBuckets
    .map((rects, b) => `<g class="lw-${b}">${rects.join('')}</g>`)
    .join('\n');

  const legX = 312;
  const legY = 104;
  const legRowH = 34;
  const legendCss = [];
  const legend = allocated
    .map((lang, idx) => {
      const y = legY + idx * legRowH;
      const color = c.languages[lang.name] || c.languages.Other || c.accent;
      const d = (idx * 0.14).toFixed(2);
      legendCss.push(`.lg-${idx}{animation:legFade ${dur}s ease-out ${d}s infinite;}`);
      return `<g class="lg-${idx}">
        <rect x="${legX}" y="${y - 11}" width="14" height="14" rx="3.5" fill="${color}"/>
        <text x="${legX + 24}" y="${y + 1}" fill="${c.text}" font-size="14" font-weight="700">${esc(lang.name)}</text>
        <text x="${W - 40}" y="${y + 1}" fill="${c.secondary}" font-size="13.5" font-weight="400" text-anchor="end">${lang.count}%</text>
        <line x1="${legX}" y1="${y + 12}" x2="${W - 40}" y2="${y + 12}" stroke="${c.border}" stroke-width="0.8"/>
      </g>`;
    })
    .join('\n');

  const body = `
    <text x="36" y="42" fill="${c.accentText}" font-size="12" font-weight="700" letter-spacing="1.6">04 · LANGUAGES</text>
    <text x="36" y="64" fill="${c.secondary}" font-size="11.5">1 square = 1% of repo code</text>
    ${data.isSampleData ? sampleBadge(W - 140, 28, c) : ''}

    <g>${gridBg.join('')}</g>
    <g>${gridFg}</g>
    ${legend}
  `;

  const css = `
    ${waveCss}
    ${legendCss.join('\n')}
    @keyframes lPop{
      0%,60%{opacity:1;}
      65%,68%{opacity:0;}
      72%,100%{opacity:1;}
    }
    @keyframes legFade{
      0%,60%{opacity:1;transform:translateX(0);}
      65%,69%{opacity:0;transform:translateX(8px);}
      74%,100%{opacity:1;transform:translateX(0);}
    }
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: `Top languages for ${config.username}${data.isSampleData ? ' (Sample data)' : ''}`,
    css,
    body,
    bg: c.card,
    border: c.border,
  });
}

// ---------------------------------------------------------------------------
// Card 6: Streak — Full year graph + longest streak animated highlight (1280 x 308)
// ---------------------------------------------------------------------------
async function renderStreakCard(config, data, mode) {
  const c = config.colors[mode];
  const W = 1280;
  const H = 308;
  const dur = 14;
  const weeks = data.calendar.weeks || [];
  const st = data.streaks;

  const gx = 44;
  const gy = 98;
  const cell = 15.8;
  const gap = 3;
  const sz = cell - gap;

  const longestStart = st.longest?.start;
  const longestEnd = st.longest?.end;

  // Month labels (skip an early month label if the next month starts within 2 columns)
  const rawMonths = [];
  let prevMonth = -1;
  for (let w = 0; w < weeks.length; w++) {
    const first = weeks[w]?.[0];
    if (!first) continue;
    const d = new Date(first.date + 'T00:00:00Z');
    const m = d.getUTCMonth();
    if (m !== prevMonth && w < weeks.length - 1) {
      prevMonth = m;
      const label = d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
      rawMonths.push({ w, label });
    }
  }
  const monthLabels = rawMonths
    .filter((entry, i) => !(i === 0 && rawMonths[1] && rawMonths[1].w - entry.w <= 2))
    .map(
      (entry) =>
        `<text x="${(gx + entry.w * cell).toFixed(1)}" y="${gy - 12}" fill="${c.secondary}" font-size="11">${entry.label}</text>`
    );

  // Group base grid into 14 column wave buckets + collect longest streak days in order
  const baseBuckets = Array.from({ length: 14 }, () => []);
  const streakDays = [];

  for (let w = 0; w < weeks.length; w++) {
    const week = weeks[w] || [];
    const bucket = Math.min(13, Math.floor((w / Math.max(1, weeks.length)) * 14));
    for (let d = 0; d < week.length; d++) {
      const day = week[d];
      const x = gx + w * cell;
      const y = gy + d * cell;
      const fill = c.squares[Math.max(0, Math.min(4, day.level ?? 0))];
      baseBuckets[bucket].push(
        `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${sz.toFixed(2)}" height="${sz.toFixed(2)}" rx="2.6" fill="${fill}"/>`
      );
      if (longestStart && longestEnd && day.date >= longestStart && day.date <= longestEnd && day.count > 0) {
        streakDays.push({ x, y, date: day.date });
      }
    }
  }

  streakDays.sort((a, b) => a.date.localeCompare(b.date));

  const baseBg = [];
  for (let w = 0; w < weeks.length; w++) {
    for (let d = 0; d < (weeks[w] || []).length; d++) {
      baseBg.push(
        `<rect x="${(gx + w * cell).toFixed(2)}" y="${(gy + d * cell).toFixed(2)}" width="${sz.toFixed(2)}" height="${sz.toFixed(2)}" rx="2.6" fill="${c.squares[0]}"/>`
      );
    }
  }

  const baseWaveSvg = baseBuckets
    .map((items, b) => `<g class="gw-${b}">${items.join('')}</g>`)
    .join('\n');

  const baseWaveCss = baseBuckets
    .map((_, b) => {
      const d = (b * 0.065).toFixed(3);
      return `.gw-${b}{animation:calWave ${dur}s ease-out ${d}s infinite;}`;
    })
    .join('\n');

  // Longest streak squares clear with the graph, then light up one day at a time AFTER the base graph appears
  const streakCss = [];
  const streakSpanPct = 15;
  const streakStartPct = 74;
  const streakSvg = streakDays
    .map((sd, idx) => {
      const stepPct = streakDays.length > 1 ? streakSpanPct / (streakDays.length - 1) : 0;
      const pOn = (streakStartPct + idx * stepPct).toFixed(1);
      const pFull = (streakStartPct + idx * stepPct + 1.8).toFixed(1);
      streakCss.push(
        `.sd-${idx}{animation:sk${idx} ${dur}s ease-out infinite;}@keyframes sk${idx}{0%,55%{opacity:1;}60%,${pOn}%{opacity:0;}${pFull}%,100%{opacity:1;}}`
      );
      const strokeColor = mode === 'dark' ? '#FFD6CB' : '#420B05';
      const fillColor = mode === 'dark' ? '#FF8C73' : '#FF4D2E';
      return `<rect class="sd-${idx}" x="${(sd.x - 0.5).toFixed(2)}" y="${(sd.y - 0.5).toFixed(2)}" width="${(sz + 1).toFixed(2)}" height="${(sz + 1).toFixed(2)}" rx="3" fill="${fillColor}" stroke="${strokeColor}" stroke-width="1.3"/>`;
    })
    .join('\n');

  // Legend under graph
  const legY = gy + 7 * cell + 30;
  const legendSwatches = c.squares
    .map((col, idx) => `<rect x="${gx + 40 + idx * 16}" y="${legY - 10}" width="12" height="12" rx="2.4" fill="${col}"/>`)
    .join('');

  // Right stats panel
  const rx = 918;
  const rw = W - rx - 40;
  const rangeLabel = `${fmtDateYear(st.rangeStart)} – ${fmtDateYear(st.rangeEnd)}`;
  const curLabel =
    st.current?.count > 0
      ? `${fmtDateShort(st.current.start)} – ${fmtDateShort(st.current.end)}`
      : 'No active streak';
  const longLabel =
    st.longest?.count > 0
      ? `${fmtDateShort(st.longest.start)} – ${fmtDateShort(st.longest.end)}`
      : '—';

  const body = `
    <text x="${gx}" y="44" fill="${c.accentText}" font-size="12" font-weight="700" letter-spacing="1.6">05 · STREAK</text>
    <text x="164" y="44" fill="${c.text}" font-size="14" font-weight="700">Contribution Calendar</text>
    ${data.isSampleData ? sampleBadge(W - 144, 28, c) : ''}

    ${monthLabels.join('\n')}
    <g>${baseBg.join('')}</g>
    <g>${baseWaveSvg}</g>
    <g>${streakSvg}</g>

    <text x="${gx}" y="${legY}" fill="${c.secondary}" font-size="11">Less</text>
    ${legendSwatches}
    <text x="${gx + 40 + 5 * 16 + 4}" y="${legY}" fill="${c.secondary}" font-size="11">More</text>

    <rect x="${gx + 210}" y="${legY - 10}" width="12" height="12" rx="2.4" fill="${mode === 'dark' ? '#FF8C73' : '#FF4D2E'}" stroke="${mode === 'dark' ? '#FFD6CB' : '#420B05'}" stroke-width="1.2"/>
    <text x="${gx + 229}" y="${legY}" fill="${c.secondary}" font-size="11">Longest streak</text>

    <line x1="${rx - 22}" y1="68" x2="${rx - 22}" y2="${H - 36}" stroke="${c.border}" stroke-width="1"/>

    <g class="sbox">
      <text x="${rx}" y="98" fill="${c.secondary}" font-size="11.5" font-weight="400">TOTAL CONTRIBUTIONS</text>
      <text x="${rx}" y="128" fill="${c.text}" font-size="28" font-weight="700">${fmtNum(st.totalContributions)}</text>
      <text x="${rx}" y="146" fill="${c.secondary}" font-size="11">${esc(rangeLabel)}</text>

      <line x1="${rx}" y1="160" x2="${rx + rw}" y2="160" stroke="${c.border}" stroke-width="0.9"/>

      <text x="${rx}" y="184" fill="${c.secondary}" font-size="11.5">CURRENT STREAK</text>
      <text x="${rx}" y="209" fill="${c.text}" font-size="22" font-weight="700">${st.current?.count || 0} <tspan font-size="13" font-weight="400" fill="${c.secondary}">days</tspan></text>
      <text x="${rx + rw}" y="207" fill="${c.secondary}" font-size="11" text-anchor="end">${esc(curLabel)}</text>

      <line x1="${rx}" y1="224" x2="${rx + rw}" y2="224" stroke="${c.border}" stroke-width="0.9"/>

      <text x="${rx}" y="248" fill="${c.accentText}" font-size="11.5" font-weight="700">LONGEST STREAK</text>
      <text x="${rx}" y="274" fill="${c.accentText}" font-size="22" font-weight="700">${st.longest?.count || 0} <tspan font-size="13" font-weight="400" fill="${c.secondary}">days</tspan></text>
      <text x="${rx + rw}" y="272" fill="${c.secondary}" font-size="11" text-anchor="end">${esc(longLabel)}</text>
    </g>
  `;

  const css = `
    ${baseWaveCss}
    ${streakCss.join('\n')}
    .sbox{animation:sBoxCycle ${dur}s ease-out infinite;}
    @keyframes calWave{
      0%,55%{opacity:1;}
      60%,63%{opacity:0;}
      68%,100%{opacity:1;}
    }
    @keyframes sBoxCycle{
      0%,55%{opacity:1;transform:translateX(0);}
      61%,65%{opacity:0;transform:translateX(8px);}
      71%,100%{opacity:1;transform:translateX(0);}
    }
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: `Contribution streak for ${config.username}${data.isSampleData ? ' (Sample data)' : ''}`,
    css,
    body,
    bg: c.card,
    border: c.border,
  });
}

// ---------------------------------------------------------------------------
// Card 7a: Projects Heading Card (1280 x 72)
// ---------------------------------------------------------------------------
async function renderProjectsHeaderCard(config, mode) {
  const c = config.colors[mode];
  const W = 1280;
  const H = 72;
  const dur = 10.5;

  const dots = Array.from({ length: 5 }, (_, i) => {
    const d = (i * 0.1).toFixed(2);
    return `<rect class="hd-${i}" x="${W - 44 - (4 - i) * 18}" y="29" width="12" height="12" rx="3" fill="${c.squares[i]}"/>`;
  }).join('');

  const dotCss = Array.from(
    { length: 5 },
    (_, i) => `.hd-${i}{animation:hdPop ${dur}s ease-out ${(i * 0.1).toFixed(2)}s infinite;}`
  ).join('\n');

  const body = `
    <text x="40" y="42" fill="${c.accentText}" font-size="12" font-weight="700" letter-spacing="1.6">06 · PROJECTS</text>
    <text x="178" y="42" fill="${c.text}" font-size="16" font-weight="700">Selected Repositories</text>
    <text x="410" y="41.5" fill="${c.secondary}" font-size="12.5">Click any card to open its repo on GitHub</text>
    ${dots}
  `;

  const css = `
    ${dotCss}
    @keyframes hdPop{
      0%,62%{opacity:1;}
      68%,73%{opacity:0.12;}
      79%,100%{opacity:1;}
    }
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: 'Selected projects',
    css,
    body,
    bg: c.card,
    border: c.border,
  });
}

// ---------------------------------------------------------------------------
// Card 7b: Individual Project Card — Half width (630 x 198)
// ---------------------------------------------------------------------------
async function renderProjectCard(config, proj, idx, mode) {
  const c = config.colors[mode];
  const W = 630;
  const H = 198;
  const dur = 11 + idx * 0.6;
  const langColor = c.languages[proj.language] || c.accent;
  const descLines = wrapText(proj.description, 52, 2);

  // Measure tag pills cleanly using monospace approx width (7.4px per char at 11.2px)
  const tags = (proj.tags || []).slice(0, 3);
  let curX = W - 32;
  const tagSvgs = [];
  for (let t = tags.length - 1; t >= 0; t--) {
    const label = tags[t];
    const pw = Math.round(label.length * 7.2 + 22);
    const px = curX - pw;
    tagSvgs.unshift(
      `<g class="tg-${t}">
        <rect x="${px}" y="${H - 48}" width="${pw}" height="24" rx="12" fill="${c.chipBg}" stroke="${c.chipBorder}" stroke-width="1"/>
        <text x="${px + pw / 2}" y="${H - 32.5}" fill="${c.secondary}" font-size="11.2" font-weight="400" text-anchor="middle">${esc(label)}</text>
      </g>`
    );
    curX = px - 8;
  }

  // Subtle corner square motif (clear of top-right arrow)
  const cornerSq = [
    { x: W - 104, y: 27, lvl: 1 },
    { x: W - 88, y: 27, lvl: 2 },
    { x: W - 72, y: 27, lvl: 3 },
  ]
    .map(
      (sq, i) =>
        `<rect class="cs-${i}" x="${sq.x}" y="${sq.y}" width="11" height="11" rx="2.5" fill="${c.squares[sq.lvl]}"/>`
    )
    .join('');

  const body = `
    <rect class="bar" x="1.5" y="24" width="4" height="${H - 48}" rx="2" fill="${c.accent}"/>
    <g class="pc">
      <text x="34" y="42" fill="${c.text}" font-size="20" font-weight="700">${esc(proj.name)}</text>
      ${cornerSq}
      <text x="${W - 30}" y="38" fill="${c.accentText}" font-size="16" font-weight="700" text-anchor="end">↗</text>

      <text x="34" y="84" fill="${c.secondary}" font-size="13.8" font-weight="400">
        ${descLines.map((ln, i) => `<tspan x="34" dy="${i === 0 ? 0 : 22}">${esc(ln)}</tspan>`).join('')}
      </text>

      <line x1="34" y1="${H - 64}" x2="${W - 32}" y2="${H - 64}" stroke="${c.border}" stroke-width="0.9"/>

      <circle cx="41" cy="${H - 36}" r="5.5" fill="${langColor}"/>
      <text x="55" y="${H - 31.5}" fill="${c.text}" font-size="12.5" font-weight="700">${esc(proj.language)}</text>
      ${tagSvgs.join('\n')}
    </g>
  `;

  const css = `
    .bar{transform-origin:2px ${H / 2}px;animation:barGrow ${dur}s ease-in-out infinite;}
    .pc{animation:pcCycle ${dur}s ease-out infinite;}
    .cs-0{animation:csPop ${dur}s ease-out 0.08s infinite;}
    .cs-1{animation:csPop ${dur}s ease-out 0.16s infinite;}
    .cs-2{animation:csPop ${dur}s ease-out 0.24s infinite;}
    @keyframes barGrow{
      0%,62%{transform:scaleY(1);opacity:1;}
      68%,73%{transform:scaleY(0.05);opacity:0;}
      79%,100%{transform:scaleY(1);opacity:1;}
    }
    @keyframes pcCycle{
      0%,62%{opacity:1;transform:translateY(0);}
      68%,72%{opacity:0;transform:translateY(7px);}
      78%,100%{opacity:1;transform:translateY(0);}
    }
    @keyframes csPop{
      0%,62%{opacity:1;}
      68%,73%{opacity:0;}
      79%,100%{opacity:1;}
    }
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: `${proj.name} — ${proj.description}`,
    css,
    body,
    bg: c.card,
    border: c.border,
  });
}

// ---------------------------------------------------------------------------
// Card 8: Link Button Card (300 x 84, displayed at 23% width)
// ---------------------------------------------------------------------------
async function renderLinkCard(config, link, idx, mode) {
  const c = config.colors[mode];
  const W = 300;
  const H = 84;
  const dur = 10 + idx * 0.4;

  const isLongHandle = link.handle.length > 18;
  const handleSize = isLongHandle ? 9.8 : 11.2;
  const displayHandle =
    link.handle.length > 26 ? link.handle.slice(0, 25) + '…' : link.handle;

  const body = `
    <rect x="18" y="18" width="48" height="48" rx="11" fill="${c.cardAlt}" stroke="${c.border}" stroke-width="1"/>
    <g class="lk-ic" transform="translate(30, 30)">${getIconMarkup(link.icon, 24, c.accent)}</g>
    <g class="lk-tx">
      <text x="80" y="38" fill="${c.text}" font-size="15.5" font-weight="700">${esc(link.name)}</text>
      <text x="80" y="57" fill="${c.secondary}" font-size="${handleSize}" font-weight="400">${esc(displayHandle)}</text>
    </g>
    <text class="lk-ar" x="${W - 18}" y="38" fill="${c.secondary}" font-size="14" text-anchor="end">↗</text>
    <rect class="lk-line" x="18" y="${H - 6}" width="${W - 36}" height="2.5" rx="1.25" fill="${c.accent}"/>
  `;

  const css = `
    .lk-ic{animation:lkPulse ${dur}s ease-in-out infinite;}
    .lk-tx{animation:lkFade ${dur}s ease-out infinite;}
    .lk-line{transform-origin:18px ${H - 5}px;animation:lkBar ${dur}s ease-in-out infinite;}
    @keyframes lkPulse{
      0%,62%{opacity:1;}
      68%,73%{opacity:0.15;}
      79%,100%{opacity:1;}
    }
    @keyframes lkFade{
      0%,62%{opacity:1;transform:translateX(0);}
      68%,72%{opacity:0;transform:translateX(-5px);}
      78%,100%{opacity:1;transform:translateX(0);}
    }
    @keyframes lkBar{
      0%,62%{transform:scaleX(1);opacity:0.55;}
      68%,72%{transform:scaleX(0.02);opacity:0;}
      80%,100%{transform:scaleX(1);opacity:0.55;}
    }
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: `${link.name} — ${link.handle}`,
    css,
    body,
    bg: c.card,
    border: c.border,
  });
}

// ---------------------------------------------------------------------------
// Card 9: Footer — git push origin main + square progress bar (1280 x 84)
// ---------------------------------------------------------------------------
async function renderFooterCard(config, mode) {
  const c = config.colors[mode];
  const W = 1280;
  const H = 84;
  const dur = 11;

  const totalSq = 30;
  const sqSize = 16;
  const sqGap = 7;
  const barX = 290;
  const sqCss = [];
  const baseSquares = [];
  const fillSquares = [];

  for (let i = 0; i < totalSq; i++) {
    const x = barX + i * (sqSize + sqGap);
    const y = Math.round((H - sqSize) / 2);
    const lvl = i < 7 ? 1 : i < 15 ? 2 : i < 23 ? 3 : 4;
    const pOn = (68 + (i / totalSq) * 16).toFixed(1);
    const pFull = (Number(pOn) + 2).toFixed(1);
    sqCss.push(
      `.fs-${i}{animation:fs${i} ${dur}s ease-out infinite;}@keyframes fs${i}{0%,58%{opacity:1;}63%,${pOn}%{opacity:0;}${pFull}%,100%{opacity:1;}}`
    );
    baseSquares.push(
      `<rect x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="3.4" fill="${c.squares[0]}"/>`
    );
    fillSquares.push(
      `<rect class="fs-${i}" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="3.4" fill="${c.squares[lvl]}"/>`
    );
  }

  const body = `
    <text x="42" y="47.5" fill="${c.accentText}" font-size="14.5" font-weight="700">$</text>
    <text x="62" y="47.5" fill="${c.text}" font-size="14.5" font-weight="400">git push origin main</text>
    <g>${baseSquares.join('')}</g>
    <g>${fillSquares.join('')}</g>
    <g class="done">
      <circle cx="${W - 242}" cy="${H / 2}" r="5" fill="${c.accent}"/>
      <text x="${W - 42}" y="47.5" fill="${c.text}" font-size="14.5" font-weight="700" text-anchor="end">Everything up-to-date</text>
    </g>
  `;

  const css = `
    ${sqCss.join('\n')}
    .done{animation:doneFade ${dur}s ease-out infinite;}
    @keyframes doneFade{
      0%,58%{opacity:1;transform:translateX(0);}
      63%,84%{opacity:0;transform:translateX(8px);}
      90%,100%{opacity:1;transform:translateX(0);}
    }
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: 'git push origin main — Everything up-to-date',
    css,
    body,
    bg: c.card,
    border: c.border,
  });
}

// ---------------------------------------------------------------------------
// README.md generator using <picture> + prefers-color-scheme
// ---------------------------------------------------------------------------
function pictureTag(name, alt, widthPct) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./profile/cards/${name}-light.svg"><img alt="${esc(alt)}" src="./profile/cards/${name}-light.svg" width="${widthPct}"></picture>`;
}

function generateReadme(config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2);
    const cells = pair
      .map(
        (p) =>
          `  <a href="${esc(p.url)}">${pictureTag(`project-${p.slug}`, `${p.name} — ${p.description}`, '49%')}</a>`
      )
      .join('&nbsp;\n');
    projectRows.push(`<p align="center">\n${cells}\n</p>`);
  }

  const linkRow = links
    .map(
      (l) =>
        `  <a href="${esc(l.url)}">${pictureTag(`link-${l.slug}`, `${l.name} — ${l.handle}`, '23%')}</a>`
    )
    .join('&nbsp;\n');

  return `<p align="center">
  ${pictureTag('header', `${config.fullName} — ${config.role}, ${config.location}`, '100%')}
</p>

<p align="center">
  ${pictureTag('about', `About ${config.fullName} formatted as git log --graph`, '100%')}
</p>

<p align="center">
  ${pictureTag('stack', `Tech stack of ${config.fullName}`, '100%')}
</p>

<p align="center">
  ${pictureTag('stats', `GitHub statistics for @${config.username}`, '49%')}&nbsp;
  ${pictureTag('languages', `Most used languages for @${config.username}`, '49%')}
</p>

<p align="center">
  ${pictureTag('streak', `Contribution calendar and streaks for @${config.username}`, '100%')}
</p>

<p align="center">
  ${pictureTag('projects-header', `Selected repositories by @${config.username}`, '100%')}
</p>

${projectRows.join('\n\n')}

<p align="center">
${linkRow}
</p>

<p align="center">
  ${pictureTag('footer', 'git push origin main — Everything up-to-date', '100%')}
</p>
`;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  font400Buf = await fs.readFile(FONT_400_PATH);
  font700Buf = await fs.readFile(FONT_700_PATH);

  let data;
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    data = { ...JSON.parse(raw), isSampleData: false };
    console.log(`Loaded fetched GitHub data from ${path.relative(ROOT, DATA_PATH)}`);
  } catch {
    data = buildSampleData();
    console.log('No profile/data/github.json found — using clearly labeled sample data.');
  }

  const portrait = await loadPortraitGrid(config);
  await fs.mkdir(CARDS_DIR, { recursive: true });

  const jobs = [
    ['header', (m) => renderHeaderCard(config, portrait, m)],
    ['about', (m) => renderAboutCard(config, m)],
    ['stack', (m) => renderStackCard(config, m)],
    ['stats', (m) => renderStatsCard(config, data, m)],
    ['languages', (m) => renderLanguagesCard(config, data, m)],
    ['streak', (m) => renderStreakCard(config, data, m)],
    ['projects-header', (m) => renderProjectsHeaderCard(config, m)],
    ...(config.projects || []).slice(0, 4).map((proj, idx) => [
      `project-${proj.slug}`,
      (m) => renderProjectCard(config, proj, idx, m),
    ]),
    ...(config.links || []).slice(0, 4).map((link, idx) => [
      `link-${link.slug}`,
      (m) => renderLinkCard(config, link, idx, m),
    ]),
    ['footer', (m) => renderFooterCard(config, m)],
  ];

  let count = 0;
  for (const [name, fn] of jobs) {
    for (const mode of ['light', 'dark']) {
      const svg = await fn(mode);
      const outFile = path.join(CARDS_DIR, `${name}-${mode}.svg`);
      await fs.writeFile(outFile, svg, 'utf8');
      count += 1;
    }
  }

  await fs.writeFile(README_PATH, generateReadme(config), 'utf8');
  console.log(`Rendered ${count} SVG cards into profile/cards/ and updated README.md`);
}

main().catch((err) => {
  console.error('Render failed:', err);
  process.exit(1);
});
