import Phaser from 'phaser';
import { DogActor, FONT } from './DogActor.js';
import { decorMeta } from './facilities.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * 建立樂園場景。bridge 由 PhaserPark.js 提供：
 *   size / dpr / pending(最新狀態) / edit(編輯模式設定) / onDogTap / onFacility
 */
export function makeParkScene(bridge) {
  return class ParkScene extends Phaser.Scene {
    constructor() {
      super({ key: 'ParkScene' });
      this.actors = new Map();
      this.decor = new Map();
      this.balls = new Set();
      this.foods = new Set();
      this.dpr = 1;
      this.vw = 640; this.vh = 220;
      this.unit = 1.15;
      this.level = 0;
      this.editing = false;
      this.drag = null;
    }

    create() {
      this.sceneryG = this.add.graphics();
      this.root = this.add.container(0, 0);
      this.guideG = this.add.graphics();
      this.dogLayer = this.add.container(0, 0);   // 狗狗與裝飾一起依 y 排序
      this.fxLayer = this.add.container(0, 0);
      this.root.add([this.sceneryG, this.guideG, this.dogLayer, this.fxLayer]);
      bridge.scene = this;

      // 編輯模式：點空地放置、拖曳移動、顯示預覽
      this.ghost = this.makeText(0, 0, '', { fontSize: '30px' });
      this.ghost.setOrigin(0.5, 1).setAlpha(0.6).setVisible(false);
      this.input.on('pointerdown', this.onPointerDown, this);
      this.input.on('pointermove', this.onPointerMove, this);
      this.input.on('pointerup', this.onPointerUp, this);
      this.input.on('pointerupoutside', this.onPointerUp, this);

      this.applyLayout(bridge.size.w, bridge.size.h, bridge.dpr);
      if (bridge.pending) this.applyState(bridge.pending, true);
      this.setEdit(bridge.edit);
      if (bridge.paused) this.scene.pause();
      this.events.once('shutdown', () => { if (bridge.scene === this) bridge.scene = null; });
    }

    // ─────────── 版面 ───────────
    applyLayout(w, h, dpr) {
      this.vw = w; this.vh = h; this.dpr = dpr;
      this.root.setScale(dpr);
      this.unit = clamp(h / 220, 0.8, 1.3) * 1.15;
      this.bounds = { minX: 34, maxX: Math.max(80, w - 34), minY: h * 0.58, maxY: Math.max(h * 0.6 + 10, h - 24) };
      this.dbounds = { minX: 26, maxX: Math.max(80, w - 26), minY: h * 0.5, maxY: Math.max(h * 0.6, h - 12) };
      this.actors.forEach(a => a.setBounds(this.bounds, this.unit));
      this.decor.forEach(d => this.positionDecor(d));
      this.drawScenery();
      this.drawGuide();
    }

    decorXY(nx, ny) {
      const b = this.dbounds;
      return { x: b.minX + nx * (b.maxX - b.minX), y: b.minY + ny * (b.maxY - b.minY) };
    }
    toNorm(x, y) {
      const b = this.dbounds;
      return { x: clamp((x - b.minX) / (b.maxX - b.minX), 0, 1), y: clamp((y - b.minY) / (b.maxY - b.minY), 0, 1) };
    }

    // ─────────── 背景景觀（依樂園等級增加）───────────
    drawScenery() {
      const g = this.sceneryG, w = this.vw, h = this.vh, lv = this.level;
      g.clear();
      if (lv < 1) return;
      // 小石子路
      g.fillStyle(0xe8d5b0, 0.9);
      for (let i = 0; i < 6; i++) {
        const x = w * (0.42 + i * 0.035), y = h * (0.97 - i * 0.07);
        g.fillEllipse(x, y, 16 - i, 7 - i * 0.4);
      }
      // 兩側花叢
      const flower = (x, y, c) => {
        g.fillStyle(0x6f9d5d, 1); g.fillEllipse(x, y + 3, 9, 4);
        g.fillStyle(c, 1); g.fillCircle(x, y, 2.6); g.fillCircle(x + 4, y + 1, 2.2); g.fillCircle(x - 4, y + 1, 2.2);
        g.fillStyle(0xfff3b0, 1); g.fillCircle(x, y, 1);
      };
      [[0.08, 0.7, 0xff9fb5], [0.12, 0.76, 0xffd36b], [0.9, 0.68, 0xc6a8ff], [0.94, 0.75, 0xff9fb5]].forEach(([nx, ny, c]) => flower(w * nx, h * ny, c));
      if (lv < 2) return;
      // 小池塘 + 睡蓮
      const px = w * 0.82, py = h * 0.56;
      g.fillStyle(0x9fd3e6, 1); g.fillEllipse(px, py, 74, 20);
      g.fillStyle(0xc6e9f4, 0.8); g.fillEllipse(px - 8, py - 3, 44, 9);
      g.lineStyle(1.5, 0x7fb7cc, 1); g.strokeEllipse(px, py, 74, 20);
      g.fillStyle(0x7fbf7a, 1); g.fillEllipse(px + 14, py + 1, 11, 5);
      g.fillStyle(0xffb3c7, 1); g.fillCircle(px + 14, py - 1, 2.3);
      // 木柵欄
      g.fillStyle(0xd9b387, 1);
      for (let i = 0; i < 9; i++) {
        const x = 8 + i * 17;
        g.fillRoundedRect(x, h * 0.45, 5, 18, 2);
      }
      g.fillRect(6, h * 0.45 + 5, 9 * 17, 3);
    }

    drawGuide() {
      const g = this.guideG;
      g.clear();
      if (!this.editing) return;
      const b = this.dbounds;
      g.lineStyle(1.5, 0xffffff, 0.75);
      g.strokeRoundedRect(b.minX - 6, b.minY - 6, b.maxX - b.minX + 12, b.maxY - b.minY + 12, 12);
      g.fillStyle(0xffffff, 0.12);
      g.fillRoundedRect(b.minX - 6, b.minY - 6, b.maxX - b.minX + 12, b.maxY - b.minY + 12, 12);
    }

    // ─────────── 狀態同步 ───────────
    /** state: { dogs:[{id,name,color}], activeId, stats:{id:{hunger,mood}}, placed:[{key,id,x,y}], catalog:{id:{emoji,name}}, parkLevel } */
    applyState(state, initial = false) {
      if (!this.root) return;
      if (typeof state.parkLevel === 'number' && state.parkLevel !== this.level) { this.level = state.parkLevel; this.drawScenery(); }
      this.syncDogs(state, initial);
      this.syncDecor(state);
    }

    syncDogs(state, initial = false) {
      const max = bridge.maxDogs || 8;
      let list = (state.dogs || []).slice();
      if (list.length > max) {
        const active = list.find(d => d.id === state.activeId);
        list = list.slice(0, max);
        if (active && !list.some(d => d.id === active.id)) list[max - 1] = active;
      }
      const ids = new Set(list.map(d => d.id));
      this.actors.forEach((actor, id) => {
        if (!ids.has(id) && !actor.leaving) { actor.leaving = true; actor.leaveT = 0; }
      });
      list.forEach(info => {
        let actor = this.actors.get(info.id);
        if (!actor) {
          actor = new DogActor(this, this.dogLayer, info, { animateIn: !initial });
          actor.setBounds(this.bounds, this.unit);
          actor.placeRandom();
          actor.setInteractive(!this.editing);
          this.actors.set(info.id, actor);
        }
        actor.setActive(info.id === state.activeId);
        actor.setCare(state.stats?.[info.id]);
      });
    }

    // ─────────── 裝飾 ───────────
    syncDecor(state) {
      const catalog = state.catalog || {};
      const placed = state.placed || [];
      const keys = new Set(placed.map(p => p.key));
      this.decor.forEach((d, key) => {
        if (!keys.has(key)) { this.destroyDecor(d); this.decor.delete(key); }
      });
      placed.forEach(p => {
        let d = this.decor.get(p.key);
        if (!d) { d = this.createDecor(p, catalog[p.id]); this.decor.set(p.key, d); }
        d.data = p;
        if (!this.drag || this.drag.d !== d) this.positionDecor(d);
      });
    }

    createDecor(p, info) {
      const meta = decorMeta(p.id);
      const node = this.add.container(0, 0);
      const shadow = this.add.ellipse(0, 1, meta.size * 0.8, meta.size * 0.2, 0x4d5633, 0.2);
      const glow = meta.glow ? this.add.circle(0, -meta.size * 0.8, meta.size * 0.9, 0xfff2a8, 0.0) : null;
      const txt = this.add.text(0, 2, info?.emoji || '✨', { fontFamily: FONT, fontSize: `${meta.size}px` })
        .setOrigin(0.5, 1).setResolution(this.dpr);
      const zone = this.add.zone(0, -meta.size * 0.5, Math.max(34, meta.size), Math.max(34, meta.size));
      zone.setData('decor', p.key);
      node.add(glow ? [shadow, glow, txt, zone] : [shadow, txt, zone]);
      this.dogLayer.add(node);
      const d = { key: p.key, id: p.id, node, txt, zone, glow, meta, data: p, t: rnd(0, 6), waterT: 0, name: info?.name || '' };
      if (this.editing) zone.setInteractive({ useHandCursor: true });
      zone.on('pointerdown', pointer => this.onDecorDown(d, pointer));
      return d;
    }

    positionDecor(d) {
      const { x, y } = this.decorXY(d.data.x, d.data.y);
      d.node.setPosition(x, y);
      d.x = x; d.y = y;
    }

    destroyDecor(d) {
      if (this.removeBtn?.key === d.key) this.hideRemoveBtn();
      d.node.destroy();
    }

    // 設施位置（狗狗要走去的地方）
    facilitySpot(d) {
      const m = d.meta;
      return { x: d.x + (m.dx ?? 0) + (m.use === 'drink' || m.use === 'sniff' ? -16 : 0), y: d.y + (m.dy ?? 4) };
    }

    /** 替狗狗挑一個可以使用的設施，沒有就回傳 null。 */
    pickFacility(actor) {
      const list = [...this.decor.values()].filter(d => d.meta.use);
      if (!list.length) return null;
      const d = list[Math.floor(Math.random() * list.length)];
      const spot = this.facilitySpot(d);
      return {
        item: d.key, itemId: d.id, kind: d.meta.use, text: d.meta.text,
        itemX: d.x, x: clamp(spot.x, this.bounds.minX, this.bounds.maxX), y: clamp(spot.y, this.bounds.minY, this.bounds.maxY),
      };
    }

    onFacilityUse(actor, use) {
      if (this.editing) return;
      bridge.onFacility?.(actor.id, use.itemId, use.kind);
    }

    // ─────────── 編輯模式 ───────────
    /** cfg: { enabled, selectedId, emoji, onPlace(id,x,y), onMove(key,x,y), onRemove(key) } */
    setEdit(cfg) {
      bridge.edit = cfg;
      if (!this.root) return;
      const on = !!cfg?.enabled;
      const changed = on !== this.editing;
      this.editing = on;
      if (changed) {
        this.actors.forEach(a => a.setInteractive(!on));
        this.decor.forEach(d => { if (on) d.zone.setInteractive({ useHandCursor: true }); else d.zone.disableInteractive(); });
        this.drag = null;
        this.drawGuide();
        if (!on) this.hideRemoveBtn();
      }
      if (cfg?.selectedId && cfg.emoji) {
        const meta = decorMeta(cfg.selectedId);
        this.ghost.setText(cfg.emoji).setFontSize(meta.size);
      } else this.ghost.setVisible(false);
    }

    pointerWorld(pointer) {
      // 場景座標（扣掉 dpr 縮放）
      return { x: pointer.x / this.dpr, y: pointer.y / this.dpr };
    }

    onPointerMove(pointer) {
      if (!this.editing) return;
      const p = this.pointerWorld(pointer);
      if (this.drag) {
        const d = this.drag.d, b = this.dbounds;
        const nx = clamp(p.x - this.drag.ox, b.minX, b.maxX), ny = clamp(p.y - this.drag.oy, b.minY, b.maxY);
        if (Math.hypot(nx - d.x, ny - d.y) > 2) this.drag.moved = true;
        d.x = nx; d.y = ny; d.node.setPosition(nx, ny);
        this.ghost.setVisible(false);
        return;
      }
      if (bridge.edit?.selectedId) {
        this.ghost.setVisible(true).setPosition(clamp(p.x, this.dbounds.minX, this.dbounds.maxX), clamp(p.y, this.dbounds.minY, this.dbounds.maxY));
        this.fxLayer.bringToTop?.(this.ghost);
      }
    }

    onDecorDown(d, pointer) {
      if (!this.editing) return;
      const p = this.pointerWorld(pointer);
      this.hideRemoveBtn();
      this.drag = { d, ox: p.x - d.x, oy: p.y - d.y, moved: false };
      this.ghost.setVisible(false);
    }

    onPointerDown(pointer, over) {
      if (!this.editing || this.drag) return;
      if (over && over.some(o => o.getData && o.getData('decor'))) return;
      this.hideRemoveBtn();
      const sel = bridge.edit?.selectedId;
      if (!sel) return;
      const p = this.pointerWorld(pointer), b = this.dbounds;
      if (p.x < b.minX - 10 || p.x > b.maxX + 10 || p.y < b.minY - 10 || p.y > b.maxY + 10) return;
      const n = this.toNorm(p.x, p.y);
      bridge.edit.onPlace?.(sel, n.x, n.y);
    }

    onPointerUp() {
      if (!this.drag) return;
      const { d, moved } = this.drag;
      this.drag = null;
      if (moved) {
        const n = this.toNorm(d.x, d.y);
        d.data.x = n.x; d.data.y = n.y;
        bridge.edit?.onMove?.(d.key, n.x, n.y);
      } else {
        this.showRemoveBtn(d);   // 輕點 → 出現「收回」按鈕
      }
    }

    showRemoveBtn(d) {
      this.hideRemoveBtn();
      const t = this.makeText(0, 0, '✕ 收回背包', { fontSize: '12px', fontStyle: 'bold', color: '#ffffff' });
      const w = t.width + 18, h = 24;
      const g = this.add.graphics();
      g.fillStyle(0xd98f6c, 1); g.fillRoundedRect(-w / 2, -h / 2, w, h, 12);
      const box = this.add.container(d.x, d.y - d.meta.size - 18, [g, t]);
      t.setPosition(0, 0);
      const z = this.add.zone(0, 0, w, h); z.setData('decor', 'btn'); z.setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => { this.hideRemoveBtn(); bridge.edit?.onRemove?.(d.key); });
      box.add(z);
      this.fxLayer.add(box);
      this.removeBtn = { box, key: d.key };
      this.time.delayedCall(4000, () => { if (this.removeBtn?.box === box) this.hideRemoveBtn(); });
    }

    hideRemoveBtn() {
      if (this.removeBtn) { this.removeBtn.box.destroy(); this.removeBtn = null; }
    }

    // ─────────── 互動：摸摸 / 玩耍 / 餵食 ───────────
    petDog(actor) {
      if (this.editing) return;
      if (actor.pet(this.time.now / 1000)) bridge.onDogTap?.(actor.id, actor.name);
    }

    /** 玩耍：丟球，狗狗去追。 */
    cheer(dogId) {
      const actor = this.actors.get(dogId);
      if (!actor || actor.fetch || actor.leaving) return false;
      const b = this.bounds, u = this.unit;
      const dir = actor.dir;
      const sx = actor.x + dir * 18 * u, sy = actor.y - 38 * u;
      let tx = actor.x + dir * rnd(90, 190);
      if (tx < b.minX || tx > b.maxX) tx = actor.x - dir * rnd(90, 190);
      tx = clamp(tx, b.minX, b.maxX);
      const gy = rnd(b.minY + 8, b.maxY - 4);

      const obj = this.add.circle(sx, sy, 5.5, 0xff8c5a);
      obj.setStrokeStyle(1.5, 0xffffff, 0.9);
      const shadow = this.add.ellipse(sx, actor.y, 9, 4, 0x5e563f, 0.2);
      this.fxLayer.add([shadow, obj]);
      const ball = { kind: 'ball', obj, shadow, x: tx, gy, landed: false };
      this.balls.add(ball);

      const startGy = actor.y;
      this.tweens.addCounter({
        from: 0, to: 1, duration: 650,
        onUpdate: tw => {
          if (!ball.obj.active) return;
          const k = tw.getValue();
          const x = sx + (tx - sx) * k;
          ball.obj.setPosition(x, sy + (gy - 4 - sy) * k - Math.sin(k * Math.PI) * 70);
          ball.shadow.setPosition(x, startGy + (gy - startGy) * k);
        },
        onComplete: () => {
          ball.landed = true;
          if (!ball.obj.active) return;
          this.tweens.add({ targets: ball.obj, y: gy - 14, yoyo: true, duration: 140, repeat: 1, ease: 'Quad.easeOut' });
        },
      });
      this.time.delayedCall(220, () => { if (!actor.dead && !actor.leaving && this.balls.has(ball)) actor.startFetch(ball); });
      this.time.delayedCall(12000, () => this.removeBall(ball));
      return true;
    }

    /** 餵食：食物 emoji 掉在狗狗前面，狗狗跑過去吃。 */
    feedDog(dogId, emoji = '🍖') {
      const actor = this.actors.get(dogId);
      if (!actor || actor.leaving) return false;
      if (actor.fetch) this.cancelFetch(actor);
      const b = this.bounds;
      let fx = actor.x + actor.dir * rnd(50, 90);
      if (fx < b.minX || fx > b.maxX) fx = actor.x - actor.dir * rnd(50, 90);
      fx = clamp(fx, b.minX, b.maxX);
      const gy = clamp(actor.y + rnd(-6, 8), b.minY, b.maxY);

      const bowl = this.add.ellipse(fx, gy, 22, 8, 0xe0b48a, 1);
      bowl.setStrokeStyle(1.2, 0xb98a5e, 1);
      const obj = this.makeText(fx, -20, emoji, { fontSize: '22px' });
      obj.setOrigin(0.5, 1);
      this.fxLayer.add(bowl); this.fxLayer.bringToTop?.(obj);
      const food = { kind: 'food', obj, shadow: bowl, x: fx, gy, landed: false };
      this.foods.add(food);
      this.tweens.add({
        targets: obj, y: gy - 2, duration: 420, ease: 'Bounce.easeOut',
        onComplete: () => { food.landed = true; },
      });
      this.time.delayedCall(250, () => { if (!actor.dead && !actor.leaving && this.foods.has(food)) actor.startFetch(food); });
      this.time.delayedCall(12000, () => this.removeFood(food));
      return true;
    }

    finishFetch(actor) {
      const f = actor.fetch;
      if (f && f.kind === 'food') { actor.startEat(f); return; }
      actor.fetch = null;
      if (f) this.removeBall(f, true);
      actor.celebrate('接到了！');
    }

    /** 吃完了：收掉食物與碗。 */
    finishEat(actor) {
      const f = actor.fetch;
      actor.fetch = null;
      if (f) this.removeFood(f);
    }

    cancelFetch(actor) {
      const f = actor.fetch;
      actor.fetch = null;
      if (!f) return;
      if (f.kind === 'food') this.removeFood(f); else this.removeBall(f);
    }

    removeBall(ball, pop = false) {
      if (!this.balls.has(ball)) return;
      this.balls.delete(ball);
      if (pop && ball.obj.active) {
        ball.shadow.destroy();
        this.tweens.add({ targets: ball.obj, scale: 0, alpha: 0, duration: 160, onComplete: () => ball.obj.destroy() });
      } else { ball.obj.destroy(); ball.shadow.destroy(); }
    }

    removeFood(food) {
      if (!this.foods.has(food)) return;
      this.foods.delete(food);
      if (food.obj.active) this.tweens.add({ targets: [food.obj, food.shadow], alpha: 0, duration: 250, onComplete: () => { food.obj.destroy(); food.shadow.destroy(); } });
    }

    // ─────────── 特效 ───────────
    makeText(x, y, str, style) {
      const t = this.add.text(x, y, str, { fontFamily: FONT, ...style }).setOrigin(0.5).setResolution(this.dpr);
      this.fxLayer.add(t);
      return t;
    }

    spawnHeart(x, y) {
      const colors = ['#ff7f9d', '#ff9fb5', '#ffb36b'];
      const t = this.makeText(x, y, '♥', { fontSize: '15px', color: colors[Math.floor(Math.random() * colors.length)] });
      t.setScale(0.6);
      this.tweens.add({
        targets: t, y: y - rnd(28, 44), x: x + rnd(-14, 14), alpha: 0, scale: 1.2,
        duration: rnd(800, 1100), ease: 'Sine.easeOut', onComplete: () => t.destroy(),
      });
    }

    spawnZ(x, y) {
      const t = this.makeText(x, y, 'z', { fontSize: '14px', fontStyle: 'italic bold', color: '#8aa6c9' });
      t.setAlpha(0.9);
      this.tweens.add({
        targets: t, y: y - 26, x: x + 8, alpha: 0, scale: 1.5,
        duration: 1500, ease: 'Sine.easeOut', onComplete: () => t.destroy(),
      });
    }

    spawnDust(x, y) {
      const c = this.add.circle(x, y, rnd(2.5, 4), 0xe8d5b0, 0.55);
      this.dogLayer.add(c);
      this.tweens.add({ targets: c, scale: 2, alpha: 0, y: y - 4, duration: 420, onComplete: () => c.destroy() });
    }

    spawnDrop(x, y) {
      const c = this.add.circle(x, y, 1.8, 0xbfe6f5, 0.9);
      this.fxLayer.add(c);
      this.tweens.add({ targets: c, x: x + rnd(-14, 14), y: y + rnd(6, 14), alpha: 0, duration: 520, ease: 'Quad.easeIn', onComplete: () => c.destroy() });
    }

    spawnBubble(x, y, str) {
      const t = this.makeText(0, 0, str, { fontSize: '12px', fontStyle: 'bold', color: '#7a5a45' });
      const w = t.width + 16, h = 22;
      const g = this.add.graphics();
      g.fillStyle(0xfffaf0, 0.96); g.fillRoundedRect(-w / 2, -h / 2, w, h, 11);
      g.lineStyle(1.2, 0xe8c9a8, 1); g.strokeRoundedRect(-w / 2, -h / 2, w, h, 11);
      g.fillStyle(0xfffaf0, 0.96); g.fillTriangle(-4, h / 2 - 1, 4, h / 2 - 1, 0, h / 2 + 6);
      const box = this.add.container(x, y, [g, t]);
      t.setPosition(0, 0);
      this.fxLayer.add(box);
      this.tweens.add({ targets: box, y: y - 12, duration: 1300, ease: 'Sine.easeOut' });
      this.tweens.add({ targets: box, alpha: 0, delay: 900, duration: 400, onComplete: () => box.destroy() });
    }

    // ─────────── 每幀 ───────────
    update(time, delta) {
      const dt = Math.min(delta, 50) / 1000;
      const t = time / 1000;
      const list = [...this.actors.values()];

      for (const a of list) a.update(dt, t);

      // 裝飾：植物輕輕搖擺、噴水池噴水、路燈光暈
      this.decor.forEach(d => {
        d.t += dt;
        if (d.meta.sway) d.txt.setRotation(Math.sin(d.t * 1.6) * d.meta.sway);
        if (d.meta.water) {
          d.waterT -= dt;
          if (d.waterT <= 0) { d.waterT = 0.18; this.spawnDrop(d.x + rnd(-6, 6), d.y - d.meta.size * 0.75); }
        }
        if (d.glow) d.glow.setAlpha(0.1 + Math.sin(d.t * 2) * 0.05);
      });

      // 簡單避讓
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i], b = list[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          if (Math.abs(dy) < 14 && Math.abs(dx) < 36) {
            const push = (36 - Math.abs(dx)) * 0.5 * dt * 4 * (dx === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(dx));
            a.x = clamp(a.x - push, this.bounds.minX, this.bounds.maxX);
            b.x = clamp(b.x + push, this.bounds.minX, this.bounds.maxX);
          }
        }
      }

      for (const a of list) {
        if (a.dead) { a.destroy(); this.actors.delete(a.id); }
      }
      this.dogLayer.sort('y');
    }
  };
}
