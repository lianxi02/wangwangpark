import Phaser from 'phaser';
import { ChibiDog, FONT } from './ChibiDog.js';
import { paintBuilding, buildingHeight, FX_ANCHORS } from './BuildingPainter.js';

export const W = 640, H = 440;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const tierOf = level => (level <= 2 ? 1 : level <= 5 ? 2 : 3);

// 6 塊土地（前 3 塊在後排，開墾後在前排）與每座建築的 4 個工作位（相對建築底部中心）
export const PLOT_POS = [
  { x: 110, y: 178 }, { x: 320, y: 178 }, { x: 530, y: 178 },
  { x: 110, y: 348 }, { x: 320, y: 348 }, { x: 530, y: 348 },
];
export const SLOT_OFFSETS = [[-46, 24], [-15, 28], [16, 24], [47, 28]];
const REST_BOUNDS = { minX: 40, maxX: 600, minY: 394, maxY: 428 };
const DECOR_SPOTS = [
  [36, 414], [604, 416], [215, 408], [430, 410], [320, 428], [110, 268], [530, 268], [215, 270], [428, 270], [60, 306], [585, 306], [170, 428], [470, 428],
];
const DECOR_META = {
  flower: { size: 26, sway: 0.05 }, tree: { size: 54, sway: 0.02 }, ball: { size: 22 }, bone: { size: 22 }, bench: { size: 34 },
  house: { size: 40 }, fountain: { size: 44, water: true }, rainbow: { size: 66 }, tent: { size: 42 }, lamp: { size: 42, glow: true },
};

/**
 * 村莊場景（邏輯尺寸固定 640×440，再依容器縮放）。
 * 《貓咪和湯》童話森林空地風格：粉彩晨光天空、層疊遠林、蜿蜒奶油石徑、櫻花與暖杏果樹、飄落花瓣與光點。
 */
export function makeVillageScene(bridge) {
  return class VillageScene extends Phaser.Scene {
    constructor() {
      super({ key: 'VillageScene' });
      this.actors = new Map();
      this.plotViews = [];
      this.decor = new Map();
      this.res = 2;
      this.initialDone = false;
    }

    create() {
      this.root = this.add.container(0, 0);
      this.bgG = this.add.graphics();
      this.cloudLayer = this.add.container(0, 0);
      this.plotLayer = this.add.container(0, 0);
      this.actorLayer = this.add.container(0, 0);
      this.fxLayer = this.add.container(0, 0);
      this.root.add([this.bgG, this.cloudLayer, this.plotLayer, this.actorLayer, this.fxLayer]);
      bridge.scene = this;
      this.applyLayout(bridge.size.w, bridge.size.h, bridge.dpr);
      this.drawBackground();
      for (let i = 0; i < PLOT_POS.length; i++) this.plotViews.push(this.createPlotView(i));
      if (bridge.pending) this.applyState(bridge.pending, true);
      this.initialDone = true;
      if (bridge.paused) this.scene.pause();
      this.events.once('shutdown', () => { if (bridge.scene === this) bridge.scene = null; });
    }

    // ───────── 版面（固定邏輯尺寸 → 依容器等比縮放）─────────
    applyLayout(w, h, dpr) {
      const k = Math.min(w / W, h / H);
      this.k = k; this.dpr = dpr;
      this.res = Math.max(1, k * dpr);
      this.root.setScale(k * dpr);
      this.root.setPosition(((w - W * k) / 2) * dpr, ((h - H * k) / 2) * dpr);
    }

    // ───────── 背景（貓咪和湯風童話森林空地）─────────
    drawBackground() {
      const g = this.bgG;
      g.clear();
      let seed = 11;
      const r = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
      const mix = (a, b, t) => {
        const c = (x, y) => Math.round(x + (y - x) * t);
        return (c((a >> 16) & 255, (b >> 16) & 255) << 16) | (c((a >> 8) & 255, (b >> 8) & 255) << 8) | c(a & 255, b & 255);
      };

      // 1. 天空：粉嫩薄荷藍 → 奶油蜜桃的柔霧水彩漸層
      const stops = [0xc2e6f0, 0xd8efea, 0xf2f0dc, 0xffe8cd];
      for (let i = 0; i < 24; i++) {
        const u = (i / 23) * (stops.length - 1);
        const idx = Math.min(stops.length - 2, Math.floor(u));
        g.fillStyle(mix(stops[idx], stops[idx + 1], u - idx), 1);
        g.fillRect(0, i * 6, W, 7);
      }

      // 暖陽與柔和斜射光束（森林空地的晨光感）
      g.fillStyle(0xfff5c9, 0.14);
      g.fillTriangle(515, 34, 240, 290, 380, 310);
      g.fillTriangle(515, 34, 410, 310, 560, 290);
      [[518, 36, 56, 0.1], [518, 36, 40, 0.18], [518, 36, 26, 0.92]].forEach(([x, y, rr, al], i) => {
        g.fillStyle(i === 2 ? 0xffeaa8 : 0xfff6cf, al);
        g.fillCircle(x, y, rr);
      });

      // 2. 遠方薄霧樹林剪影 & 柔和水彩山丘
      const mistTree = (x, y, s, col) => {
        g.fillStyle(col, 0.85);
        g.fillCircle(x, y - 16 * s, 14 * s);
        g.fillCircle(x - 10 * s, y - 9 * s, 10 * s);
        g.fillCircle(x + 10 * s, y - 10 * s, 10 * s);
      };
      for (let x = -10; x <= W + 20; x += 26) {
        mistTree(x, 118 + Math.sin(x * 0.04) * 5, 0.78 + r() * 0.35, x % 52 === 0 ? 0xc6e2be : 0xb8d9b3);
      }
      const hill = (x, y, w, h, c) => {
        g.fillStyle(c, 1); g.fillEllipse(x, y, w, h);
        g.fillStyle(mix(c, 0xffffff, 0.25), 0.55); g.fillEllipse(x - w * 0.08, y - h * 0.16, w * 0.6, h * 0.35);
      };
      hill(120, 134, 380, 88, 0xcbe4b8);
      hill(420, 138, 430, 96, 0xbcdca8);
      hill(600, 130, 260, 78, 0xd4e8c0);

      // 3. 溫暖柔和草地基底 + 水彩草坪色塊 + 陽光光斑
      g.fillStyle(0xb3db95, 1);
      g.fillRect(0, 118, W, H - 118);

      // 柔和的草地色差斑塊（取代生硬直線割草條）
      const patches = [
        [95, 195, 210, 74, 0xc1e4a2, 0.55], [335, 192, 230, 78, 0xc5e6a6, 0.5], [535, 204, 190, 70, 0xa8d38a, 0.45],
        [185, 315, 270, 88, 0xc2e4a3, 0.5], [475, 318, 250, 84, 0xabd58e, 0.45], [320, 410, 520, 72, 0xbfe29f, 0.6],
      ];
      patches.forEach(([x, y, w, h, c, a]) => { g.fillStyle(c, a); g.fillEllipse(x, y, w, h); });

      // 溫暖陽光光斑
      [[210, 224, 96, 36], [425, 236, 110, 40], [315, 312, 130, 44], [150, 398, 120, 32], [490, 396, 110, 32]].forEach(([x, y, w, h]) => {
        g.fillStyle(0xfff7cf, 0.2); g.fillEllipse(x, y, w, h);
      });

      // 4. 蜿蜒的奶油砂石小路（自然串聯前後排 6 塊地與休息區）
      const pathNodes = [];
      for (let i = 0; i <= 26; i++) {
        const px = 44 + (i / 26) * 552;
        const py = 258 + Math.sin(i * 0.45) * 8;
        pathNodes.push([px, py]);
      }
      // 路徑外緣暖沙色陰影
      g.fillStyle(0xe2cca0, 0.95);
      pathNodes.forEach(([px, py]) => g.fillEllipse(px, py + 2, 38, 24));
      [110, 320, 530].forEach(x => g.fillRoundedRect(x - 14, 192, 28, 124, 14));
      for (let i = 0; i <= 22; i++) {
        const px = 62 + (i / 22) * 516;
        const py = 392 + Math.sin(i * 0.5) * 4;
        g.fillEllipse(px, py + 2, 34, 19);
      }
      // 路徑內層柔和奶油色
      g.fillStyle(0xf8ecd0, 1);
      pathNodes.forEach(([px, py]) => g.fillEllipse(px, py, 32, 19));
      [110, 320, 530].forEach(x => g.fillRoundedRect(x - 10.5, 194, 21, 120, 10.5));
      for (let i = 0; i <= 22; i++) {
        const px = 62 + (i / 22) * 516;
        const py = 392 + Math.sin(i * 0.5) * 4;
        g.fillEllipse(px, py, 28, 14);
      }
      // 圓潤小踏石與碎石點綴
      for (let i = 0; i < 28; i++) {
        const x = 48 + i * 20 + (i % 2) * 4;
        const y = 258 + Math.sin((i / 28) * 11) * 7 + ((i % 3) - 1) * 2.5;
        g.fillStyle(i % 2 ? 0xebdab2 : 0xe3cf9f, 0.9);
        g.fillEllipse(x, y, 8.5, 4.6);
      }
      for (let i = 0; i < 22; i++) {
        const x = 74 + i * 22.5;
        g.fillStyle(i % 2 ? 0xebdab2 : 0xe4d1a3, 0.85);
        g.fillEllipse(x, 392 + (i % 2) * 2.2, 7.5, 3.8);
      }

      // 5. 森林小路邊的可愛木牌、樹樁與磨菇
      const stump = (x, y, s = 1) => {
        g.fillStyle(0x4c5834, 0.14); g.fillEllipse(x, y + 2, 20 * s, 6 * s);
        g.fillStyle(0xa7774a, 1); g.fillRoundedRect(x - 7 * s, y - 9 * s, 14 * s, 10 * s, 3);
        g.fillStyle(0xe6be8a, 1); g.fillEllipse(x, y - 9 * s, 14 * s, 6 * s);
        g.lineStyle(1, 0x835935, 0.6); g.strokeEllipse(x, y - 9 * s, 8 * s, 3.2 * s);
      };
      const shroom = (x, y, s = 1, pink = true) => {
        g.fillStyle(0xfff4e2, 1); g.fillRoundedRect(x - 2.2 * s, y - 6 * s, 4.4 * s, 6 * s, 2);
        g.fillStyle(pink ? 0xf28787 : 0xf4b678, 1); g.fillEllipse(x, y - 7 * s, 12 * s, 8 * s);
        g.fillStyle(0xfffaf2, 0.95); g.fillCircle(x - 2.6 * s, y - 8 * s, 1.3 * s); g.fillCircle(x + 2.4 * s, y - 6.8 * s, 1 * s);
      };
      stump(214, 246, 0.9); shroom(224, 248, 0.85, true);
      stump(426, 244, 0.85); shroom(415, 247, 0.8, false);
      [[158, 232], [484, 234], [38, 344], [602, 346]].forEach(([x, y], i) => shroom(x, y, 0.9 + (i % 2) * 0.18, i % 2 === 0));

      // 小木頭路標
      g.fillStyle(0x4c5834, 0.14); g.fillEllipse(264, 250, 14, 4.5);
      g.fillStyle(0x9a6d44, 1); g.fillRoundedRect(262, 231, 4, 19, 1.5);
      g.fillStyle(0xd6a572, 1); g.fillRoundedRect(253, 227, 22, 9, 3);
      g.lineStyle(1, 0x7d5533, 0.7); g.strokeRoundedRect(253, 227, 22, 9, 3);

      // 6. 童話風圓滾滾森林大樹（粉嫩櫻花樹 + 暖杏樹 + 青苔綠樹）
      const tree = (x, y, s, style) => {
        g.fillStyle(0x4c5834, 0.12); g.fillEllipse(x, y + 1.5, 38 * s, 10 * s);
        g.fillStyle(0xa8784e, 1); g.fillRoundedRect(x - 4 * s, y - 22 * s, 8 * s, 22 * s, 3.5);
        g.fillStyle(0x8c5e3a, 0.45); g.fillRoundedRect(x + 0.5 * s, y - 20 * s, 3 * s, 19 * s, 1.5);
        const pal = style === 'sakura'
          ? { sh: 0xf29cb8, main: 0xffc2d4, hi: 0xffe2eb, dot: 0xffffff }
          : style === 'apricot'
          ? { sh: 0xe6a76c, main: 0xf9c88b, hi: 0xffe4ba, dot: 0xfff8e2 }
          : { sh: 0x5ea562, main: 0x80c67c, hi: 0xa4dc98, dot: 0xdaf2c6 };
        g.fillStyle(pal.sh, 1); g.fillCircle(x, y - 28 * s, 17.5 * s);
        g.fillStyle(pal.main, 1);
        g.fillCircle(x - 9.5 * s, y - 25 * s, 12.2 * s);
        g.fillCircle(x + 9.5 * s, y - 25 * s, 12.2 * s);
        g.fillCircle(x, y - 35 * s, 14.5 * s);
        g.fillStyle(pal.hi, 1);
        g.fillCircle(x - 5.5 * s, y - 39 * s, 5.8 * s);
        g.fillCircle(x + 6.5 * s, y - 32 * s, 3.8 * s);
        g.fillStyle(pal.dot, 0.9);
        g.fillCircle(x - 9 * s, y - 28 * s, 1.6 * s);
        g.fillCircle(x + 5 * s, y - 38 * s, 1.4 * s);
        g.fillCircle(x + 11 * s, y - 24 * s, 1.3 * s);
      };
      tree(20, 148, 1.02, 'sakura');
      tree(622, 152, 1.06, 'green');
      tree(16, 298, 0.92, 'green');
      tree(628, 302, 0.96, 'sakura');
      tree(26, 434, 1.12, 'sakura');
      tree(614, 436, 1.1, 'apricot');

      // 圓圓的漿果花灌木
      const bush = (x, y, s) => {
        g.fillStyle(0x4c5834, 0.1); g.fillEllipse(x, y + 1, 30 * s, 7 * s);
        g.fillStyle(0x6db66e, 1); g.fillCircle(x, y - 7 * s, 8.8 * s);
        g.fillStyle(0x88cf82, 1); g.fillCircle(x - 7 * s, y - 4.5 * s, 7 * s); g.fillCircle(x + 7 * s, y - 4.5 * s, 7 * s);
        g.fillStyle(0xa9e29c, 1); g.fillCircle(x - 2 * s, y - 10.5 * s, 3.4 * s);
        g.fillStyle(0xff9eb6, 0.95); g.fillCircle(x + 6 * s, y - 7.5 * s, 1.6 * s); g.fillCircle(x - 6.5 * s, y - 4 * s, 1.6 * s);
      };
      [[204, 146], [436, 148], [62, 232], [578, 232], [206, 332], [434, 334], [64, 380], [576, 382]].forEach(([x, y], i) => bush(x, y, 0.85 + (i % 3) * 0.1));

      // 五瓣小花 & 三葉草小草叢
      const tuft = (x, y, c) => {
        g.fillStyle(c, 1);
        g.fillTriangle(x - 4, y, x - 2, y - 7, x, y);
        g.fillTriangle(x - 1, y, x + 1, y - 9, x + 3, y);
        g.fillTriangle(x + 2, y, x + 5, y - 6, x + 6, y);
      };
      const cols = [0xffa3ba, 0xffd773, 0xfffdf7, 0xc9aeff, 0xffbe90];
      for (let i = 0; i < 62; i++) {
        const x = 22 + r() * 596, y = 128 + r() * 304;
        const nearPlot = PLOT_POS.some(p => Math.abs(x - p.x) < 92 && y > p.y - 125 && y < p.y + 52);
        const onPath = Math.abs(y - 258) < 20 || (y > 382 && y < 404);
        if (nearPlot || onPath) { r(); continue; }
        if (i % 4 === 0) { tuft(x, y, 0x8ec776); continue; }
        const c = cols[i % cols.length];
        g.fillStyle(c, 1);
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + 0.3;
          g.fillCircle(x + Math.cos(a) * 2.2, y + Math.sin(a) * 2.2, 1.75);
        }
        g.fillStyle(0xfff2a8, 1); g.fillCircle(x, y, 1.3);
      }

      // 7. 底部溫馨奶油木柵欄（柔和奶木色 + 圓柱頂端陰影）
      g.fillStyle(0xdec59d, 1); g.fillRect(0, H - 10, W, 4);
      g.fillStyle(0xf9eedb, 1); g.fillRect(0, H - 10, W, 2.5);
      for (let x = 8; x < W; x += 18) {
        g.fillStyle(0xdec59d, 1); g.fillRoundedRect(x + 0.8, H - 15, 9, 15, 3.2);
        g.fillStyle(0xfff7ea, 1); g.fillRoundedRect(x, H - 15.5, 8.6, 14.5, 3.2);
      }

      // 8. 雲朵：純淨軟綿的水彩棉花雲（無卡通五官，更貼近貓咪和湯繪本感）
      this.cloudLayer.removeAll(true);
      [[96, 36, 1.05], [310, 24, 0.82], [448, 56, 1.0]].forEach(([x, y, s]) => {
        const c = this.add.graphics();
        c.fillStyle(0xffe6d8, 0.55);
        c.fillRoundedRect(-25 * s, 4 * s, 50 * s, 10 * s, 5 * s);
        c.fillStyle(0xfffcf6, 0.94);
        c.fillCircle(0, -1 * s, 11 * s);
        c.fillCircle(-15 * s, 3 * s, 8.2 * s);
        c.fillCircle(16 * s, 3 * s, 9 * s);
        c.fillCircle(6 * s, -7 * s, 10 * s);
        c.fillRoundedRect(-24 * s, 2 * s, 48 * s, 10 * s, 5 * s);
        c.setPosition(x, y);
        c.speed = rnd(1.8, 4.2);
        this.cloudLayer.add(c);
      });

      // 9. 蝴蝶 & 飄浮櫻花花瓣（動態療癒氛圍）
      (this.butterflies || []).forEach(b => b.g.destroy());
      this.butterflies = [];
      [[0xffa6c4, 155, 218], [0xffd873, 404, 304], [0xc2b0ff, 558, 156]].forEach(([c, x, y]) => {
        const bg = this.add.graphics();
        bg.fillStyle(c, 1); bg.fillEllipse(-2.6, -1, 5.2, 6.4); bg.fillEllipse(2.6, -1, 5.2, 6.4);
        bg.fillStyle(c, 0.8); bg.fillEllipse(-2, 2, 3.6, 4); bg.fillEllipse(2, 2, 3.6, 4);
        bg.fillStyle(0x6b4a3b, 1); bg.fillRoundedRect(-0.6, -3, 1.2, 8, 0.6);
        this.fxLayer.add(bg);
        this.butterflies.push({ g: bg, cx: x, cy: y, ph: rnd(0, 6.28), sp: rnd(0.5, 0.85) });
      });

      (this.petals || []).forEach(p => p.g.destroy());
      this.petals = [];
      for (let i = 0; i < 10; i++) {
        const pg = this.add.graphics();
        const isMote = i % 3 === 0;
        if (isMote) {
          pg.fillStyle(0xfff6be, 0.65); pg.fillCircle(0, 0, 1.8);
        } else {
          pg.fillStyle(i % 2 ? 0xffbfd3 : 0xffd6e3, 0.82); pg.fillEllipse(0, 0, 4.4, 2.6);
        }
        const px = rnd(20, W - 20), py = rnd(30, H - 40);
        pg.setPosition(px, py);
        this.fxLayer.add(pg);
        this.petals.push({ g: pg, x: px, y: py, vx: rnd(4, 10), vy: rnd(5, 11), ph: rnd(0, 6.28), isMote });
      }
    }

    // ───────── 土地 / 建築 ─────────
    createPlotView(i) {
      const pos = PLOT_POS[i];
      const node = this.add.container(pos.x, pos.y);
      const ground = this.add.graphics();
      const bld = this.add.graphics();
      const sel = this.add.graphics(); sel.setVisible(false);
      sel.lineStyle(2.5, 0xffffff, 0.95); sel.strokeEllipse(0, 6, 184, 50);
      sel.fillStyle(0xffffff, 0.18); sel.fillEllipse(0, 6, 184, 50);
      const pill = this.add.graphics();
      const label = this.add.text(0, 52, '', { fontFamily: FONT, fontSize: '11px', fontStyle: 'bold', color: '#7a5a45' }).setOrigin(0.5).setResolution(this.res);
      const big = this.add.text(0, -26, '', { fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5).setResolution(this.res);
      const hint = this.add.text(0, -80, '', { fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#7a5a45', backgroundColor: '#fffaf0ee', padding: { x: 6, y: 3 } }).setOrigin(0.5).setResolution(this.res).setVisible(false);
      const zone = this.add.zone(0, -42, 160, 110);
      zone.setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => bridge.onPlotTap?.(i));
      node.add([ground, bld, sel, pill, label, big, hint, zone]);
      this.plotLayer.add(node);
      return { i, node, ground, bld, sel, pill, label, big, hint, zone, sig: '', type: null, tier: 1, smokeT: rnd(0, 1), rippleT: rnd(0, 1), active: false, h: 60, pos };
    }

    redrawPlot(v, pl, unlocked, cost, animate) {
      v.ground.clear(); v.bld.clear();
      v.big.setText('');
      if (!unlocked) {
        v.ground.fillStyle(0x6f6a64, 0.25); v.ground.fillEllipse(0, 4, 160, 42);
        v.big.setText('🔒').setFontSize(30).setAlpha(0.9);
        v.type = null;
        return;
      }
      if (!pl) {
        v.ground.fillStyle(0xfff9ee, 0.34); v.ground.fillEllipse(0, 4, 150, 40);
        v.ground.lineStyle(2, 0xffffff, 0.85);
        v.ground.strokeEllipse(0, 4, 150, 40);
        v.big.setText('＋').setFontSize(36).setAlpha(0.95);
        v.type = null;
        return;
      }
      // 溫潤青苔草地空地底墊
      v.ground.fillStyle(0x8ec578, 0.48); v.ground.fillEllipse(0, 6, 174, 48);
      v.ground.fillStyle(0xa7d98e, 0.42); v.ground.fillEllipse(0, 5, 150, 38);
      v.ground.fillStyle(0x4c5834, 0.08); v.ground.fillEllipse(0, 8, 130, 22);
      paintBuilding(v.bld, pl.type, tierOf(pl.level));
      v.type = pl.type; v.tier = tierOf(pl.level);
      v.h = buildingHeight(pl.type, v.tier);
      v.hint.setPosition(0, -v.h - 16);
      if (animate) {
        v.bld.setScale(0.2); v.bld.setAlpha(0.2);
        this.tweens.add({ targets: v.bld, scale: 1, alpha: 1, duration: 450, ease: 'Back.easeOut' });
        for (let k = 0; k < 6; k++) this.spawnHeart(v.pos.x + rnd(-40, 40), v.pos.y - rnd(20, 70));
      }
    }

    syncPlots(state) {
      const unlockedN = state.plotsUnlocked ?? 3;
      for (let i = 0; i < PLOT_POS.length; i++) {
        const v = this.plotViews[i], pl = state.plots?.[i] || null, unlocked = i < unlockedN;
        const sig = !unlocked ? 'locked' : pl ? `${pl.type}:${tierOf(pl.level)}` : 'empty';
        if (sig !== v.sig) { this.redrawPlot(v, pl, unlocked, state.unlockCost, this.initialDone && v.sig && v.sig !== 'locked' && sig !== 'empty' && sig !== 'locked'); v.sig = sig; }
        let text = '';
        if (!unlocked) text = state.unlockCost != null && i === unlockedN ? `開墾 🪙${state.unlockCost}` : '未開墾';
        else if (!pl) text = '空地';
        else text = `${state.names?.[pl.type] || pl.type}  Lv.${pl.level}`;
        v.label.setText(text);
        const w = (v.label.width || 60) + 16;
        v.pill.clear();
        v.pill.fillStyle(pl ? 0xfffaf0 : 0xffffff, pl ? 0.94 : 0.72); v.pill.fillRoundedRect(-w / 2, 52 - 10, w, 20, 10);
        v.pill.lineStyle(1.2, pl ? 0xe8c9a8 : 0xd8e8c8, 1); v.pill.strokeRoundedRect(-w / 2, 52 - 10, w, 20, 10);
        const nostaff = !!pl && !(pl.workers?.length);
        const starved = !!pl && pl.type === 'kitchen' && !nostaff && !!state.starved;
        v.hint.setVisible(nostaff || starved);
        if (nostaff) v.hint.setText('💤 缺人手'); else if (starved) v.hint.setText('❗ 食材不足');
        v.active = !!pl && !nostaff;
        v.sel.setVisible(state.selectedPlot === i);
      }
    }

    // ───────── 狗狗 ─────────
    syncDogs(state) {
      const assign = new Map();
      (state.plots || []).forEach((pl, i) => {
        if (!pl) return;
        (pl.workers || []).forEach((id, slot) => {
          const off = SLOT_OFFSETS[slot] || SLOT_OFFSETS[0], pos = PLOT_POS[i];
          assign.set(id, { plot: i, slot, role: pl.type, x: pos.x + off[0], y: pos.y + off[1], faceDir: off[0] > 4 ? -1 : 1 });
        });
      });
      const ids = new Set((state.dogs || []).map(d => d.id));
      this.actors.forEach((a, id) => { if (!ids.has(id) && !a.leaving) { a.leaving = true; a.leaveT = 0; } });
      (state.dogs || []).forEach(info => {
        let a = this.actors.get(info.id);
        if (!a) {
          a = new ChibiDog(this, this.actorLayer, info, { animateIn: this.initialDone });
          a.setBounds(REST_BOUNDS);
          const as = assign.get(info.id);
          if (as && !this.initialDone) { a.placeAt(as.x, as.y); }
          else a.placeAt(rnd(REST_BOUNDS.minX, REST_BOUNDS.maxX), rnd(REST_BOUNDS.minY, REST_BOUNDS.maxY));
          if (!as) a.setState('idle', rnd(0.5, 2));
          this.actors.set(info.id, a);
        }
        a.setAssign(assign.get(info.id) || null);
        if (assign.get(info.id) && a.state === 'idle' && Math.hypot(a.x - a.assign.x, a.y - a.assign.y) < 3) a.setState('work', 1e9);
        a.setCare(state.stats?.[info.id]);
      });
    }

    // ───────── 裝飾（購買後自動擺放，提升舒適度）─────────
    syncDecor(state) {
      const list = state.decor || [];
      this.decor.forEach((d, id) => { if (!list.includes(id)) { d.node.destroy(); this.decor.delete(id); } });
      list.forEach((id, idx) => {
        if (this.decor.has(id) || idx >= DECOR_SPOTS.length) return;
        const meta = DECOR_META[id] || { size: 32 };
        const [x, y] = DECOR_SPOTS[idx];
        const node = this.add.container(x, y);
        const shadow = this.add.ellipse(0, 1, meta.size * 0.8, meta.size * 0.2, 0x4d5633, 0.2);
        const glow = meta.glow ? this.add.circle(0, -meta.size * 0.8, meta.size * 0.9, 0xfff2a8, 0.1) : null;
        const txt = this.add.text(0, 2, state.catalog?.[id]?.emoji || '✨', { fontFamily: FONT, fontSize: `${meta.size}px` }).setOrigin(0.5, 1).setResolution(this.res);
        node.add(glow ? [shadow, glow, txt] : [shadow, txt]);
        this.actorLayer.add(node);
        if (this.initialDone) { node.setScale(0.2); this.tweens.add({ targets: node, scale: 1, duration: 420, ease: 'Back.easeOut' }); }
        this.decor.set(id, { node, txt, glow, meta, t: rnd(0, 6), waterT: 0, x, y });
      });
    }

    /** state：見 main.js 的 syncEngine() */
    applyState(state) {
      if (!this.root) return;
      this.syncPlots(state);
      this.syncDogs(state);
      this.syncDecor(state);
    }

    // ───────── 互動 ─────────
    petDog(actor) {
      if (actor.pet(this.time.now / 1000)) bridge.onDogTap?.(actor.id, actor.name);
    }

    feedDog(dogId, emoji = '🍖') {
      const a = this.actors.get(dogId);
      if (!a || a.leaving) return false;
      a.eat();
      const x = a.x + a.dir * 20, y = a.y - 4;
      const t = this.makeText(x, y - 40, emoji, { fontSize: '20px' }).setOrigin(0.5, 1);
      this.tweens.add({ targets: t, y, duration: 380, ease: 'Bounce.easeOut' });
      this.tweens.add({ targets: t, alpha: 0, delay: 1800, duration: 400, onComplete: () => t.destroy() });
      return true;
    }

    /** 產量飄字：[{ plot, text, color }] */
    popups(list) {
      (list || []).forEach(p => {
        const v = this.plotViews[p.plot]; if (!v || !v.type) return;
        const t = this.makeText(v.pos.x + rnd(-14, 14), v.pos.y - v.h - 4, p.text, { fontSize: '13px', fontStyle: 'bold', color: p.color || '#c98a3c', stroke: '#fffaf0', strokeThickness: 3 });
        this.tweens.add({ targets: t, y: t.y - 26, alpha: 0, duration: 1500, ease: 'Sine.easeOut', onComplete: () => t.destroy() });
      });
    }

    // ───────── 特效 ─────────
    makeText(x, y, str, style) {
      const t = this.add.text(x, y, str, { fontFamily: FONT, ...style }).setOrigin(0.5).setResolution(this.res);
      this.fxLayer.add(t);
      return t;
    }
    spawnHeart(x, y) {
      const colors = ['#ff7f9d', '#ff9fb5', '#ffb36b'];
      const t = this.makeText(x, y, '♥', { fontSize: '14px', color: colors[Math.floor(Math.random() * colors.length)] }).setScale(0.6);
      this.tweens.add({ targets: t, y: y - rnd(24, 40), x: x + rnd(-12, 12), alpha: 0, scale: 1.2, duration: rnd(800, 1100), ease: 'Sine.easeOut', onComplete: () => t.destroy() });
    }
    spawnNote(x, y) {
      const t = this.makeText(x, y, '♪', { fontSize: '16px', fontStyle: 'bold', color: '#e59a5b' });
      this.tweens.add({ targets: t, y: y - 28, x: x + rnd(-10, 14), alpha: 0, duration: 1300, ease: 'Sine.easeOut', onComplete: () => t.destroy() });
    }
    spawnZ(x, y) {
      const t = this.makeText(x, y, 'z', { fontSize: '13px', fontStyle: 'italic bold', color: '#8aa6c9' });
      this.tweens.add({ targets: t, y: y - 24, x: x + 8, alpha: 0, scale: 1.5, duration: 1500, ease: 'Sine.easeOut', onComplete: () => t.destroy() });
    }
    spawnBubble(x, y, str, small = false) {
      if (small) {
        const t = this.makeText(x, y, str, { fontSize: '18px' });
        this.tweens.add({ targets: t, y: y - 18, alpha: 0, duration: 1100, ease: 'Sine.easeOut', onComplete: () => t.destroy() });
        return;
      }
      const t = this.makeText(0, 0, str, { fontSize: '11px', fontStyle: 'bold', color: '#7a5a45' });
      const w = t.width + 14, h = 20;
      const g = this.add.graphics();
      g.fillStyle(0xfffaf0, 0.96); g.fillRoundedRect(-w / 2, -h / 2, w, h, 10);
      g.lineStyle(1.2, 0xe8c9a8, 1); g.strokeRoundedRect(-w / 2, -h / 2, w, h, 10);
      g.fillTriangle(-4, h / 2 - 1, 4, h / 2 - 1, 0, h / 2 + 5);
      const box = this.add.container(x, y, [g, t]);
      this.fxLayer.add(box);
      this.tweens.add({ targets: box, y: y - 10, duration: 1300, ease: 'Sine.easeOut' });
      this.tweens.add({ targets: box, alpha: 0, delay: 900, duration: 400, onComplete: () => box.destroy() });
    }
    puff(x, y, color, r, rise, dur, a = 0.7) {
      const c = this.add.circle(x, y, r, color, a);
      this.fxLayer.add(c);
      this.tweens.add({ targets: c, y: y - rise, scale: 2, alpha: 0, duration: dur, ease: 'Sine.easeOut', onComplete: () => c.destroy() });
    }
    onWorkImpact(actor) {
      const x = actor.x + actor.dir * 18, y = actor.y - 8;
      if (actor.role === 'lumber') {
        for (let i = 0; i < 4; i++) {
          const c = this.add.rectangle(x, y, 4, 2.5, 0xd9a86a); this.fxLayer.add(c);
          this.tweens.add({ targets: c, x: x + actor.dir * rnd(6, 22), y: y - rnd(6, 20), angle: rnd(-180, 180), alpha: 0, duration: 520, ease: 'Quad.easeOut', onComplete: () => c.destroy() });
        }
      } else if (actor.role === 'mine') {
        for (let i = 0; i < 4; i++) {
          const c = this.add.circle(x, y - 4, 1.8, 0xffe38a); this.fxLayer.add(c);
          this.tweens.add({ targets: c, x: x + rnd(-16, 16), y: y - rnd(4, 20), alpha: 0, duration: 420, ease: 'Quad.easeOut', onComplete: () => c.destroy() });
        }
      } else if (actor.role === 'garden') {
        for (let i = 0; i < 3; i++) {
          const c = this.add.circle(x + actor.dir * 8 + rnd(-3, 3), y - 14, 1.6, 0x9fd3f6); this.fxLayer.add(c);
          this.tweens.add({ targets: c, y: y + 4, alpha: 0, duration: 520, ease: 'Quad.easeIn', onComplete: () => c.destroy() });
        }
      }
    }

    // ───────── 每幀 ─────────
    update(time, delta) {
      const dt = Math.min(delta, 50) / 1000, t = time / 1000;
      const list = [...this.actors.values()];
      for (const a of list) a.update(dt, t);
      for (const a of list) if (a.dead) { a.destroy(); this.actors.delete(a.id); }

      // 建築動態：煙囪、湯氣、碼頭水波
      for (const v of this.plotViews) {
        if (v.type === 'kitchen' && v.active) {
          v.smokeT -= dt;
          if (v.smokeT <= 0) {
            v.smokeT = 0.6;
            const sm = FX_ANCHORS.kitchen.smoke(v.tier);
            this.puff(v.pos.x + sm[0], v.pos.y + sm[1], 0xffffff, 4, 24, 1400, 0.75);
          }
        }
        if (v.type === 'dock' && v.active) {
          v.rippleT -= dt;
          if (v.rippleT <= 0) {
            v.rippleT = 1.3;
            const e = this.add.ellipse(v.pos.x + rnd(-30, 30), v.pos.y - rnd(2, 10), 8, 3); e.setStrokeStyle(1.2, 0xffffff, 0.8); e.setFillStyle(0xffffff, 0);
            this.fxLayer.add(e);
            this.tweens.add({ targets: e, scale: 3, alpha: 0, duration: 1100, onComplete: () => e.destroy() });
          }
        }
        if (v.sig === 'empty') v.big.setAlpha(0.7 + Math.sin(t * 3) * 0.25);
        if (v.hint.visible) v.hint.y = -v.h - 16 + Math.sin(t * 4) * 1.5;
      }
      this.decor.forEach(d => {
        d.t += dt;
        if (d.meta.sway) d.txt.setRotation(Math.sin(d.t * 1.6) * d.meta.sway);
        if (d.meta.water) { d.waterT -= dt; if (d.waterT <= 0) { d.waterT = 0.2; const c = this.add.circle(d.x + rnd(-5, 5), d.y - d.meta.size * 0.7, 1.6, 0xbfe6f5, 0.9); this.fxLayer.add(c); this.tweens.add({ targets: c, x: c.x + rnd(-12, 12), y: c.y + rnd(8, 16), alpha: 0, duration: 520, ease: 'Quad.easeIn', onComplete: () => c.destroy() }); } }
        if (d.glow) d.glow.setAlpha(0.1 + Math.sin(d.t * 2) * 0.05);
      });
      this.cloudLayer.list.forEach(c => { c.x += c.speed * dt; if (c.x > W + 60) c.x = -60; });
      (this.butterflies || []).forEach(b => {
        b.ph += dt * b.sp;
        b.g.setPosition(b.cx + Math.sin(b.ph * 1.3) * 38, b.cy + Math.sin(b.ph * 2.1) * 12 + Math.sin(b.ph * 9) * 1.5);
        b.g.setScale(0.55 + Math.abs(Math.sin(b.ph * 22)) * 0.45, 1);
        b.g.setRotation(Math.cos(b.ph * 1.3) * 0.3);
      });
      (this.petals || []).forEach(p => {
        p.ph += dt * 1.6;
        p.x += (p.vx + Math.sin(p.ph) * 6) * dt;
        p.y += (p.isMote ? Math.cos(p.ph * 0.8) * 3 : p.vy) * dt;
        if (p.x > W + 12) p.x = -12;
        if (p.y > H - 20) { p.y = 20; p.x = rnd(10, W - 10); }
        p.g.setPosition(p.x, p.y);
        if (!p.isMote) p.g.setRotation(Math.sin(p.ph) * 0.7);
      });
      this.actorLayer.sort('y');
    }
  };
}
