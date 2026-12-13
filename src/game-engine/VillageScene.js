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
      const top = [0xcdebf6, 0xfdf4dc];
      for (let i = 0; i < 14; i++) {
        const t = i / 13;
        const c = (a, b, s) => Math.round(a + (b - a) * s);
        const col = (c((top[0] >> 16) & 255, (top[1] >> 16) & 255, t) << 16) | (c((top[0] >> 8) & 255, (top[1] >> 8) & 255, t) << 8) | c(top[0] & 255, top[1] & 255, t);
        g.fillStyle(col, 1); g.fillRect(0, i * 10, W, 11);
      }
      // 遠山
      [[90, 128, 340, 96, 0xc5e4ae], [400, 134, 400, 108, 0xb3d89c], [590, 124, 260, 84, 0xcfe9b8]].forEach(([x, y, w, h, c]) => { g.fillStyle(c, 1); g.fillEllipse(x, y, w, h); });
      // 草地
      g.fillStyle(0xaad68f, 1); g.fillRect(0, 118, W, H - 118);
      g.fillStyle(0xb9de9f, 0.55);
      for (let i = 0; i < 6; i++) g.fillEllipse(80 + i * 105, 138 + (i % 2) * 6, 150, 26);
      g.fillStyle(0x9ccb82, 0.5);
      for (let i = 0; i < 5; i++) g.fillEllipse(40 + i * 140, 300 + (i % 2) * 40, 190, 40);
      // 小路
      g.fillStyle(0xecd9b0, 1);
      g.fillEllipse(320, 262, 570, 24);
      [110, 320, 530].forEach(x => g.fillRoundedRect(x - 11, 196, 22, 110, 10));
      g.fillEllipse(320, 394, 520, 18);
      g.fillStyle(0xf6e8c6, 0.7); g.fillEllipse(320, 258, 520, 9);
      // 兩側的樹與花叢
      const tree = (x, y, s) => { g.fillStyle(0xa87a48, 1); g.fillRoundedRect(x - 3 * s, y - 18 * s, 6 * s, 18 * s, 2); g.fillStyle(0x5fa062, 1); g.fillCircle(x, y - 30 * s, 15 * s); g.fillStyle(0x7fbf7a, 1); g.fillCircle(x - 8 * s, y - 24 * s, 10 * s); g.fillCircle(x + 8 * s, y - 25 * s, 10 * s); };
      tree(18, 150, 1); tree(626, 154, 1.05); tree(14, 300, 0.9); tree(630, 304, 0.95); tree(26, 436, 1.1); tree(616, 438, 1.1);
      let seed = 7; const r = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
      const cols = [0xff9fb5, 0xffd36b, 0xffffff, 0xc6a8ff];
      for (let i = 0; i < 46; i++) {
        const x = 20 + r() * 600, y = 128 + r() * 305;
        const nearPlot = PLOT_POS.some(p => Math.abs(x - p.x) < 90 && y > p.y - 125 && y < p.y + 50);
        const onPath = Math.abs(y - 262) < 16 || y > 386 && y < 402;
        if (nearPlot || onPath) continue;
        g.fillStyle(cols[i % 4], 1); g.fillCircle(x, y, 2.4); g.fillStyle(0xfff3b0, 1); g.fillCircle(x, y, 0.9);
      }
      // 雲
      this.cloudLayer.removeAll(true);
      [[90, 36, 1], [330, 24, 0.8], [520, 48, 1.1]].forEach(([x, y, s]) => {
        const c = this.add.graphics();
        c.fillStyle(0xffffff, 0.85); c.fillEllipse(0, 0, 70 * s, 20 * s); c.fillEllipse(-18 * s, -7 * s, 34 * s, 20 * s); c.fillEllipse(14 * s, -9 * s, 40 * s, 22 * s);
        c.setPosition(x, y); c.speed = rnd(2, 5); this.cloudLayer.add(c);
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
      this.actorLayer.sort('y');
    }
  };
}
