# PLAYROOM｜遊戲大廳

這個 repo 收錄五款可在瀏覽器遊玩的遊戲，入口頁會列出各遊戲與簡介。

## 遊戲列表

| 遊戲 | 說明 | 開啟 |
| --- | --- | --- |
| 事件時間線 | 懷舊生活、影視娛樂與金融事件的時間線卡牌遊戲；1–4 人 | [遊玩](./games/timeline_game/index.html) |
| 事件時間線 3D | 以立體桌面呈現的時間線派對桌遊；1–4 人 | [遊玩](./games/timeline_game_3d/dist/index.html) |
| 豪宅疑雲 | 搜證並找出兇手、兇器與案發地點；3–6 人 | [遊玩](./games/Clue_game/index.html) |
| Cyber Runner 3D | 霓虹風格 3D 街機賽道遊戲 | [遊玩](./games/cyber_runner_3d/dist/index.html) |
| 心靈共感 3D（Wavelength） | 立體機械光譜轉盤與兩隊心靈猜心派對桌遊 | [遊玩](./games/wavelength_3d/dist/index.html) |

## 部署到 GitHub Pages

本 repo 已準備好從 `main` 分支根目錄發佈。設定一次後，每次推送到 `main`，GitHub Pages 都會重新發佈網站。

1. 開啟 GitHub repo：[sam3855043/timeline_game](https://github.com/sam3855043/timeline_game)。
2. 點選 **Settings**，再從側邊欄開啟 **Pages**。
3. 在 **Build and deployment** 的 **Source** 選 **Deploy from a branch**。
4. 在 **Branch** 選 `main`，資料夾選 `/(root)`，再按 **Save**。
5. 等待 GitHub Pages 建置完成；回到 Pages 設定頁即可看到網站網址。

此專案網址預計為：<https://sam3855043.github.io/timeline_game/>。第一次發佈可能需要幾分鐘。GitHub Pages 會使用來源分支根目錄的 `index.html` 作為入口；本 repo 的入口頁與所有遊戲檔案都已放在這個位置架構中。[GitHub Pages 發佈來源設定](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

### 後續更新網站

在本機 repo 資料夾執行：

```bash
git add .
git commit -m "Update games"
git push
```

推送成功後，GitHub Pages 會自動部署最新內容。可在 repo 的 **Actions** 分頁查看建置狀態。

## 本機遊玩

直接用瀏覽器開啟 repo 根目錄的 `index.html` 即可看到選單。每款遊戲卡片會開啟各自的 HTML 頁面。背景影片及外部圖片、連結需要網路連線。

三款 3D 遊戲都附有可直接部署的 `dist/` 建置版本，所以 Pages 不需要安裝 Node.js。若要修改 3D 遊戲原始碼，可進入對應遊戲資料夾執行：

```bash
npm install
npm run dev
```

要重新建立靜態版本則執行：

```bash
npm run build
```

`vite.config.js` 已使用相對資源路徑，支援部署在 GitHub Pages 的 repo 子路徑下。重新建置後請一併提交更新的 `dist/` 內容。

## 專案結構

```text
index.html                         遊戲大廳入口
README.md                          專案與部署說明
games/
  Clue_game/                       豪宅疑雲
  cyber_runner_3d/                 Cyber Runner 3D 原始碼與 dist
  timeline_game/                   事件時間線卡牌版
  timeline_game_3d/                事件時間線 3D 原始碼與 dist
  wavelength_3d/                   心靈共感 3D（Wavelength）原始碼與 dist
```

`node_modules` 和各遊戲原本的 `.git` 目錄不納入這個 repo；所需相依套件可由 `package-lock.json` 還原。
