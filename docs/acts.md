# 動畫模組（acts）說明

`src/scene/acts/` 集中放置可複用的微動畫工廠。每個工廠回傳一個 `ActHandle`，由世界層的更新迴圈每幀驅動。本文件定義模組邊界、現有清單，以及新增一個 act 的慣例。

## ActHandle 合約

定義於 `acts/actHandle.ts`：

```ts
export interface ActHandle {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}
```

- `group`：放入世界場景的根群組，所有子網格掛在其下。
- `update(dt, elapsed)`：每幀呼叫，`dt` 為幀間秒數，`elapsed` 為累計時間；更新邏輯不得在每幀配置新物件。

回收時遍歷根群組，釋放該 act 擁有的非共享幾何與材質；共享材質走材質庫，不在 act 內自建複用材質。

## 共用相位工具

`acts/actPhase.ts` 提供純函式循環相位，供各 act 複用：

- `wrap01(value)`：收斂到半開區間 `[0, 1)`，處理負偏移。
- `wrap02(value)`：收斂到半開區間 `[0, 2)`，供來回（ping-pong）循環使用。

## 現有模組清單

| 檔案 | 工廠函式 | 動畫內容 |
| --- | --- | --- |
| `waterRipples.ts` | `createWaterRipple` | 水面交錯同心漣漪環，擴散後淡出 |
| `pendulumLamp.ts` | `createPendulumLamp` | 吊燈連桿與燈頭同擺的單擺運動 |
| `wavingFlag.ts` | `createWavingFlag` | 旗幟沿旗杆飄動 |
| `strayDog.ts` | `createStrayDog` | 低多邊形流浪犬沿短徑來回踱步，身體隨步伐起伏 |
| `windSpinner.ts` | `createWindSpinner` | 風車旋翼穩速輪轉，葉片材質交替 |
| `butterfly.ts` | `createButterfly` | 蝴蝶在水平面上八字飛行 |
| `hoveringInsect.ts` | `createHoveringInsect` | 昆蟲貼地小半徑盤旋 |
| `eaveTassel.ts` | `createEaveTassel` | 檐下垂穗、珠串與布墜擺動 |

輔助檔：`actHandle.ts`（合約介面）、`actPhase.ts`（相位純函式）。

## 與世界層的關係

- `miniLifeActs.ts` 是微動畫註冊器，依 `SceneId` 把 act 配接進對應世界；除 `acts/` 內的工廠外，也包含行人、船、飛鳥、無人機、氣球、貓、腳踏車、排風扇等內建 act。
- `basketballAct.ts` 為庭院籃球對決動畫，獨立於 `acts/` 目錄。
- 場景微細節與大氣接線見 `enrichScenes.ts`。

## 新增一個 act 的慣例

1. 在 `src/scene/acts/` 新增檔案，檔名以動畫物種／物件命名（如 `butterfly.ts`）。
2. 匯出 `createXxx(mats: SceneMaterialLibrary, opts: XxxOptions): ActHandle`；選項介面描述世界座標、種子、尺寸、速度與可覆寫材質。
3. 幾何盡量複用低多邊形骨架；需要材質時從 `mats` 取，僅在 act 獨有且不可複用時自建，並在回收時釋放。
4. 循環相位改用 `actPhase.ts` 的 `wrap01`／`wrap02`，不要在 act 內重寫邊界包裹邏輯。
5. 更新邏輯寫在 `update(dt, elapsed)`，每幀不得配置新陣列／向量／材質；可重用狀態於工廠建立時預先配置。
6. 在 `miniLifeActs.ts` 對應場景的配接清單中加入實例化位置與種子。
7. 純函式或邊界規則若可獨立測試，補 `*.test.ts`；測試不建構完整場景。

## 注意事項

- `hoveringInsect.ts` 與 `eaveTassel.ts` 目前已提供工廠，但尚未由 `miniLifeActs.ts` 派发到特定場景；接入時再於配接清單註冊。
- act 不直接持有渲染器或控制器參考；需要全局時間時透過 `update` 參數取得。
