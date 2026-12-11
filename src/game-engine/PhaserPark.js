import Phaser from 'phaser';

/**
 * Phaser 4 park layer for the existing Phase 2 park scene.
 * Uses procedural vector-drawn dogs so no external image assets are required.
 * The existing ParkGame / Neon save flow is intentionally untouched.
 */
export function mountPhaserPark(container, { onDogTap } = {}) {
  if (!container || container.dataset.phaserMounted === 'true') return null;
  container.dataset.phaserMounted = 'true';

  const dogs = [
    { id: 'momo', name: '奶油', coat: 0xf0bd7d, ear: 0xb8794d, x: 0.38, y: 0.70, speed: 30 },
    { id: 'bobo', name: '波波', coat: 0xf5dfb8, ear: 0xc99d6b, x: 0.67, y: 0.72, speed: 24 },
  ];

  class ParkScene extends Phaser.Scene {
    constructor() { super('ParkScene'); this.characters = []; }
    create() {
      this.ground = this.add.graphics();
      this.characters = dogs.map((dog, index) => {
        const g = this.add.graphics();
        const item = { ...dog, g, px: dog.x * this.scale.width, py: dog.y * this.scale.height,
          targetX: 0, targetY: 0, state: 'idle', stateUntil: 0, phase: index * 1.7,
          direction: index ? -1 : 1, blinkAt: this.time.now + Phaser.Math.Between(1800, 4200) };
        this.chooseTarget(item);
        g.setInteractive(new Phaser.Geom.Rectangle(-34, -42, 68, 60), Phaser.Geom.Rectangle.Contains);
        g.on('pointerdown', () => {
          item.state = 'happy'; item.stateUntil = this.time.now + 1300;
          onDogTap?.(item.id, item.name);
        });
        return item;
      });
      this.scale.on('resize', this.resizeScene, this);
      this.drawGround();
    }
    resizeScene(size) {
      this.characters.forEach(d => { d.px = Phaser.Math.Clamp(d.px / Math.max(1, this.scale.width) * size.width, 35, size.width - 35); d.py = size.height * 0.72; });
      this.drawGround();
    }
    drawGround() {
      const w = this.scale.width, h = this.scale.height;
      this.ground.clear();
      this.ground.fillStyle(0x000000, 0.10); this.ground.fillEllipse(w * .5, h * .88, w * .42, h * .16);
      this.ground.fillStyle(0xfff7e9, .85); this.ground.fillRoundedRect(8, 8, 94, 23, 10);
      this.ground.fillStyle(0x8d7059, 1); this.ground.fillRoundedRect(8, 8, 94, 23, 10);
      this.ground.lineStyle(1, 0xffffff, .7); this.ground.strokeRoundedRect(8, 8, 94, 23, 10);
    }
    chooseTarget(d) {
      const w = this.scale.width, h = this.scale.height;
      d.targetX = Phaser.Math.Between(38, Math.max(39, w - 38));
      d.targetY = Phaser.Math.Between(Math.floor(h * .60), Math.floor(h * .80));
      d.state = 'walk';
      d.stateUntil = this.time.now + Phaser.Math.Between(2200, 4800);
    }
    drawDog(d, time) {
      const g = d.g; g.clear();
      const bob = d.state === 'walk' ? Math.sin(time / 105 + d.phase) * 2.5 : Math.sin(time / 360 + d.phase) * 1.2;
      const x = d.px, y = d.py + bob;
      g.setPosition(x, y); g.setScale(d.direction < 0 ? -1 : 1, 1);
      // Soft ground shadow
      g.fillStyle(0x5e563f, .15); g.fillEllipse(0, 29, 43, 10);
      // Tail
      g.lineStyle(5, d.coat, 1); g.beginPath(); g.moveTo(-18, 4); g.lineTo(-27, -2 + Math.sin(time / 90) * 4); g.strokePath();
      // Body and head
      g.fillStyle(d.coat, 1); g.fillEllipse(-2, 8, 38, 25);
      g.fillCircle(13, -8, 17);
      // Ears
      g.fillStyle(d.ear, 1); g.fillTriangle(1, -17, 5, -36, 15, -18); g.fillTriangle(18, -19, 31, -31, 30, -10);
      // Muzzle, eyes and nose
      g.fillStyle(0xfff3df, 1); g.fillEllipse(21, -2, 17, 11);
      g.fillStyle(0x4d382f, 1); g.fillCircle(17, -12, 2); g.fillCircle(27, -12, 2); g.fillCircle(27, -3, 2.2);
      // Legs, animated while walking
      const stride = d.state === 'walk' ? Math.sin(time / 85 + d.phase) * 4 : 0;
      g.lineStyle(5, d.coat, 1);
      g.beginPath(); g.moveTo(-13, 15); g.lineTo(-14 + stride, 26); g.moveTo(3, 16); g.lineTo(3 - stride, 26); g.moveTo(13, 14); g.lineTo(14 + stride, 25); g.strokePath();
      g.fillStyle(0xffffff, 1); g.fillCircle(8, -19, 2.2);
      if (d.state === 'happy') {
        g.lineStyle(2, 0xc87969, 1); g.beginPath(); g.arc(23, 0, 4, .15, 2.7, false); g.strokePath();
        g.fillStyle(0xffd47d, 1); g.fillStar(0, -42, 4, 3, 7);
      }
    }
    update(time, delta) {
      const w = this.scale.width, h = this.scale.height;
      this.characters.forEach(d => {
        if (d.state === 'happy' && time < d.stateUntil) { this.drawDog(d, time); return; }
        if (d.state === 'happy') d.state = 'idle';
        if (d.state === 'idle') {
          if (time >= d.stateUntil) this.chooseTarget(d);
        } else {
          const dx = d.targetX - d.px, dy = d.targetY - d.py;
          const dist = Math.hypot(dx, dy);
          if (dist < 5 || time > d.stateUntil) {
            d.state = 'idle'; d.stateUntil = time + Phaser.Math.Between(900, 2200);
          } else {
            d.direction = dx < 0 ? -1 : 1;
            const step = Math.min(dist, d.speed * delta / 1000);
            d.px += dx / dist * step; d.py += dy / dist * step;
          }
        }
        d.px = Phaser.Math.Clamp(d.px, 35, w - 35);
        d.py = Phaser.Math.Clamp(d.py, h * .56, h * .83);
        this.drawDog(d, time);
      });
    }
  }

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: container,
    transparent: true,
    width: Math.max(280, container.clientWidth),
    height: Math.max(160, container.clientHeight),
    scene: [ParkScene],
    scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true, pixelArt: false },
    input: { activePointers: 2 },
    backgroundColor: 'rgba(0,0,0,0)',
  });
  return { game, destroy() { game.destroy(true); delete container.dataset.phaserMounted; } };
}
