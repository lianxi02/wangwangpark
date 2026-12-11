# 汪汪樂園 3.1 Phaser 整合檔（增量套件）

這是一份**增量整合套件**，不是完整第二階段專案 ZIP。它包含 Phaser 樂園動畫層與接線說明；不會改動 `auth.js`、`game.js`、Neon Auth、Data API 或資料表。

## 1. 安裝 Phaser

在原專案根目錄執行：

```bash
npm install phaser@^4.0.0
```

## 2. 放入檔案

把本套件的 `src/game-engine/PhaserPark.js` 與 `src/game-engine/phaser-park.css` 複製到原專案相同位置。

## 3. 修改 src/main.js

在現有 import 區塊加入：

```js
import { mountPhaserPark } from './game-engine/PhaserPark.js';
import './game-engine/phaser-park.css';
```

在 `bindGame()` 函式最後（所有既有事件綁定之後）加入：

```js
const park = document.querySelector('.park-scene');
if (park && !park.querySelector('.phaser-park-mount')) {
  const mount = document.createElement('div');
  mount.className = 'phaser-park-mount';
  park.appendChild(mount);
  mountPhaserPark(mount, {
    onDogTap: (dogId, dogName) => {
      g.setNotice(`你摸摸了${dogName}！汪汪好開心！`);
    },
  });
}
```

> 注意：你的 `renderGame()` 每次重繪會重建樂園 DOM，因此 Phaser 會在新場景中重新建立；切換到其他分頁時舊 canvas 隨 DOM 一起移除。若未來要長時間維持單一 Phaser instance，再把引擎生命週期提升到 app 層管理。

## 4. 建置

```bash
npm run build
```

## 目前套件內容與限制

- 兩隻狗狗（奶油、波波）以 Phaser Graphics 程式繪製，不依賴外部圖片。
- 具備自主選擇目的地、走動、待機、腿部擺動及點擊開心反應。
- 會依容器尺寸調整，支援手機與桌面。
- 這是 3.1 的可運作原型動畫層，尚非正式美術 Sprite Sheet；狗狗角色造型後續可換成正式透明 PNG 動畫素材。
- Neon 存檔資料格式不變，動畫座標不寫入雲端，避免每幀觸發存檔。
