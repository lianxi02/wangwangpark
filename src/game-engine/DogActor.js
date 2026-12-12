import { getProfile, shade } from './dogProfiles.js';

export const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutBack = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const COLLARS = [0xe8665d, 0x5aa7d6, 0x7bc67e, 0xf2b84b, 0xb583d6, 0xff8fb0];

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

const hash = str => { let h = 0; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

const RATE = { walk: 6, run: 7, sit: 4.5, lie: 3.2, happy: 11, eat: 8 };
const HAPPY_WORDS = ['汪！', '汪汪！', '嘿嘿～', '再摸摸！', '好開心！'];

/**
 * 一隻會自己活動的狗狗。
 * 狀態：idle / walk / run / sit / sleep / happy / eat / chase（追球、追食物）/ visit（前往設施）
 * 動畫以「平滑混合量」驅動，狀態之間的切換不會瞬間跳動。
 * care：{hunger, mood} 會影響活動的傾向（餓了比較慢、開心比較愛跑）。
 */
export class DogActor {
  constructor(scene, parent, info, { animateIn = false } = {}) {
    this.scene = scene;
    this.id = info.id;
    this.name = info.name || info.id;
    this.p = getProfile(info.id, info.color);
    this.collar = COLLARS[hash(info.id) % COLLARS.length];
    this.isActive = false;

    this.x = 0; this.y = 0;
    this.tx = 0; this.ty = 0;
    this.dir = Math.random() < 0.5 ? -1 : 1;
    this.face = this.dir;
    this.state = 'idle';
    this.stateT = 0;
    this.stateDur = rnd(0.5, 2);
    this.a = { walk: 0, run: 0, sit: 0, lie: 0, happy: 0, eat: 0 };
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
    this.fetch = null;       // 追球 / 追食物
    this.use = null;         // 設施使用 { item, kind, x, y }
    this.visitCd = rnd(8, 20);
    this.cryT = rnd(15, 30);
    this.care = { hunger: 80, mood: 70 };
    this.unit = 1.15;
    this.bounds = { minX: 30, maxX: 300, minY: 120, maxY: 190 };

    this.node = scene.add.container(0, 0);
    parent.add(this.node);
    this.build();
  }

  get hungry() { return this.care.hunger < 30; }
  get joyful() { return this.care.mood >= 75 && !this.hungry; }

  // ───────────────────────── 繪製 ─────────────────────────
  build() {
    const s = this.scene, p = this.p;
    const L = p.leg, bw = p.bodyW, bh = p.bodyH, r = p.head;
    const ol = p.outline;
    const stroke = g => g.lineStyle(1.3, ol, 0.9);

    this.shadow = s.add.ellipse(0, 1, bw * 1.45, 8, 0x5e563f, 0.16);
    this.shadow2 = s.add.ellipse(0, 1, bw * 0.9, 5, 0x5e563f, 0.14);
    this.view = s.add.container(0, 0);

    const makeLeg = (hx, far) => {
      const g = s.add.graphics();
      const col = far ? shade(p.coat, 0.84) : p.coat;
      const paw = p.socks ? p.accent : col;
      g.fillStyle(col, 1); g.fillRoundedRect(-2.9, 0, 5.8, L + 0.5, 2.4);
      if (!far) { g.fillStyle(0xffffff, 0.14); g.fillRoundedRect(-1.9, 1, 1.6, L - 2, 0.8); }
      stroke(g); g.strokeRoundedRect(-2.9, 0, 5.8, L + 0.5, 2.4);
      g.fillStyle(paw, 1); g.fillEllipse(1.2, L + 0.6, 8.4, 4.2);
      stroke(g); g.strokeEllipse(1.2, L + 0.6, 8.4, 4.2);
      // 小腳趾線
      g.lineStyle(0.8, ol, 0.55); g.beginPath(); g.moveTo(2.4, L - 0.2); g.lineTo(2.4, L + 1.6); g.moveTo(4.2, L); g.lineTo(4.2, L + 1.6); g.strokePath();
      if (p.puffLegs) { g.fillStyle(p.coat, 1); g.fillCircle(0, L - 1, 4.4); stroke(g); g.strokeCircle(0, L - 1, 4.4); }
      g.setPosition(hx, -L);
      return { g, hx, far };
    };
    const fx = bw * 0.27, bx = -bw * 0.27;
    this.legFB = makeLeg(bx - 4, true);
    this.legFF = makeLeg(fx - 4, true);
    this.legNB = makeLeg(bx, false);
    this.legNF = makeLeg(fx, false);

    this.torso = s.add.container(0, -L);
    this.tail = s.add.graphics();
    this.drawTail(this.tail);
    this.tail.setPosition(-bw * 0.46, -bh * 0.55);

    // 身體：底色 → 下方陰影 → 上方高光 → 花紋 → 毛茸茸 → 外框
    const body = s.add.graphics();
    const cy = -bh / 2 + 5;
    body.fillStyle(p.coat, 1); body.fillEllipse(0, cy, bw, bh);
    body.fillStyle(shade(p.coat, 0.78), 0.28); body.fillEllipse(0, cy + bh * 0.27, bw * 0.92, bh * 0.44);
    if (p.marking === 'belly' || p.marking === 'shiba') {
      body.fillStyle(p.accent, 1); body.fillEllipse(2, cy + bh * 0.22, bw * 0.62, bh * 0.5);
    } else if (p.marking === 'collie') {
      body.fillStyle(p.accent, 1); body.fillEllipse(bw * 0.28, cy + bh * 0.1, bw * 0.3, bh * 0.78);
    } else if (p.marking === 'husky') {
      body.fillStyle(p.accent, 1); body.fillEllipse(0, cy + bh * 0.26, bw * 0.78, bh * 0.45);
    }
    body.fillStyle(0xffffff, 0.2); body.fillEllipse(-bw * 0.06, cy - bh * 0.27, bw * 0.58, bh * 0.22);
    if (p.furSpots) {
      body.fillStyle(p.earColor, 0.85);
      body.fillEllipse(-bw * 0.2, cy - bh * 0.12, bw * 0.22, bh * 0.3);
      body.fillEllipse(bw * 0.12, cy - bh * 0.22, bw * 0.16, bh * 0.2);
    }
    stroke(body); body.strokeEllipse(0, cy, bw, bh);
    if (p.chestFluff) {
      body.fillStyle(shade(p.accent, 1.05), 1);
      [[0.5, 0.05], [0.47, 0.25], [0.4, 0.42]].forEach(([ax, ay]) => {
        const x0 = bw * ax, y0 = cy + bh * ay;
        body.fillTriangle(x0 - 1, y0 - 3.2, x0 - 1, y0 + 3.2, x0 + 4, y0 + 0.5);
        body.strokeTriangle(x0 - 1, y0 - 3.2, x0 - 1, y0 + 3.2, x0 + 4, y0 + 0.5);
      });
    }

    this.head = s.add.container(bw * 0.4, -bh * 0.78 + 5);
    this.headC = s.add.container(r * 0.3, -r * 0.35);
    this.head.add(this.headC);
    this.buildHead(this.headC, r);

    // 項圈 + 吊牌（畫在脖子上、蓋在頭的下緣）
    const collar = s.add.graphics();
    collar.fillStyle(this.collar, 1);
    const cpts = ellipsePoly(r * 0.14, r * 0.2, r * 0.52, r * 0.15, 0.95);
    collar.fillPoints(cpts, true); collar.lineStyle(1, shade(this.collar, 0.7), 1); collar.strokePoints(cpts, true);
    collar.fillStyle(0xffd36b, 1); collar.fillCircle(r * 0.34, r * 0.5, 2.1);
    collar.lineStyle(0.9, 0xc99a2e, 1); collar.strokeCircle(r * 0.34, r * 0.5, 2.1);
    this.head.add(collar);

    this.torso.add([this.tail, body, this.head]);
    this.view.add([this.legFB.g, this.legFF.g, this.torso, this.legNB.g, this.legNF.g]);

    this.pill = s.add.graphics();
    this.label = s.add.text(0, 15, this.name, {
      fontFamily: FONT, fontSize: '11px', fontStyle: 'bold', color: '#7a5a45',
    }).setOrigin(0.5).setResolution(s.dpr || 1);
    this.redrawLabel();

    this.zone = s.add.zone(0, -30, 70, 64);
    this.zone.setInteractive({ useHandCursor: true });
    this.zone.on('pointerdown', () => s.petDog(this));

    this.node.add([this.shadow, this.shadow2, this.view, this.pill, this.label, this.zone]);
  }

  buildHead(c, r) {
    const s = this.scene, p = this.p, ol = p.outline;
    const stroke = g => g.lineStyle(1.3, ol, 0.9);
    const behind = ['pointy', 'semi', 'bat'].includes(p.ear);

    if (p.ruff) {
      const ruff = s.add.graphics();
      ruff.fillStyle(shade(p.coat, 1.08), 1); ruff.fillCircle(-r * 0.15, r * 0.2, r * 1.22);
      stroke(ruff); ruff.strokeCircle(-r * 0.15, r * 0.2, r * 1.22);
      // 蓬鬆毛尖
      ruff.fillStyle(shade(p.coat, 1.08), 1);
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * 0.55 + (i / 8) * Math.PI * 1.1, rr = r * 1.22;
        const px = -r * 0.15 + Math.cos(a) * rr, py = r * 0.2 + Math.sin(a) * rr;
        ruff.fillCircle(px, py, 2.2);
      }
      c.add(ruff);
    }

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

    // 頭：底色、下緣陰影、花紋、高光、外框
    const h = s.add.graphics();
    h.fillStyle(p.coat, 1); h.fillCircle(0, 0, r);
    h.fillStyle(shade(p.coat, 0.8), 0.22); h.fillEllipse(r * 0.05, r * 0.62, r * 1.5, r * 0.55);
    if (p.marking === 'husky') {
      h.fillStyle(p.accent, 1); h.fillEllipse(r * 0.4, r * 0.3, r * 1.15, r * 1.0);
      h.fillStyle(shade(p.coat, 0.7), 1); h.fillEllipse(r * 0.38, -r * 0.5, r * 0.18, r * 0.5); // 額頭中線
    } else if (p.marking === 'collie' || p.marking === 'blaze') {
      h.fillStyle(p.accent, 1); h.fillEllipse(r * 0.5, -r * 0.15, r * 0.42, r * 1.1);
    } else if (p.marking === 'shiba') {
      h.fillStyle(p.accent, 1); h.fillEllipse(r * 0.3, r * 0.45, r * 0.9, r * 0.55);
    }
    if (p.brows) {
      h.fillStyle(p.marking === 'shiba' ? p.accent : 0xd9a066, 1);
      h.fillCircle(r * 0.12, -r * 0.5, 1.6); h.fillCircle(r * 0.7, -r * 0.5, 1.6);
    }
    h.fillStyle(0xffffff, 0.22); h.fillEllipse(-r * 0.12, -r * 0.5, r * 0.8, r * 0.38);
    stroke(h); h.strokeCircle(0, 0, r);
    if (p.cheekFluff) {
      h.fillStyle(shade(p.accent, 1.04), 1);
      [[-0.72, 0.15], [-0.78, 0.42], [-0.6, 0.68]].forEach(([ax, ay]) => {
        const x0 = r * ax, y0 = r * ay;
        h.fillTriangle(x0 + 3, y0 - 3, x0 + 3, y0 + 3, x0 - 3.2, y0 + 1);
        h.strokeTriangle(x0 + 3, y0 - 3, x0 + 3, y0 + 3, x0 - 3.2, y0 + 1);
      });
    }
    if (p.topknot) {
      h.fillStyle(p.coat, 1); h.fillCircle(r * 0.1, -r * 0.95, r * 0.55);
      stroke(h); h.strokeCircle(r * 0.1, -r * 0.95, r * 0.55);
      h.fillStyle(0xffffff, 0.2); h.fillCircle(-r * 0.05, -r * 1.1, r * 0.2);
    }
    c.add(h);

    const m = s.add.graphics();
    m.fillStyle(p.muzzle, 1); m.fillEllipse(r * 0.78, r * 0.38, r * 1.0, r * 0.66);
    stroke(m); m.strokeEllipse(r * 0.78, r * 0.38, r * 1.0, r * 0.66);
    m.fillStyle(0xff9aa5, 0.38); m.fillEllipse(r * 0.2, r * 0.42, r * 0.4, r * 0.26);
    m.fillStyle(p.nose, 1); m.fillEllipse(r * 1.02, r * 0.2, 4.8, 3.8);
    m.fillStyle(0xffffff, 0.75); m.fillCircle(r * 1.02 - 0.9, r * 0.2 - 0.9, 0.8);
    m.lineStyle(1.2, 0x5a4136, 1); m.beginPath(); m.moveTo(r * 1.0, r * 0.32); m.lineTo(r * 0.92, r * 0.44); m.strokePath();
    m.beginPath(); m.arc(r * 0.82, r * 0.42, 2.6, 0.25, 2.9, false); m.strokePath();
    c.add(m);

    this.tongue = s.add.graphics();
    this.tongue.fillStyle(0xf59ab0, 1); this.tongue.fillEllipse(r * 0.88, r * 0.7, 3.6, 5);
    this.tongue.lineStyle(0.8, 0xd9788f, 1); this.tongue.beginPath(); this.tongue.moveTo(r * 0.88, r * 0.62); this.tongue.lineTo(r * 0.88, r * 0.78); this.tongue.strokePath();
    this.tongue.setVisible(false);
    c.add(this.tongue);

    if (!behind) c.add(this.earNear.g);

    // 眼睛：大而亮的圓眼（虹膜 + 瞳孔 + 兩個高光）
    const ex = [r * 0.15, r * 0.72], ey = -r * 0.1, er = r * 0.21;
    const dark = 0x2d201c;
    this.eyesOpen = s.add.graphics();
    ex.forEach(x => {
      this.eyesOpen.fillStyle(p.iris || dark, 1); this.eyesOpen.fillCircle(x, ey, er);
      if (p.iris && p.iris !== dark) { this.eyesOpen.fillStyle(dark, 1); this.eyesOpen.fillCircle(x, ey, er * 0.58); }
      this.eyesOpen.fillStyle(0xffffff, 0.95); this.eyesOpen.fillCircle(x + er * 0.38, ey - er * 0.38, er * 0.42);
      this.eyesOpen.fillStyle(0xffffff, 0.7); this.eyesOpen.fillCircle(x - er * 0.35, ey + er * 0.4, er * 0.2);
    });
    this.eyesSleep = s.add.graphics(); this.eyesSleep.lineStyle(1.7, dark, 1);
    ex.forEach(x => { this.eyesSleep.beginPath(); this.eyesSleep.arc(x, ey - 0.5, 2.3, 0.15, Math.PI - 0.15, false); this.eyesSleep.strokePath(); });
    this.eyesHappy = s.add.graphics(); this.eyesHappy.lineStyle(1.7, dark, 1);
    ex.forEach(x => { this.eyesHappy.beginPath(); this.eyesHappy.arc(x, ey + 1, 2.5, Math.PI + 0.1, TAU - 0.1, false); this.eyesHappy.strokePath(); });
    this.eyesSleep.setVisible(false); this.eyesHappy.setVisible(false);
    c.add([this.eyesOpen, this.eyesSleep, this.eyesHappy]);

    if (p.bow) {
      const b = s.add.graphics();
      b.fillStyle(p.bow, 1);
      b.fillTriangle(-6, -3, 0, 0, -6, 4); b.fillTriangle(6, -3, 0, 0, 6, 4); b.fillCircle(0, 0, 2.2);
      b.lineStyle(0.9, shade(p.bow, 0.75), 1);
      b.strokeTriangle(-6, -3, 0, 0, -6, 4); b.strokeTriangle(6, -3, 0, 0, 6, 4);
      b.setPosition(-r * 0.05, -r * 0.9); b.setRotation(-0.2);
      c.add(b);
    }
  }

  makeEar(r, far) {
    const s = this.scene, p = this.p;
    const g = s.add.graphics();
    const col = far ? shade(p.earColor, 0.86) : p.earColor;
    const inner = 0xf3b4b0;
    g.lineStyle(1.3, p.outline, 0.9);
    const h = r * (p.earSize || 1);
    switch (p.ear) {
      case 'bat':
        g.fillStyle(col, 1); g.fillEllipse(0, -r * 0.5, r * 0.8, r * 1.15); g.strokeEllipse(0, -r * 0.5, r * 0.8, r * 1.15);
        g.fillStyle(inner, 0.7); g.fillEllipse(0, -r * 0.45, r * 0.4, r * 0.7);
        break;
      case 'floppy':
        g.fillStyle(col, 1); g.fillEllipse(0, r * 0.45, r * 0.62, r * 1.05); g.strokeEllipse(0, r * 0.45, r * 0.62, r * 1.05);
        g.fillStyle(0xffffff, 0.16); g.fillEllipse(-r * 0.1, r * 0.2, r * 0.18, r * 0.5);
        break;
      case 'puff':
        g.fillStyle(col, 1); g.fillCircle(0, r * 0.45, r * 0.52); g.strokeCircle(0, r * 0.45, r * 0.52);
        g.fillStyle(0xffffff, 0.18); g.fillCircle(-r * 0.12, r * 0.32, r * 0.18);
        break;
      case 'butterfly':
        g.fillStyle(col, 1); g.fillEllipse(0, -r * 0.55, r * 0.85, r * 1.35); g.strokeEllipse(0, -r * 0.55, r * 0.85, r * 1.35);
        g.fillStyle(p.accent, 0.9); g.fillEllipse(0, -r * 0.5, r * 0.45, r * 0.85);
        break;
      default: {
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
      case 'plume':
        poly(ellipsePoly(-8, -7, 11, 4.8, -0.7));
        g.fillStyle(p.accent, 0.85); g.fillPoints(ellipsePoly(-13, -10.5, 4.2, 2.4, -0.7, 10), true); // 尾巴尖
        break;
      case 'pom': g.fillCircle(-4, -5, 5.6); g.strokeCircle(-4, -5, 5.6); break;
      default:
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

  setCare(care) {
    if (care) this.care = { hunger: care.hunger ?? 80, mood: care.mood ?? 70 };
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

  setInteractive(on) {
    if (on) this.zone.setInteractive({ useHandCursor: true });
    else this.zone.disableInteractive();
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

    // 想去使用設施？（睡覺屋、噴水池、玩具…）
    if (this.visitCd <= 0 && !this.scene.editing && Math.random() < (this.joyful ? 0.4 : 0.28)) {
      const target = this.scene.pickFacility(this);
      if (target) {
        this.use = target;
        this.tx = target.x; this.ty = target.y;
        return this.setState('visit', 10);
      }
    }

    let table;
    if (this.hungry) table = [['walk', 20], ['idle', 28], ['run', 2], ['sit', 32], ['sleep', 12]];
    else if (this.joyful) table = [['walk', 38], ['idle', 12], ['run', 24], ['sit', 12], ['sleep', 4]];
    else table = [['walk', 36], ['idle', 18], ['run', 12], ['sit', 16], ['sleep', 8]];
    if (prev === 'run') table = table.map(([k, w]) => [k, k === 'sleep' ? 0 : w]);

    switch (weighted(table)) {
      case 'walk': this.pickTarget(); this.setState('walk', 9); break;
      case 'run': this.pickTarget(120, 400); this.setState('run', 6); break;
      case 'sit': this.setState('sit', rnd(3, 6)); break;
      case 'sleep': this.setState('sleep', rnd(7, 13)); break;
      default: this.setState('idle', rnd(1.5, 3.5));
    }
  }

  arrive() {
    if (this.state === 'chase') { this.scene.finishFetch(this); return; }
    if (this.state === 'visit') { this.beginUse(); return; }
    if (this.state === 'run') this.pant = 1.6;
    const next = weighted([['idle', 60], ['sit', 28], ['sleep', 12]]);
    if (next === 'sit') this.setState('sit', rnd(3, 5));
    else if (next === 'sleep' && this.state !== 'run') this.setState('sleep', rnd(7, 12));
    else this.setState('idle', rnd(1.2, 2.8));
  }

  /** 到達設施：依種類做出動作，並通知場景（場景會回報給遊戲加心情）。 */
  beginUse() {
    const u = this.use;
    this.visitCd = rnd(25, 45);
    if (!u) return this.setState('idle', 1);
    if (Math.abs(u.itemX - this.x) > 2) this.dir = u.itemX < this.x ? -1 : 1;
    const sc = this.unit * this.p.scale;
    switch (u.kind) {
      case 'sleep': this.setState('sleep', rnd(6, 9)); break;
      case 'sit': this.setState('sit', rnd(4, 6)); break;
      case 'play': this.setState('happy', 2.2); break;
      default: this.eatKind = u.kind; this.setState('eat', 2.6); // drink / sniff
    }
    if (u.text) this.scene.spawnBubble(this.x, this.y - 78 * sc, u.text);
    this.scene.onFacilityUse(this, u);
  }

  /** 被摸摸：開心跳跳、愛心、小對話。 */
  pet(now) {
    if (this.leaving) return false;
    if (now - this.lastPet < 0.25) return false;
    this.lastPet = now;
    this.fetch && this.scene.cancelFetch(this);
    this.use = null;
    this.setState('happy', 1.7);
    const sc = this.unit * this.p.scale;
    this.scene.spawnHeart(this.x - 6 * sc, this.y - 62 * sc);
    this.scene.spawnHeart(this.x + 10 * sc, this.y - 66 * sc);
    if (Math.random() < 0.5) this.scene.spawnBubble(this.x, this.y - 78 * sc, this.hungry ? '想吃東西…' : HAPPY_WORDS[Math.floor(Math.random() * HAPPY_WORDS.length)]);
    return true;
  }

  startFetch(ball) {
    this.fetch = ball;
    this.use = null;
    this.tx = ball.x; this.ty = ball.gy;
    this.setState('chase', 9);
  }

  /** 開始吃東西（食物已被場景放在地上）。 */
  startEat(food) {
    this.eatKind = 'food';
    if (food && Math.abs(food.x - this.x) > 2) this.dir = food.x < this.x ? -1 : 1;
    this.setState('eat', 2.6);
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
    this.visitCd -= dt;
    if (this.leaving) { this.leaveT += dt; if (this.leaveT > 0.45) this.dead = true; }

    switch (this.state) {
      case 'idle': case 'sit': case 'sleep':
        if (this.stateT > this.stateDur) this.pickNext();
        // 餓肚子時偶爾喊餓；開心時偶爾冒愛心
        this.cryT -= dt;
        if (this.cryT <= 0 && this.state !== 'sleep') {
          this.cryT = rnd(22, 40);
          const sc = this.unit * p.scale;
          if (this.hungry) this.scene.spawnBubble(this.x, this.y - 78 * sc, '肚子餓了…');
          else if (this.joyful) this.scene.spawnHeart(this.x, this.y - 64 * sc);
        }
        break;
      case 'eat':
        if (this.stateT > this.stateDur) {
          if (this.eatKind === 'food') this.scene.finishEat(this);
          this.fetch = null; this.use = null;
          this.celebrate(this.eatKind === 'food' ? '好好吃！' : '');
        }
        break;
      case 'happy':
        if (this.stateT > this.stateDur) {
          this.fetch = null; this.use = null;
          this.setState(weighted([['idle', 50], ['sit', 50]]), rnd(2, 4));
        }
        break;
      case 'walk': case 'run': case 'chase': case 'visit': {
        const dx = this.tx - this.x, dy = this.ty - this.y, dist = Math.hypot(dx, dy);
        const hungerSlow = this.hungry ? 0.75 : 1;
        const spd = (this.state === 'walk' || this.state === 'visit' ? 30 : 84) * p.speed * (this.unit / 1.15) * hungerSlow;
        if (Math.abs(dx) > 5) this.dir = dx < 0 ? -1 : 1;
        if (dist <= Math.max(5, spd * dt) || this.stateT > this.stateDur) this.arrive();
        else { this.x += dx / dist * spd * dt; this.y += dy / dist * spd * dt; }
        break;
      }
      default: this.setState('idle', 1);
    }
    this.x = clamp(this.x, b.minX, b.maxX);
    this.y = clamp(this.y, b.minY, b.maxY);

    const st = this.state;
    const T = {
      walk: (st === 'walk' || st === 'visit') ? 1 : 0,
      run: (st === 'run' || st === 'chase') ? 1 : 0,
      sit: st === 'sit' ? 1 : 0,
      lie: st === 'sleep' ? 1 : 0,
      happy: st === 'happy' ? 1 : 0,
      eat: st === 'eat' ? 1 : 0,
    };
    for (const k in T) A[k] += (T[k] - A[k]) * Math.min(1, dt * RATE[k]);

    this.gait += dt * (A.walk * 6.5 + A.run * 12.5);
    const g = this.gait;
    const L = p.leg;
    const rest = Math.max(0, 1 - A.sit - A.lie);
    const amp = (0.5 * A.walk + 0.95 * A.run) * rest;

    const PI = Math.PI, run = A.run;
    const nf = Math.sin(g) * amp;
    const ff = Math.sin(g + PI * lerp(1, 0.15, run)) * amp;
    const nb = Math.sin(g + PI * lerp(1, 0.65, run)) * amp;
    const fb = Math.sin(g + PI * lerp(0, 0.8, run)) * amp;

    const hop = Math.abs(Math.sin(this.stateT * PI * 2.4)) * 10 * A.happy;
    const bodyDy =
      -Math.abs(Math.sin(g)) * 1.6 * A.walk
      - Math.abs(Math.sin(g + 0.3)) * 3.2 * A.run
      + Math.sin(t * 2.1 + this.ph) * 0.35 * rest
      - hop;

    this.torso.y = -L + bodyDy + L * 0.42 * A.sit + L * 0.86 * A.lie;
    this.torso.rotation = Math.sin(g) * 0.05 * A.run + 0.05 * A.run - 0.5 * A.sit + 0.08 * A.eat;
    this.torso.scaleY = 1 + Math.sin(t * 2.1 + this.ph) * 0.012 * rest;

    const hipY = -L + bodyDy;
    const tuck = Math.sin(t * 14) * 0.25 * A.happy;
    const frontRot = (v, sign) => v * rest + (-1.45 * A.lie) + sign * tuck;
    this.legNF.g.setRotation(frontRot(nf, 1));
    this.legFF.g.setRotation(frontRot(ff, -1));
    [this.legNF, this.legFF].forEach(l => {
      l.g.y = hipY + L * 0.82 * A.lie;
      l.g.scaleY = lerp(1, 0.5, A.lie);
    });
    const backRot = (v, sign) => v * rest + (-1.3 * A.sit) + (-1.6 * A.lie) + sign * tuck;
    this.legNB.g.setRotation(backRot(nb, -1));
    this.legFB.g.setRotation(backRot(fb, 1));
    [this.legNB, this.legFB].forEach(l => {
      l.g.y = hipY + L * 0.5 * A.sit + L * 0.82 * A.lie;
      l.g.scaleY = lerp(1, 0.58, Math.max(A.sit, A.lie));
    });
    this.legFB.g.setAlpha(1 - 0.6 * A.lie);
    this.legFF.g.setAlpha(1 - 0.6 * A.lie);

    // 頭：餓肚子會垂頭；吃東西 / 喝水時低頭
    const droop = this.hungry ? 0.14 : 0;
    this.head.rotation =
      Math.sin(t * 0.8 + this.ph) * 0.07 * rest
      + Math.sin(g * 2) * 0.05 * A.walk
      + 0.42 * A.sit + 0.55 * A.lie
      - 0.1 * A.run - 0.12 * A.happy
      + Math.sin(t * 13) * 0.06 * A.happy
      + (0.75 + Math.sin(t * 15) * 0.09) * A.eat
      + droop * rest;
    this.head.y = -p.bodyH * 0.78 + 5 + 3 * A.lie + 2 * A.eat;

    const tailFreq = 3 + 4 * A.walk + 6 * A.run + 22 * A.happy + 8 * A.eat;
    this.tailPh += dt * tailFreq;
    const mood = this.hungry ? 0.5 : (this.joyful ? 1.3 : 1);
    const tailAmp = (0.22 * mood + 0.2 * A.happy + 0.1 * A.run + 0.15 * A.eat) * (1 - 0.8 * A.lie);
    this.tail.rotation = Math.sin(this.tailPh) * tailAmp - 0.3 * A.run + 0.4 * A.lie + (this.hungry ? 0.25 : 0);

    const flap = Math.sin(g * 2) * 0.1 * Math.max(A.walk, A.run);
    const back = (this.hangs ? 1 : -1) * A.run * 0.5;
    const sway = Math.sin(t * 1.3 + this.ph) * 0.03;
    const earDroop = (this.hungry ? (this.hangs ? 0.08 : 0.22) : 0);
    this.earNear.g.rotation = this.earNear.base + back + flap + sway + earDroop;
    this.earFar.g.rotation = this.earFar.base + back - flap + sway + earDroop;

    this.blinkIn -= dt;
    if (this.blinkIn <= 0) { this.blinkHold = 0.12; this.blinkIn = rnd(2, 5); }
    if (this.blinkHold > 0) this.blinkHold -= dt;
    if (this.pant > 0) this.pant -= dt;
    const happyEyes = A.happy > 0.5;
    const sleepEyes = A.lie > 0.6 || A.eat > 0.6 || (this.blinkHold > 0 && !happyEyes);
    this.eyesHappy.setVisible(happyEyes);
    this.eyesSleep.setVisible(!happyEyes && sleepEyes);
    this.eyesOpen.setVisible(!happyEyes && !sleepEyes);
    this.tongue.setVisible(A.run > 0.5 || A.happy > 0.5 || A.eat > 0.5 || this.pant > 0);

    if (A.lie > 0.85) {
      this.zT -= dt;
      if (this.zT <= 0) { this.zT = 1.1; this.scene.spawnZ(this.x + this.dir * 22 * this.unit, this.y - 30 * this.unit); }
    } else this.zT = 0.4;
    if (A.run > 0.6) {
      this.dustT -= dt;
      if (this.dustT <= 0) { this.dustT = 0.14; this.scene.spawnDust(this.x - this.dir * 14 * this.unit, this.y - 1); }
    }

    this.face += (this.dir - this.face) * Math.min(1, dt * 13);
    const depth = clamp((this.y - b.minY) / Math.max(1, b.maxY - b.minY), 0, 1);
    let pop = this.age < 0.55 ? easeOutBack(this.age / 0.55) : 1;
    if (this.leaving) pop *= Math.max(0, 1 - this.leaveT / 0.45);
    const sc = this.unit * p.scale * (0.86 + 0.24 * depth) * Math.max(0.001, pop);
    this.view.setScale(this.face * sc, sc);
    this.shadow.setScale(sc / 1.15 * (1 - hop / 28), sc / 1.15);
    this.shadow2.setScale(sc / 1.15 * (1 - hop / 28), sc / 1.15);
    this.shadow.setAlpha(0.14 * (1 - hop / 22));
    this.shadow2.setAlpha(0.16 * (1 - hop / 22));
    this.node.setPosition(this.x, this.y);
    this.node.setAlpha(this.leaving ? Math.max(0, 1 - this.leaveT / 0.45) : 1);
  }

  destroy() {
    this.fetch && this.scene.cancelFetch(this);
    this.node.destroy();
  }
}
