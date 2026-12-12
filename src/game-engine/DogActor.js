import { getProfile, shade } from './dogProfiles.js';

export const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutBack = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

function ellipsePoly(cx, cy, rx, ry, rot, n = 16) {
  const pts = [], c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    pts.push({ x: cx + x * c - y * s, y: cy + x * s + y * c });
  }
  return pts;
}

function weighted(table) {
  let total = 0;
  for (const [, w] of table) total += w;
  let r = Math.random() * total;
  for (const [k, w] of table) { r -= w; if (r <= 0) return k; }
  return table[0][0];
}

// 動作平滑速度（越大切換越快）
const RATE = { walk: 6, run: 7, sit: 4.5, lie: 3.2, happy: 11 };

const HAPPY_WORDS = ['汪！', '汪汪！', '嘿嘿～', '再摸摸！', '好開心！'];

/**
 * 一隻會自己活動的狗狗。
 * 狀態：idle / walk / run / sit / sleep / happy / chase（追球）
 * 動畫以「平滑混合量」驅動，所以狀態之間的切換不會瞬間跳動。
 */
export class DogActor {
  constructor(scene, parent, info, { animateIn = false } = {}) {
    this.scene = scene;
    this.id = info.id;
    this.name = info.name || info.id;
    this.p = getProfile(info.id, info.color);
    this.isActive = false;

    this.x = 0; this.y = 0;
    this.tx = 0; this.ty = 0;
    this.dir = Math.random() < 0.5 ? -1 : 1;
    this.face = this.dir;
    this.state = 'idle';
    this.stateT = 0;
    this.stateDur = rnd(0.5, 2);
    this.a = { walk: 0, run: 0, sit: 0, lie: 0, happy: 0 };
    this.gait = rnd(0, TAU);
    this.tailPh = rnd(0, TAU);
    this.ph = rnd(0, TAU);
    this.blinkIn = rnd(1.5, 4);
    this.blinkHold = 0;
    this.pant = 0;
    this.zT = 0;
    this.dustT = 0;
    this.lastPet = -1;
    this.age = animateIn ? 0 : 1;
    this.leaving = false;
    this.leaveT = 0;
    this.dead = false;
    this.fetch = null;
    this.unit = 1.15;
    this.bounds = { minX: 30, maxX: 300, minY: 120, maxY: 190 };

    this.node = scene.add.container(0, 0);
    parent.add(this.node);
    this.build();
  }

  // ───────────────────────── 繪製 ─────────────────────────
  build() {
    const s = this.scene, p = this.p;
    const L = p.leg, bw = p.bodyW, bh = p.bodyH, r = p.head;
    const ol = p.outline;
    const stroke = g => g.lineStyle(1.3, ol, 0.9);

    this.shadow = s.add.ellipse(0, 1, bw * 1.45, 8, 0x5e563f, 0.16);
    this.view = s.add.container(0, 0);

    // 四隻腿（遠側兩隻顏色較深，畫在身體後面）
    const makeLeg = (hx, far) => {
      const g = s.add.graphics();
      const col = far ? shade(p.coat, 0.84) : p.coat;
      const paw = p.socks ? p.accent : col;
      g.fillStyle(col, 1); g.fillRoundedRect(-2.9, 0, 5.8, L + 0.5, 2.4);
      stroke(g); g.strokeRoundedRect(-2.9, 0, 5.8, L + 0.5, 2.4);
      g.fillStyle(paw, 1); g.fillEllipse(1.2, L + 0.6, 8.4, 4.2);
      if (p.puffLegs) { g.fillStyle(p.coat, 1); g.fillCircle(0, L - 1, 4.4); stroke(g); g.strokeCircle(0, L - 1, 4.4); }
      g.setPosition(hx, -L);
      return { g, hx, far };
    };
    const fx = bw * 0.27, bx = -bw * 0.27;
    this.legFB = makeLeg(bx - 4, true);
    this.legFF = makeLeg(fx - 4, true);
    this.legNB = makeLeg(bx, false);
    this.legNF = makeLeg(fx, false);

    // 軀幹（以髖部為原點，旋轉時以髖部為軸）
    this.torso = s.add.container(0, -L);

    // 尾巴
    this.tail = s.add.graphics();
    this.drawTail(this.tail);
    this.tail.setPosition(-bw * 0.46, -bh * 0.55);

    // 身體
    const body = s.add.graphics();
    const cy = -bh / 2 + 5;
    body.fillStyle(p.coat, 1); body.fillEllipse(0, cy, bw, bh);
    if (p.marking === 'belly' || p.marking === 'shiba') {
      body.fillStyle(p.accent, 1); body.fillEllipse(2, cy + bh * 0.22, bw * 0.62, bh * 0.5);
    } else if (p.marking === 'collie') {
      body.fillStyle(p.accent, 1); body.fillEllipse(bw * 0.28, cy + bh * 0.1, bw * 0.3, bh * 0.78);
    } else if (p.marking === 'husky') {
      body.fillStyle(p.accent, 1); body.fillEllipse(0, cy + bh * 0.26, bw * 0.78, bh * 0.45);
    }
    stroke(body); body.strokeEllipse(0, cy, bw, bh);

    // 頭
    this.head = s.add.container(bw * 0.4, -bh * 0.78 + 5);
    this.headC = s.add.container(r * 0.3, -r * 0.35);
    this.head.add(this.headC);
    this.buildHead(this.headC, r);

    this.torso.add([this.tail, body, this.head]);
    this.view.add([this.legFB.g, this.legFF.g, this.torso, this.legNB.g, this.legNF.g]);

    // 名字標籤
    this.pill = s.add.graphics();
    this.label = s.add.text(0, 15, this.name, {
      fontFamily: FONT, fontSize: '11px', fontStyle: 'bold', color: '#7a5a45',
    }).setOrigin(0.5).setResolution(s.dpr || 1);
    this.redrawLabel();

    // 點擊範圍（不會跟著翻轉縮放）
    this.zone = s.add.zone(0, -30, 70, 64);
    this.zone.setInteractive({ useHandCursor: true });
    this.zone.on('pointerdown', () => s.petDog(this));

    this.node.add([this.shadow, this.view, this.pill, this.label, this.zone]);
  }

  buildHead(c, r) {
    const s = this.scene, p = this.p, ol = p.outline;
    const stroke = g => g.lineStyle(1.3, ol, 0.9);
    const behind = ['pointy', 'semi', 'bat'].includes(p.ear);

    if (p.ruff) {
      const ruff = s.add.graphics();
      ruff.fillStyle(shade(p.coat, 1.08), 1); ruff.fillCircle(-r * 0.15, r * 0.2, r * 1.22);
      stroke(ruff); ruff.strokeCircle(-r * 0.15, r * 0.2, r * 1.22);
      c.add(ruff);
    }

    // 耳朵（pivot 位置與基準角度）
    const earSpec = {
      pointy: { far: [-0.45, -0.72, -0.2], near: [0.3, -0.82, 0.12] },
      semi: { far: [-0.45, -0.7, 0.1], near: [0.3, -0.8, 0.45] },
      bat: { far: [-0.45, -0.72, -0.2], near: [0.32, -0.82, 0.1] },
      floppy: { far: [0.42, -0.62, -0.12], near: [-0.3, -0.62, 0.1] },
      puff: { far: [0.42, -0.5, -0.1], near: [-0.35, -0.5, 0.1] },
      butterfly: { far: [0.15, -0.75, 0.5], near: [-0.45, -0.6, -0.55] },
    }[p.ear] || { far: [-0.45, -0.72, -0.2], near: [0.3, -0.82, 0.12] };

    this.earFar = this.makeEar(r, true);
    this.earNear = this.makeEar(r, false);
    this.earFar.g.setPosition(r * earSpec.far[0], r * earSpec.far[1]);
    this.earNear.g.setPosition(r * earSpec.near[0], r * earSpec.near[1]);
    this.earFar.base = earSpec.far[2];
    this.earNear.base = earSpec.near[2];
    this.hangs = ['floppy', 'puff'].includes(p.ear);

    c.add(this.earFar.g);
    if (behind) c.add(this.earNear.g);

    // 頭 + 臉部花紋
    const h = s.add.graphics();
    h.fillStyle(p.coat, 1); h.fillCircle(0, 0, r);
    if (p.marking === 'husky') {
      h.fillStyle(p.accent, 1); h.fillEllipse(r * 0.4, r * 0.3, r * 1.15, r * 1.0);
    } else if (p.marking === 'collie' || p.marking === 'blaze') {
      h.fillStyle(p.accent, 1); h.fillEllipse(r * 0.5, -r * 0.15, r * 0.42, r * 1.1);
    } else if (p.marking === 'shiba') {
      h.fillStyle(p.accent, 1); h.fillEllipse(r * 0.3, r * 0.45, r * 0.9, r * 0.55);
      if (p.brows) { h.fillCircle(r * 0.12, -r * 0.5, 1.5); h.fillCircle(r * 0.7, -r * 0.5, 1.5); }
    }
    stroke(h); h.strokeCircle(0, 0, r);
    if (p.topknot) {
      h.fillStyle(p.coat, 1); h.fillCircle(r * 0.1, -r * 0.95, r * 0.55);
      stroke(h); h.strokeCircle(r * 0.1, -r * 0.95, r * 0.55);
    }
    c.add(h);

    // 口鼻
    const m = s.add.graphics();
    m.fillStyle(p.muzzle, 1); m.fillEllipse(r * 0.78, r * 0.38, r * 1.0, r * 0.66);
    stroke(m); m.strokeEllipse(r * 0.78, r * 0.38, r * 1.0, r * 0.66);
    m.fillStyle(0xff9aa5, 0.32); m.fillEllipse(r * 0.22, r * 0.42, r * 0.36, r * 0.24);
    m.fillStyle(p.nose, 1); m.fillEllipse(r * 1.02, r * 0.2, 4.6, 3.6);
    m.lineStyle(1.2, 0x5a4136, 1); m.beginPath(); m.arc(r * 0.82, r * 0.4, 2.6, 0.25, 2.9, false); m.strokePath();
    c.add(m);

    this.tongue = s.add.graphics();
    this.tongue.fillStyle(0xf59ab0, 1); this.tongue.fillEllipse(r * 0.88, r * 0.7, 3.6, 5);
    this.tongue.setVisible(false);
    c.add(this.tongue);

    if (!behind) c.add(this.earNear.g);

    // 眼睛：睜開 / 睡覺(∪) / 開心(∩)
    const ex = [r * 0.15, r * 0.72], ey = -r * 0.1, er = r * 0.19;
    this.eyesOpen = s.add.graphics();
    this.eyesOpen.fillStyle(p.eye, 1);
    ex.forEach(x => this.eyesOpen.fillCircle(x, ey, er));
    this.eyesOpen.fillStyle(0xffffff, 0.95);
    ex.forEach(x => this.eyesOpen.fillCircle(x + er * 0.35, ey - er * 0.35, er * 0.38));
    this.eyesSleep = s.add.graphics(); this.eyesSleep.lineStyle(1.7, p.eye, 1);
    ex.forEach(x => { this.eyesSleep.beginPath(); this.eyesSleep.arc(x, ey - 0.5, 2.3, 0.15, Math.PI - 0.15, false); this.eyesSleep.strokePath(); });
    this.eyesHappy = s.add.graphics(); this.eyesHappy.lineStyle(1.7, p.eye, 1);
    ex.forEach(x => { this.eyesHappy.beginPath(); this.eyesHappy.arc(x, ey + 1, 2.5, Math.PI + 0.1, TAU - 0.1, false); this.eyesHappy.strokePath(); });
    this.eyesSleep.setVisible(false); this.eyesHappy.setVisible(false);
    c.add([this.eyesOpen, this.eyesSleep, this.eyesHappy]);

    if (p.bow) {
      const b = s.add.graphics();
      b.fillStyle(p.bow, 1);
      b.fillTriangle(-6, -3, 0, 0, -6, 4); b.fillTriangle(6, -3, 0, 0, 6, 4); b.fillCircle(0, 0, 2.2);
      b.setPosition(-r * 0.05, -r * 0.9); b.setRotation(-0.2);
      c.add(b);
    }
  }

  makeEar(r, far) {
    const s = this.scene, p = this.p;
    const g = s.add.graphics();
    const col = far ? shade(p.earColor, 0.86) : p.earColor;
    const inner = 0xf3b4b0;
    const ol = p.outline;
    g.lineStyle(1.3, ol, 0.9);
    const h = r * (p.earSize || 1);
    switch (p.ear) {
      case 'bat':
        g.fillStyle(col, 1); g.fillEllipse(0, -r * 0.5, r * 0.8, r * 1.15); g.strokeEllipse(0, -r * 0.5, r * 0.8, r * 1.15);
        g.fillStyle(inner, 0.7); g.fillEllipse(0, -r * 0.45, r * 0.4, r * 0.7);
        break;
      case 'floppy':
        g.fillStyle(col, 1); g.fillEllipse(0, r * 0.45, r * 0.62, r * 1.05); g.strokeEllipse(0, r * 0.45, r * 0.62, r * 1.05);
        break;
      case 'puff':
        g.fillStyle(col, 1); g.fillCircle(0, r * 0.45, r * 0.52); g.strokeCircle(0, r * 0.45, r * 0.52);
        break;
      case 'butterfly':
        g.fillStyle(col, 1); g.fillEllipse(0, -r * 0.55, r * 0.85, r * 1.35); g.strokeEllipse(0, -r * 0.55, r * 0.85, r * 1.35);
        g.fillStyle(p.accent, 0.9); g.fillEllipse(0, -r * 0.5, r * 0.45, r * 0.85);
        break;
      default: { // pointy / semi
        const hh = p.ear === 'semi' ? h * 0.85 : h;
        g.fillStyle(col, 1); g.fillTriangle(-r * 0.36, 3, r * 0.36, 3, 0, -hh); g.strokeTriangle(-r * 0.36, 3, r * 0.36, 3, 0, -hh);
        g.fillStyle(inner, 0.75); g.fillTriangle(-r * 0.18, 1, r * 0.18, 1, 0, -hh * 0.62);
      }
    }
    return { g, base: 0 };
  }

  drawTail(g) {
    const p = this.p, ol = p.outline;
    g.lineStyle(1.3, ol, 0.9);
    g.fillStyle(p.coat, 1);
    const poly = pts => { g.fillPoints(pts, true); g.strokePoints(pts, true); };
    switch (p.tail) {
      case 'nub': g.fillCircle(-2, -1, 3.6); g.strokeCircle(-2, -1, 3.6); break;
      case 'stick': poly(ellipsePoly(-7, -5, 8.5, 2.8, -0.55)); break;
      case 'plume': poly(ellipsePoly(-8, -7, 11, 4.8, -0.7)); break;
      case 'pom': g.fillCircle(-4, -5, 5.6); g.strokeCircle(-4, -5, 5.6); break;
      default: // curl
        g.fillCircle(-3, -8, 6.8); g.strokeCircle(-3, -8, 6.8);
        g.fillStyle(p.accent, 0.8); g.fillCircle(-2, -8, 3);
    }
  }

  redrawLabel() {
    const txt = (this.isActive ? '★ ' : '') + this.name;
    this.label.setText(txt);
    const w = (this.label.width || 40) + 14;
    this.pill.clear();
    this.pill.fillStyle(this.isActive ? 0xfff0d6 : 0xfffaf0, 0.9);
    this.pill.fillRoundedRect(-w / 2, 15 - 9, w, 18, 9);
    this.pill.lineStyle(1, this.isActive ? 0xe6a96b : 0xf0d9c9, 1);
    this.pill.strokeRoundedRect(-w / 2, 15 - 9, w, 18, 9);
  }

  setActive(flag) {
    if (this.isActive === flag) return;
    this.isActive = flag;
    this.redrawLabel();
  }

  // ───────────────────────── 範圍 / 尺寸 ─────────────────────────
  setBounds(bounds, unit) {
    this.bounds = bounds;
    this.unit = unit;
    const p = this.p;
    const sc = unit * p.scale;
    const h = (p.leg + p.bodyH + p.head * 1.8 + p.head * 0.4) * sc;
    const w = (p.bodyW + p.head * 1.6) * sc;
    this.zone.setPosition(0, -h / 2);
    this.zone.setSize(Math.max(44, w), Math.max(44, h));
    this.x = clamp(this.x, bounds.minX, bounds.maxX);
    this.y = clamp(this.y, bounds.minY, bounds.maxY);
    this.tx = clamp(this.tx, bounds.minX, bounds.maxX);
    this.ty = clamp(this.ty, bounds.minY, bounds.maxY);
  }

  placeRandom() {
    const b = this.bounds;
    this.x = rnd(b.minX, b.maxX);
    this.y = rnd(b.minY, b.maxY);
    this.tx = this.x; this.ty = this.y;
  }

  // ───────────────────────── 行為 ─────────────────────────
  setState(s, dur) {
    this.state = s; this.stateT = 0; this.stateDur = dur;
  }

  pickTarget(minDist = 70, maxDist = 240) {
    const b = this.bounds;
    let tx = this.x, ty = this.y;
    for (let i = 0; i < 10; i++) {
      tx = rnd(b.minX, b.maxX); ty = rnd(b.minY, b.maxY);
      const d = Math.hypot(tx - this.x, ty - this.y);
      if (d >= minDist && d <= maxDist) break;
    }
    this.tx = tx; this.ty = ty;
  }

  pickNext() {
    const prev = this.state;
    if (prev === 'sleep') return this.setState('idle', rnd(1, 2));
    const next = weighted([
      ['walk', 36], ['idle', 18], ['run', 12], ['sit', 16], ['sleep', prev === 'run' ? 0 : 8],
    ]);
    switch (next) {
      case 'walk': this.pickTarget(); this.setState('walk', 9); break;
      case 'run': this.pickTarget(120, 400); this.setState('run', 6); break;
      case 'sit': this.setState('sit', rnd(3, 6)); break;
      case 'sleep': this.setState('sleep', rnd(7, 13)); break;
      default: this.setState('idle', rnd(1.5, 3.5));
    }
  }

  arrive() {
    if (this.state === 'chase') {
      this.scene.finishFetch(this);
      return;
    }
    if (this.state === 'run') this.pant = 1.6;
    const next = weighted([['idle', 60], ['sit', 28], ['sleep', 12]]);
    if (next === 'sit') this.setState('sit', rnd(3, 5));
    else if (next === 'sleep' && this.state !== 'run') this.setState('sleep', rnd(7, 12));
    else this.setState('idle', rnd(1.2, 2.8));
  }

  /** 被摸摸：開心跳跳、愛心、小對話。 */
  pet(now) {
    if (this.leaving) return false;
    if (now - this.lastPet < 0.25) return false; // 手機可能同時觸發 touch + mouse
    this.lastPet = now;
    this.fetch && this.scene.cancelFetch(this);
    this.setState('happy', 1.7);
    const sc = this.unit * this.p.scale;
    this.scene.spawnHeart(this.x - 6 * sc, this.y - 62 * sc);
    this.scene.spawnHeart(this.x + 10 * sc, this.y - 66 * sc);
    if (Math.random() < 0.5) this.scene.spawnBubble(this.x, this.y - 78 * sc, HAPPY_WORDS[Math.floor(Math.random() * HAPPY_WORDS.length)]);
    return true;
  }

  startFetch(ball) {
    this.fetch = ball;
    this.tx = ball.x; this.ty = ball.gy;
    this.setState('chase', 9);
  }

  celebrate(text) {
    this.setState('happy', 1.5);
    const sc = this.unit * this.p.scale;
    this.scene.spawnHeart(this.x, this.y - 64 * sc);
    if (text) this.scene.spawnBubble(this.x, this.y - 78 * sc, text);
  }

  // ───────────────────────── 每幀更新 ─────────────────────────
  update(dt, t) {
    const p = this.p, A = this.a, b = this.bounds;
    this.stateT += dt;
    this.age += dt;
    if (this.leaving) { this.leaveT += dt; if (this.leaveT > 0.45) this.dead = true; }

    // 狀態邏輯
    switch (this.state) {
      case 'idle': case 'sit': case 'sleep':
        if (this.stateT > this.stateDur) this.pickNext();
        break;
      case 'happy':
        if (this.stateT > this.stateDur) {
          this.fetch = null;
          const n = weighted([['idle', 50], ['sit', 50]]);
          this.setState(n, rnd(2, 4));
        }
        break;
      case 'walk': case 'run': case 'chase': {
        const dx = this.tx - this.x, dy = this.ty - this.y, dist = Math.hypot(dx, dy);
        const spd = (this.state === 'walk' ? 30 : 84) * p.speed * (this.unit / 1.15);
        if (Math.abs(dx) > 5) this.dir = dx < 0 ? -1 : 1;
        if (dist <= Math.max(5, spd * dt) || this.stateT > this.stateDur) this.arrive();
        else { this.x += dx / dist * spd * dt; this.y += dy / dist * spd * dt; }
        break;
      }
      default: this.setState('idle', 1);
    }
    this.x = clamp(this.x, b.minX, b.maxX);
    this.y = clamp(this.y, b.minY, b.maxY);

    // 平滑混合量
    const st = this.state;
    const T = {
      walk: st === 'walk' ? 1 : 0,
      run: (st === 'run' || st === 'chase') ? 1 : 0,
      sit: st === 'sit' ? 1 : 0,
      lie: st === 'sleep' ? 1 : 0,
      happy: st === 'happy' ? 1 : 0,
    };
    for (const k in T) A[k] += (T[k] - A[k]) * Math.min(1, dt * RATE[k]);

    this.gait += dt * (A.walk * 6.5 + A.run * 12.5);
    const g = this.gait;
    const L = p.leg;
    const rest = Math.max(0, 1 - A.sit - A.lie);
    const amp = (0.5 * A.walk + 0.95 * A.run) * rest;

    // 四肢擺動（走路：對角；跑步：前後腿成對）
    const PI = Math.PI, run = A.run;
    const nf = Math.sin(g) * amp;
    const ff = Math.sin(g + PI * lerp(1, 0.15, run)) * amp;
    const nb = Math.sin(g + PI * lerp(1, 0.65, run)) * amp;
    const fb = Math.sin(g + PI * lerp(0, 0.8, run)) * amp;

    // 身體起伏
    const hop = Math.abs(Math.sin(this.stateT * PI * 2.4)) * 10 * A.happy;
    const bodyDy =
      -Math.abs(Math.sin(g)) * 1.6 * A.walk
      - Math.abs(Math.sin(g + 0.3)) * 3.2 * A.run
      + Math.sin(t * 2.1 + this.ph) * 0.35 * rest
      - hop;

    this.torso.y = -L + bodyDy + L * 0.42 * A.sit + L * 0.86 * A.lie;
    this.torso.rotation = Math.sin(g) * 0.05 * A.run + 0.05 * A.run - 0.5 * A.sit;
    this.torso.scaleY = 1 + Math.sin(t * 2.1 + this.ph) * 0.012 * rest;

    const hipY = -L + bodyDy;
    const tuck = Math.sin(t * 14) * 0.25 * A.happy;
    // 前腿
    const frontRot = (v, sign) => v * rest + (-1.45 * A.lie) + sign * tuck;
    this.legNF.g.setRotation(frontRot(nf, 1));
    this.legFF.g.setRotation(frontRot(ff, -1));
    [this.legNF, this.legFF].forEach(l => {
      l.g.y = hipY + L * 0.82 * A.lie;
      l.g.scaleY = lerp(1, 0.5, A.lie);
    });
    // 後腿（坐下時折起）
    const backRot = (v, sign) => v * rest + (-1.3 * A.sit) + (-1.6 * A.lie) + sign * tuck;
    this.legNB.g.setRotation(backRot(nb, -1));
    this.legFB.g.setRotation(backRot(fb, 1));
    [this.legNB, this.legFB].forEach(l => {
      l.g.y = hipY + L * 0.5 * A.sit + L * 0.82 * A.lie;
      l.g.scaleY = lerp(1, 0.58, Math.max(A.sit, A.lie));
    });
    this.legFB.g.setAlpha(1 - 0.6 * A.lie);
    this.legFF.g.setAlpha(1 - 0.6 * A.lie);

    // 頭部
    this.head.rotation =
      Math.sin(t * 0.8 + this.ph) * 0.07 * rest
      + Math.sin(g * 2) * 0.05 * A.walk
      + 0.42 * A.sit + 0.55 * A.lie
      - 0.1 * A.run - 0.12 * A.happy
      + Math.sin(t * 13) * 0.06 * A.happy;
    this.head.y = -p.bodyH * 0.78 + 5 + 3 * A.lie;

    // 尾巴
    const tailFreq = 3 + 4 * A.walk + 6 * A.run + 22 * A.happy;
    this.tailPh += dt * tailFreq;
    const tailAmp = (0.22 + 0.2 * A.happy + 0.1 * A.run) * (1 - 0.8 * A.lie);
    this.tail.rotation = Math.sin(this.tailPh) * tailAmp - 0.3 * A.run + 0.4 * A.lie;

    // 耳朵
    const flap = Math.sin(g * 2) * 0.1 * Math.max(A.walk, A.run);
    const back = (this.hangs ? 1 : -1) * A.run * 0.5;
    const sway = Math.sin(t * 1.3 + this.ph) * 0.03;
    this.earNear.g.rotation = this.earNear.base + back + flap + sway;
    this.earFar.g.rotation = this.earFar.base + back - flap + sway;

    // 表情
    this.blinkIn -= dt;
    if (this.blinkIn <= 0) { this.blinkHold = 0.12; this.blinkIn = rnd(2, 5); }
    if (this.blinkHold > 0) this.blinkHold -= dt;
    if (this.pant > 0) this.pant -= dt;
    const happyEyes = A.happy > 0.5;
    const sleepEyes = A.lie > 0.6 || (this.blinkHold > 0 && !happyEyes);
    this.eyesHappy.setVisible(happyEyes);
    this.eyesSleep.setVisible(!happyEyes && sleepEyes);
    this.eyesOpen.setVisible(!happyEyes && !sleepEyes);
    this.tongue.setVisible(A.run > 0.5 || A.happy > 0.5 || this.pant > 0);

    // 特效
    if (A.lie > 0.85) {
      this.zT -= dt;
      if (this.zT <= 0) { this.zT = 1.1; this.scene.spawnZ(this.x + this.dirFace() * 22 * this.unit, this.y - 30 * this.unit); }
    } else this.zT = 0.4;
    if (A.run > 0.6) {
      this.dustT -= dt;
      if (this.dustT <= 0) { this.dustT = 0.14; this.scene.spawnDust(this.x - this.dir * 14 * this.unit, this.y - 1); }
    }

    // 轉向、深度縮放、出入場
    this.face += (this.dir - this.face) * Math.min(1, dt * 13);
    const depth = clamp((this.y - b.minY) / Math.max(1, b.maxY - b.minY), 0, 1);
    let pop = this.age < 0.55 ? easeOutBack(this.age / 0.55) : 1;
    if (this.leaving) pop *= Math.max(0, 1 - this.leaveT / 0.45);
    const sc = this.unit * p.scale * (0.86 + 0.24 * depth) * Math.max(0.001, pop);
    this.view.setScale(this.face * sc, sc);
    this.shadow.setScale(sc / 1.15 * (1 - hop / 28), sc / 1.15);
    this.shadow.setAlpha(0.16 * (1 - hop / 22));
    this.node.setPosition(this.x, this.y);
    this.node.setAlpha(this.leaving ? Math.max(0, 1 - this.leaveT / 0.45) : 1);
  }

  dirFace() { return this.dir; }

  destroy() {
    this.fetch && this.scene.cancelFetch(this);
    this.node.destroy();
  }
}
