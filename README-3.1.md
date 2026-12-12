# 汪汪樂園 3.1：Phaser 狗狗動畫與自主活動

這是完整專案（含 3.1），可直接覆蓋原本的專案資料夾。Neon 登入、`game.js`、`auth.js`、資料表皆未更動。

## 安裝與執行
```bash
npm install        # 會安裝 phaser@^3.90 與 @neon/auth
npm run dev
```
`.env` 沿用原本設定（見 `.env.example`）。

## 3.1 做了什麼
- **常駐引擎**：整個 App 只有一個 Phaser.Game；`renderGame()` 重繪時只是把 canvas 搬進新的樂園區塊，狗狗不會被重置、也不會累積 WebGL context。
- **使用玩家真正擁有的狗狗**（最多同時顯示 8 隻，正在陪伴的一定會顯示），12 種狗各有外觀：耳型、尾型、花紋、體型、蝴蝶結等。
- **動作**：待機（呼吸、眨眼、擺頭）、走路、跑步（耳朵後飄、吐舌、揚塵）、坐下、睡覺（zzz）、開心跳跳。
- **自主移動**：隨機選目的地、左右轉向（有轉身動畫）、近大遠小的深度縮放、依 y 排序、互相避讓。
- **互動**：點狗狗 → 摸摸（愛心、對話泡泡、開心表情）；按「和狗狗玩耍」→ 丟球，狗狗跑去追。
- 領養新狗狗時，新狗狗會彈出進場；名字標籤顯示，陪伴中的狗狗有 ★。
- 手機：不攔截觸控（可正常上下捲動）、高 DPI 清晰渲染（上限 2x）、容器尺寸改變自動調整。
- 動畫座標不寫入雲端，不會觸發存檔。

## 檔案
| 檔案 | 用途 |
|---|---|
| `src/game-engine/PhaserPark.js` | 常駐引擎：attach / detach / sync / cheer / destroy |
| `src/game-engine/ParkScene.js` | 場景：狗狗管理、丟球、特效、避讓 |
| `src/game-engine/DogActor.js` | 單隻狗狗：繪製 + 狀態機 + 動畫 |
| `src/game-engine/dogProfiles.js` | 12 隻狗狗外觀設定（要調整造型改這裡） |
| `src/game-engine/phaser-park.css` | canvas 版面 |
| `src/main.js` | 僅改 4 處：import、`renderGame` 前 detach、玩耍按鈕 cheer、bindGame 結尾 attach/sync |

## 已知限制
- 造型是程式繪製的原型，**尚未在瀏覽器實際目視調整**（我這邊無法安裝 Phaser 執行）；坐下／趴睡的姿勢、狗狗大小可能需要微調，數值集中在 `dogProfiles.js` 與 `DogActor.update()`。
- 使用 Phaser 3.90（原 README 寫 Phaser 4，但 package.json 本來就是 3.90，沿用較穩定）。
- 之後換正式美術時，只需替換 `DogActor.build()`。
