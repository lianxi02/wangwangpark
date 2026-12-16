import Phaser from 'phaser';
import { ChibiDog, FONT } from './ChibiDog.js';
import { paintBuilding, buildingHeight, FX_ANCHORS } from './BuildingPainter.js';

export const W = 640, H = 440;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const tierOf = level => (level <= 2 ? 1 : level <= 5 ? 2 : 3);

// 8 塊土地（4 欄 × 2 排：先開後排，再開前排）與每座建築的 4 個工作位（相對建築底部中心）
export const PLOT_POS = [
  { x: 80, y: 178 }, { x: 240, y: 178 }, { x: 400, y: 178 }, { x: 560, y: 178 },
  { x: 80, y: 348 }, { x: 240, y: 348 }, { x: 400, y: 348 }, { x: 560, y: 348 },
];
export const SLOT_OFFSETS = [[-46, 24], [-15, 28], [16, 24], [47, 28]];
const REST_BOUNDS = { minX: 40, maxX: 600, minY: 394, maxY: 428 };
const DECOR_SPOTS = [
  [36, 414], [604, 416], [215, 408], [430, 410], [320, 428], [160, 268], [480, 268], [320, 270], [400, 306], [24, 306], [616, 306], [170, 428], [470, 428],
];
const DECOR_META = {
  flower: { size: 26, sway: 0.05 }, tree: { size: 54, sway: 0.02 }, ball: { size: 22 }, bone: { size: 22 }, bench: { size: 34 },
  house: { size: 40 }, fountain: { size: 44, water: true }, rainbow: { size: 66 }, tent: { size: 42 }, lamp: { size: 42, glow: true },
};

/**
 * 村莊場景（邏輯尺寸固定 640×440，再依容器縮放）。
 * bridge：size / dpr / pending / onDogTap / onPlotTap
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

    // ───────── 背景 ─────────
    drawBackground() {
      const g = this.bgG;
      g.clear();
      let seed = 7; const r = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
      const mix = (a, b, t) => { const c = (x, y) => Math.round(x + (y - x) * t); return (c((a >> 16) & 255, (b >> 16) & 255) << 16) | (c((a >> 8) & 255, (b >> 8) & 255) << 8) | c(a & 255, b & 255); };
      // 天空：粉嫩的蜜桃奶油漸層
      const top = 0xbfe6f5, bot = 0xfff0dc;
      for (let i = 0; i < 16; i++) { g.fillStyle(mix(top, bot, i / 15), 1); g.fillRect(0, i * 9, W, 10); }
      // 太陽與柔光
      [[520, 40, 54, 0.1], [520, 40, 40, 0.16], [520, 40, 28, 0.9]].forEach(([x, y, rr, al], i) => { g.fillStyle(i === 2 ? 0xffe8a0 : 0xfff4c8, al); g.fillCircle(x, y, rr); });
      // 遠山：圓圓的棉花糖丘陵（帶小圓點花紋）
      const hill = (x, y, w, h, c, dots) => {
        g.fillStyle(c, 1); g.fillEllipse(x, y, w, h);
        g.fillStyle(mix(c, 0xffffff, 0.35), 0.8);
        for (let i = 0; i < dots; i++) g.fillCircle(x + (r() - 0.5) * w * 0.6, y - h * 0.1 + (r() - 0.3) * h * 0.3, 2 + r() * 2);
      };
      hill(110, 132, 360, 100, 0xcfe9c0, 7); hill(420, 138, 420, 112, 0xbfe0b0, 8); hill(600, 128, 280, 88, 0xd8edc8, 5);
      // 草地
      g.fillStyle(0xb5de9a, 1); g.fillRect(0, 120, W, H - 120);
      // 割草條紋
      g.fillStyle(0xc1e5a7, 0.55);
      for (let i = 0; i < 9; i++) g.fillRect(0, 124 + i * 36, W, 18);
      // 草地上的圓圓土丘與花園
      g.fillStyle(0xa7d48b, 0.5);
      for (let i = 0; i < 5; i++) g.fillEllipse(40 + i * 140, 300 + (i % 2) * 40, 190, 40);
      // 小路：奶油色圓石磚
      g.fillStyle(0xe6d2a6, 1);
      g.fillEllipse(320, 262, 574, 28);
      [80, 240, 400, 560].forEach(x => g.fillRoundedRect(x - 13, 196, 26, 112, 12));
      g.fillEllipse(320, 394, 524, 22);
      g.fillStyle(0xf8ecce, 1);
      g.fillEllipse(320, 260, 566, 22);
      [80, 240, 400, 560].forEach(x => g.fillRoundedRect(x - 10, 196, 20, 110, 10));
      g.fillEllipse(320, 392, 516, 16);
      g.fillStyle(0xe9d7ae, 0.9);
      for (let i = 0; i < 26; i++) { const x = 50 + i * 21 + (i % 2) * 4; g.fillEllipse(x, 260 + (i % 3 - 1) * 3, 7, 4); }
      for (let i = 0; i < 22; i++) { const x = 70 + i * 23; g.fillEllipse(x, 392 + (i % 2) * 2, 7, 3.6); }
      // 小草叢
      const tuft = (x, y, c) => { g.fillStyle(c, 1); g.fillTriangle(x - 4, y, x - 2, y - 7, x, y); g.fillTriangle(x - 1, y, x + 1, y - 9, x + 3, y); g.fillTriangle(x + 2, y, x + 5, y - 6, x + 6, y); };
      // 圓滾滾的樹（粉紅櫻花 + 綠樹）
      const tree = (x, y, s, pink) => {
        g.fillStyle(0x000000, 0.07); g.fillEllipse(x, y + 1, 36 * s, 10 * s);
        g.fillStyle(0xb98a5a, 1); g.fillRoundedRect(x - 3.5 * s, y - 20 * s, 7 * s, 20 * s, 3);
        const main = pink ? 0xffbdd0 : 0x7cc47a, hi = pink ? 0xffd9e4 : 0x9bd88f, sh = pink ? 0xf5a3bd : 0x62ac66;
        g.fillStyle(sh, 1); g.fillCircle(x, y - 28 * s, 17 * s);
        g.fillStyle(main, 1); g.fillCircle(x - 9 * s, y - 25 * s, 12 * s); g.fillCircle(x + 9 * s, y - 25 * s, 12 * s); g.fillCircle(x, y - 34 * s, 14 * s);
        g.fillStyle(hi, 1); g.fillCircle(x - 6 * s, y - 38 * s, 5 * s); g.fillCircle(x + 7 * s, y - 31 * s, 3.2 * s);
        g.fillStyle(pink ? 0xffffff : 0xc8ecb8, 0.9); g.fillCircle(x - 9 * s, y - 29 * s, 1.6 * s); g.fillCircle(x + 5 * s, y - 38 * s, 1.4 * s);
      };
      tree(20, 150, 1, true); tree(622, 154, 1.05, false); tree(16, 300, 0.9, false); tree(628, 304, 0.95, true); tree(28, 434, 1.1, true); tree(614, 436, 1.1, false);
      // 圓圓的小灌木與蘑菇
      const bush = (x, y, s) => { g.fillStyle(0x000000, 0.06); g.fillEllipse(x, y + 1, 30 * s, 7 * s); g.fillStyle(0x86cc7e, 1); g.fillCircle(x - 7 * s, y - 5 * s, 7 * s); g.fillCircle(x + 7 * s, y - 5 * s, 7 * s); g.fillCircle(x, y - 8 * s, 8.5 * s); g.fillStyle(0xa6e098, 1); g.fillCircle(x - 2 * s, y - 11 * s, 3 * s); g.fillStyle(0xff9fb5, 1); g.fillCircle(x + 6 * s, y - 8 * s, 1.5 * s); g.fillCircle(x - 7 * s, y - 4 * s, 1.5 * s); };
      [[160, 206], [320, 204], [480, 206], [26, 232], [614, 232], [160, 336], [320, 338], [480, 336]].forEach(([x, y], i) => bush(x, y, 0.85 + (i % 3) * 0.1));
      const shroom = (x, y, s) => { g.fillStyle(0xfff3e0, 1); g.fillRoundedRect(x - 2.2 * s, y - 6 * s, 4.4 * s, 6 * s, 2); g.fillStyle(0xff8c8c, 1); g.fillEllipse(x, y - 7 * s, 12 * s, 8 * s); g.fillStyle(0xffffff, 1); g.fillCircle(x - 2.6 * s, y - 8 * s, 1.2 * s); g.fillCircle(x + 2.4 * s, y - 6.8 * s, 1 * s); };
      [[158, 232], [484, 236], [36, 346], [606, 348]].forEach(([x, y], i) => shroom(x, y, 0.9 + (i % 2) * 0.2));
      // 花：五瓣小花
      const cols = [0xff9fb5, 0xffd36b, 0xffffff, 0xc6a8ff, 0xffb88a];
      for (let i = 0; i < 52; i++) {
        const x = 20 + r() * 600, y = 128 + r() * 308;
        const nearPlot = PLOT_POS.some(p => Math.abs(x - p.x) < 84 && y > p.y - 125 && y < p.y + 52);
        const onPath = Math.abs(y - 262) < 18 || (y > 384 && y < 404);
        if (nearPlot || onPath) { r(); continue; }
        if (i % 5 === 0) { tuft(x, y, 0x95cc7c); continue; }
        const c = cols[i % cols.length];
        g.fillStyle(c, 1); for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + 0.3; g.fillCircle(x + Math.cos(a) * 2.2, y + Math.sin(a) * 2.2, 1.7); }
        g.fillStyle(0xfff0a0, 1); g.fillCircle(x, y, 1.3);
      }
      // 底部的小木柵欄
      g.fillStyle(0xffffff, 1);
      for (let x = 6; x < W; x += 16) { g.fillRoundedRect(x, H - 14, 9, 14, 3); }
      g.fillRect(0, H - 9, W, 3.5);
      g.fillStyle(0xf0e1cb, 1); g.fillRect(0, H - 5.5, W, 1.5);
      // 雲：圓滾滾的棉花雲
      this.cloudLayer.removeAll(true);
      [[90, 34, 1], [330, 22, 0.8], [440, 56, 1.05]].forEach(([x, y, s]) => {
        const c = this.add.graphics();
        c.fillStyle(0xffffff, 0.95); c.fillCircle(0, 0, 11 * s); c.fillCircle(-16 * s, 3 * s, 8 * s); c.fillCircle(16 * s, 3 * s, 9 * s); c.fillCircle(6 * s, -7 * s, 10 * s); c.fillRoundedRect(-24 * s, 2 * s, 48 * s, 11 * s, 5 * s);
        c.fillStyle(0xffb8c8, 0.55); c.fillEllipse(-8 * s, 6 * s, 6 * s, 3.4 * s); c.fillEllipse(12 * s, 6 * s, 6 * s, 3.4 * s);
        c.fillStyle(0x6b4a3b, 0.8); c.fillCircle(-4 * s, 3 * s, 1 * s); c.fillCircle(8 * s, 3 * s, 1 * s);
        c.setPosition(x, y); c.speed = rnd(2, 5); this.cloudLayer.add(c);
      });
      // 蝴蝶（會在花叢上飄）
      (this.butterflies || []).forEach(b => b.g.destroy());
      this.butterflies = [];
      [[0xffa6c4, 150, 215], [0xffd36b, 400, 300], [0xb8a4ff, 560, 150]].forEach(([c, x, y]) => {
        const bg = this.add.graphics();
        bg.fillStyle(c, 1); bg.fillEllipse(-2.6, -1, 5.2, 6.4); bg.fillEllipse(2.6, -1, 5.2, 6.4); bg.fillStyle(c, 0.8); bg.fillEllipse(-2, 2, 3.6, 4); bg.fillEllipse(2, 2, 3.6, 4);
        bg.fillStyle(0x6b4a3b, 1); bg.fillRoundedRect(-0.6, -3, 1.2, 8, 0.6);
        this.fxLayer.add(bg);
        this.butterflies.push({ g: bg, cx: x, cy: y, ph: rnd(0, 6.28), sp: rnd(0.5, 0.9) });
      });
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
        v.ground.fillStyle(0x6f6a64, 0.28); v.ground.fillEllipse(0, 4, 160, 42);
        v.big.setText('🔒').setFontSize(30).setAlpha(0.9);
        v.type = null;
        return;
      }
      if (!pl) {
        v.ground.fillStyle(0xffffff, 0.3); v.ground.fillEllipse(0, 4, 150, 40);
        v.ground.lineStyle(2, 0xffffff, 0.8);
        v.ground.strokeEllipse(0, 4, 150, 40);
        v.big.setText('＋').setFontSize(36).setAlpha(0.95);
        v.type = null;
        return;
      }
      v.ground.fillStyle(0x8fbf78, 0.5); v.ground.fillEllipse(0, 6, 170, 46);
      v.ground.fillStyle(0x000000, 0.06); v.ground.fillEllipse(0, 8, 130, 22);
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
        // 標籤
        let text = '';
        if (!unlocked) text = state.unlockCost != null && i === unlockedN ? `開墾 🪙${state.unlockCost}` : '未開墾';
        else if (!pl) text = '空地';
        else text = `${state.names?.[pl.type] || pl.type}  Lv.${pl.level}`;
        v.label.setText(text);
        const w = (v.label.width || 60) + 16;
        v.pill.clear();
        v.pill.fillStyle(pl ? 0xfffaf0 : 0xffffff, pl ? 0.94 : 0.7); v.pill.fillRoundedRect(-w / 2, 52 - 10, w, 20, 10);
        v.pill.lineStyle(1.2, pl ? 0xe8c9a8 : 0xd8e8c8, 1); v.pill.strokeRoundedRect(-w / 2, 52 - 10, w, 20, 10);
        // 狀態提示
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
        a.setOutfit(info.outfit || {});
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
      } else if (actor.role === 'orchard') {
        const c = this.add.circle(x + actor.dir * 6 + rnd(-8, 8), y - 26, 2.6, 0xe5524f); this.fxLayer.add(c);
        this.tweens.add({ targets: c, y: y + 6, alpha: 0.2, duration: 560, ease: 'Quad.easeIn', onComplete: () => c.destroy() });
      } else if (actor.role === 'apiary') {
        this.puff(x + actor.dir * 6, y - 18, 0xdcdcdc, 3, 18, 1100, 0.7);
        for (let i = 0; i < 2; i++) {
          const c = this.add.ellipse(x + rnd(-10, 10), y - rnd(14, 26), 3.6, 2.6, 0xffd34d); this.fxLayer.add(c);
          this.tweens.add({ targets: c, x: c.x + rnd(-18, 18), y: c.y - rnd(8, 18), alpha: 0, duration: 900, ease: 'Sine.easeOut', onComplete: () => c.destroy() });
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
      this.actorLayer.sort('y');
    }
  };
}
