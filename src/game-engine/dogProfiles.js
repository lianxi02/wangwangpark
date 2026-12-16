// 12 隻狗狗的外觀設定（對應 game.js 的 DOGS id）。
// 不依賴外部圖片：全部用 Phaser Graphics 以程式繪製。
// 之後若有正式美術，只需要替換 DogActor 的繪製部分，不影響其他系統。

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
// marking: belly | collie | husky | mask | shiba | blaze | none
const PROFILES = {
  momo:  { coat: 0xf3b571, accent: 0xfff1dc, earColor: 0xd98f4e, ear: 'pointy', tail: 'nub', marking: 'belly', socks: true, scale: 1.0, bodyW: 36, bodyH: 20, leg: 9, head: 12, speed: 0.95 },
  dodo:  { coat: 0xe0964f, accent: 0xfff1dc, earColor: 0xc97f3c, ear: 'pointy', tail: 'curl', marking: 'shiba', brows: true, cheekFluff: true, scale: 1.0, bodyW: 30, bodyH: 19, leg: 13, head: 11.5, speed: 1.05 },
  pipi:  { coat: 0xe8c6a9, accent: 0xf7e3d2, earColor: 0xd9b394, ear: 'puff', tail: 'pom', marking: 'none', bow: 0xff8fb0, topknot: true, puffLegs: true, scale: 0.95, bodyW: 28, bodyH: 19, leg: 14, head: 11, speed: 1.0 },
  bobo:  { coat: 0xf2d6a6, accent: 0xfff3da, earColor: 0xe3bc82, ear: 'pointy', earSize: 0.7, tail: 'curl', marking: 'none', ruff: true, scale: 0.82, bodyW: 25, bodyH: 18, leg: 8, head: 11, speed: 0.9 },
  lucky: { coat: 0xe6b45f, accent: 0xf6d89b, earColor: 0xc9923f, ear: 'floppy', tail: 'plume', marking: 'belly', chestFluff: true, scale: 1.22, bodyW: 36, bodyH: 21, leg: 16, head: 12.5, speed: 1.05 },
  mimi:  { coat: 0xf4eee5, accent: 0xffffff, earColor: 0xeae0d2, ear: 'floppy', tail: 'curl', marking: 'none', bow: 0x8fc4ff, cheekFluff: true, scale: 0.85, bodyW: 26, bodyH: 18, leg: 9, head: 11, speed: 0.9 },
  toto:  { coat: 0xc9a58b, accent: 0x7a5d4c, earColor: 0xb08a70, ear: 'bat', tail: 'nub', marking: 'mask', scale: 1.0, bodyW: 31, bodyH: 22, leg: 10, head: 13, speed: 0.9 },
  kiki:  { coat: 0x4a3d37, accent: 0xffffff, earColor: 0x3a2f2a, ear: 'semi', tail: 'plume', marking: 'collie', socks: true, brows: true, chestFluff: true, scale: 1.08, bodyW: 34, bodyH: 19, leg: 15, head: 11.5, speed: 1.2 },
  coco:  { coat: 0xb06a3e, accent: 0xd9a477, earColor: 0x8f5230, ear: 'floppy', tail: 'stick', marking: 'belly', scale: 1.0, bodyW: 48, bodyH: 15, leg: 7, head: 10.5, speed: 1.0 },
  nini:  { coat: 0xfffaf0, accent: 0xffffff, earColor: 0xf3e8d4, ear: 'pointy', earSize: 0.75, tail: 'curl', marking: 'none', ruff: true, chestFluff: true, scale: 1.12, bodyW: 33, bodyH: 21, leg: 12, head: 12.5, speed: 1.0 },
  yoyo:  { coat: 0x8f9eb2, accent: 0xffffff, earColor: 0x75849a, ear: 'pointy', tail: 'curl', marking: 'husky', iris: 0x4aa3e0, cheekFluff: true, scale: 1.15, bodyW: 36, bodyH: 20, leg: 15, head: 12.5, speed: 1.25 },
  pudding: { coat: 0xf0c77a, accent: 0xfff0cf, earColor: 0xd9a24f, ear: 'floppy', tail: 'plume', marking: 'none', cheekFluff: true, chestFluff: true, scale: 0.9, bodyW: 28, bodyH: 19, leg: 10, head: 12, speed: 1.0 },
  mochi: { coat: 0xfff6ea, accent: 0xffffff, earColor: 0xffe0d2, ear: 'pointy', earSize: 0.85, tail: 'curl', marking: 'none', brows: true, ruff: true, scale: 0.92, bodyW: 30, bodyH: 20, leg: 10, head: 12, speed: 0.95 },
  sora: { coat: 0xa9c4e0, accent: 0xffffff, earColor: 0x8fb0d4, ear: 'semi', tail: 'pom', marking: 'belly', socks: true, scale: 0.85, bodyW: 26, bodyH: 18, leg: 11, head: 11, speed: 1.05 },
  daisy: { coat: 0xf3e6d3, accent: 0xffffff, earColor: 0xb4693e, ear: 'butterfly', tail: 'curl', marking: 'blaze', brows: true, scale: 0.85, bodyW: 26, bodyH: 18, leg: 11, head: 10.5, speed: 1.0 },
};

const DEFAULTS = {
  ear: 'pointy', earSize: 1, tail: 'stick', marking: 'belly',
  scale: 1, bodyW: 32, bodyH: 20, leg: 12, head: 11.5, speed: 1,
  nose: 0x3a2b26, eye: 0x3d2c27,
};

/** 取得狗狗外觀；未知 id 會依 DOGS.color 自動產生一份通用外觀。 */
export function getProfile(id, fallbackColor) {
  const base = PROFILES[id] || (() => {
    const coat = colorToInt(fallbackColor);
    return { coat, accent: shade(coat, 1.5), earColor: shade(coat, 0.82) };
  })();
  const p = { ...DEFAULTS, ...base };
  p.outline = p.outline ?? shade(p.coat, 0.74);
  p.muzzle = p.muzzle ?? (p.marking === 'mask' ? 0x6e5446 : p.accent);
  return p;
}
