// 樂園裝飾品在 Phaser 場景中的外觀與「設施互動」設定。
// use：狗狗會自己跑去使用 → sleep(睡覺) / drink(喝水) / play(玩玩具) / sit(坐下休息) / sniff(聞花香)
// 沒有 use 的只是純裝飾。數值效果在 game.js 的 FACILITY_EFFECTS。

export const FACILITIES = {
  house:    { size: 46, use: 'sleep', text: '呼～好舒服', dy: -3 },
  tent:     { size: 46, use: 'sleep', text: '躲起來睡覺', dy: -3 },
  fountain: { size: 50, use: 'drink', text: '咕嚕咕嚕', water: true },
  bench:    { size: 38, use: 'sit', text: '坐下休息' },
  tree:     { size: 60, use: 'sit', text: '樹蔭好涼', sway: 0.025, dx: 14 },
  ball:     { size: 24, use: 'play', text: '好好玩！' },
  bone:     { size: 24, use: 'play', text: '啃啃啃！' },
  flower:   { size: 28, use: 'sniff', text: '好香～', sway: 0.05 },
  rainbow:  { size: 72 },
  lamp:     { size: 44, glow: true },
};

export function decorMeta(id) {
  return FACILITIES[id] || { size: 34 };
}
