# 汪汪樂園｜第二階段：狗狗小鎮經營版

以第一階段已成功登入的 Vite + JavaScript + Neon Auth 專案為基礎擴充。原本 `src/auth.js` 的 Neon Auth 初始化方式與 Email／Google 登入流程保留；新增遊戲系統與 Neon Data API 雲端存檔。

## 第二階段功能

- 玩家等級、經驗值、金幣與暱稱
- 12 種狗狗圖鑑、領養與切換陪伴狗狗
- 樂園互動：陪狗狗玩耍獲得金幣與 EXP
- 商店：購買植物、玩具、家具、設施與裝飾
- 自由裝潢：背包選擇物品、點選格子放置、點選已放置物品收回
- 每日任務與金幣／EXP 獎勵
- 樂園擴建（Lv.3、500 金幣）
- 本機暫存與 Neon Data API 雲端存檔
- 手機與桌面自適應介面

## 1. 環境需求

- Node.js LTS
- npm
- Neon 專案已啟用 Neon Auth 與 Neon Data API

## 2. 設定環境變數

複製 `.env.example` 為 `.env`。本專案已將你提供的 Auth URL 與 Data API URL 放入範例檔；若你的 Neon 專案 URL 有變更，請同步更新。

```env
VITE_NEON_AUTH_URL=https://你的-Neon-Auth-URL
VITE_NEON_DATA_API_URL=https://你的-Neon-Data-API-URL/neondb/rest/v1
```

這兩個 URL 是服務端點，不是資料庫密碼。不要把資料庫連線字串、Neon API Key、Google Client Secret 或其他秘密放入 `VITE_` 環境變數。

## 3. 建立雲端存檔資料表（必要）

1. 登入 Neon Console，打開「汪汪樂園」使用的 Neon 專案。
2. 確認目前 Branch 已啟用 Data API。
3. 打開 SQL Editor。
4. 開啟本專案的 `sql/001_game_saves.sql`，完整複製並貼到 SQL Editor。
5. 按 Run 執行。
6. 到 Data API 的 Tables / API Explorer 確認 `public.game_saves` 已出現。

SQL 會建立 `public.game_saves`，以 Neon Auth JWT 的 `sub`（`auth.user_id()`）識別玩家，並啟用 RLS。每個玩家只能讀寫自己的那一筆存檔。不要關閉 RLS，也不要把資料庫 owner 連線字串放到前端。

如果 SQL 執行時顯示 `auth.user_id()` 不存在，先確認 Data API 已在**同一個 Neon 專案與 Branch** 啟用，再重新執行。若仍有錯誤，先不要刪除或改寫 Auth schema，請把錯誤訊息提供給我確認。

## 4. 本機執行

```bash
npm install
npm run dev
```

打開終端機顯示的網址，通常是 `http://localhost:5173`。

正式建置測試：

```bash
npm run build
npm run preview
```

## 5. Render 部署（沿用第一階段 Static Site）

不需要新增 Render Web Service。繼續使用原本的 Render Static Site：

- Build Command：`npm install && npm run build`
- Publish Directory：`dist`
- Root Directory：若 `package.json` 在 repository 根目錄，留白

在 Render → Environment 新增或確認以下兩個環境變數：

- `VITE_NEON_AUTH_URL` = 你的 Neon Auth URL
- `VITE_NEON_DATA_API_URL` = 你的 Neon Data API URL

儲存後執行 Manual Deploy → Clear build cache & deploy（或一般 deploy）。Vite 的 `VITE_` 變數是在建置時寫入前端，因此新增或修改環境變數後必須重新 Build。

Neon Auth 的 Allowed Origins / Trusted Origins 需保留正式 Render 網址及 `http://localhost:5173`。

## 6. 建議驗收順序

1. 先用原本已成功的 Google 帳號登入，確認不會回到登入頁。
2. 進入樂園，確認玩家等級、金幣與初始柯基「奶油」出現。
3. 點「和狗狗玩耍」，確認金幣與 EXP 增加。
4. 到狗狗圖鑑領養一隻狗狗，再切換陪伴狗狗。
5. 到商店購買物品，進入自由裝潢放置，再點擊物品收回。
6. 完成每日任務並領取獎勵。
7. 按「立即儲存」，重新整理頁面或換裝置登入，確認遊戲進度同步。
8. 用另一個測試帳號登入，確認看不到第一個帳號的存檔。

## 7. 雲端存檔說明與限制

- 遊戲會先保存在目前瀏覽器的 localStorage，再嘗試同步到 Neon Data API。
- 若雲端表格尚未建立、RLS 權限未設定、JWT 不可用或網路失敗，畫面會顯示雲端同步錯誤，但本機暫存仍會保留。
- 雲端存檔只會在 Neon Auth 登入後使用。資料庫權限由 PostgreSQL GRANT 與 RLS 控制。
- 每日任務依玩家瀏覽器的當地日期重置；目前不是伺服器端防作弊的競技遊戲系統。
- 這一版是可遊玩的第二階段基礎版，狗狗與物品以 Emoji 插圖呈現，後續可再替換成正式角色美術。

## 技術文件

- Neon Auth：<https://neon.com/docs/auth/quick-start>
- Neon Data API 存取控制與 RLS：<https://neon.com/docs/data-api/access-control>
