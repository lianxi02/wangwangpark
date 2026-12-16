import Phaser from 'phaser';
import { makeVillageScene } from './VillageScene.js';

/**
 * 常駐式 Phaser 村莊引擎（整個 App 只會有一個 Phaser.Game）。
 *
 * main.js 的 renderGame() 每次更新都會重建 DOM，所以 canvas 容器 (host) 只建立一次，
 * 每次重繪後「搬」進新的 .village-scene，狗狗與建築動畫不會被重置。
 *
 *   const engine = createParkEngine({ onDogTap, onPlotTap });
 *   engine.attach(villageEl);   // 每次 renderGame 後
 *   engine.sync(state);         // 同步土地 / 建築 / 狗狗 / 裝飾
 *   engine.popups(list);        // 產量飄字 [{ plot, text, color }]
 *   engine.feedDog(id, emoji);  // 餵食動畫
 *   engine.detach();            // renderGame 重繪前
 *   engine.destroy();           // 登出
 */
export function createParkEngine({ onDogTap, onPlotTap } = {}) {
  const host = document.createElement('div');
  host.className = 'phaser-park-mount';

  const bridge = { size: { w: 640, h: 440 }, dpr: 1, pending: null, scene: null, paused: false, onDogTap, onPlotTap };
  let game = null, observer = null, rafId = 0, lastBoundsAt = 0;
  const calcDpr = () => Math.min(2, window.devicePixelRatio || 1);

  function resize() {
    if (!game) return;
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    const dpr = calcDpr();
    bridge.size = { w, h }; bridge.dpr = dpr;
    game.scale.setZoom(1 / dpr);
    game.scale.resize(Math.round(w * dpr), Math.round(h * dpr));
    game.scale.updateBounds?.();
    bridge.scene?.applyLayout?.(w, h, dpr);
  }

  function ensureGame() {
    if (game) return;
    const w = host.clientWidth || 640, h = host.clientHeight || 440, dpr = calcDpr();
    bridge.size = { w, h }; bridge.dpr = dpr;
    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: host,
      transparent: true,
      width: Math.round(w * dpr),
      height: Math.round(h * dpr),
      scale: { mode: Phaser.Scale.NONE, zoom: 1 / dpr },
      scene: [makeVillageScene(bridge)],
      banner: false,
      audio: { noAudio: true },
      autoFocus: false,
      render: { antialias: true, powerPreference: 'low-power' },
      input: { activePointers: 2, touch: { capture: false } },
    });
    // 版面可能因提示訊息出現而位移，點擊前先更新 canvas 位置，避免點擊座標偏掉
    const refresh = () => {
      const now = performance.now();
      if (now - lastBoundsAt < 80) return;
      lastBoundsAt = now;
      game?.scale?.updateBounds?.();
    };
    ['mousedown', 'touchstart', 'mousemove'].forEach(ev => host.addEventListener(ev, refresh, { capture: true, passive: true }));
  }

  function observe() {
    observer?.disconnect();
    if (typeof ResizeObserver === 'undefined') return;
    observer = new ResizeObserver(() => { cancelAnimationFrame(rafId); rafId = requestAnimationFrame(resize); });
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
      ensureGame(); observe(); resize(); setPaused(false);
    },
    detach() {
      observer?.disconnect();
      cancelAnimationFrame(rafId);
      if (host.parentElement) host.remove();
      setPaused(true);
    },
    sync(state) { bridge.pending = state; bridge.scene?.applyState?.(state); },
    popups(list) { bridge.scene?.popups?.(list); },
    /** 拍照：回傳目前村莊畫面（HTMLImageElement），失敗回傳 null */
    snapshot(cb) {
      try {
        if (!game?.renderer?.snapshot) return cb(null);
        game.renderer.snapshot(img => cb(img instanceof HTMLImageElement || img instanceof HTMLCanvasElement ? img : null));
      } catch { cb(null); }
    },
    feedDog(dogId, emoji) { return bridge.scene?.feedDog?.(dogId, emoji) ?? false; },
    destroy() {
      observer?.disconnect(); cancelAnimationFrame(rafId);
      game?.destroy(true); game = null; bridge.scene = null; host.remove();
    },
  };
}
