# 3D Neon Street v2.7.0

[繁體中文](#繁體中文) ｜ [English](#english)

互動式 3D 霓虹夜城與廢棄機構建模拆解及探索工坊 · Interactive 3D neon night-city & abandoned-facility exploration workshop
React 19 · TypeScript · Three.js · Tailwind CSS v4 ｜ [線上 Demo / Live Demo](https://lisjfixm.github.io/3D-neon-street/)

## 繁體中文

互動式 3D 霓虹夜城與廢棄機構建模拆解及探索工坊，採用 React 19、TypeScript、Three.js 與 Tailwind CSS v4 建構，收錄 **35 座完整 3D 場景**（29 處主題霓虹世界 + 6 處 Z30–Z43 廢棄機構室內空間）與 **70 處探索地標**。

## v2.7.0 極光冰原站與渲染衛生

- **第 29 座主題世界「極光冰原站」**（`aurora`）：三道雙正弦極光光幕、玻璃觀測穹頂、垂弧補給纜車、外環雪橇巡邏、雷達掃描、結冰湖、蒸汽管線與落雪粒子；含 2 處新地標（共 70 處）。
- **GPU 紋理洩漏修復**：v2.6 粒子場光暈紋理改為模組級共享，並納入共享資源回收，世界逐出不再洩漏。
- **零每幀配置補強**：無人機旋翼建構期快取（移除每幀 instanceof）、花車與起跑燈 forEach 改索引迴圈、自動巡覽 pose 可重用輸出。
- **測試**：新增 `auroraWave` 純函式測試 6 例（96/96）。

## v2.6.2 複雜編排與碰撞路線修正

- **14 架無人機編隊**：在箭形、環形與雙波隊形間連續變換，帶獨立旋翼與轉向。
- **主題巡遊與生物群**：六台表演花車、揮手演員、機械鳥群、魟魚群與振翅動畫。
- **雙關節機器人**：六台維修機器人往返作業，肩肘關節、工具頭和輪組分別運動。
- **場景事件**：賽車起跑燈序列、水上節奏噴泉、空港起降循環、晶礦與軌道站能量封包。
- **重叠修正**：外移賽車場、水上劇場與雨林衛星建築；空中交通改走外環高航道；行人依場景改走安全路線並修正水面高度；摩天輪車廂始終保持直立。

## v2.6.1 全場景動畫加強

- **通用生活動態**：新場景各加入 9 組帶四肢擺動的行走人物、3 組空中交通與掃描全像面板；原有戶外場景也增加行人與巡航載具。
- **主題機械與生物**：植物園通風扇、遊樂園氣球與碰碰車、神社搖曳燈籠、空港雷達與地勤車、水族館水母與觸手、礦谷採掘機械臂、賽道警示燈、水上劇場追光、雨林蝴蝶振翅、軌道站太陽能陣列與貨運機。
- **統一時間軸**：全部動畫可由空白鍵暫停／繼續，並與既有低模、高模、線框、自動巡覽和效能遙測相容。

## v2.6.0 十座新世界與全場景密度升級

- **十座獨立主題世界**：雲頂植物園、幻光遊樂園、山城神社、磁浮航空港、深海穹頂館、晶礦能源谷、懸浮賽車場、水上劇場、雨林木棧城、軌道電梯站。每座都有獨立主地標、前中後景、功能分區與遠景建築，不是既有街景換色。
- **專屬動態系統**：摩天輪與旋轉木馬、巡航穿梭機、鯨鯊與魚群洄游、晶簇能量環、八車競速、噴泉與燈船、樹冠巡航機、軌道升降艙，以及植物園花粉與神社燈火。
- **原有 24 場景增密**：加入全像資訊柱、主題服務站、維修貨物群、植栽休憩區、雙層燈串、排水設施、地面反射與巡航無人機；六處廢棄機構另增管線、散落檔案與應急燈。
- **探索內容同步擴充**：新增 20 個主題地標，指令面板支援 35 場景分類與搜尋，所有新場景均可使用四組攝影機、雙品質、線框、光圖、飛行與自動巡覽。

## v2.5.0 核心升級亮點

### 1. 3D 模型五代精雕與 50 款精雕主角模型庫
- **6 款既有高模組件五度精雕** (`src/scene/highPolyModels.ts`)：跑車新增碳纖維後 GT 尾翼、雙出鈦合金藍焰尾管與車頂鯊魚鰭天線；行人新增領口戰術賽博圍巾環、左腕全息發光手環與雙膝護具；路樹新增樹幹賽博感測綁帶遙測燈與鑄鐵樹穴護根格柵環；長椅新增側邊無線感應充電板與發光光環、扶手雕花端蓋；路燈新增垂直全息門牌燈片與基座檢修蓋指示燈；販賣機新增感應支付 NFC 面板、熱感應收據出口與側邊冷凝排水百葉。
- **10 款全新 v2.5 程序化英雄 3D 模型** (`src/scene/sculptedPropsV25.ts`)：賽博磁浮子彈列車頭、霓虹雙龍牌樓、深夜賽博大排檔攤車、全息巨型廣告塔、無人機自動充電停機塢、賽博地鐵玻璃雨棚出入口、霓虹錦鯉玻璃水景亭、賽博警用懸浮重機、Z 系列隔離除污氣閘艙與 Z 系列廢棄磁帶機房牆。模型庫擴增至 **50 款主角模型（926 網格 / 44,634 三角面）**，全 24 場景累計佈署 **7,307 個強化展示網格、345,888 個三角面**。
- **5 組全新 v2.5 模組化微動態系統** (`src/scene/acts/v25Acts.ts`)：警用懸浮重機低空巡弋與紅藍交替爆閃、無人機自動起降充電循環與旋翼旋轉、巨型全息廣告塔雙環反向旋轉與掃描光棒、深夜大排檔鍋氣上升煙羽與燈籠搖曳、Z 系列廢棄磁帶機房雙磁帶輪轉與多組 LED 交錯閃爍。

### 2. 50 款模型鑑賞室版本篩選、攝影工坊 v2.5 與隨機探索跳轉
- **3D 精雕模型鑑賞室 v2.5** (`B` 鍵)：收錄 50 款模型，新增 **版本篩選列**（`全版本 / v2.5 新增 / v2.4 / v2.3 / v2.2 / v2.1`），支援版本 + 分類 + 關鍵字三層複合過濾與即時命中計數，並自動追蹤已鑑賞之模型數量。
- **隨機未探索場景跳轉（驚喜探索）** (`X` 鍵 / 指令面板)：一鍵隨機前往尚未造訪的 3D 場景（絕不重複當前場景），全面提升探索可玩性同時保持 >88% 開放視口。
- **電影氛圍套裝與攝影工坊 v2.5**：電影氛圍套裝擴充至 **6 組**（新增「東京雨夜藍調」與「廢棄冷霧實驗室」）；構圖輔助線擴充至 **7 種**（新增 `diagonal` 對角線動勢構圖 SVG）；底片色彩濾鏡擴充至 **8 種**（新增 `emerald_matrix` 矩陣翠綠）。
- **探索任務與純向量成就擴充**：攝影探索任務擴充至 **10 項**，零 Emoji 純向量徽章擴充至 **28 枚**（新增隨機漫遊者、模型鑑賞師、五十模型藏家、全能視覺總監）。

### 3. 細微 Bug 徹底修復與零 Emoji 純向量品質保證
- **三層篩選同步與空狀態保護**：修復模型鑑賞室切換版本或分類時選中模型可能不同步之細微 Bug，並自動同步 `activeModel` 與方向鍵索引。
- **舊版探索進度向下相容**：強化 `sanitizeExplorationProgress`，載入舊版 `localStorage` 資料或負數／NaN 欄位時安全淨化回預設整數。
- **URL Hash 未知參數安全回退**：解析未知 `scene` 或 `filter` 參數時自動忽略不報錯。
- **品質驗證**：TypeScript `0` 錯誤、`96/96` 單元測試通過、50 款精雕模型（926 網格 / 44,634 三角面）與 24 場景（7,307 展示網格 / 345,888 三角面）10 幀動畫零例外零 NaN、全專案零 Emoji 掃描通過、雙路徑 Vite 生產建置通過。

## 常用快捷鍵

| 快捷鍵 | 功能 |
| --- | --- |
| `K` 或 `/` | 開啟 35 場景搜尋、收藏與快捷動作指令面板 |
| `X` | 隨機跳轉至未探索場景（驚喜探索） |
| `B` | 開啟 / 關閉 3D 精雕模型鑑賞室（50 款模型，支援版本篩選與 `← / →` 切換） |
| `O` | 開啟 / 關閉攝影工坊（6 組電影套裝、7 種輔助線、8 種濾鏡與焦距） |
| `D` | 開啟 / 關閉電影運鏡導演抽屜（軌道模式） |
| `C` | 循環切換 24 小時晝夜預設時段（非飛行模式） |
| `V` | 循環切換實景 / 黏土 / 線框 / 光圖著色模式 |
| `[` / `]` | 切換上一個 / 下一個場景 |
| `1` – `4` | 切換主構圖 / 特寫 / 比例 / 高空視角 |
| `F` | 循環切換軌道 / 街頭漫遊 / 無人機飛行 |
| `WASD` / `E` `C` | 漫遊或飛行移動（按住 `Shift` 加速） |
| `T` | 開關電影自動巡覽 |
| `I` | 開關 3D 物件點擊檢視器 |
| `E` | 開關 3D 地標探索信標（軌道模式） |
| `Q` | 切換 V1 低模 / V2 電影高模 |
| `M` | 開關程序化環境音效 |
| `P` | 顯示 / 隱藏即時 FPS、DrawCalls 與羅盤遙測 |
| `G` | 顯示 / 隱藏比例網格 |
| `Space` | 暫停 / 繼續微動態與光影動畫 |
| `R` | 重設回場景主構圖 |
| `H` | 純淨模式（隱藏所有 UI） |
| `?` | 開啟鍵盤快捷鍵一覽 |

## 本機開發與建置

```bash
npm install
npm run dev
npm run lint
npm test
npm run build
```

---

## English

An interactive 3D neon night-city and abandoned-facility modeling breakdown & exploration workshop, built with **React 19, TypeScript, Three.js and Tailwind CSS v4**. Ships **35 complete 3D scenes** (29 themed neon worlds + 6 abandoned-facility interiors Z30–Z43) and **70 exploration landmarks**.

### v2.7.0 — Aurora Icefield Station & rendering hygiene
- **World #29 “Aurora Icefield Station”** (`aurora`): three dual-sine aurora ribbons (additive vertex waves), a glass observation dome, a sagging supply cable gondola, outer-ring snowmobile patrols, radar sweeps, a frozen lake, steam vents and drifting snow. Two new landmarks (70 total).
- **GPU texture-leak fix**: v2.6 particle glow sprites are now a single module-level shared texture, registered in shared-resource disposal — world eviction no longer leaks textures.
- **Zero-per-frame-allocation hardening**: drone rotors cached at build time (no per-frame `instanceof`), parade/start-light `forEach` closures replaced with indexed loops, reusable auto-tour pose output.
- **Tests**: 6 new pure-function `auroraWave` cases (96/96).

### v2.6.2 — Complex choreography & collision-route fixes
- **14-drone formation flight** morphing continuously between arrow, ring and double-wave formations, with independent rotors and banking.
- **Themed parades & creature groups**: six parade floats, waving performers, mechanical bird flocks, manta schools and wing-flap animation.
- **Dual-joint robots**: six maintenance robots commuting with separately animated shoulder/elbow joints, tool heads and wheel sets.
- **Scene events**: race start-light sequences, rhythmic water fountains, airport takeoff/landing cycles, crystal & orbital energy packets.
- **Overlap fixes**: racetrack, water theater and rainforest satellite buildings moved outward; air traffic rerouted to an outer high-altitude ring; pedestrians follow per-scene safe routes with corrected water heights; Ferris-wheel cabins stay upright.

### v2.6.1 — All-scene animation pass
- **Universal life**: every new scene gains 9 limb-swinging walkers, 3 air vehicles and scanning holo panels; existing outdoor scenes also gain pedestrians and cruising vehicles.
- **Themed machines & creatures**: greenhouse vent fans, amusement balloons & bumper cars, swaying shrine lanterns, airport radar & ground carts, aquarium jellyfish & tentacles, mining robotic arms, track warning lights, water-theater follow spots, rainforest butterflies, orbital solar arrays & cargo drones.
- **Unified timeline**: `Space` pauses/resumes all animation, compatible with low/high poly, wireframe, auto tour and performance telemetry.

### v2.6.0 — Ten new worlds & density upgrade
- **Ten independent themed worlds**: Sky Garden, Phantom Amusement Park, Mountain Shrine, Maglev Skyport, Deep-Sea Dome, Crystal Energy Valley, Hover Racetrack, Water Theater, Rainforest Boardwalk City, Orbital Elevator Station — each with its own hero landmark, foreground/midground/background, functional zoning and skyline. Not recolors of existing streets.
- **Signature motion systems**: Ferris wheel & carousel, cruise shuttles, whale sharks & fish schools, crystal energy rings, eight-car racing, fountains & light boats, canopy cruisers, orbital lift pods, greenhouse pollen and shrine lantern glow.
- **Original 24 scenes densified**: holo info pylons, themed service stations, maintenance cargo clusters, planter lounges, double light strings, drains, ground reflections and patrol drones; the six facilities gain pipes, scattered files and emergency lights.
- **Exploration expanded**: 20 new themed landmarks; the command palette supports categorized search across all scenes; every new scene supports four cameras, dual quality, wireframe, lightmap, flight and auto tour.

### v2.5.0 — Core upgrade highlights
1. **Fifth-pass sculpting & 50 hero models** (`highPolyModels.ts`, `sculptedPropsV25.ts`): six high-poly components refined (carbon GT wing, titanium blue-flame exhausts, shark-fin antenna; cyber scarf ring, holo wristband, knee guards; sensor trunk straps & cast-iron root grates; wireless charging pads & glowing armrest caps; vertical holo address plates; NFC panel, thermal receipt slot, condensation louvers). Ten new procedural heroes (maglev bullet-train nose, neon double-dragon gate, late-night food cart, giant holo ad tower, drone charging dock, metro glass canopy, koi glass pavilion, police hover bike, Z-series decon airlock, Z-series tape archive wall). Library: **50 heroes (926 meshes / 44,634 tris)**; 24 scenes deploy **7,307 showcase meshes / 345,888 tris**. Five new micro-motion systems (`acts/v25Acts.ts`).
2. **Gallery version filters, Photo Studio v2.5 & surprise jump**: 50-model gallery (`B`) with a version filter row (All / v2.5 / v2.4 / v2.3 / v2.2 / v2.1), three-layer compound filtering with live hit counts and viewed-model tracking; `X` jumps to a random unvisited scene (never the current one) keeping >88% open viewport; **6 cinematic bundles** (added “Tokyo Rain Blues” & “Abandoned Cold-Mist Lab”), **7 composition guides** (added diagonal), **8 film filters** (added emerald_matrix); **10 photo missions** and **28 zero-emoji pure-vector badges**.
3. **Micro-bug fixes & zero-emoji QA**: gallery filter/selection sync with arrow-key index; `sanitizeExplorationProgress` hardens legacy localStorage (negative/NaN → safe defaults); unknown URL-hash `scene`/`filter` params ignored safely; TypeScript 0 errors, 96/96 unit tests, 10-frame zero-exception zero-NaN animation sweep, zero-emoji scan, dual-path Vite production builds.

### Keyboard shortcuts
| Key | Action |
| --- | --- |
| `K` or `/` | Command palette: search / favorites / quick actions across 35 scenes |
| `X` | Surprise jump to a random unvisited scene |
| `B` | 3D sculpted-model gallery (50 models, version filters, `← / →`) |
| `O` | Photo Studio (6 bundles, 7 guides, 8 filters, focal length) |
| `D` | Cinematic director drawer (orbit mode) |
| `C` | Cycle 24-hour time-of-day presets (non-flight mode) |
| `V` | Cycle lit / clay / wireframe / lightmap shading |
| `[` / `]` | Previous / next scene |
| `1`–`4` | Hero / focal / scale / aerial camera presets |
| `F` | Cycle orbit / street-walk / drone-flight |
| `WASD` / `E` `C` | Walk or fly movement (hold `Shift` to sprint) |
| `T` | Cinematic auto tour |
| `I` | 3D object click inspector |
| `E` | Landmark exploration beacons (orbit mode) |
| `Q` | V1 low-poly / V2 cinematic high-poly |
| `M` | Procedural ambient audio |
| `P` | Live FPS / draw-call / compass telemetry |
| `G` | Scale grid |
| `Space` | Pause / resume micro-motion & light animation |
| `R` | Reset to the scene hero composition |
| `H` | Clean mode (hide all UI) |
| `?` | Keyboard shortcut reference |

### Local development & build
```bash
npm install
npm run dev      # Vite dev server on port 3000
npm run lint     # tsc --noEmit
npm test         # tsx --test src/scene/*.test.ts
npm run build
```
Deploy: `VITE_BASE=/3D-neon-street/ npm run build`, then push `dist/` to the `gh-pages` branch root.
