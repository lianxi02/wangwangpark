# 汪汪樂園｜第一階段：帳號系統

這是 Vite + JavaScript + Neon Auth 的第一階段起始專案。

## 已包含
- Email / 密碼註冊
- Email / 密碼登入
- Google OAuth 登入按鈕
- 註冊時設定遊戲暱稱（存入 Neon Auth 使用者 name）
- 讀取登入狀態
- 登出
- 忘記密碼入口（需在 Neon Auth 啟用相應設定）
- 登入後的樂園首頁佔位畫面

> 注意：Google OAuth 需要先在 Neon Auth 啟用 Google provider。密碼重設功能也需確認 Neon Auth 專案設定。完成 Neon Console 設定前，登入功能不會連線成功。

## 1. 建立 Neon 專案
1. 前往 https://console.neon.tech/
2. 建立一個新專案，名稱可取 `wangwang-park`。
3. 建議選擇離主要玩家較近的 AWS 區域（若有 Singapore 可優先考慮）。
4. 不要使用原本 Django 作業的資料庫專案，避免混用資料。

## 2. 啟用 Neon Auth
1. 打開新專案。
2. 找到 Auth / Better Auth 頁面。
3. 點選 Enable Auth。
4. 在設定頁啟用 Email & Password。
5. 複製 Configuration 頁面顯示的 Auth URL。

Neon 官方文件：
https://neon.com/docs/auth/quick-start

## 3. 設定本機環境
在專案根目錄複製 `.env.example` 並命名為 `.env`。

將內容改成：
```env
VITE_NEON_AUTH_URL=https://你的-Neon-Auth-URL
```

Auth URL 是公開的服務端點，不是資料庫密碼。不要把 DATABASE_URL、資料庫密碼、Neon API Key 或 Google Client Secret 放進前端 `.env`。

## 4. 設定允許的網域
在 Neon Auth 的 trusted origins / allowed origins 設定加入：
- `http://localhost:5173`

部署時再加入正式網站網址，例如：
- `https://你的網站網域`

## 5. 啟用 Google 登入
1. 在 Neon Auth 的 OAuth providers 設定中加入 Google。
2. 開發測試可依 Neon 文件使用 shared Google credentials（僅適合開發）。
3. 正式公開前，請建立自己的 Google OAuth Client，並將 Neon 顯示的 callback URL 填入 Google Cloud Console。
4. 將 Client ID / Client Secret 設定在 Neon Auth 後台，絕不可寫進前端程式碼。

Neon OAuth 文件：
https://neon.com/docs/auth/guides/setup-oauth

## 6. 安裝與啟動
需要先安裝 Node.js LTS：https://nodejs.org/

在專案資料夾開啟終端機：
```bash
npm install
npm run dev
```
終端機會顯示本機網址，通常是 http://localhost:5173 。

正式建置測試：
```bash
npm run build
npm run preview
```

## 7. 第一階段驗收
- [ ] Email 可以註冊
- [ ] 註冊時可設定暱稱
- [ ] 若啟用 Email 驗證，可收到驗證信
- [ ] Email / 密碼可以登入
- [ ] Google 登入成功
- [ ] 重新整理後仍能辨識登入狀態
- [ ] 登出後回到登入畫面
- [ ] 換瀏覽器或裝置登入同一帳號仍是同一個玩家身分

## 技術備註
- Neon Auth 的使用者與 session 儲存在 Neon 的 `neon_auth` schema。
- 此階段尚未建立遊戲存檔表；金幣、等級、狗狗、家具及樂園進度會在第二階段加入。
- 目前使用 Neon Auth 的 `name` 欄位作為遊戲暱稱，避免在第一階段就額外建立自訂使用者認證系統。
- 若要支援 Google 首次登入後修改暱稱，需在完成 Neon Auth 設定後測試 Neon SDK 的 `updateUser` API；若目前專案 SDK 版本或設定不提供該方法，下一版會加入安全的 profile 更新流程。
