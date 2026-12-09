# 3D Neon Street — 低多邊形霓虹街景 3D 參考檢視器

一個以 React + Three.js 建構的互動式 3D 場景原型，收錄 24 個夜景／室內場景（18 個街景場景 + 6 個生存恐怖室內場景），提供塊體比例、發光分佈、白模檢視與多機位透視參考。場景以程式化低多邊形幾何建模，搭配霓虹泛光、大氣透視、塵埃／煙火／行人等微動畫，並支援低／高兩階段細節品質切換。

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
| `npm test` | 執行 `src/scene/*.test.ts` 單元測試（目前 16 個測試檔、66 個用例） |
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
  App.tsx                       # React 外殼、狀態與快捷鍵
  main.tsx                      # 進入點
  index.css                     # Tailwind 樣式
  components/
    BreakdownHud.tsx            # 場景拆解 HUD 介面
  scene/
    createStreetScene.ts        # 控制器：渲染迴圈、相機、LRU 世界快取、生命週期
    types.ts                    # 場景／圖層／燈光／機位型別與預設常數
    materials.ts                # 共享材質庫（PBR／著色器／恐怖室內惰性材質套組）
    geometryBuilders.ts         # 低多邊形幾何與行人／車輛骨架
    enrichScenes.ts             # 場景微細節、大氣與迷你生命動畫接線
    miniLifeActs.ts             # 微動畫註冊器：依場景配接行人／船／飛鳥／無人機等 acts
    basketballAct.ts            # 庭院籃球對決動畫
    hoverShadow.ts              # 懸浮演員地面陰影的高度→透明度縮放純函式
    streetCurve.ts              # 街道曲線幾何
    neonFlicker.ts              # 霓虹燈老化閃爍純模型
    neonSceneHelpers.ts         # 霓虹場景共用輔助
    microDetails.ts             # 街景微道具（消防栓等）
    sceneOptimizer.ts           # 世界快取複用、燈光／網格快取與資源回收
    customizerConfig.ts         # 場景自訂化設定結構與預設
    customizerBuilder.ts        # 自訂化選項的幾何／材質套用
    highPolyModels.ts           # V2 高模網格與拆解標記
    highQualityUpgrade.ts       # 低模→高模細節升級
    horrorPalette.ts            # 恐怖室內配色盤
    horrorProps.ts              # 恐怖室內道具建模
    horrorSpecs.ts              # 恐怖室內規格資料
    v2DetailRules.ts            # V2 細節配置與品質可見性規則
    savedViewsStorage.ts        # 鏡頭書籤本地儲存
    aaaShaders.ts               # 夜景霓虹環境圖（PMREM）
    acts/                       # 模組化動畫工廠（見 docs/acts.md）
      actHandle.ts              # ActHandle 介面：群組＋零配置每幀更新＋回收
      actPhase.ts               # 循環相位純函式（wrap01／wrap02）
      waterRipples.ts           # 水面漣漪擴散環
      pendulumLamp.ts           # 吊燈連桿擺動
      wavingFlag.ts             # 旗幟飄動
      strayDog.ts               # 流浪犬來回踱步
      windSpinner.ts            # 風車輪轉
      butterfly.ts              # 蝴蝶八字飛行
      hoveringInsect.ts         # 昆蟲貼地盤旋
      eaveTassel.ts             # 檐下垂穗擺動
    build*World.ts              # 各世界建模器（動態載入、程式碼分割）
    *.test.ts                   # 單元測試（16 檔，66 用例）
```

世界模組透過動態 `import()` 依場景載入，初始主套件只載入作用中場景；LRU 快取最多保留 4 個已建構世界，逐出時釋放其專屬幾何與非共享材質。

## 架構摘要

- **控制器**：`createStreetScene.ts` 持有渲染迴圈、相機／OrbitControls、品質與燈光狀態，並管理世界的建立、切換與回收生命週期。
- **LRU 快取**：已建構世界依最近使用順序排序，超出保留上限時逐出最久未用的世界，限制 GPU VRAM 用量。
- **動態載入**：各世界建模器以動態 `import()` 拆分為獨立 chunk，進入場景時才下載，並額外快取已解析的 builder 模組。
- **acts 模組化**：微動畫以工廠函式產生 `ActHandle`（根群組＋每幀更新），由 `miniLifeActs.ts` 依場景配接；邊界與新增慣例見 `docs/acts.md`。
- **共享材質與回收**：材質庫為跨世界共享，單一世界逐出時只釋放該世界擁有的幾何／材質，共享材質與惰性恐怖套組不得被回收。
- **零每幀配置**：每幀更新迴圈不在迴圈內配置新物件；可重用狀態預先建立，測試涵蓋純函式相位與邊界規則。

更完整的架構說明見 `docs/architecture.md`。

## 環境變數

- `VITE_BASE`：建置 base 路徑（Pages 部署設為 `/3D-neon-street/`）。
- `DISABLE_HMR`：設為 `true` 時關閉 HMR 與檔案監看（AI Studio 編輯場景使用）。
- `.env.example` 保留 AI Studio 匯出時的 `GEMINI_API_KEY`／`APP_URL` 範例；本專案的 3D 場景功能不依賴這些金鑰。

## 驗證門檻

變更前後應確認：`npm run lint` 0 錯誤、`npm test` 全數通過（66 用例）、`VITE_BASE=/3D-neon-street/ npm run build` 建置成功。
