// 建築繪製：5 種建築 × 3 個外觀階段（Lv1-2 / Lv3-5 / Lv6-8）。
// 一律以「底部中心」為原點 (0,0)，向上畫（y 為負）。柔和平塗風格，不用外框。
import { shade } from './dogProfiles.js';

const C = {
  wood: 0xcf9f66, woodD: 0xa87a48, woodL: 0xe3bb85, plank: 0xb98a52,
  cream: 0xfff1d8, creamD: 0xecd9b8, roofRed: 0xe27d6a, roofBlue: 0x7fb3d5, roofGreen: 0x8fc27a, roofBrown: 0xb4694e,
  stone: 0xb9bfc4, stoneD: 0x9aa1a7, stoneL: 0xdfe4e8, soil: 0x9b6e4a, soilD: 0x83583a, water: 0x9fd3e6, waterD: 0x7fb7cc,
  leaf: 0x7fbf7a, leafD: 0x5fa062, glass: 0xdff3f7,
};

function rr(g, x, y, w, h, r, color, a = 1) { g.fillStyle(color, a); g.fillRoundedRect(x, y, w, h, r); }
function ell(g, x, y, w, h, color, a = 1) { g.fillStyle(color, a); g.fillEllipse(x, y, w, h); }
function circ(g, x, y, r, color, a = 1) { g.fillStyle(color, a); g.fillCircle(x, y, r); }
function tri(g, x1, y1, x2, y2, x3, y3, color, a = 1) { g.fillStyle(color, a); g.fillTriangle(x1, y1, x2, y2, x3, y3); }

/** 立體感：上方高光、下方陰影 */
function shadeRect(g, x, y, w, h) {
  g.fillStyle(0xffffff, 0.16); g.fillRect(x, y, w, h * 0.18);
  g.fillStyle(0x6b4a2b, 0.12); g.fillRect(x, y + h * 0.82, w, h * 0.18);
}

function planks(g, x, y, w, h, color = C.wood) {
  rr(g, x, y, w, h, 3, color);
  g.lineStyle(1.2, C.plank, 0.7);
  for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(x, y + (h * i) / 4); g.lineTo(x + w, y + (h * i) / 4); g.strokePath(); }
  shadeRect(g, x, y, w, h);
}

function roof(g, cx, baseY, w, h, color, over = 8) {
  tri(g, cx - w / 2 - over, baseY, cx + w / 2 + over, baseY, cx, baseY - h, color);
  tri(g, cx - w / 2 - over, baseY, cx, baseY - h, cx, baseY, shade(color, 0.9), 0.5);
  rr(g, cx - w / 2 - over, baseY - 2, w + over * 2, 5, 2.5, shade(color, 0.82));
}

function door(g, x, y, w, h) { rr(g, x, y, w, h, 3, C.woodD); circ(g, x + w - 3.5, y + h / 2, 1.2, 0xf5d36a); }
function win(g, x, y, s, lit = true) { rr(g, x, y, s, s, 2.5, C.woodD); rr(g, x + 2, y + 2, s - 4, s - 4, 1.5, lit ? 0xffe7a1 : C.glass); g.fillStyle(C.woodD, 1); g.fillRect(x + s / 2 - 0.6, y + 2, 1.2, s - 4); }
function bush(g, x, y, r = 8) { circ(g, x, y, r, C.leafD); circ(g, x - r * 0.6, y + 2, r * 0.7, C.leaf); circ(g, x + r * 0.6, y + 2, r * 0.7, C.leaf); }
function tree(g, x, y, s = 1) { rr(g, x - 3 * s, y - 16 * s, 6 * s, 16 * s, 2, C.woodD); circ(g, x, y - 26 * s, 13 * s, C.leafD); circ(g, x - 7 * s, y - 20 * s, 9 * s, C.leaf); circ(g, x + 7 * s, y - 21 * s, 9 * s, C.leaf); }

// ───────── 廚房：湯攤 → 小木屋餐館 → 大餐廳 ─────────
function kitchen(g, tier) {
  const pot = (x, y, s = 1) => { ell(g, x, y, 22 * s, 6 * s, 0x000000, 0.12); rr(g, x - 10 * s, y - 14 * s, 20 * s, 14 * s, 6 * s, 0x6e6a68); rr(g, x - 11 * s, y - 15 * s, 22 * s, 4 * s, 2 * s, 0x8b8785); ell(g, x, y - 14 * s, 18 * s, 4 * s, 0xf2b36b); };
  if (tier === 1) {
    planks(g, -42, -26, 84, 26); // 攤位櫃台
    rr(g, -46, -30, 92, 6, 3, C.woodL);
    rr(g, -40, -64, 4, 40, 2, C.woodD); rr(g, 36, -64, 4, 40, 2, C.woodD);
    // 紅白條紋遮陽棚
    for (let i = 0; i < 7; i++) tri(g, -46 + i * 13.2, -64, -33 + i * 13.2, -64, -39.5 + i * 13.2, -46, i % 2 ? 0xffffff : C.roofRed);
    rr(g, -48, -70, 96, 8, 4, C.roofRed);
    pot(-14, -30, 1.1); pot(16, -30, 0.9);
  } else {
    const w = tier === 2 ? 96 : 120, h = tier === 2 ? 56 : 70;
    planks(g, -w / 2, -h, w, h, tier === 2 ? C.wood : C.woodL);
    roof(g, 0, -h, w, tier === 2 ? 40 : 46, tier === 2 ? C.roofRed : C.roofBrown, 10);
    rr(g, w / 2 - 30, -h - 40, 12, 28, 2, C.stoneD); rr(g, w / 2 - 32, -h - 44, 16, 6, 2, C.stone); // 煙囪
    door(g, -9, -30, 18, 30);
    win(g, -w / 2 + 10, -h + 14, 20); win(g, w / 2 - 30, -h + 14, 20);
    if (tier === 3) { win(g, -w / 2 + 10, -h + 38, 20); win(g, w / 2 - 30, -h + 38, 20); circ(g, -w / 2 - 6, -34, 4, 0xff9f6b); circ(g, w / 2 + 6, -34, 4, 0xff9f6b); }
    rr(g, -w / 2 + 2, -26, 20, 5, 2, C.woodD); pot(-w / 2 - 2, -2, 0.9);
    // 遮陽棚
    for (let i = 0; i < 5; i++) tri(g, -24 + i * 10, -32, -14 + i * 10, -32, -19 + i * 10, -22, i % 2 ? 0xffffff : C.roofRed);
  }
}

// ───────── 菜園：菜畦 → 籬笆菜園 + 小屋 → 玻璃溫室 ─────────
function garden(g, tier) {
  const row = (x, y, w, crop) => {
    rr(g, x, y, w, 12, 5, C.soil); rr(g, x, y + 8, w, 4, 2, C.soilD, 0.7);
    for (let i = 0; i < Math.floor(w / 16); i++) {
      const cx = x + 9 + i * 16;
      if (crop === 0) { circ(g, cx, y + 3, 4, C.leaf); tri(g, cx - 4, y + 3, cx + 4, y + 3, cx, y - 5, C.leafD); }
      else if (crop === 1) { circ(g, cx, y + 2, 6, 0x8fd07a); circ(g, cx, y + 2, 3.4, 0xb9e59c); }
      else { tri(g, cx - 4, y + 5, cx + 4, y + 5, cx, y - 6, 0xf0a273); circ(g, cx, y - 6, 2.4, C.leaf); }
    }
  };
  ell(g, 0, 2, 150, 20, 0x000000, 0.07);
  if (tier === 1) { row(-56, -16, 112, 0); row(-56, -2, 112, 0); return; }
  if (tier === 2) {
    row(-62, -14, 74, 1); row(-62, 0, 74, 2);
    planks(g, 20, -40, 44, 40); roof(g, 42, -40, 44, 24, C.roofGreen, 6); door(g, 36, -22, 14, 22); win(g, 50, -32, 10);
    for (let i = 0; i < 9; i++) { rr(g, -66 + i * 8, -22, 3, 24, 1, C.woodL); }
    rr(g, -68, -14, 80, 3, 1.5, C.woodL);
    return;
  }
  // tier 3：玻璃溫室
  rr(g, -62, -46, 124, 46, 6, C.glass, 0.85);
  ell(g, 0, -46, 124, 36, C.glass, 0.9); ell(g, 0, -50, 100, 20, 0xffffff, 0.45);
  g.lineStyle(2, 0xffffff, 0.9);
  for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 24, 0); g.lineTo(i * 24, -50); g.strokePath(); }
  rr(g, -62, -6, 124, 6, 3, C.woodD);
  for (let i = 0; i < 6; i++) { circ(g, -45 + i * 18, -14, 6, i % 2 ? 0x8fd07a : 0xff9fb5); circ(g, -45 + i * 18, -14, 2.5, 0xfff3b0); }
  bush(g, -74, -6, 7); bush(g, 74, -6, 7);
}

// ───────── 伐木場：原木堆 → 鋸木棚 → 水車大鋸木廠 ─────────
function lumber(g, tier) {
  const logs = (x, y, n) => { for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { const lx = x + (j - i / 2) * 11, ly = y - i * 9; ell(g, lx, ly, 18, 10, C.woodD); circ(g, lx + 7, ly, 4.5, C.woodL); circ(g, lx + 7, ly, 2, 0xd9a86a); } };
  tree(g, -58, -6, 1.1); tree(g, 62, -10, 0.9);
  if (tier === 1) {
    rr(g, -10, -16, 28, 16, 4, C.woodD); circ(g, 4, -16, 14, C.woodL); circ(g, 4, -16, 8, 0xd9a86a); // 樹墩
    logs(-34, -8, 3);
    return;
  }
  const w = tier === 2 ? 80 : 104;
  planks(g, -w / 2 + 14, -46, w, 46); roof(g, 14, -46, w, 30, C.roofBrown, 8);
  door(g, 2, -26, 18, 26);
  circ(g, w / 2 - 6, -28, 11, C.stoneL); circ(g, w / 2 - 6, -28, 5, C.stoneD); // 圓鋸
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; tri(g, w / 2 - 6 + Math.cos(a) * 9, -28 + Math.sin(a) * 9, w / 2 - 6 + Math.cos(a + 0.3) * 14, -28 + Math.sin(a + 0.3) * 14, w / 2 - 6 + Math.cos(a + 0.6) * 9, -28 + Math.sin(a + 0.6) * 9, C.stoneL); }
  logs(-w / 2 - 10, -4, tier === 2 ? 3 : 4);
  if (tier === 3) { // 水車
    circ(g, -w / 2 + 14, -26, 18, C.woodD); circ(g, -w / 2 + 14, -26, 14, C.cream, 0.0);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; rr(g, -w / 2 + 14 + Math.cos(a) * 14 - 3, -26 + Math.sin(a) * 14 - 3, 7, 7, 2, C.woodL); }
    circ(g, -w / 2 + 14, -26, 4, C.stone);
  }
}

// ───────── 碼頭：木棧橋 → 棧橋 + 小屋 + 小船 → 長棧橋、燈籠 ─────────
function dock(g, tier) {
  const w = tier === 1 ? 120 : 150;
  ell(g, 0, -4, w, 40, C.water); ell(g, -6, -8, w * 0.7, 24, 0xc6e9f4, 0.7);
  g.lineStyle(1.4, 0xffffff, 0.5); g.beginPath(); g.arc(-30, -2, 8, 3.4, 5.9, false); g.strokePath(); g.beginPath(); g.arc(34, -10, 6, 3.4, 5.9, false); g.strokePath();
  // 木棧橋
  const len = tier === 1 ? 64 : tier === 2 ? 84 : 104;
  planks(g, -len / 2 + 6, -10, len, 12, C.woodL);
  for (let i = 0; i < 5; i++) rr(g, -len / 2 + 10 + i * (len / 5), -2, 5, 12, 2, C.woodD);
  if (tier >= 2) {
    planks(g, -w / 2 + 2, -46, 36, 36); roof(g, -w / 2 + 20, -46, 36, 20, C.roofBlue, 5); door(g, -w / 2 + 12, -28, 12, 18);
    // 小船
    ell(g, 44, -6, 36, 11, 0xe2a76d); rr(g, 28, -10, 32, 5, 2, C.woodL); tri(g, 44, -12, 44, -34, 58, -12, 0xffffff); rr(g, 43, -34, 2, 24, 1, C.woodD);
  }
  if (tier === 3) { rr(g, -len / 2 + 6, -34, 3, 24, 1, C.woodD); circ(g, -len / 2 + 7.5, -36, 5, 0xff9f6b); rr(g, len / 2 + 3, -34, 3, 24, 1, C.woodD); circ(g, len / 2 + 4.5, -36, 5, 0xff9f6b); }
  rr(g, -len / 2 + 14, -22, 10, 12, 3, C.stoneD); ell(g, -len / 2 + 19, -22, 10, 4, 0x4a8fb0); // 水桶
}

// ───────── 礦坑：岩洞 → 木架礦洞 + 礦車 → 水晶大礦坑 ─────────
function mine(g, tier) {
  const rock = (x, y, w, h, c) => { ell(g, x, y, w, h, c); ell(g, x - w * 0.15, y - h * 0.18, w * 0.5, h * 0.35, 0xffffff, 0.12); };
  rock(0, -26, 128, 82, C.stone); rock(-44, -16, 62, 44, C.stoneD); rock(48, -14, 64, 40, C.stoneD);
  ell(g, 0, -4, 120, 16, C.stoneD, 0.5);
  // 洞口
  rr(g, -22, -46, 44, 46, 18, 0x4a4553); ell(g, 0, -30, 34, 40, 0x2f2b38);
  if (tier >= 2) {
    rr(g, -28, -50, 6, 50, 2, C.woodD); rr(g, 22, -50, 6, 50, 2, C.woodD); rr(g, -30, -54, 60, 7, 3, C.woodL);
    circ(g, -25, -58, 3.5, 0xfff3b0); circ(g, 25, -58, 3.5, 0xfff3b0);
    // 礦車
    rr(g, 34, -16, 28, 14, 4, 0x8b8785); rr(g, 33, -19, 30, 4, 2, 0xa6a3a1); circ(g, 40, -2, 4, C.woodD); circ(g, 56, -2, 4, C.woodD);
    ell(g, 48, -18, 22, 7, 0x5b5560); for (let i = 0; i < 3; i++) circ(g, 41 + i * 7, -21, 3.2, 0xc5c9cd);
  }
  if (tier === 3) {
    const crystal = (x, y, s, c) => { tri(g, x - 5 * s, y, x, y - 24 * s, x + 5 * s, y, c); tri(g, x - 5 * s, y, x, y - 24 * s, x, y, 0xffffff, 0.25); };
    crystal(-56, -6, 1, 0x9fd3f6); crystal(-48, -4, 0.7, 0xc7a8ff); crystal(60, -26, 0.9, 0xff9fb5); crystal(-8, -62, 0.8, 0x9fe5c8);
  }
}

const PAINTERS = { kitchen, garden, lumber, dock, mine };

/** 在 g 上畫出建築（先 clear 再呼叫） */
export function paintBuilding(g, type, tier) {
  const fn = PAINTERS[type];
  if (fn) fn(g, tier);
}

/** 建築頂端高度（放標籤 / 狀態泡泡用） */
export function buildingHeight(type, tier) {
  const base = { kitchen: [70, 100, 118], garden: [20, 50, 70], lumber: [44, 64, 70], dock: [30, 56, 60], mine: [66, 78, 82] }[type] || [60, 80, 90];
  return base[tier - 1] || base[0];
}

/** 動態特效錨點（相對建築底部中心） */
export const FX_ANCHORS = {
  kitchen: { smoke: t => (t === 1 ? [-14, -46] : [t === 2 ? 18 : 28, -t * 22 - 50]), steam: [-14, -46] },
  lumber: { chips: [-14, -10] },
  mine: { sparks: [-4, -22] },
  dock: { ripple: [0, -2] },
  garden: { drops: [0, -14] },
};
