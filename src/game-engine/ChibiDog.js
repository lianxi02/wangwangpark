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
const WORK_SPEED = { kitchen: 3.4, garden: 2.2, lumber: 4.4, dock: 1.6, mine: 4.0 };
const HAPPY_WORDS = ['汪！', '汪汪！', '嘿嘿～', '再摸摸！', '好喜歡你！', '好開心！'];
const QUIRKS = {
  momo: ['wiggle', 'tilt'], dodo: ['tilt', 'sniff'], pipi: ['shake', 'wiggle'], bobo: ['wiggle', 'yawn'],
  lucky: ['sniff', 'tilt'], mimi: ['shake', 'tilt'], toto: ['yawn', 'sniff'], kiki: ['tilt', 'sniff'],
  coco: ['sniff', 'wiggle'], nini: ['wiggle', 'shake'], yoyo: ['howl', 'tilt'], daisy: ['wiggle', 'tilt'],
};
const QUIRK_DUR = { tilt: 1.6, sniff: 1.6, shake: 0.9, wiggle: 1.4, howl: 2.2, yawn: 1.8 };
const TOOL_BASE = { kitchen: 0.15, garden: 0.1, lumber: -0.3, dock: 0.25, mine: -0.3 };

/**
 * 《貓咪和湯》療癒繪本風 Q 版狗狗：
 * 圓滾滾麻糬水滴體型、蓬鬆雙頰大頭、豆豆眼與奶油 ω 嘴墊、柔和可可描邊。
 * 狀態：idle / walk / sit / sleep / happy / eat / work。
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
    const coat = p.coat, dark = shade(coat, 0.85), accent = p.accent, line = p.outline;
    const sz = p.scale;
    const stretch = p.bodyStretch || 1;
    const legH = 10 * (p.legLen || 1);

    this.shadow = s.add.ellipse(0, 1.5, 34 * stretch, 9.5, 0x4c5834, 0.18);
    this.view = s.add.container(0, 0);

    // 圓滾滾短手短腳（豆大福肉球小爪）
    const makeLeg = (hx, far) => {
      const g = s.add.graphics();
      const baseCol = far ? dark : coat;
      const pawCol = (p.socks || p.marking === 'collie' || p.marking === 'tanpoints') ? (far ? shade(accent, 0.9) : accent) : baseCol;
      g.fillStyle(baseCol, 1);
      g.fillRoundedRect(-4, 0, 8, legH, 4);
      g.lineStyle(1.4, line, 0.85);
      g.strokeRoundedRect(-4, 0, 8, legH, 4);
      if (p.puffLegs) {
        g.fillStyle(far ? shade(coat, 0.92) : coat, 1);
        g.fillCircle(-1.2, legH - 3.5, 3.2);
        g.fillCircle(2.2, legH - 3.5, 3.2);
      }
      g.fillStyle(pawCol, 1);
      g.fillEllipse(0.6, legH - 0.5, 9.6, 5.4);
      g.lineStyle(1.3, line, 0.85);
      g.strokeEllipse(0.6, legH - 0.5, 9.6, 5.4);
      if (!far) {
        g.fillStyle(0xffffff, 0.22);
        g.fillEllipse(-1, 2.5, 2.2, 3.6);
      }
      g.setPosition(hx, -legH + 1);
      return g;
    };
    this.legBaseY = -legH + 1;
    const bx = -9 * stretch, fx = 9 * stretch;
    this.legBF = makeLeg(bx - 3.5, true);
    this.legFF = makeLeg(fx - 3.5, true);
    this.legBN = makeLeg(bx, false);
    this.legFN = makeLeg(fx, false);

    this.torso = s.add.container(0, -legH + 1);

    // 尾巴
    this.tail = s.add.graphics();
    this.drawTail(this.tail);
    this.tail.setPosition(-14.5 * stretch, -7);

    // 麻糬水滴身體：寬圓下半部 + 溫潤水彩陰影 + 柔和可可描邊
    const body = s.add.graphics();
    const bw = 31 * stretch, bh = 25;
    // 主體輪廓（先微胖橢圓融合梨形肚子）
    body.fillStyle(coat, 1);
    body.fillEllipse(-1.5, -4, bw, bh);
    body.fillEllipse(-1.5, -1, bw * 1.04, bh * 0.72);
    // 底部柔和陰影
    body.fillStyle(dark, 0.34);
    body.fillEllipse(-1.5, 4.2, bw * 0.86, 10);
    // 胸口 / 肚皮 / 花紋
    if (p.marking === 'belly' || p.marking === 'shiba' || p.marking === 'husky') {
      body.fillStyle(accent, 1);
      body.fillEllipse(4, 0.5, 17 * stretch, 14);
    } else if (p.marking === 'collie') {
      body.fillStyle(accent, 1);
      body.fillEllipse(7.5 * stretch, -2, 13, 18);
    } else if (p.marking === 'tanpoints') {
      body.fillStyle(accent, 1);
      body.fillEllipse(7 * stretch, 0.5, 11, 13);
    }
    // 頂部暖柔高光
    body.fillStyle(0xffffff, 0.22);
    body.fillEllipse(-4.5, -12.5, 15 * stretch, 5.2);
    // 蓬鬆胸毛
    if (p.chestFluff) {
      body.fillStyle(accent, 1);
      body.fillCircle(8.5 * stretch, -1, 4.4);
      body.fillCircle(6 * stretch, 3, 4);
      body.fillCircle(10.5 * stretch, 2.5, 3.4);
    }
    // 柔和可可手繪線條
    body.lineStyle(1.5, line, 0.86);
    body.strokeEllipse(-1.5, -3.5, bw, bh);

    // 可愛小領巾（工作時或柯基等增加療癒感）
    this.collarG = s.add.graphics();
    this.collarG.setPosition(3.5 * stretch, -11);

    // 頭（大頭麻糬比例，與身體圓潤銜接）
    this.head = s.add.container(3.5 * stretch, -11.5);
    this.headS = 1.24;
    this.head.setScale(this.headS);
    this.headC = s.add.container(2, -9.5);
    this.head.add(this.headC);
    this.buildHead(this.headC);

    // 配件（工作帽 / 工具）
    this.hatG = null; this.toolG = null;
    this.toolPivot = s.add.container(11 * stretch, -3.5);

    this.torso.add([this.tail, body, this.collarG, this.toolPivot, this.head]);
    this.view.add([this.legBF, this.legFF, this.legBN, this.legFN, this.torso]);

    // 名字（點狗狗或選取時浮現）
    this.label = s.add.text(0, 14, this.name, {
      fontFamily: FONT, fontSize: '10px', fontStyle: 'bold',
      color: '#6d4e3d', backgroundColor: '#fffaf0e6', padding: { x: 6, y: 2 },
    }).setOrigin(0.5).setResolution(s.res || 2).setAlpha(0);

    this.zone = s.add.zone(2, -24, 56, 58);
    this.zone.setInteractive({ useHandCursor: true });
    this.zone.on('pointerdown', () => s.petDog(this));

    this.node.add([this.shadow, this.view, this.label, this.zone]);
    this.view.setScale(sz);
  }

  buildHead(c) {
    const s = this.scene, p = this.p;
    const coat = p.coat, accent = p.accent, dark = shade(coat, 0.85), line = p.outline;
    const behind = ['pointy', 'semi', 'bat'].includes(p.ear);

    // 蓬鬆圍脖毛（博美 / 薩摩耶）
    if (p.ruff) {
      const r = s.add.graphics();
      const rc = shade(coat, 1.15);
      for (let i = 0; i < 11; i++) {
        const a = Math.PI * 0.08 + (i / 10) * Math.PI * 0.88;
        const rx = 2 + Math.cos(a) * 16.5, ry = 4.5 + Math.sin(a) * 12;
        r.fillStyle(rc, 1); r.fillCircle(rx, ry, 4.6);
        r.lineStyle(1.2, line, 0.65); r.strokeCircle(rx, ry, 4.6);
      }
      r.fillStyle(rc, 1); r.fillEllipse(2, 6, 33, 18);
      c.add(r);
    }

    this.earFar = this.makeEar(true);
    this.earNear = this.makeEar(false);
    const spec = {
      pointy:    [[-10.5, -10.5, -0.34], [14.5, -10.5, 0.34]],
      semi:      [[-10.5, -11,   -0.28], [14.5, -11,   0.46]],
      bat:       [[-11.5, -10.5, -0.38], [15.5, -10.5, 0.38]],
      floppy:    [[19.5,  -6,    -0.1 ], [-15.5, -6,   0.1 ]],
      puff:      [[19,    -5,    -0.08], [-15,   -5,   0.08]],
      butterfly: [[14.5,  -9.5,   0.42], [-10.5, -9.5, -0.42]],
    }[p.ear] || [[-10.5, -10.5, -0.35], [14.5, -10.5, 0.35]];
    this.earFar.g.setPosition(spec[0][0], spec[0][1]); this.earFar.base = spec[0][2];
    this.earNear.g.setPosition(spec[1][0], spec[1][1]); this.earNear.base = spec[1][2];
    this.hangs = ['floppy', 'puff'].includes(p.ear);
    c.add(this.earFar.g);
    if (behind) c.add(this.earNear.g);

    // ─── 大頭：圓潤麻糬雙頰輪廓（上圓額頭 + 左右鼓鼓的麻糬臉頰）───
    const h = s.add.graphics();
    // 柔和線框底層（畫出完整外輪廓）
    h.fillStyle(line, 0.88);
    h.fillEllipse(2, -1, 41.2, 31.2);
    h.fillCircle(-11.5, 4.2, 11.4);
    h.fillCircle(15.5, 4.2, 11.4);
    h.fillEllipse(2, 7, 37, 19);

    // 主色填充（覆蓋內側形成一體成型的雙頰臉型！）
    h.fillStyle(coat, 1);
    h.fillEllipse(2, -1, 38.4, 28.4);
    h.fillCircle(-11.5, 4.2, 10);
    h.fillCircle(15.5, 4.2, 10);
    h.fillEllipse(2, 7, 34.2, 16.5);

    // 下巴水彩柔和陰影
    h.fillStyle(dark, 0.2);
    h.fillEllipse(2, 11, 30, 8);

    // 犬種面部花紋
    if (p.marking === 'husky') {
      h.fillStyle(accent, 1);
      h.fillEllipse(2.5, 6.2, 26, 17);
      h.fillCircle(-5.5, 2.5, 6.2); h.fillCircle(10.5, 2.5, 6.2);
      // 額頭經典三叉白色火焰
      h.fillEllipse(2.5, -5.5, 5.2, 11);
      h.fillStyle(shade(coat, 0.72), 1);
      h.fillEllipse(-3.5, -7.5, 4.5, 6); h.fillEllipse(8.5, -7.5, 4.5, 6);
    } else if (p.marking === 'collie') {
      h.fillStyle(accent, 1);
      h.fillEllipse(2.5, 6.8, 17, 13);
      h.fillEllipse(2.5, -3.5, 7.2, 19);
    } else if (p.marking === 'shiba') {
      // 柴犬經典裏白（臉頰到下巴彎上去）
      h.fillStyle(accent, 1);
      h.fillEllipse(-9.5, 6.8, 13, 11);
      h.fillEllipse(13.5, 6.8, 13, 11);
      h.fillEllipse(2, 9.2, 18, 11);
    } else if (p.marking === 'tanpoints') {
      // 臘腸奶油雙頰
      h.fillStyle(accent, 1);
      h.fillEllipse(-8, 7, 10.5, 8.5);
      h.fillEllipse(12, 7, 10.5, 8.5);
    } else if (p.marking === 'blaze') {
      // 蝴蝶犬：雙眼棕色面具 + 額頭白線
      h.fillStyle(p.patchColor || 0xb76c40, 1);
      h.fillEllipse(-8.5, 0.5, 13, 14);
      h.fillEllipse(12.5, 0.5, 13, 14);
      h.fillStyle(coat, 1);
      h.fillEllipse(2, -1, 9.5, 24);
      h.fillEllipse(2, 8.5, 22, 12);
    }

    // 額頭/眉毛小點（柴犬豆眉、邊牧、臘腸、蝴蝶犬）
    if (p.brows) {
      const browCol = p.marking === 'shiba' ? accent : (p.marking === 'tanpoints' ? accent : 0xe8b578);
      h.fillStyle(browCol, 1);
      h.fillEllipse(-6.5, -3.2, 4.4, 2.8);
      h.fillEllipse(10.5, -3.2, 4.4, 2.8);
    }

    // 法鬥可愛小皺紋
    if (p.wrinkle) {
      h.lineStyle(1, shade(coat, 0.7), 0.55);
      h.beginPath(); h.arc(2, -1.5, 5, Math.PI + 0.6, TAU - 0.6, false); h.strokePath();
    }

    // 蓬鬆臉頰小毛
    if (p.cheekFluff) {
      h.fillStyle(p.marking === 'shiba' ? accent : coat, 1);
      h.fillCircle(-19.5, 5.2, 3.2);
      h.fillCircle(23.5, 5.2, 3.2);
    }

    // 頭頂軟光澤
    h.fillStyle(0xffffff, 0.28);
    h.fillEllipse(-5, -9.5, 12, 4.8);

    // 頭頂蓬蓬毛球（貴賓 / 馬爾濟斯）
    if (p.topknot) {
      h.fillStyle(line, 0.85); h.fillCircle(2, -15.5, 8.6); h.fillCircle(-4, -13.5, 5.6); h.fillCircle(8, -13.5, 5.6);
      h.fillStyle(coat, 1); h.fillCircle(2, -15.5, 7.2); h.fillCircle(-4, -13.5, 4.4); h.fillCircle(8, -13.5, 4.4);
      h.fillStyle(0xffffff, 0.25); h.fillCircle(0, -17.5, 2.4);
    }
    c.add(h);

    // ─── 《貓咪和湯》靈魂五官：奶泡雙頰嘴墊 + 小軟鼻 + ω 微笑 + 草莓粉腮紅 ───
    const m = s.add.graphics();
    // 草莓奶油腮紅（低低的在眼下）
    m.fillStyle(0xff92a4, 0.68);
    m.fillEllipse(-11.5, 7.8, 8.2, 4.8);
    m.fillEllipse(15.5, 7.8, 8.2, 4.8);
    m.fillStyle(0xffffff, 0.45);
    m.fillCircle(-12.8, 6.9, 0.9);
    m.fillCircle(14.2, 6.9, 0.9);

    // 蓬鬆奶油雙瓣嘴墊（像貓咪和湯的可愛「ω」肉墊！）
    const mCol = p.muzzle;
    const mAlpha = (p.marking === 'mask' || p.marking === 'husky' || p.marking === 'shiba' || p.marking === 'tanpoints') ? 0.96 : 0.78;
    m.fillStyle(mCol, mAlpha);
    m.fillEllipse(-1, 8.5, 7.8, 6.2);
    m.fillEllipse(5, 8.5, 7.8, 6.2);

    // 迷你軟糖鼻子
    m.fillStyle(p.nose, 1);
    m.fillEllipse(2, 5.8, 4.6, 3.2);
    m.fillStyle(0xffffff, 0.82);
    m.fillCircle(1.1, 5.1, 0.8);

    // 細緻 ω 小嘴
    m.lineStyle(1.3, 0x5c3e32, 1);
    m.beginPath(); m.arc(0.3, 8.2, 1.8, 0.15, 2.9, false); m.strokePath();
    m.beginPath(); m.arc(3.7, 8.2, 1.8, 0.2, 2.95, false); m.strokePath();
    c.add(m);

    // 吐出的粉紅小舌頭（開心/吃東西/打哈欠時露出來）
    this.tongue = s.add.graphics();
    this.tongue.fillStyle(0xff8ea8, 1);
    this.tongue.fillEllipse(2, 11.4, 3.8, 4.4);
    this.tongue.lineStyle(0.9, 0xd46a82, 0.8);
    this.tongue.strokeEllipse(2, 11.4, 3.8, 4.4);
    this.tongue.setVisible(false);
    c.add(this.tongue);
    if (!behind) c.add(this.earNear.g);

    // ─── 豆豆大眼睛（位置偏低、間距寬，萌感加倍）───
    const dk = 0x2c1e19, ex = [-7.5, 11.5];
    this.eyesOpen = s.add.graphics();
    ex.forEach(x => {
      this.eyesOpen.fillStyle(p.iris || dk, 1);
      this.eyesOpen.fillEllipse(x, 3.2, 4.8, 5.6);
      if (p.iris) {
        this.eyesOpen.fillStyle(dk, 1);
        this.eyesOpen.fillEllipse(x, 3.4, 2.8, 3.8);
      }
      this.eyesOpen.fillStyle(0xffffff, 1);
      this.eyesOpen.fillCircle(x + 0.9, 1.7, 1.3);
      this.eyesOpen.fillStyle(0xffffff, 0.7);
      this.eyesOpen.fillCircle(x - 0.8, 4.3, 0.55);
    });
    this.eyesSleep = s.add.graphics();
    this.eyesSleep.lineStyle(1.7, dk, 1);
    ex.forEach(x => {
      this.eyesSleep.beginPath(); this.eyesSleep.arc(x, 2.8, 2.6, 0.25, Math.PI - 0.25, false); this.eyesSleep.strokePath();
    });
    this.eyesHappy = s.add.graphics();
    this.eyesHappy.lineStyle(1.8, dk, 1);
    ex.forEach(x => {
      this.eyesHappy.beginPath(); this.eyesHappy.arc(x, 4.4, 2.8, Math.PI + 0.2, TAU - 0.2, false); this.eyesHappy.strokePath();
    });
    this.eyesSleep.setVisible(false); this.eyesHappy.setVisible(false);
    c.add([this.eyesOpen, this.eyesSleep, this.eyesHappy]);

    // 可愛蝴蝶結（皮皮 / 咪咪）
    if (p.bow) {
      const b = s.add.graphics();
      b.fillStyle(p.bow, 1);
      b.fillEllipse(-4.5, 0, 7, 5.2); b.fillEllipse(4.5, 0, 7, 5.2);
      b.lineStyle(1.1, line, 0.75);
      b.strokeEllipse(-4.5, 0, 7, 5.2); b.strokeEllipse(4.5, 0, 7, 5.2);
      b.fillStyle(shade(p.bow, 1.3), 1); b.fillCircle(0, 0, 2.4);
      b.strokeCircle(0, 0, 2.4);
      b.setPosition(p.topknot ? 7 : -6, p.topknot ? -18 : -12);
      b.setRotation(p.topknot ? 0.28 : -0.3);
      this.bow = b; c.add(b);
    }
    this.hatHost = s.add.container(2, -14.5);
    c.add(this.hatHost);
  }

  makeEar(far) {
    const s = this.scene, p = this.p, g = s.add.graphics();
    const col = far ? shade(p.earColor, 0.88) : p.earColor;
    const inner = far ? 0xe7a2a0 : 0xf7b9b7;
    const line = p.outline;
    const h = 11.5 * (p.earSize || 1);

    switch (p.ear) {
      case 'bat': {
        g.fillStyle(col, 1); g.fillEllipse(0, -4.5, 11.5, 12.5);
        g.lineStyle(1.4, line, 0.85); g.strokeEllipse(0, -4.5, 11.5, 12.5);
        g.fillStyle(inner, 0.78); g.fillEllipse(0, -4, 6, 7.2);
        break;
      }
      case 'floppy': {
        const eh = 13 * (p.earSize || 1);
        g.fillStyle(col, 1); g.fillEllipse(0, eh * 0.42, 9.5, eh);
        g.lineStyle(1.4, line, 0.85); g.strokeEllipse(0, eh * 0.42, 9.5, eh);
        g.fillStyle(0xffffff, 0.16); g.fillEllipse(-1.4, eh * 0.25, 2.4, eh * 0.48);
        break;
      }
      case 'puff': {
        g.fillStyle(col, 1);
        g.fillCircle(-1, 3.5, 5.2); g.fillCircle(1.5, 6.2, 5); g.fillCircle(-1.5, 7.5, 4.2);
        g.lineStyle(1.3, line, 0.8);
        g.strokeCircle(0, 5.5, 6.8);
        g.fillStyle(0xffffff, 0.18); g.fillCircle(-1.6, 3.6, 2.2);
        break;
      }
      case 'butterfly': {
        // 蝴蝶犬招牌大羽翼耳
        g.fillStyle(col, 1);
        g.fillEllipse(0, -5, 13, 14.5);
        g.fillEllipse(far ? -3 : 3, -9, 8.5, 8);
        g.lineStyle(1.3, line, 0.82); g.strokeEllipse(0, -5, 13, 14.5);
        g.fillStyle(p.accent, 0.92); g.fillEllipse(0, -3.5, 6.5, 8);
        g.fillStyle(inner, 0.75); g.fillEllipse(0, -2.5, 3.5, 4.5);
        break;
      }
      case 'semi': {
        // 邊牧半折耳（底部立起、耳尖往前垂下）
        g.fillStyle(col, 1);
        g.fillTriangle(-6.2, 1, 6.2, 1, 0, -h * 0.85);
        g.fillEllipse(0, 1, 12.4, 8);
        g.fillEllipse(far ? -2 : 2, -h * 0.65, 8, 5.5);
        g.lineStyle(1.3, line, 0.82);
        g.strokeEllipse(0, -h * 0.25, 11.5, h * 0.9);
        g.fillStyle(inner, 0.68); g.fillEllipse(0, 0.5, 5.2, 4.5);
        break;
      }
      default: {
        // 圓角三角豎耳（柯基 / 柴犬 / 博美 / 薩摩耶 / 哈士奇）
        g.fillStyle(col, 1);
        g.fillTriangle(-6.5, 0.5, 6.5, 0.5, 0, -h * 0.92);
        g.fillCircle(0, -h * 0.78, 2.4);
        g.fillEllipse(0, 0.8, 13, 9);
        g.lineStyle(1.4, line, 0.84);
        g.beginPath();
        g.moveTo(-6.2, 1); g.lineTo(-1.2, -h * 0.85); g.arc(0, -h * 0.78, 2.2, Math.PI, 0, false); g.lineTo(6.2, 1);
        g.strokePath();
        g.fillStyle(inner, 0.78);
        g.fillTriangle(-3.2, 1.2, 3.2, 1.2, 0, -h * 0.52);
        g.fillEllipse(0, 1.6, 6.2, 4);
      }
    }
    return { g, base: 0 };
  }

  drawTail(g) {
    const p = this.p, line = p.outline;
    g.fillStyle(p.coat, 1);
    g.lineStyle(1.3, line, 0.82);
    switch (p.tail) {
      case 'nub':
        g.fillCircle(-1.5, -1, 4.2); g.strokeCircle(-1.5, -1, 4.2);
        g.fillStyle(p.accent, 0.85); g.fillCircle(-1.8, -1.5, 2.1);
        break;
      case 'stick': {
        const pts = ellipsePoly(-5.5, -3.5, 7.5, 2.8, -0.58);
        g.fillPoints(pts, true); g.strokePoints(pts, true);
        break;
      }
      case 'plume': {
        const pts = ellipsePoly(-6.5, -5.5, 9.5, 4.8, -0.78);
        g.fillPoints(pts, true); g.strokePoints(pts, true);
        g.fillStyle(p.accent, 0.9);
        g.fillPoints(ellipsePoly(-10.5, -9, 3.8, 2.6, -0.78, 10), true);
        break;
      }
      case 'pom':
        g.fillCircle(-3, -3.5, 5.4); g.strokeCircle(-3, -3.5, 5.4);
        g.fillStyle(0xffffff, 0.25); g.fillCircle(-4.2, -5, 1.8);
        break;
      default: // curl 捲捲尾巴
        g.fillCircle(-2.5, -5.5, 6.4); g.strokeCircle(-2.5, -5.5, 6.4);
        g.fillStyle(p.accent, 0.85); g.fillCircle(-1.8, -5.5, 2.8);
    }
  }

  // ───────────────────────── 職業配件（貓咪和湯可愛帽飾 + 小領巾 + 工具）─────────────────────────
  setRole(role) {
    if (this.role === role) return;
    this.role = role;
    this.hatG?.destroy(); this.toolG?.destroy();
    this.hatG = null; this.toolG = null;
    this.collarG.clear();
    if (!role) return;

    const s = this.scene, line = this.p.outline;
    const h = s.add.graphics(), t = s.add.graphics();
    const scarfColors = { kitchen: 0xe66f5b, garden: 0x8cc878, lumber: 0xd98055, dock: 0x76b0d6, mine: 0xf0c14b };
    const sc = scarfColors[role];
    if (sc) {
      this.collarG.fillStyle(sc, 1);
      this.collarG.fillRoundedRect(-7, -1, 14, 4.5, 2.2);
      this.collarG.fillTriangle(-2, 2.5, 4, 2.5, 1, 7.5);
      this.collarG.lineStyle(1.1, line, 0.78);
      this.collarG.strokeRoundedRect(-7, -1, 14, 4.5, 2.2);
    }

    switch (role) {
      case 'kitchen': // 蓬蓬白色廚師帽 + 大木湯勺
        h.fillStyle(0xffffff, 1);
        h.fillCircle(-5.5, -7.5, 5.8); h.fillCircle(0, -10, 6.8); h.fillCircle(5.5, -7.5, 5.8);
        h.fillRoundedRect(-9.5, -4.5, 19, 6.5, 2.5);
        h.lineStyle(1.3, line, 0.82);
        h.strokeCircle(0, -10, 6.8); h.strokeRoundedRect(-9.5, -4.5, 19, 6.5, 2.5);
        h.fillStyle(0xffffff, 1); h.fillRect(-8.5, -5.5, 17, 4);
        h.fillStyle(0xeae2d6, 1); h.fillRect(-9, -0.5, 18, 2);
        t.fillStyle(0xb6844e, 1); t.fillRoundedRect(-1.4, -22, 2.8, 22, 1.3);
        t.fillStyle(0xc5cbcf, 1); t.fillEllipse(0, -23, 10.5, 7.2);
        t.lineStyle(1.2, line, 0.8); t.strokeEllipse(0, -23, 10.5, 7.2);
        break;
      case 'garden': // 寬沿草帽 + 小花緞帶 + 天藍澆水壺
        h.fillStyle(0xf5d682, 1); h.fillEllipse(0, -2, 33, 8.5); h.fillEllipse(0, -7, 19, 12.5);
        h.lineStyle(1.3, line, 0.8); h.strokeEllipse(0, -2, 33, 8.5); h.strokeEllipse(0, -7, 19, 12.5);
        h.fillStyle(0xe86e66, 1); h.fillRect(-9.2, -5.2, 18.4, 2.8);
        h.fillStyle(0xffffff, 1); h.fillCircle(-6, -4, 1.8);
        t.fillStyle(0x88bede, 1); t.fillRoundedRect(-7, -13, 14, 11, 3.2); t.fillRoundedRect(4, -12, 10, 3.2, 1.5);
        t.lineStyle(1.2, line, 0.8); t.strokeRoundedRect(-7, -13, 14, 11, 3.2);
        break;
      case 'lumber': // 可愛紅頭巾 + 小斧頭
        h.fillStyle(0xe4695f, 1); h.fillRoundedRect(-15, -5, 30, 5.5, 2.5); h.fillTriangle(15, -5, 22, -8, 21, 0);
        h.lineStyle(1.2, line, 0.8); h.strokeRoundedRect(-15, -5, 30, 5.5, 2.5);
        t.fillStyle(0xb6844e, 1); t.fillRoundedRect(-1.5, -24, 3, 24, 1.3);
        t.fillStyle(0xc3c8cc, 1); t.fillRoundedRect(0.5, -26, 11, 9, 2.2);
        t.fillStyle(0xe5eaee, 1); t.fillRect(9, -25, 2.4, 7);
        t.lineStyle(1.2, line, 0.8); t.strokeRoundedRect(0.5, -26, 11, 9, 2.2);
        break;
      case 'dock': // 藍白水桶漁夫帽 + 小竹釣竿
        h.fillStyle(0x86b9db, 1); h.fillRoundedRect(-9.5, -9.5, 19, 9.5, 3.5);
        h.fillEllipse(0, -1, 29, 6);
        h.lineStyle(1.3, line, 0.8); h.strokeRoundedRect(-9.5, -9.5, 19, 9.5, 3.5); h.strokeEllipse(0, -1, 29, 6);
        h.fillStyle(0xffffff, 0.85); h.fillRect(-9, -4, 18, 1.8);
        t.fillStyle(0xb6844e, 1); t.fillRoundedRect(-0.9, -32, 1.8, 32, 0.9);
        t.lineStyle(0.9, 0x7d7670, 1); t.beginPath(); t.moveTo(0, -32); t.lineTo(10, -14); t.strokePath();
        t.fillStyle(0xe86e66, 1); t.fillCircle(10, -13, 2.3);
        break;
      default: // mine：黃色安全帽 + 小十字鎬
        h.fillStyle(0xf8cb4c, 1); h.fillEllipse(0, -6.5, 24, 14); h.fillRoundedRect(-13.5, -2.5, 27, 3.5, 1.6);
        h.lineStyle(1.3, line, 0.8); h.strokeEllipse(0, -6.5, 24, 14);
        h.fillStyle(0xfff5b8, 1); h.fillCircle(6, -9, 3.2);
        t.fillStyle(0xb6844e, 1); t.fillRoundedRect(-1.5, -24, 3, 24, 1.3);
        t.fillStyle(0xc3c8cc, 1); t.fillRoundedRect(-10, -26, 20, 4.5, 2.2);
        t.fillTriangle(-10, -26, -13, -22, -9, -22); t.fillTriangle(10, -26, 13, -22, 9, -22);
        t.lineStyle(1.1, line, 0.8); t.strokeRoundedRect(-10, -26, 20, 4.5, 2.2);
    }
    this.hatHost.add(h); this.toolPivot.add(t);
    this.hatG = h; this.toolG = t;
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

  back() {
    if (this.assign) {
      if (Math.hypot(this.assign.x - this.x, this.assign.y - this.y) > 3) { this.tx = this.assign.x; this.ty = this.assign.y; this.setState('walk', 30); }
      else this.setState('work', 1e9);
    } else this.setState('idle', rnd(1.5, 3));
  }

  pet(now) {
    if (this.leaving || now - this.lastPet < 0.25) return false;
    this.lastPet = now;
    this.setState('happy', 1.5);
    this.scene.spawnHeart(this.x - 6, this.y - 54);
    this.scene.spawnHeart(this.x + 10, this.y - 59);
    this.nameT = 2.2;
    if (Math.random() < 0.55) this.scene.spawnBubble(this.x, this.y - 68, this.hungry ? '想吃點心…' : HAPPY_WORDS[Math.floor(Math.random() * HAPPY_WORDS.length)]);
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

    this.gait += dt * A.walk * 9;
    const speedK = this.hungry ? 0.6 : (this.joyful ? 1.15 : 1);
    this.workPh += dt * (WORK_SPEED[this.role] || 3) * speedK * A.work;
    const g = this.gait, amp = 0.52 * A.walk;
    const swing = Math.sin(g) * amp;
    this.legFN.rotation = swing + (-1.35 * A.lie); this.legFF.rotation = -swing + (-1.35 * A.lie);
    this.legBN.rotation = -swing + (-1.15 * A.sit - 1.45 * A.lie); this.legBF.rotation = swing + (-1.15 * A.sit - 1.45 * A.lie);
    this.legBN.scaleY = this.legBF.scaleY = lerp(1, 0.58, Math.max(A.sit, A.lie));
    this.legFN.scaleY = this.legFF.scaleY = lerp(1, 0.58, A.lie);

    const hop = Math.abs(Math.sin(this.stateT * Math.PI * 2.4)) * 9 * A.happy;
    const bob = -Math.abs(Math.sin(g)) * 1.9 * A.walk + Math.sin(t * 2.3 + this.ph) * 0.45 * rest - hop;
    const legY = this.legBaseY + bob;
    this.legBF.y = this.legBN.y = legY + A.lie * 5.5 + A.sit * 3.5;
    this.legFF.y = this.legFN.y = legY + A.lie * 5.5;
    this.torso.y = this.legBaseY + bob + 3.8 * A.sit + 6.5 * A.lie;
    this.torso.rotation = -0.35 * A.sit + 0.06 * A.eat;
    const breath = 1 + Math.sin(t * 2.3 + this.ph) * 0.018 * rest;
    this.torso.scaleY = breath * (1 - 0.1 * A.lie);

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
      default: break;
    }
    this.prevS = s;
    if (this.role === 'dock' && W > 0.8) {
      this.catchT -= dt;
      if (this.catchT <= 0) { this.catchT = rnd(5, 9); this.scene.spawnBubble(this.x, this.y - 68, '🐟', true); }
    }
    this.toolPivot.rotation = (TOOL_BASE[this.role] ?? 0) * W + toolRot;
    this.toolPivot.setVisible(W > 0.15 && !!this.role);
    this.toolPivot.alpha = clamp(W * 1.4, 0, 1);

    // 個性小動作
    const Qs = this.quirk;
    if (Qs.type) {
      Qs.t += dt;
      if (Qs.t >= Qs.dur || !(st === 'idle' || st === 'sit') || this.assign) { Qs.type = null; Qs.next = rnd(8, 18); }
    } else {
      Qs.next -= dt;
      if (Qs.next <= 0 && (st === 'idle' || st === 'sit') && !this.assign && !this.leaving && this.age > 1) {
        const list = QUIRKS[this.id] || ['tilt', 'wiggle'];
        Qs.type = list[Math.floor(Math.random() * list.length)]; Qs.t = 0; Qs.dur = QUIRK_DUR[Qs.type] || 1.5;
        if (Qs.type === 'howl') this.scene.spawnBubble(this.x, this.y - 72, '嗷嗚～');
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

    const droop = this.hungry ? 0.14 : 0;
    this.head.rotation =
      Math.sin(t * 0.8 + this.ph) * 0.05 * rest + Math.sin(g * 2) * 0.04 * A.walk
      + 0.28 * A.sit + 0.45 * A.lie - 0.12 * A.happy + Math.sin(t * 13) * 0.06 * A.happy
      + (0.68 + Math.sin(t * 15) * 0.1) * A.eat + droop * (1 - A.lie) + 0.12 * W * (this.role === 'garden' ? 1 : 0) + qHead;
    this.torso.rotation += qBody;
    const hs = this.headS * (1 + 0.015 * Math.sin(t * 2.3 + this.ph + 1) * rest);
    this.head.setScale(
      hs * (1 + 0.08 * Math.abs(Math.sin(t * 15)) * A.eat + 0.05 * Math.sin(t * 22) * A.happy),
      hs * (1 - 0.045 * Math.abs(Math.sin(t * 15)) * A.eat - 0.05 * Math.sin(t * 22) * A.happy)
    );
    this.head.y = -11.5 + 3 * A.lie + 2 * A.eat;
    const mood = this.hungry ? 0.5 : (this.joyful ? 1.4 : 1);
    this.tailPh += dt * (3 + 5 * A.walk + 20 * A.happy + 5 * W + qTail);
    this.tail.rotation = Math.sin(this.tailPh) * (0.25 * mood + 0.35 * A.happy) * (1 - 0.8 * A.lie) + (this.hungry ? 0.3 : 0);
    const flap = Math.sin(g * 2) * 0.1 * A.walk, sway = Math.sin(t * 1.3 + this.ph) * 0.03, ed = this.hungry ? (this.hangs ? 0.08 : 0.22) : 0;
    this.earNear.g.rotation = this.earNear.base + flap + sway + ed;
    this.earFar.g.rotation = this.earFar.base - flap + sway + ed;

    this.blinkIn -= dt;
    if (this.blinkIn <= 0) { this.blinkHold = 0.12; this.blinkIn = rnd(2, 5); }
    if (this.blinkHold > 0) this.blinkHold -= dt;
    const happyEyes = A.happy > 0.5;
    const sleepEyes = A.lie > 0.6 || A.eat > 0.6 || (qk === 'yawn' && qe > 0.3) || (qk === 'howl' && qe > 0.3) || (this.blinkHold > 0 && !happyEyes);
    this.eyesHappy.setVisible(happyEyes);
    this.eyesSleep.setVisible(!happyEyes && sleepEyes);
    this.eyesOpen.setVisible(!happyEyes && !sleepEyes);
    this.tongue.setVisible(A.happy > 0.5 || A.eat > 0.5 || (qk === 'yawn' && qe > 0.3));

    if (A.lie > 0.85) { this.zT -= dt; if (this.zT <= 0) { this.zT = 1.2; this.scene.spawnZ(this.x + this.dir * 16, this.y - 30); } } else this.zT = 0.4;
    this.emoteT -= dt;
    if (this.emoteT <= 0) {
      this.emoteT = rnd(14, 26);
      if (this.hungry) this.scene.spawnBubble(this.x, this.y - 68, '肚子餓了…');
      else if (this.joyful && A.work > 0.6) this.scene.spawnNote(this.x, this.y - 56);
    }

    this.face += (this.dir - this.face) * Math.min(1, dt * 14);
    let pop = this.age < 0.55 ? easeOutBack(this.age / 0.55) : 1;
    if (this.leaving) pop *= Math.max(0, 1 - this.leaveT / 0.45);
    const depth = 0.92 + 0.14 * clamp((this.y - 150) / 280, 0, 1);
    const sc = depth * Math.max(0.001, pop);
    this.view.setScale(this.face * p.scale * sc, p.scale * sc);
    this.shadow.setScale(sc * p.scale * (1 - hop / 26), sc * p.scale);
    this.shadow.setAlpha(0.18 * (1 - hop / 20));
    this.label.setAlpha(clamp((this.nameT || 0) * 2, 0, 1) * (this.selected ? 1 : 0.9));
    this.node.setPosition(this.x, this.y);
    this.node.setAlpha(this.leaving ? Math.max(0, 1 - this.leaveT / 0.45) : 1);
  }

  destroy() { this.node.destroy(); }
}
