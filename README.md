# 3D Neon Street — 低多邊形霓虹街景 3D 參考檢視器

一個以 React + Three.js 建構的互動式 3D 場景原型，收錄 24 個夜景／室內場景，提供塊體比例、發光分佈、白模檢視與多機位透視參考。場景以程式化低多邊形幾何建模，搭配霓虹泛光、大氣透視、塵埃／煙火／行人等微動畫，並支援低／高兩階段細節品質切換。

## 技術棧

- React 19 + Vite 8 + TypeScript 7
- Three.js 0.187（OrbitControls、UnrealBloom、GTAO、自訂光影／雨幕著色器）
- Tailwind CSS 4
- 測試：`tsx --test`（Node 內建測試執行器）

## 開發與建置

先安裝依賴：

```bash
npm install
```

常用指令：

| 指令 | 說明 |
| --- | --- |
| `npm run dev` | 啟動開發伺服器（埠 3000，對外監聽） |
| `npm run lint` | `tsc --noEmit` 型別檢查，應 0 錯誤 |
| `npm test` | 執行 `src/scene/*.test.ts` 單元測試 |
| `npm run build` | 一般建置（base 預設 `/`） |
| `npm run preview` | 預覽本地建置產物 |

正式部署到 GitHub Pages（專案頁前綴 `/3D-neon-street/`）需帶 base 環境變數：

```bash
VITE_BASE=/3D-neon-street/ npm run build
```

建置產物在 `dist/`，推送至 `gh-pages` 分支根目錄（`index.html` + `assets/`）。線上位置：<https://lisjfixm.github.io/3D-neon-street/>

## 操作方式

- 拖曳旋轉、滾輪縮放、右鍵平移（OrbitControls）。
- HUD 可切換場景、檢視模式（夜景／白模／線框）、品質、圖層、燈光與場景自訂化。
- 可儲存目前鏡頭視角為書籤，並匯出目前畫面為 PNG。

鍵盤快捷鍵（焦點不在輸入框／按鈕上時生效）：

| 按鍵 | 功能 |
| --- | --- |
| `Space` | 暫停／繼續動畫 |
| `Q` | 低／高品質切換 |
| `H` | 收合／展開 HUD |
| `R` | 重置鏡頭 |
| `1`–`4` | 切換 Hero／Focal／Scale／Aerial 機位 |

## 專案結構

```
src/
  App.tsx                  # React 外殼、狀態與快捷鍵
  main.tsx                 # 進入點
  components/BreakdownHud.tsx
  scene/
    createStreetScene.ts   # 控制器：渲染迴圈、相機、LRU 世界快取、生命週期
    types.ts               # 場景／圖層／燈光／機位型別與預設常數
    materials.ts           # 共享材質庫
    geometryBuilders.ts    # 低多邊形幾何與行人／車輛骨架
    enrichScenes.ts        # 場景微細節、大氣與迷你生命動畫接線
    miniLifeActs.ts        # 微動畫註冊器：依場景配接行人／船／鳥／無人機等 acts
    acts/                  # 模組化動畫工廠：水波紋、吊燈擺動、彩旗、流浪犬、海鷗、風車、蝴蝶等
    hoverShadow.ts         # 懸浮演員地面陰影的高度→透明度縮放純函式
    basketballAct.ts       # 庭院籃球對決動畫
    build*World.ts         # 各世界建模器（動態載入、程式碼分割）
    *.test.ts              # 單元測試
```

世界模組透過動態 `import()` 依場景載入，初始主套件只載入作用中場景；最少保留 4 個已建構世界於 LRU 快取，逐出時釋放其專屬幾何與非共享材質。

## 環境變數

- `VITE_BASE`：建置 base 路徑（Pages 部署設為 `/3D-neon-street/`）。
- `DISABLE_HMR`：設為 `true` 時關閉 HMR 與檔案監看（AI Studio 編輯場景使用）。
- `.env.example` 保留 AI Studio 匯出時的 `GEMINI_API_KEY`／`APP_URL` 範例；本專案的 3D 場景功能不依賴這些金鑰。

## 驗證門檻

變更前後應確認：`npm run lint` 0 錯誤、`npm test` 全數通過、`VITE_BASE=/3D-neon-street/ npm run build` 建置成功。
