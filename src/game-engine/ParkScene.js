import Phaser from 'phaser';
import { DogActor, FONT } from './DogActor.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * 建立樂園場景。bridge 由 PhaserPark.js 提供：
 *   bridge.size {w,h}、bridge.dpr、bridge.pending（最新的狗狗清單）、bridge.onDogTap
 */
export function makeParkScene(bridge) {
  return class ParkScene extends Phaser.Scene {
    constructor() {
      super({ key: 'ParkScene' });
      this.actors = new Map();
      this.balls = new Set();
      this.dpr = 1;
      this.vw = 640; this.vh = 220;
      this.unit = 1.15;
    }

    create() {
      this.root = this.add.container(0, 0);
      this.dogLayer = this.add.container(0, 0);
      this.fxLayer = this.add.container(0, 0);
      this.root.add([this.dogLayer, this.fxLayer]);
      bridge.scene = this;
      this.applyLayout(bridge.size.w, bridge.size.h, bridge.dpr);
      if (bridge.pending) this.syncDogs(bridge.pending, true);
      if (bridge.paused) this.scene.pause();
      this.events.once('shutdown', () => { if (bridge.scene === this) bridge.scene = null; });
    }

    // ─────────── 版面 ───────────
    applyLayout(w, h, dpr) {
      this.vw = w; this.vh = h; this.dpr = dpr;
      this.root.setScale(dpr);
      this.unit = clamp(h / 220, 0.8, 1.3) * 1.15;
      this.bounds = { minX: 34, maxX: Math.max(80, w - 34), minY: h * 0.58, maxY: Math.max(h * 0.6 + 10, h - 24) };
      this.actors.forEach(a => a.setBounds(this.bounds, this.unit));
    }

    // ─────────── 狗狗同步 ───────────
    /** state: { dogs:[{id,name,color}], activeId } */
    syncDogs(state, initial = false) {
      if (!this.root) return;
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
          this.actors.set(info.id, actor);
        }
        actor.setActive(info.id === state.activeId);
      });
    }

    // ─────────── 互動 ───────────
    petDog(actor) {
      if (actor.pet(this.time.now / 1000)) bridge.onDogTap?.(actor.id, actor.name);
    }

    /** 玩耍按鈕：丟球，狗狗去追。 */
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
      const ball = { obj, shadow, x: tx, gy, landed: false };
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

    finishFetch(actor) {
      const ball = actor.fetch;
      actor.fetch = null;
      if (ball) this.removeBall(ball, true);
      actor.celebrate('接到了！');
    }

    cancelFetch(actor) {
      const ball = actor.fetch;
      actor.fetch = null;
      if (ball) this.removeBall(ball);
    }

    removeBall(ball, pop = false) {
      if (!this.balls.has(ball)) return;
      this.balls.delete(ball);
      const done = () => { ball.obj.destroy(); ball.shadow.destroy(); };
      if (pop && ball.obj.active) {
        ball.shadow.destroy();
        this.tweens.add({ targets: ball.obj, scale: 0, alpha: 0, duration: 160, onComplete: () => ball.obj.destroy() });
      } else done();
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
      c.y = y; // 讓灰塵跟地面一起排序
      this.tweens.add({
        targets: c, scale: 2, alpha: 0, y: y - 4, duration: 420, onComplete: () => c.destroy(),
      });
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
      this.tweens.add({
        targets: box, y: y - 12, duration: 1300, ease: 'Sine.easeOut',
      });
      this.tweens.add({
        targets: box, alpha: 0, delay: 900, duration: 400, onComplete: () => box.destroy(),
      });
    }

    // ─────────── 每幀 ───────────
    update(time, delta) {
      const dt = Math.min(delta, 50) / 1000;
      const t = time / 1000;
      const list = [...this.actors.values()];

      for (const a of list) a.update(dt, t);

      // 簡單避讓：靠太近就輕輕推開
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
