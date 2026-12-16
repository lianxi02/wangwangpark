// 拍照模式：把 Phaser 的村莊畫面包上可愛的相框，輸出成 PNG。
export const FRAMES = [
  { id: 'sticker', name: '貼紙白框', bg: '#fffdf8', line: '#f0e2d2' },
  { id: 'heart', name: '粉紅愛心', bg: '#ffe3ec', line: '#ffb8cc' },
  { id: 'meadow', name: '草地花邊', bg: '#e6f5d8', line: '#b9dc9f' },
];

function heart(ctx, x, y, s, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 0.1, y - s * 0.2, x - s * 0.7, y - s * 0.1, x - s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x - s * 0.35, y + s * 0.6, x - s * 0.05, y + s * 0.7, x, y + s * 0.95);
  ctx.bezierCurveTo(x + s * 0.05, y + s * 0.7, x + s * 0.35, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 0.1, x + s * 0.1, y - s * 0.2, x, y + s * 0.35);
  ctx.fill();
}
function flower(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.8, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(x, y, r * 0.7, 0, 7); ctx.fill();
}
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

/** img：HTMLImageElement / Canvas。回傳 canvas。 */
export function composePhoto(img, frameId = 'sticker', title = '汪汪樂園', subtitle = '') {
  const f = FRAMES.find(x => x.id === frameId) || FRAMES[0];
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const pad = Math.max(14, Math.round(iw * 0.04)), bar = Math.round(iw * 0.13);
  const cv = document.createElement('canvas');
  cv.width = iw + pad * 2; cv.height = ih + pad + bar;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = f.bg; ctx.fillRect(0, 0, cv.width, cv.height);
  // 照片（圓角）
  ctx.save(); roundRect(ctx, pad, pad, iw, ih, pad * 0.7); ctx.clip();
  ctx.fillStyle = '#cfe9c0'; ctx.fillRect(pad, pad, iw, ih);
  ctx.drawImage(img, pad, pad, iw, ih); ctx.restore();
  ctx.strokeStyle = f.line; ctx.lineWidth = Math.max(2, pad * 0.12); roundRect(ctx, pad, pad, iw, ih, pad * 0.7); ctx.stroke();
  // 邊框裝飾
  const n = Math.max(6, Math.round(iw / 70));
  for (let i = 0; i <= n; i++) {
    const x = pad + (iw * i) / n;
    if (f.id === 'heart') { heart(ctx, x, pad * 0.18, pad * 0.62, i % 2 ? '#ff8fb0' : '#ffc2d4'); heart(ctx, x, pad + ih + pad * 0.1, pad * 0.62, i % 2 ? '#ffc2d4' : '#ff8fb0'); }
    if (f.id === 'meadow') { flower(ctx, x, pad * 0.5, pad * 0.2, ['#ff9fb5', '#ffd36b', '#ffffff', '#c6a8ff'][i % 4]); flower(ctx, x, pad + ih + pad * 0.5, pad * 0.2, ['#ffffff', '#ff9fb5', '#c6a8ff', '#ffd36b'][i % 4]); }
    if (f.id === 'sticker') { ctx.fillStyle = f.line; ctx.beginPath(); ctx.arc(x, pad * 0.5, pad * 0.1, 0, 7); ctx.fill(); }
  }
  // 標題列
  const fs = Math.round(bar * 0.36);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#7a5a48'; ctx.font = `800 ${fs}px "Noto Sans TC", "PingFang TC", system-ui, sans-serif`;
  ctx.fillText(`🐾 ${title}`, cv.width / 2, pad + ih + bar * 0.4);
  if (subtitle) { ctx.fillStyle = '#a8846b'; ctx.font = `600 ${Math.round(fs * 0.58)}px "Noto Sans TC", system-ui, sans-serif`; ctx.fillText(subtitle, cv.width / 2, pad + ih + bar * 0.75); }
  return cv;
}
