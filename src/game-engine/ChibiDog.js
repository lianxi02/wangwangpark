import { getProfile, shade } from './dogProfiles.js';

export const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutBack = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
function weighted(table) {
  let total = 0;
  for (const [, w] of table) total += w;
  let r = Math.random() * total;
  for (const [k, w] of table) { r -= w; if (r <= 0) return k; }
  return table[0][0];
}
function ellipsePoly(cx, cy, rx, ry, rot, n = 14) {
  const pts = [], c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    pts.push({ x: cx + x * c - y * s, y: cy + x * s + y * c });
  }
  return pts;
}

const RATE = { walk: 6, work: 7, sit: 4.5, lie: 3.2, happy: 11, eat: 8 };
const WORK_SPEED = { kitchen: 3.4, garden: 2.2, lumber: 4.4, dock: 1.6, mine: 4.0, orchard: 2.6, apiary: 1.8 };
const HAPPY_WORDS = ['汪！', '汪汪！', '嘿嘿～', '再摸摸！', '好開心！'];
// 每隻狗的個性小動作（閒著或坐著時偶爾做）
const QUIRKS = {
  momo: ['wiggle', 'tilt'], dodo: ['tilt', 'sniff'], pipi: ['shake', 'wiggle'], bobo: ['wiggle', 'yawn'],
  lucky: ['sniff', 'tilt'], mimi: ['shake', 'tilt'], toto: ['yawn', 'sniff'], kiki: ['tilt', 'sniff'],
  coco: ['sniff', 'wiggle'], nini: ['wiggle', 'shake'], yoyo: ['howl', 'tilt'], daisy: ['wiggle', 'tilt'],
};
const QUIRK_DUR = { tilt: 1.6, sniff: 1.6, shake: 0.9, wiggle: 1.4, howl: 2.2, yawn: 1.8 };
// ───────────────────────── 打扮繪製 ─────────────────────────
// 帽子座標原點＝頭頂中央（y 為負往上）；項圈畫在頭下緣（頭座標 y≈13~16）。
function drawHat(g, id) {
  switch (id) {
    case 'flower': {
      const cols = [0xff9fb5, 0xffffff, 0xffd36b, 0xc6a8ff, 0xff9fb5, 0xffffff, 0xffd36b];
      g.fillStyle(0x7fbf7a, 1); g.fillEllipse(0, 0.5, 28, 5);
      cols.forEach((cl, i) => { const x = -12 + i * 4, y = -1.5 - 2.6 * (1 - (x / 14) ** 2); g.fillStyle(cl, 1); g.fillCircle(x, y, 3.1); g.fillStyle(0xfff3b0, 1); g.fillCircle(x, y, 1.1); });
      break;
    }
    case 'ribbon':
      g.fillStyle(0xff8fb0, 1); g.fillTriangle(8, -3, 17, -9, 17, 3); g.fillTriangle(8, -3, -1, -9, -1, 3); g.fillCircle(8, -3, 3);
      g.fillStyle(0xffffff, 0.8); g.fillCircle(13, -3, 1.1); g.fillCircle(3, -3, 1.1);
      break;
    case 'beret':
      g.fillStyle(0x7a5fc4, 1); g.fillEllipse(-1, -3, 28, 11); g.fillStyle(0x9a82dd, 1); g.fillEllipse(-4, -5, 14, 5); g.fillStyle(0x4a3a8a, 1); g.fillCircle(-1, -9, 1.8);
      break;
    case 'party':
      g.fillStyle(0xff8fb0, 1); g.fillTriangle(-8, 0, 8, 0, 0, -22);
      g.fillStyle(0xffd36b, 1); g.fillTriangle(-5.2, -7, 5.2, -7, 3.6, -11); g.fillTriangle(-6.8, -3, 6.8, -3, 5.4, -6);
      g.fillStyle(0x8fd3f6, 1); g.fillCircle(0, -23, 3);
      break;
    case 'bear':
      g.fillStyle(0xb8825a, 1); g.fillEllipse(0, -2, 26, 12); g.fillCircle(-10, -8, 5.4); g.fillCircle(10, -8, 5.4);
      g.fillStyle(0xe8b890, 1); g.fillCircle(-10, -8, 2.8); g.fillCircle(10, -8, 2.8); g.fillStyle(0xd4a07a, 1); g.fillEllipse(-3, -4, 10, 4);
      break;
    case 'wizard':
      g.fillStyle(0x4a58b8, 1); g.fillEllipse(0, 0, 32, 7); g.fillTriangle(-10, -1, 10, -1, 4, -26); g.fillTriangle(2, -22, 10, -20, 4, -26);
      g.fillStyle(0x6b7ae0, 1); g.fillTriangle(-10, -1, -2, -1, 0, -17);
      g.fillStyle(0xffe27a, 1); g.fillCircle(-2, -9, 1.7); g.fillCircle(3, -15, 1.3); g.fillCircle(5, -6, 1.3); g.fillRect(-9, -3.5, 18, 2);
      break;
    case 'crown':
      g.fillStyle(0xf5c542, 1); g.fillRoundedRect(-9, -5, 18, 6, 2); g.fillTriangle(-9, -5, -5.5, -5, -9, -13); g.fillTriangle(-3, -5, 3, -5, 0, -14); g.fillTriangle(5.5, -5, 9, -5, 9, -13);
      g.fillStyle(0xe5524f, 1); g.fillCircle(0, -2, 1.6); g.fillStyle(0x6bc5f0, 1); g.fillCircle(-5.5, -2, 1.2); g.fillCircle(5.5, -2, 1.2);
      g.fillStyle(0xffffff, 0.5); g.fillRect(-8, -4.4, 16, 1.2);
      break;
    default: break;
  }
}
function drawNeck(g, id) {
  const cx = 2, y = 14.5;
  switch (id) {
    case 'scarf':
      g.fillStyle(0xe0605a, 1); g.fillEllipse(cx, y, 31, 6.4); g.fillRoundedRect(cx + 7, y - 1, 7, 12, 3);
      g.fillStyle(0xffffff, 0.75); g.fillRect(cx + 7, y + 4, 7, 1.8); g.fillStyle(0xc44a44, 1); g.fillRect(cx - 9, y - 2.4, 2, 5);
      break;
    case 'bowtie':
      g.fillStyle(0x6b7ae0, 1); g.fillTriangle(cx - 1, y + 1.5, cx - 9, y - 3, cx - 9, y + 6); g.fillTriangle(cx + 1, y + 1.5, cx + 9, y - 3, cx + 9, y + 6);
      g.fillStyle(0x4a58b8, 1); g.fillCircle(cx, y + 1.5, 2.4);
      break;
    case 'bell':
      g.fillStyle(0xe0605a, 1); g.fillEllipse(cx, y, 28, 4.2);
      g.fillStyle(0xf5c542, 1); g.fillCircle(cx, y + 3.6, 3.4); g.fillStyle(0xd9a21e, 1); g.fillRect(cx - 3, y + 3.2, 6, 0.9); g.fillCircle(cx, y + 5.4, 0.9);
      g.fillStyle(0xffffff, 0.6); g.fillCircle(cx - 1, y + 2.6, 0.9);
      break;
    case 'heart':
      g.fillStyle(0xffc2d4, 1); g.fillEllipse(cx, y, 28, 3.4);
      g.fillStyle(0xff6f9a, 1); g.fillCircle(cx - 2.2, y + 3, 2.6); g.fillCircle(cx + 2.2, y + 3, 2.6); g.fillTriangle(cx - 4.6, y + 4, cx + 4.6, y + 4, cx, y + 9);
      g.fillStyle(0xffffff, 0.6); g.fillCircle(cx - 2.8, y + 2.4, 0.9);
      break;
    case 'cape':
      g.fillStyle(0x6fa6e8, 1); g.fillEllipse(cx, y, 30, 5);
      g.fillStyle(0xf5c542, 1); g.fillCircle(cx, y + 1.5, 2.6);
      break;
    default: break;
  }
}
function drawCape(g) {
  g.fillStyle(0x6fa6e8, 1); g.fillTriangle(-4, -14, -30, 8, 6, 8);
  g.fillStyle(0x4f86c8, 0.6); g.fillTriangle(-4, -14, -30, 8, -14, 8);
  g.fillStyle(0xffe27a, 1); g.fillCircle(-17, -2, 1.6); g.fillCircle(-9, 2, 1.2); g.fillCircle(-22, 4, 1.2);
}

const TOOL_BASE = { kitchen: 0.15, garden: 0.1, lumber: -0.3, dock: 0.25, mine: -0.3, orchard: 0.2, apiary: 0.2 };

/**
 * Q 版圓滾滾狗狗：大頭、短手短腳、點點眼睛、柔和無外框的平塗風格。
 * 狀態：idle / walk / sit / sleep / happy / eat / work。
 * 派駐在建築時（assign）會穿上該職業的帽子、拿著工具，在工作位上做出對應動作。
 */
export class ChibiDog {
  constructor(scene, parent, info, { animateIn = false } = {}) {
    this.scene = scene;
    this.id = info.id;
    this.name = info.name || info.id;
    this.p = getProfile(info.id, info.color);
    this.x = 0; this.y = 0; this.tx = 0; this.ty = 0;
    this.dir = Math.random() < 0.5 ? -1 : 1;
    this.face = this.dir;
    this.state = 'idle';
    this.stateT = 0;
    this.stateDur = rnd(0.5, 2);
    this.a = { walk: 0, work: 0, sit: 0, lie: 0, happy: 0, eat: 0 };
    this.gait = rnd(0, TAU);
    this.tailPh = rnd(0, TAU);
    this.workPh = rnd(0, TAU);
    this.ph = rnd(0, TAU);
    this.prevS = 0;
    this.blinkIn = rnd(1.5, 4);
    this.blinkHold = 0;
    this.zT = 0;
    this.emoteT = rnd(8, 18);
    this.catchT = rnd(4, 8);
    this.quirk = { type: null, t: 0, dur: 1, next: rnd(6, 14) };
    this.lastPet = -1;
    this.age = animateIn ? 0 : 1;
    this.leaving = false; this.leaveT = 0; this.dead = false;
    this.assign = null;
    this.role = null;
    this.care = { hunger: 80, mood: 70 };
    this.restBounds = { minX: 40, maxX: 600, minY: 392, maxY: 428 };
    this.node = scene.add.container(0, 0);
    parent.add(this.node);
    this.build();
  }

  get hungry() { return this.care.hunger < 30; }
  get joyful() { return this.care.mood >= 75 && !this.hungry; }

  // ───────────────────────── 繪製 ─────────────────────────
  build() {
    const s = this.scene, p = this.p;
    const coat = p.coat, dark = shade(coat, 0.84), accent = p.accent;
    const sz = p.scale; // 體型微調（0.82 ~ 1.22）

    this.shadow = s.add.ellipse(0, 1, 34, 9, 0x4d5633, 0.2);
    this.view = s.add.container(0, 0);

    const makeLeg = (hx, far) => {
      const g = s.add.graphics();
      g.fillStyle(far ? dark : coat, 1); g.fillRoundedRect(-3.9, 0, 7.8, 12, 3.8);
      g.fillStyle(p.socks || p.marking === 'collie' ? accent : (far ? dark : coat), 1); g.fillEllipse(0.6, 11.4, 10, 5.2);
      if (!far) { g.fillStyle(0xffffff, 0.16); g.fillEllipse(-1, 3, 2.2, 4); }
      g.setPosition(hx, -9);
      return g;
    };
    this.legBF = makeLeg(-13, true);
    this.legFF = makeLeg(7, true);
    this.legBN = makeLeg(-9, false);
    this.legFN = makeLeg(11, false);

    this.torso = s.add.container(0, -9);

    // 尾巴
    this.tail = s.add.graphics();
    this.drawTail(this.tail);
    this.tail.setPosition(-16, -7);

    // 身體：平塗 + 下方陰影 + 肚皮 + 高光
    const body = s.add.graphics();
    body.fillStyle(coat, 1); body.fillEllipse(-2, -3, 30, 24);
    body.fillStyle(dark, 0.4); body.fillEllipse(-2, 4, 26, 10);
    if (p.marking === 'belly' || p.marking === 'shiba' || p.marking === 'husky') { body.fillStyle(accent, 1); body.fillEllipse(3, 2, 18, 12); }
    if (p.marking === 'collie') { body.fillStyle(accent, 1); body.fillEllipse(9, -1, 11, 17); }
    body.fillStyle(0xffffff, 0.2); body.fillEllipse(-6, -11, 16, 5);
    if (p.chestFluff) { body.fillStyle(accent, 1); body.fillCircle(11, 1, 4.5); body.fillCircle(8, 5, 4); }
    body.lineStyle(1.2, shade(coat, 0.7), 0.5); body.strokeEllipse(-2, -3, 30, 24);

    // 頭
    this.head = s.add.container(4, -10);
    this.headS = 1.3;
    this.head.setScale(this.headS);
    this.headC = s.add.container(2, -9);
    this.head.add(this.headC);
    this.buildHead(this.headC, sz);

    // 配件（工作帽 / 工具會依職業換）
    this.hatG = null; this.toolG = null;
    this.toolPivot = s.add.container(12, -3);

    this.torso.add([this.tail, body, this.toolPivot, this.head]);
    this.view.add([this.legBF, this.legFF, this.legBN, this.legFN, this.torso]);

    // 名字（點狗狗或選取時才顯示，平時保持畫面乾淨）
    this.label = s.add.text(0, 14, this.name, { fontFamily: FONT, fontSize: '10px', fontStyle: 'bold', color: '#7a5a45', backgroundColor: '#fffaf0cc', padding: { x: 5, y: 1 } })
      .setOrigin(0.5).setResolution(s.res || 2).setAlpha(0);

    this.zone = s.add.zone(2, -24, 54, 56);
    this.zone.setInteractive({ useHandCursor: true });
    this.zone.on('pointerdown', () => s.petDog(this));

    this.node.add([this.shadow, this.view, this.label, this.zone]);
    this.view.setScale(sz);
  }

  buildHead(c, sz) {
    const s = this.scene, p = this.p;
    const coat = p.coat, accent = p.accent, dark = shade(coat, 0.84);
    const behind = ['pointy', 'semi', 'bat'].includes(p.ear);

    if (p.ruff) {
      const r = s.add.graphics();
      r.fillStyle(shade(coat, 1.08), 1); r.fillCircle(-1, 4, 17);
      for (let i = 0; i < 9; i++) { const a = Math.PI * 0.5 + (i / 8) * Math.PI * 1.15; r.fillCircle(-1 + Math.cos(a) * 17, 4 + Math.sin(a) * 17, 3); }
      c.add(r);
    }

    this.earFar = this.makeEar(true);
    this.earNear = this.makeEar(false);
    const spec = {
      pointy: [[-10, -9, -0.32], [15, -9, 0.32]], semi: [[-10, -10, -0.3], [15, -10, 0.55]], bat: [[-10, -10, -0.4], [15, -10, 0.4]],
      floppy: [[19, -6, -0.12], [-15, -6, 0.12]], puff: [[19, -5, -0.1], [-15, -5, 0.1]], butterfly: [[12, -10, 0.55], [-9, -10, -0.55]],
    }[p.ear] || [[-10, -10, -0.42], [15, -10, 0.42]];
    this.earFar.g.setPosition(spec[0][0], spec[0][1]); this.earFar.base = spec[0][2];
    this.earNear.g.setPosition(spec[1][0], spec[1][1]); this.earNear.base = spec[1][2];
    this.hangs = ['floppy', 'puff'].includes(p.ear);
    c.add(this.earFar.g);
    if (behind) c.add(this.earNear.g);

    // 大圓頭
    const h = s.add.graphics();
    h.fillStyle(coat, 1); h.fillEllipse(2, 0, 39, 30);
    h.fillStyle(dark, 0.22); h.fillEllipse(2, 10, 33, 8);
    if (p.marking === 'husky') { h.fillStyle(accent, 1); h.fillEllipse(4, 5, 24, 17); h.fillStyle(shade(coat, 0.72), 1); h.fillEllipse(3, -9, 5, 9); }
    else if (p.marking === 'collie' || p.marking === 'blaze') { h.fillStyle(accent, 1); h.fillEllipse(3, -4, 8, 22); }
    else if (p.marking === 'shiba') { h.fillStyle(accent, 1); h.fillEllipse(-7, 6, 11, 9); h.fillEllipse(13, 6, 11, 9); }
    if (p.brows) { h.fillStyle(p.marking === 'shiba' ? accent : 0xd9a066, 1); h.fillCircle(-6, -4.5, 1.8); h.fillCircle(10, -4.5, 1.8); }
    h.fillStyle(0xffffff, 0.25); h.fillEllipse(-6, -8, 11, 5);
    h.lineStyle(1.1, shade(coat, 0.72), 0.35); h.strokeEllipse(2, 0, 39, 30);
    if (p.topknot) { h.fillStyle(coat, 1); h.fillCircle(2, -15, 7.5); h.fillStyle(0xffffff, 0.22); h.fillCircle(0, -17, 2.6); }
    c.add(h);

    // 五官：小小的豆豆眼、迷你鼻子與 ω 嘴、粉嫩腮紅（貓咪和湯式的簡單臉）
    const m = s.add.graphics();
    const muzzleA = (p.marking === 'mask' || p.marking === 'husky') ? 0.95 : 0.55;
    m.fillStyle(p.muzzle, muzzleA); m.fillEllipse(2, 9, 13, 8.5);
    m.fillStyle(0xff8fa0, 0.62); m.fillEllipse(-9.5, 8, 7.5, 4.6); m.fillEllipse(13.5, 8, 7.5, 4.6);
    m.fillStyle(p.nose, 1); m.fillEllipse(2, 6.4, 4, 2.8);
    m.fillStyle(0xffffff, 0.8); m.fillCircle(1.2, 5.8, 0.7);
    m.lineStyle(1.1, 0x6b4a3b, 1);
    m.beginPath(); m.arc(0.7, 8.4, 1.5, 0.2, 2.9, false); m.strokePath();
    m.beginPath(); m.arc(3.5, 8.4, 1.5, 0.25, 2.95, false); m.strokePath();
    c.add(m);

    this.tongue = s.add.graphics();
    this.tongue.fillStyle(0xf59ab0, 1); this.tongue.fillEllipse(2.1, 12.3, 3.4, 4.2);
    this.tongue.setVisible(false);
    c.add(this.tongue);
    if (!behind) c.add(this.earNear.g);

    // 眼睛：黑亮的豆豆眼，一顆小高光，距離拉開
    const dk = 0x2d201c, ex = [-6, 10];
    this.eyesOpen = s.add.graphics();
    ex.forEach(x => {
      this.eyesOpen.fillStyle(p.iris || dk, 1); this.eyesOpen.fillEllipse(x, 3, 4.6, 5.8);
      if (p.iris) { this.eyesOpen.fillStyle(dk, 1); this.eyesOpen.fillEllipse(x, 3.2, 2.8, 3.8); }
      this.eyesOpen.fillStyle(0xffffff, 1); this.eyesOpen.fillCircle(x + 0.9, 1.4, 1.15);
    });
    this.eyesSleep = s.add.graphics(); this.eyesSleep.lineStyle(1.6, dk, 1);
    ex.forEach(x => { this.eyesSleep.beginPath(); this.eyesSleep.arc(x, 2.5, 2.4, 0.2, Math.PI - 0.2, false); this.eyesSleep.strokePath(); });
    this.eyesHappy = s.add.graphics(); this.eyesHappy.lineStyle(1.6, dk, 1);
    ex.forEach(x => { this.eyesHappy.beginPath(); this.eyesHappy.arc(x, 4, 2.6, Math.PI + 0.15, TAU - 0.15, false); this.eyesHappy.strokePath(); });
    this.eyesSleep.setVisible(false); this.eyesHappy.setVisible(false);
    c.add([this.eyesOpen, this.eyesSleep, this.eyesHappy]);

    if (p.bow) {
      const b = s.add.graphics();
      b.fillStyle(p.bow, 1); b.fillTriangle(-7, -3, 0, 0, -7, 4); b.fillTriangle(7, -3, 0, 0, 7, 4); b.fillCircle(0, 0, 2.4);
      b.setPosition(-6, -12); b.setRotation(-0.3);
      this.bow = b; c.add(b);
    }
    this.hatHost = s.add.container(2, -13);
    c.add(this.hatHost);
    this.cosHat = s.add.container(2, -13);   // 打扮：帽子（職業帽出現時會隱藏）
    this.cosNeck = s.add.graphics();         // 打扮：項圈 / 圍巾 / 領結（畫在下巴）
    c.add([this.cosNeck, this.cosHat]);
    this.cosBack = null;                     // 打扮：披風（畫在身體後面）
    this.outfitKey = '';
  }

  /** 穿搭：{ hat, neck }；沒變就不重畫 */
  setOutfit(o = {}) {
    const key = `${o.hat || ''}|${o.neck || ''}`;
    if (key === this.outfitKey) return;
    this.outfitKey = key;
    this.cosHat.removeAll(true); this.cosNeck.clear();
    this.cosBack?.destroy(); this.cosBack = null;
    if (o.hat) { const g = this.scene.add.graphics(); drawHat(g, o.hat); this.cosHat.add(g); }
    if (o.neck) {
      drawNeck(this.cosNeck, o.neck);
      if (o.neck === 'cape') { const g = this.scene.add.graphics(); drawCape(g); this.torso.addAt(g, 0); this.cosBack = g; }
    }
    this.wearsHat = !!o.hat;
    this.hatG?.setVisible(!this.wearsHat);   // 穿了帽子就不戴職業帽（工具照常拿）
  }

  makeEar(far) {
    const s = this.scene, p = this.p, g = s.add.graphics();
    const col = far ? shade(p.earColor, 0.86) : p.earColor, inner = 0xf3b4b0;
    const h = 11 * (p.earSize || 1);
    switch (p.ear) {
      case 'bat': g.fillStyle(col, 1); g.fillEllipse(0, -4, 11, 10); g.fillStyle(inner, 0.7); g.fillEllipse(0, -3.5, 5.5, 6); break;
      case 'floppy': g.fillStyle(col, 1); g.fillEllipse(0, 5, 9, 12); g.fillStyle(0xffffff, 0.16); g.fillEllipse(-1.5, 3, 2.4, 6); break;
      case 'puff': g.fillStyle(col, 1); g.fillCircle(0, 5, 6.5); g.fillStyle(0xffffff, 0.18); g.fillCircle(-1.5, 4, 2.4); break;
      case 'butterfly': g.fillStyle(col, 1); g.fillEllipse(0, -5, 11, 12); g.fillStyle(p.accent, 0.9); g.fillEllipse(0, -4.5, 5.5, 7); break;
      default:
        g.fillStyle(col, 1); g.fillTriangle(-6.6, 0, 6.6, 0, 0, -h * 0.95); g.fillEllipse(0, 0.5, 13.2, 9);
        g.fillStyle(inner, 0.7); g.fillTriangle(-3, 1, 3, 1, 0, -h * 0.5); g.fillEllipse(0, 1.5, 6, 4);
    }
    return { g, base: 0 };
  }

  drawTail(g) {
    const p = this.p;
    g.fillStyle(p.coat, 1);
    switch (p.tail) {
      case 'nub': g.fillCircle(-1, 0, 3.4); break;
      case 'stick': g.fillPoints(ellipsePoly(-5, -3, 7, 2.6, -0.6), true); break;
      case 'plume': g.fillPoints(ellipsePoly(-6, -5, 9, 4.2, -0.75), true); g.fillStyle(p.accent, 0.85); g.fillPoints(ellipsePoly(-10, -8.5, 3.4, 2.2, -0.75, 10), true); break;
      case 'pom': g.fillCircle(-3, -3, 5); break;
      default: g.fillCircle(-2, -5, 6); g.fillStyle(p.accent, 0.8); g.fillCircle(-1, -5, 2.6);
    }
  }

  // ───────────────────────── 職業配件 ─────────────────────────
  setRole(role) {
    if (this.role === role) return;
    this.role = role;
    this.hatG?.destroy(); this.toolG?.destroy();
    this.hatG = null; this.toolG = null;
    if (!role) return;
    const s = this.scene, h = s.add.graphics(), t = s.add.graphics();
    switch (role) {
      case 'kitchen': // 廚師帽 + 大湯勺
        h.fillStyle(0xffffff, 1); h.fillRoundedRect(-9, -4, 18, 6, 2); h.fillCircle(-5.5, -7, 5.5); h.fillCircle(0, -9.5, 6.4); h.fillCircle(5.5, -7, 5.5);
        h.fillStyle(0xe9e3da, 1); h.fillRect(-9, 0, 18, 2);
        t.fillStyle(0xa87a48, 1); t.fillRoundedRect(-1.3, -22, 2.6, 22, 1.2);
        t.fillStyle(0xb9bfc4, 1); t.fillEllipse(0, -23, 10, 7);
        break;
      case 'garden': // 草帽 + 澆水壺
        h.fillStyle(0xf0cf7a, 1); h.fillEllipse(0, -2, 32, 8); h.fillEllipse(0, -7, 18, 12);
        h.fillStyle(0xe0605a, 1); h.fillRect(-9, -5, 18, 2.5);
        t.fillStyle(0x7fb3d5, 1); t.fillRoundedRect(-7, -13, 14, 11, 3); t.fillRoundedRect(4, -12, 10, 3, 1.5);
        t.fillStyle(0x5f93b5, 1); t.fillRect(-7, -6, 14, 3);
        break;
      case 'lumber': // 紅頭巾 + 斧頭
        h.fillStyle(0xe0605a, 1); h.fillRoundedRect(-15, -5, 30, 5, 2); h.fillTriangle(15, -5, 22, -8, 21, 0);
        t.fillStyle(0xa87a48, 1); t.fillRoundedRect(-1.5, -24, 3, 24, 1.2);
        t.fillStyle(0xb9bfc4, 1); t.fillRoundedRect(0.5, -26, 11, 9, 2); t.fillStyle(0xdfe4e8, 1); t.fillRect(9, -25, 2.4, 7);
        break;
      case 'dock': // 水桶帽 + 釣竿
        h.fillStyle(0x7fb3d5, 1); h.fillRoundedRect(-9, -9, 18, 9, 3); h.fillStyle(0x6aa0c4, 1); h.fillEllipse(0, -1, 28, 5.5);
        t.fillStyle(0xa87a48, 1); t.fillRoundedRect(-0.9, -32, 1.8, 32, 0.9);
        t.lineStyle(0.8, 0x8a8a8a, 1); t.beginPath(); t.moveTo(0, -32); t.lineTo(10, -14); t.strokePath();
        t.fillStyle(0xe0605a, 1); t.fillCircle(10, -13, 2);
        break;
      case 'orchard': // 粉紅貝雷帽 + 蘋果籃
        h.fillStyle(0xf59ab0, 1); h.fillEllipse(0, -6, 26, 11); h.fillRect(-12, -3, 24, 3.2);
        h.fillStyle(0xe5524f, 1); h.fillCircle(7, -12, 2.6); h.fillStyle(0x7fbf7a, 1); h.fillTriangle(7, -14, 10, -17, 11, -13);
        t.fillStyle(0xc89a5b, 1); t.fillRoundedRect(-9, -12, 18, 11, 4); t.fillStyle(0xa87a48, 1); t.fillRect(-9, -7, 18, 2);
        t.fillStyle(0xe5524f, 1); t.fillCircle(-4, -13, 3.4); t.fillCircle(2, -14, 3.4); t.fillCircle(6, -12, 3);
        t.lineStyle(1.4, 0xa87a48, 1); t.beginPath(); t.arc(0, -12, 8, Math.PI, Math.PI * 2, false); t.strokePath();
        break;
      case 'apiary': // 草編寬簷帽 + 蜂煙器
        h.fillStyle(0xf6e3a1, 1); h.fillEllipse(0, -2, 34, 8); h.fillEllipse(0, -7, 20, 13);
        h.fillStyle(0x4a3524, 1); h.fillRect(-10, -5, 20, 2.4); h.fillStyle(0xffd34d, 1); h.fillRect(-4, -5, 4, 2.4); h.fillRect(4, -5, 4, 2.4);
        t.fillStyle(0x8b8785, 1); t.fillRoundedRect(-6, -14, 12, 13, 3.5); t.fillStyle(0xb9bfc4, 1); t.fillRect(-5, -16, 10, 3.4);
        t.fillStyle(0x6e6a68, 1); t.fillTriangle(-4, -16, 4, -16, 9, -22); t.fillStyle(0xa87a48, 1); t.fillRect(-9, -9, 3, 7);
        break;
      default: // mine：安全帽 + 十字鎬
        h.fillStyle(0xf5c542, 1); h.fillEllipse(0, -6, 24, 14); h.fillRect(-13, -2, 26, 3);
        h.fillStyle(0xfff3b0, 1); h.fillCircle(6, -9, 3);
        t.fillStyle(0xa87a48, 1); t.fillRoundedRect(-1.5, -24, 3, 24, 1.2);
        t.fillStyle(0xb9bfc4, 1); t.fillRoundedRect(-10, -26, 20, 4.5, 2.2); t.fillTriangle(-10, -26, -13, -22, -9, -22); t.fillTriangle(10, -26, 13, -22, 9, -22);
    }
    this.hatHost.add(h); this.toolPivot.add(t);
    this.hatG = h; this.toolG = t;
    h.setVisible(!this.wearsHat);
  }

  // ───────────────────────── 外部操作 ─────────────────────────
  setBounds(rest) { if (rest) this.restBounds = rest; }
  setCare(care) { if (care) this.care = { hunger: care.hunger ?? 80, mood: care.mood ?? 70 }; }
  setSelected(flag) { this.selected = !!flag; }

  placeAt(x, y) { this.x = x; this.y = y; this.tx = x; this.ty = y; }

  setAssign(a) {
    const same = (!a && !this.assign) || (a && this.assign && a.plot === this.assign.plot && a.slot === this.assign.slot && a.x === this.assign.x && a.y === this.assign.y);
    this.assign = a;
    this.setRole(a ? a.role : null);
    if (same) return;
    if (a) { this.tx = a.x; this.ty = a.y; this.setState(Math.hypot(a.x - this.x, a.y - this.y) > 3 ? 'walk' : 'work', 30); }
    else if (this.state === 'work' || this.state === 'walk') this.goRest();
  }

  goRest() {
    const b = this.restBounds;
    this.tx = rnd(b.minX, b.maxX); this.ty = rnd(b.minY, b.maxY);
    this.setState('walk', 30);
  }

  setState(s, dur) { this.state = s; this.stateT = 0; this.stateDur = dur; }

  pickRestNext() {
    const t = weighted([['walk', 30], ['idle', 25], ['sit', 25], ['sleep', 20]]);
    if (t === 'walk') this.goRest();
    else if (t === 'sit') this.setState('sit', rnd(4, 8));
    else if (t === 'sleep') this.setState('sleep', rnd(8, 14));
    else this.setState('idle', rnd(2, 4));
  }

  back() { // 回到預設行為
    if (this.assign) {
      if (Math.hypot(this.assign.x - this.x, this.assign.y - this.y) > 3) { this.tx = this.assign.x; this.ty = this.assign.y; this.setState('walk', 30); }
      else this.setState('work', 1e9);
    } else this.setState('idle', rnd(1.5, 3));
  }

  pet(now) {
    if (this.leaving || now - this.lastPet < 0.25) return false;
    this.lastPet = now;
    this.setState('happy', 1.5);
    this.scene.spawnHeart(this.x - 5, this.y - 54);
    this.scene.spawnHeart(this.x + 9, this.y - 58);
    this.nameT = 2.2;
    if (Math.random() < 0.5) this.scene.spawnBubble(this.x, this.y - 66, this.hungry ? '想吃東西…' : HAPPY_WORDS[Math.floor(Math.random() * HAPPY_WORDS.length)]);
    return true;
  }

  eat() {
    this.setState('eat', 2.2);
  }

  // ───────────────────────── 每幀更新 ─────────────────────────
  update(dt, t) {
    const p = this.p, A = this.a, st0 = this.state;
    this.stateT += dt; this.age += dt;
    if (this.leaving) { this.leaveT += dt; if (this.leaveT > 0.45) this.dead = true; }
    if (this.nameT > 0) this.nameT -= dt;

    switch (st0) {
      case 'walk': {
        const dx = this.tx - this.x, dy = this.ty - this.y, dist = Math.hypot(dx, dy);
        const spd = 52 * (this.hungry ? 0.8 : 1);
        if (Math.abs(dx) > 4) this.dir = dx < 0 ? -1 : 1;
        if (dist <= Math.max(3, spd * dt) || this.stateT > this.stateDur) {
          this.x = this.tx; this.y = this.ty;
          if (this.assign) { this.setState('work', 1e9); this.dir = this.assign.faceDir || 1; } else this.setState('idle', rnd(1.5, 3));
        } else { this.x += dx / dist * spd * dt; this.y += dy / dist * spd * dt; }
        break;
      }
      case 'idle': case 'sit': case 'sleep':
        if (this.stateT > this.stateDur) this.assign ? this.back() : this.pickRestNext();
        break;
      case 'happy': case 'eat':
        if (this.stateT > this.stateDur) {
          if (st0 === 'eat') { this.scene.spawnHeart(this.x, this.y - 54); this.setState('happy', 1.2); } else this.back();
        }
        break;
      case 'work':
        if (!this.assign) this.goRest();
        break;
      default: this.setState('idle', 1);
    }

    const st = this.state;
    const T = { walk: st === 'walk' ? 1 : 0, work: st === 'work' ? 1 : 0, sit: st === 'sit' ? 1 : 0, lie: st === 'sleep' ? 1 : 0, happy: st === 'happy' ? 1 : 0, eat: st === 'eat' ? 1 : 0 };
    for (const k in T) A[k] += (T[k] - A[k]) * Math.min(1, dt * RATE[k]);
    const rest = Math.max(0, 1 - A.sit - A.lie - A.work * 0.5);

    // 步伐與工作節奏
    this.gait += dt * A.walk * 9;
    const speedK = this.hungry ? 0.6 : (this.joyful ? 1.15 : 1);
    this.workPh += dt * (WORK_SPEED[this.role] || 3) * speedK * A.work;
    const g = this.gait, amp = 0.55 * A.walk;
    const swing = Math.sin(g) * amp;
    this.legFN.rotation = swing + (-1.4 * A.lie); this.legFF.rotation = -swing + (-1.4 * A.lie);
    this.legBN.rotation = -swing + (-1.2 * A.sit - 1.5 * A.lie); this.legBF.rotation = swing + (-1.2 * A.sit - 1.5 * A.lie);
    this.legBN.scaleY = this.legBF.scaleY = lerp(1, 0.55, Math.max(A.sit, A.lie));
    this.legFN.scaleY = this.legFF.scaleY = lerp(1, 0.55, A.lie);
    const hop = Math.abs(Math.sin(this.stateT * Math.PI * 2.4)) * 9 * A.happy;
    const bob = -Math.abs(Math.sin(g)) * 1.8 * A.walk + Math.sin(t * 2.2 + this.ph) * 0.45 * rest - hop;
    const legY = -9 + bob;
    this.legBF.y = this.legBN.y = legY + A.lie * 6 + A.sit * 4;
    this.legFF.y = this.legFN.y = legY + A.lie * 6;
    this.torso.y = -9 + bob + 4 * A.sit + 7 * A.lie;
    this.torso.rotation = -0.4 * A.sit + 0.07 * A.eat;
    const breath = 1 + Math.sin(t * 2.2 + this.ph) * 0.015 * rest;
    this.torso.scaleY = breath * (1 - 0.1 * A.lie);

    // 工作動作
    const s = Math.sin(this.workPh), W = A.work;
    let toolRot = 0;
    switch (this.role) {
      case 'lumber': case 'mine': {
        const k = (s + 1) / 2;
        toolRot = lerp(-1.25, 0.55, k * k) * W;
        this.torso.rotation += 0.12 * k * W;
        if (this.prevS < 0.85 && s >= 0.85 && W > 0.8) this.scene.onWorkImpact(this);
        break;
      }
      case 'kitchen': toolRot = (0.15 + Math.sin(this.workPh) * 0.35) * W; this.torso.rotation += Math.sin(this.workPh * 0.5) * 0.04 * W; break;
      case 'garden': toolRot = (0.5 + (s + 1) * 0.35) * W; this.torso.rotation += 0.06 * W; if (this.prevS < 0.8 && s >= 0.8 && W > 0.8) this.scene.onWorkImpact(this); break;
      case 'dock': toolRot = (-0.35 + Math.sin(this.workPh) * 0.1) * W; break;
      case 'orchard': toolRot = (0.1 + s * 0.3) * W; this.torso.rotation += -0.05 * (s + 1) * W; if (this.prevS < 0.8 && s >= 0.8 && W > 0.8) this.scene.onWorkImpact(this); break;
      case 'apiary': toolRot = (0.15 + s * 0.22) * W; this.torso.rotation += 0.04 * W; if (this.prevS < 0.8 && s >= 0.8 && W > 0.8) this.scene.onWorkImpact(this); break;
      default: break;
    }
    this.prevS = s;
    if (this.role === 'dock' && W > 0.8) {
      this.catchT -= dt;
      if (this.catchT <= 0) { this.catchT = rnd(5, 9); this.scene.spawnBubble(this.x, this.y - 66, '🐟', true); }
    }
    this.toolPivot.rotation = (TOOL_BASE[this.role] ?? 0) * W + toolRot;
    this.toolPivot.setVisible(W > 0.15 && !!this.role);
    this.toolPivot.alpha = clamp(W * 1.4, 0, 1);

    // 個性小動作：只在休息區、閒著或坐著時偶爾做
    const Qs = this.quirk;
    if (Qs.type) {
      Qs.t += dt;
      if (Qs.t >= Qs.dur || !(st === 'idle' || st === 'sit') || this.assign) { Qs.type = null; Qs.next = rnd(8, 18); }
    } else {
      Qs.next -= dt;
      if (Qs.next <= 0 && (st === 'idle' || st === 'sit') && !this.assign && !this.leaving && this.age > 1) {
        const list = QUIRKS[this.id] || ['tilt', 'wiggle'];
        Qs.type = list[Math.floor(Math.random() * list.length)]; Qs.t = 0; Qs.dur = QUIRK_DUR[Qs.type] || 1.5;
        if (Qs.type === 'howl') this.scene.spawnBubble(this.x, this.y - 70, '嗷嗚～');
      } else if (Qs.next <= 0) Qs.next = rnd(2, 5);
    }
    const qe = Qs.type ? Math.sin(Math.PI * clamp(Qs.t / Qs.dur, 0, 1)) : 0;
    const qk = Qs.type;
    let qHead = 0, qBody = 0, qTail = 0;
    if (qk === 'tilt') qHead = -0.3 * qe;
    else if (qk === 'howl') qHead = -0.55 * qe;
    else if (qk === 'sniff') qHead = (0.3 + Math.sin(t * 16) * 0.05) * qe;
    else if (qk === 'shake') { qHead = Math.sin(t * 42) * 0.16 * qe; qBody = Math.sin(t * 42 + 1) * 0.1 * qe; }
    else if (qk === 'wiggle') { qBody = Math.sin(t * 16) * 0.06 * qe; qTail = 14 * qe; }
    else if (qk === 'yawn') qHead = -0.2 * qe;

    // 頭、尾巴、耳朵
    const droop = this.hungry ? 0.14 : 0;
    this.head.rotation =
      Math.sin(t * 0.8 + this.ph) * 0.05 * rest + Math.sin(g * 2) * 0.04 * A.walk
      + 0.3 * A.sit + 0.5 * A.lie - 0.12 * A.happy + Math.sin(t * 13) * 0.06 * A.happy
      + (0.7 + Math.sin(t * 15) * 0.1) * A.eat + droop * (1 - A.lie) + 0.12 * W * (this.role === 'garden' ? 1 : 0) + qHead;
    this.torso.rotation += qBody;
    // 彈嫩感：被摸時頭彈跳、吃東西時臉頰鼓鼓、呼吸時微微起伏
    const hs = this.headS * (1 + 0.012 * Math.sin(t * 2.2 + this.ph + 1) * rest);
    this.head.setScale(hs * (1 + 0.07 * Math.abs(Math.sin(t * 15)) * A.eat + 0.05 * Math.sin(t * 22) * A.happy), hs * (1 - 0.04 * Math.abs(Math.sin(t * 15)) * A.eat - 0.05 * Math.sin(t * 22) * A.happy));
    this.head.y = -10 + 3 * A.lie + 2 * A.eat;
    const mood = this.hungry ? 0.5 : (this.joyful ? 1.4 : 1);
    this.tailPh += dt * (3 + 5 * A.walk + 20 * A.happy + 5 * W + qTail);
    this.tail.rotation = Math.sin(this.tailPh) * (0.25 * mood + 0.35 * A.happy) * (1 - 0.8 * A.lie) + (this.hungry ? 0.3 : 0);
    const flap = Math.sin(g * 2) * 0.1 * A.walk, sway = Math.sin(t * 1.3 + this.ph) * 0.03, ed = this.hungry ? (this.hangs ? 0.08 : 0.22) : 0;
    this.earNear.g.rotation = this.earNear.base + flap + sway + ed;
    this.earFar.g.rotation = this.earFar.base - flap + sway + ed;

    // 表情
    this.blinkIn -= dt;
    if (this.blinkIn <= 0) { this.blinkHold = 0.12; this.blinkIn = rnd(2, 5); }
    if (this.blinkHold > 0) this.blinkHold -= dt;
    const happyEyes = A.happy > 0.5;
    const sleepEyes = A.lie > 0.6 || A.eat > 0.6 || (qk === 'yawn' && qe > 0.3) || (qk === 'howl' && qe > 0.3) || (this.blinkHold > 0 && !happyEyes);
    this.eyesHappy.setVisible(happyEyes);
    this.eyesSleep.setVisible(!happyEyes && sleepEyes);
    this.eyesOpen.setVisible(!happyEyes && !sleepEyes);
    this.tongue.setVisible(A.happy > 0.5 || A.eat > 0.5 || (qk === 'yawn' && qe > 0.3));

    // 特效：睡覺 z、心情好時的音符、肚子餓的抱怨
    if (A.lie > 0.85) { this.zT -= dt; if (this.zT <= 0) { this.zT = 1.2; this.scene.spawnZ(this.x + this.dir * 16, this.y - 30); } } else this.zT = 0.4;
    this.emoteT -= dt;
    if (this.emoteT <= 0) {
      this.emoteT = rnd(14, 26);
      if (this.hungry) this.scene.spawnBubble(this.x, this.y - 66, '肚子餓了…');
      else if (this.joyful && A.work > 0.6) this.scene.spawnNote(this.x, this.y - 56);
    }

    // 位置、朝向、縮放
    this.face += (this.dir - this.face) * Math.min(1, dt * 14);
    let pop = this.age < 0.55 ? easeOutBack(this.age / 0.55) : 1;
    if (this.leaving) pop *= Math.max(0, 1 - this.leaveT / 0.45);
    const depth = 0.92 + 0.14 * clamp((this.y - 150) / 280, 0, 1);
    const sc = depth * Math.max(0.001, pop);
    this.view.setScale(this.face * p.scale * sc, p.scale * sc);
    this.shadow.setScale(sc * p.scale * (1 - hop / 26), sc * p.scale);
    this.shadow.setAlpha(0.2 * (1 - hop / 20));
    this.label.setAlpha(clamp((this.nameT || 0) * 2, 0, 1) * (this.selected ? 1 : 0.9));
    this.node.setPosition(this.x, this.y);
    this.node.setAlpha(this.leaving ? Math.max(0, 1 - this.leaveT / 0.45) : 1);
  }

  destroy() { this.node.destroy(); }
}
