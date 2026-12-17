# 架構說明（Architecture）

本文件說明 3D Neon Street 的模組邊界、渲染管線、快取與資源回收慣例，供新增場景或微動畫時對齊既有做法。對應的動畫工廠邊界見 `docs/acts.md`。

## 總覽

- **外殼層**：`src/App.tsx` 持有 React 狀態、鍵盤快捷鍵，並在掛載時建立控制器、卸載時呼叫 `controller.dispose()`。`src/main.tsx` 為進入點，`src/components/BreakdownHud.tsx` 為拆解 HUD 介面。
- **控制器層**：`src/scene/createStreetScene.ts` 是唯一的場景控制器，負責渲染迴圈、相機與 OrbitControls、品質／燈光／檢視模式狀態，以及世界的建立、切換與回收。
- **世界層**：每個場景由一個 builder 函式產生（`build*World.ts`），回傳世界組合包（root group、燈光、標記網格、覆蓋點等）。
- **動畫層**：`miniLifeActs.ts` 依場景配接各種微動畫；可獨立複用的動畫封裝在 `src/scene/acts/`。

## 場景註冊與動態載入

控制器內的 `WORLD_LOADERS`（`createStreetScene.ts`）以 `SceneId` 對應一個回傳 `Promise<WorldBuilderFn>` 的動態 `import()`。

- 35 個場景：29 個主題世界 + 6 個生存恐怖室內場景（`z30`／`z32`／`z35`／`z38`／`z40`／`z43`），每個場景對應獨立 builder 檔；v26 共用基底在 `v26WorldShared.ts`，恐怖場景共用 helper 在 `horrorShared.ts`。
- 各 builder 拆分為獨立 chunk，初始主套件只載入作用中場景。
- 已解析的 builder 模組會額外快取（`builderCache`），避免重複載入同一個模組。

## LRU 世界快取

- 常數 `MAX_RESIDENT_WORLDS = 4`：快取最多保留 4 個已建構世界。
- 切換場景時以最近使用順序更新 `worldLruOrder`；超出上限時，逐出排序最舊的非作用中世界。
- 逐出流程：從場景移除根群組 → 回收該世界自訂動畫代握把 → 呼叫 `disposeWorldResources` 釋放世界擁有的幾何與非共享材質。
- 快取同時複用世界的燈光陣列、標記網格與覆蓋點，避免每幀重跑型別檢查（見 `sceneOptimizer.ts`）。

## 共享材質與回收邊界

- `materials.ts` 建立跨世界共享的 PBR／著色器材質庫，包含惰性載入的恐怖室內材質套組。
- **回收規則**：單一世界逐出時，只釋放該世界擁有的幾何與材質；共享材質與恐怖套組不得被回收。
- `sharedWorldMaterials()` 回傳不得回收的材質清單，傳給資源回收流程作為基準。
- 動畫工廠若自創材質，需在回收時釋放；可複用的材質一律走材質庫。

## 品質階層與檢視模式

- **品質**：低模（`low`）／高模（`high`）兩階段；`highPolyModels.ts` 寫入高模拆解標記，`highQualityUpgrade.ts` 處理低模到高模的細節升級，`v2DetailRules.ts` 決定細節配置與品質可見性。
- **檢視模式**：實景（`lit`）／黏土（`clay`）／線框（`wireframe`）／烘焙光圖（`lightmap`），定義於 `types.ts` 的 `ViewMode`。

## 渲染與後製

- 控制器建立 renderer、相機與 OrbitControls，並依 viewport 與品質設定更新後製參數。
- 後製包含 UnrealBloom 與 GTAO（環境遮蔽），另有自訂光影／雨幕著色器。
- `aaaShaders.ts` 產生夜景霓虹環境圖（PMREM）作為反射環境參考。

## 零每幀配置慣例

- 每幀更新迴圈不在迴圈內配置新物件（陣列、向量、材質等）；可重用狀態於建立時預先配置。
- 動畫更新透過 `ActHandle.update(dt, elapsed)` 驅動（見 `docs/acts.md`）。
- 純函式邏輯（相位包裹、陰影淡化、曲線、閃爍模型等）獨立成模組並由單元測試覆蓋，不在測試中建構完整場景。

## 測試

- 測試執行器：`tsx --test`，指令 `npm test`，比對 `src/scene/*.test.ts`。
- 測試檔與用例數以 `npm test` 實際輸出為準，全數通過。
- 測試聚焦純函式與邊界規則：動畫相位、自訂化設定、恐怖規格、懸浮陰影、霓虹閃爍、書籤儲存、街道曲線、V2 細節規則。

## 部署 base 流程

1. 帶環境變數建置：`VITE_BASE=/3D-neon-street/ npm run build`（一般本地建置 base 預設 `/`）。
2. 產物輸出至 `dist/`，包含 `index.html` 與 `assets/`。
3. 推送至 `gh-pages` 分支根目錄；線上位址：<https://lisjfixm.github.io/3D-neon-street/>

## 目錄對照

| 路徑 | 職責 |
| --- | --- |
| `scene/createStreetScene.ts` | 控制器、渲染迴圈、LRU 快取、生命週期 |
| `scene/types.ts` | 場景／圖層／燈光／機位型別與預設常數 |
| `scene/materials.ts` | 共享材質庫與惰性恐怖套組 |
| `scene/geometryBuilders.ts` | 低多邊形幾何與行人／車輛骨架 |
| `scene/enrichScenes.ts` | 場景微細節、大氣與動畫接線 |
| `scene/miniLifeActs.ts` | 微動畫註冊與場景配接 |
| `scene/acts/` | 可複用動畫工廠 |
| `scene/sceneOptimizer.ts` | 快取複用與資源回收 |
| `scene/build*World.ts` | 世界建模器（動態載入） |
