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

## 下載後本機遊玩

從 GitHub 下載 ZIP 解壓縮或 `git clone` 下來後，可依需求選擇以下任一種方式執行：

```bash
git clone https://github.com/sam3855043/timeline_game.git
cd timeline_game
```

### 方式一：啟動本機網頁伺服器（推薦，五款遊戲都能直接玩）

三款 3D 遊戲（`事件時間線 3D`、`Cyber Runner 3D`、`心靈共感 3D`）的 `dist/` 打包檔使用瀏覽器 ES Module（`<script type="module">`），若直接雙擊 HTML（`file://` 協定）會被瀏覽器的安全規則（CORS）擋下。  
在專案根目錄執行**任一個**本機伺服器指令即可玩全部五款遊戲（已附 `dist/`，不需要另外執行 `npm install`）：

- **使用 Python**（Windows / macOS 常見內建）：
  ```bash
  python -m http.server 8080
  ```
- **使用 Node.js**：
  ```bash
  npx serve . -l 8080
  ```
- **使用 VS Code**：安裝 **Live Server** 擴充套件後，對根目錄 `index.html` 按右鍵選擇 **Open with Live Server**。

啟動後用瀏覽器開啟 `http://localhost:8080/`，即可從遊戲大廳點選五款遊戲遊玩。

### 方式二：單純雙擊開啟單頁版遊戲（免伺服器）

若沒有要玩 3D 版，可直接用瀏覽器雙擊開啟這兩款單頁遊戲：
- `./games/timeline_game/index.html`（事件時間線）
- `./games/Clue_game/index.html`（豪宅疑雲）

（背景影片及外部圖片、連結需要網路連線。）

### 方式三：開發模式執行／修改 3D 遊戲原始碼

三款 3D 遊戲都附有可直接部署的 `dist/` 建置版本，所以 GitHub Pages 不需要安裝 Node.js。若要以開發模式啟動或修改 3D 遊戲原始碼，請進入對應遊戲資料夾（以 `wavelength_3d` 為例）：

```bash
cd games/wavelength_3d
npm install
npm run dev
```

要重新產生 `dist/` 靜態版本或預覽正式打包結果則執行：

```bash
npm run build
npm run preview
```

`vite.config.js` 已使用相對資源路徑（`base: './'`），支援部署在 GitHub Pages 的 repo 子路徑下。重新建置後請一併提交更新的 `dist/` 內容。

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
