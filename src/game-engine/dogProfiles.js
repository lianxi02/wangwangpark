// 12 隻狗狗的外觀設定（對應 game.js 的 DOGS id）。
// 參考《貓咪和湯》的圓潤水彩繪本萌感：保留 12 種犬種特徵，全部用 Phaser Graphics 繪製。

export function shade(hex, f) {
  const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
  if (f <= 1) return (Math.round(r * f) << 16) | (Math.round(g * f) << 8) | Math.round(b * f);
  const t = f - 1;
  const m = c => Math.round(c + (255 - c) * t);
  return (m(r) << 16) | (m(g) << 8) | m(b);
}

export function colorToInt(color, fallback = 0xe6b45f) {
  if (typeof color === 'number') return color;
  const n = parseInt(String(color || '').replace('#', ''), 16);
  return Number.isFinite(n) ? n : fallback;
}

// ear: pointy | semi | bat | floppy | puff | butterfly
// tail: nub | stick | plume | curl | pom
// marking: belly | collie | husky | mask | shiba | blaze | tanpoints | none
const PROFILES = {
  momo: {
    coat: 0xf2b572, accent: 0xfff4e2, earColor: 0xdf954e,
    ear: 'pointy', earSize: 1.12, tail: 'nub', marking: 'collie',
    socks: true, chestFluff: true, scale: 0.98, bodyStretch: 1.08, legLen: 0.85,
  },
  dodo: {
    coat: 0xe3964f, accent: 0xfff3df, earColor: 0xcc7f3c,
    ear: 'pointy', earSize: 0.98, tail: 'curl', marking: 'shiba',
    brows: true, cheekFluff: true, scale: 1.0, bodyStretch: 1.0,
  },
  pipi: {
    coat: 0xe9c4a4, accent: 0xfcf0e3, earColor: 0xdcb390,
    ear: 'puff', tail: 'pom', marking: 'none',
    bow: 0xff8ea8, topknot: true, puffLegs: true, scale: 0.95, bodyStretch: 0.96,
  },
  bobo: {
    coat: 0xf4d59c, accent: 0xfff7e4, earColor: 0xe6bc7b,
    ear: 'pointy', earSize: 0.68, tail: 'curl', marking: 'belly',
    ruff: true, cheekFluff: true, scale: 0.88, bodyStretch: 0.92,
  },
  lucky: {
    coat: 0xe8b45c, accent: 0xfae3b0, earColor: 0xd0963e,
    ear: 'floppy', earSize: 1.08, tail: 'plume', marking: 'belly',
    chestFluff: true, scale: 1.14, bodyStretch: 1.04,
  },
  mimi: {
    coat: 0xfaf6ef, accent: 0xffffff, earColor: 0xf0e5d5,
    ear: 'floppy', earSize: 0.92, tail: 'curl', marking: 'none',
    bow: 0x8bc2ff, topknot: true, cheekFluff: true, scale: 0.88, bodyStretch: 0.94,
  },
  toto: {
    coat: 0xd2b093, accent: 0x735648, earColor: 0xb99173,
    ear: 'bat', earSize: 1.08, tail: 'nub', marking: 'mask',
    wrinkle: true, scale: 0.98, bodyStretch: 1.02, legLen: 0.88,
  },
  kiki: {
    coat: 0x4d3f39, accent: 0xfcfaf6, earColor: 0x3b2f2a,
    ear: 'semi', earSize: 1.02, tail: 'plume', marking: 'collie',
    socks: true, brows: true, chestFluff: true, scale: 1.05, bodyStretch: 1.02,
  },
  coco: {
    coat: 0xb06b42, accent: 0xe0aa79, earColor: 0x8f5230,
    ear: 'floppy', earSize: 1.12, tail: 'stick', marking: 'tanpoints',
    brows: true, scale: 0.96, bodyStretch: 1.28, legLen: 0.72,
  },
  nini: {
    coat: 0xfefaf2, accent: 0xffffff, earColor: 0xf3e5cf,
    ear: 'pointy', earSize: 0.76, tail: 'curl', marking: 'none',
    ruff: true, chestFluff: true, cheekFluff: true, scale: 1.1, bodyStretch: 1.0,
  },
  yoyo: {
    coat: 0x92a2b8, accent: 0xfafcff, earColor: 0x76869d,
    ear: 'pointy', earSize: 1.02, tail: 'curl', marking: 'husky',
    iris: 0x57b2eb, cheekFluff: true, scale: 1.1, bodyStretch: 1.02,
  },
  daisy: {
    coat: 0xf7eee2, accent: 0xffffff, earColor: 0xb76c40,
    ear: 'butterfly', earSize: 1.12, tail: 'plume', marking: 'blaze',
    patchColor: 0xb76c40, brows: true, scale: 0.88, bodyStretch: 0.95,
  },
};

const DEFAULTS = {
  ear: 'pointy', earSize: 1, tail: 'stick', marking: 'belly',
  scale: 1, bodyStretch: 1, legLen: 1,
  nose: 0x433029, eye: 0x34241e, outline: 0x5c4237,
};

/** 取得狗狗外觀；未知 id 會依 DOGS.color 自動產生一份通用外觀。 */
export function getProfile(id, fallbackColor) {
  const base = PROFILES[id] || (() => {
    const coat = colorToInt(fallbackColor);
    return { coat, accent: shade(coat, 1.5), earColor: shade(coat, 0.82) };
  })();
  const p = { ...DEFAULTS, ...base };
  p.outline = base.outline ?? 0x5c4237;
  p.muzzle = p.muzzle ?? (p.marking === 'mask' ? 0x6e5346 : (p.marking === 'tanpoints' ? p.accent : 0xfff8ee));
  return p;
}
