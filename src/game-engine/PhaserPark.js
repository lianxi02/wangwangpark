import Phaser from 'phaser';
import { makeParkScene } from './ParkScene.js';

/**
 * 常駐式 Phaser 樂園引擎（整個 App 只會有一個 Phaser.Game）。
 *
 * 為什麼要常駐？main.js 的 renderGame() 每次更新都會重建 DOM；
 * 如果每次都 new Phaser.Game，狗狗會被重置、WebGL context 也會一直累積。
 * 這裡的做法：canvas 容器 (host) 只建立一次，每次重繪後「搬」進新的 .park-scene。
 *
 * 用法：
 *   const engine = createParkEngine({ onDogTap });
 *   engine.attach(parkSceneEl);          // 每次 renderGame 後呼叫
 *   engine.sync({ dogs, activeId, stats, placed, catalog, parkLevel });  // 同步狗狗 / 數值 / 裝飾 / 樂園等級
 *   engine.setEdit({ enabled, selectedId, emoji, onPlace, onMove, onRemove }); // 自由裝潢編輯模式
 *   engine.cheer(dogId);                 // 玩耍：丟球讓狗狗去追
 *   engine.feedDog(dogId, '🍖');         // 餵食：食物掉下來，狗狗跑去吃
 *   engine.detach();                     // renderGame 重繪前（或離開樂園頁）呼叫
 *   engine.destroy();                    // 登出時呼叫
 */
export function createParkEngine({ onDogTap, onFacility, maxDogs = 8 } = {}) {
  const host = document.createElement('div');
  host.className = 'phaser-park-mount';

  const bridge = {
    size: { w: 640, h: 220 },
    dpr: 1,
    pending: null,
    scene: null,
    paused: false,
    maxDogs,
    onDogTap,
    onFacility,
    edit: null,
  };

  let game = null;
  let observer = null;
  let rafId = 0;
  let lastBoundsAt = 0;

  const calcDpr = () => Math.min(2, window.devicePixelRatio || 1);

  function resize() {
    if (!game) return;
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    const dpr = calcDpr();
    bridge.size = { w, h };
    bridge.dpr = dpr;
    game.scale.setZoom(1 / dpr);
    game.scale.resize(Math.round(w * dpr), Math.round(h * dpr));
    game.scale.updateBounds?.();
    bridge.scene?.applyLayout?.(w, h, dpr);
  }

  function ensureGame() {
    if (game) return;
    const w = host.clientWidth || 640, h = host.clientHeight || 220;
    const dpr = calcDpr();
    bridge.size = { w, h };
    bridge.dpr = dpr;
    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: host,
      transparent: true,
      width: Math.round(w * dpr),
      height: Math.round(h * dpr),
      scale: { mode: Phaser.Scale.NONE, zoom: 1 / dpr },
      scene: [makeParkScene(bridge)],
      banner: false,
      audio: { noAudio: true },
      autoFocus: false,
      render: { antialias: true, powerPreference: 'low-power' },
      input: {
        activePointers: 2,
        touch: { capture: false },   // 不攔截觸控，手機才能照常上下捲動頁面
      },
    });

    // 版面可能因提示訊息出現而位移，點擊前先更新 canvas 位置，避免點擊座標偏掉
    const refreshBounds = () => {
      const now = performance.now();
      if (now - lastBoundsAt < 80) return;
      lastBoundsAt = now;
      game?.scale?.updateBounds?.();
    };
    ['mousedown', 'touchstart', 'mousemove'].forEach(ev =>
      host.addEventListener(ev, refreshBounds, { capture: true, passive: true }));
  }

  function observe() {
    observer?.disconnect();
    if (typeof ResizeObserver === 'undefined') return;
    observer = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(resize);
    });
    observer.observe(host);
  }

  function setPaused(paused) {
    bridge.paused = paused;
    const s = bridge.scene;
    if (!s) return;
    if (paused) s.scene.pause(); else s.scene.resume();
  }

  return {
    attach(container) {
      if (!container) return;
      if (host.parentElement !== container) container.appendChild(host);
      ensureGame();
      observe();
      resize();
      setPaused(false);
    },
    detach() {
      observer?.disconnect();
      cancelAnimationFrame(rafId);
      if (host.parentElement) host.remove();
      setPaused(true);
    },
    sync(state) {
      bridge.pending = state;
      bridge.scene?.applyState?.(state);
    },
    setEdit(cfg) {
      bridge.edit = cfg || null;
      host.classList.toggle('editing', !!cfg?.enabled);
      bridge.scene?.setEdit?.(bridge.edit);
    },
    feedDog(dogId, emoji) {
      return bridge.scene?.feedDog?.(dogId, emoji) ?? false;
    },
    cheer(dogId) {
      return bridge.scene?.cheer?.(dogId) ?? false;
    },
    destroy() {
      observer?.disconnect();
      cancelAnimationFrame(rafId);
      game?.destroy(true);
      game = null;
      bridge.scene = null;
      host.remove();
    },
  };
}
