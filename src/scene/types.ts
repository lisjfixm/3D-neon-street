import * as THREE from 'three';

/** 內建場景識別碼：一般街景系列（street…market）與廢棄機構系列（z30…z43）。 */
export type SceneId =
  | 'street'
  | 'rooftop'
  | 'canal'
  | 'station'
  | 'dock'
  | 'skybar'
  | 'garage'
  | 'village'
  | 'konbini'
  | 'boardwalk'
  | 'cinema'
  | 'gasstation'
  | 'courtyard'
  | 'riverside'
  | 'overpass'
  | 'library'
  | 'terminal'
  | 'market'
  | 'greenhouse'
  | 'amusement'
  | 'temple'
  | 'skyport'
  | 'aquarium'
  | 'crystal'
  | 'racetrack'
  | 'waterstage'
  | 'rainforest'
  | 'orbital'
  | 'aurora'
  | 'z30'
  | 'z32'
  | 'z35'
  | 'z38'
  | 'z40'
  | 'z43';

/** 檢視著色模式：實景、黏土、線框、烘焙光圖。 */
export type ViewMode = 'lit' | 'clay' | 'wireframe' | 'lightmap';

/** 渲染品質階層：低模或高模。 */
export type RenderQuality = 'low' | 'high';

/** 預設攝影機構圖名稱。 */
export type CameraPresetId = 'hero' | 'focal' | 'scale' | 'aerial';

/** 場景拆解分層名稱（不含比例網格層）。 */
export type SceneLayerName = 'focal' | 'surround' | 'ground' | 'props';

/** 抽象幾何霓虹招牌樣式（不使用可辨識文字）。 */
export type NeonSignStyle = 'verticalBars' | 'diamondBadge' | 'ringBlock' | 'steppedFrame';

/** 販賣機配色變體。 */
export type VendingMachineVariant = 'cyan' | 'orange' | 'magenta';

/** 各拆解分層的顯示開關。 */
export interface LayerVisibility {
  ground: boolean;
  focal: boolean;
  surround: boolean;
  props: boolean;
  scaleGrid: boolean;
}

/** 初始分層顯示狀態：除比例網格外全部開啟。 */
export const DEFAULT_LAYER_VISIBILITY: LayerVisibility = {
  ground: true,
  focal: true,
  surround: true,
  props: true,
  scaleGrid: false,
};

/** 即時燈光強度調整參數（0 以上倍率）。 */
export interface LightingSettings {
  ambientIntensity: number;
  keyLightIntensity: number;
  neonGlowIntensity: number;
  flickerIntensity: number;
  fogScale?: number;
  exposureScale?: number;
  rainIntensity?: number;
}

/** 預設燈光：環境／主光／霓虹皆滿倍率，閃爍強度 0.3，霧氣與曝光 1.0，微雨 0.2。 */
export const DEFAULT_LIGHTING_SETTINGS: LightingSettings = {
  ambientIntensity: 1,
  keyLightIntensity: 1,
  neonGlowIntensity: 1,
  flickerIntensity: 0.3,
  fogScale: 1,
  exposureScale: 1,
  rainIntensity: 0.2,
};

/** 3D 物件檢視器解析出的網格與 PBR 資訊。 */
export interface InspectedObjectInfo {
  name: string;
  layer: SceneLayerName | 'detail';
  triangles: number;
  vertices: number;
  dimensions: [number, number, number];
  materialType: string;
  roughness: number | null;
  metalness: number | null;
  isEmissive: boolean;
  center: [number, number, number];
  radius: number;
}

/** 即時渲染效能與相機遙測快照。 */
export interface TelemetrySnapshot {
  fps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  cameraPos: [number, number, number];
  fov: number;
  yawDeg?: number;
  altitude?: number;
}

/** 攝影機位置、注視點、歐拉角與視場角。 */
export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  rotation: [number, number, number];
  fov: number;
}

/** 已儲存的攝影機視圖，附名稱、所屬場景與建立時間。 */
export interface SavedCameraView extends CameraPose {
  id: string;
  name: string;
  sceneId: SceneId;
  createdAt: number;
}

/** 一組預設攝影機構圖。 */
export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  description: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

/** 單一場景的中繼資料：標籤、強調色、比例摘要、分層名稱與攝影機預設。 */
export interface SceneMetadataConfig {
  id: SceneId;
  shortLabel: string;
  title: string;
  accentHex: string;
  accentTextHex: string;
  scaleSummary: string[];
  layerLabels: {
    focal: string;
    surround: string;
    ground: string;
    props: string;
    scaleGrid: string;
  };
  presets: Record<CameraPresetId, CameraPreset>;
}

/** 場景控制器對外暴露的命令介面（場景切換、檢視、燈光、分層、攝影機與截圖）。 */
export interface SceneController {
  setActiveScene: (sceneId: SceneId, initialPose?: CameraPose) => void;
  setViewMode: (mode: ViewMode) => void;
  setRenderQuality: (quality: RenderQuality) => void;
  setLayerVisibility: (layers: LayerVisibility) => void;
  setLightingSettings: (settings: LightingSettings) => void;
  setSceneCustomization: (
    sceneId: 'street' | 'konbini' | 'courtyard',
    customization: {
      heroSignStyle: 'cyber_wings' | 'prism_frame' | 'retro_vertical';
      accentPalette: 'magenta_cyan' | 'amber_gold' | 'ice_violet' | 'emerald_cyber';
      streetKit: 'ramen_cart' | 'vending_bike' | 'lounge_planter';
      atmosphereAddon: 'motes_mist' | 'rain_leaves' | 'steam_pennants';
    },
  ) => void;
  setCameraPreset: (presetId: CameraPresetId) => void;
  setCameraPose: (pose: CameraPose, instant?: boolean) => void;
  getCameraPose: () => CameraPose;
  setAnimationPlaying: (playing: boolean) => void;
  resetCamera: () => void;
  captureScreenshot: () => string | null;
  setCameraNavMode: (mode: 'orbit' | 'walk' | 'fly') => void;
  setAutoTour: (active: boolean) => void;
  setTourSpeed: (speed: 0.5 | 1 | 2) => void;
  setInspectMode: (active: boolean) => void;
  clearInspection: () => void;
  focusOnPoint: (point: [number, number, number], distance?: number) => void;
  setExplorationOverlay: (active: boolean, discoveredIds: readonly string[]) => void;
  setCameraFov: (fov: number) => void;
  getTelemetry: () => TelemetrySnapshot;
  dispose: () => void;
}

type ExpansionSceneId = Extract<SceneId, 'greenhouse' | 'amusement' | 'temple' | 'skyport' | 'aquarium' | 'crystal' | 'racetrack' | 'waterstage' | 'rainforest' | 'orbital'>;

const EXPANSION_SCENE_CONFIGS = ([
  ['greenhouse', '19 · 雲頂植物園', '雲頂植物園與生態穹頂', '#4ade80', '生態穹頂', '立體種植與科研棧道'],
  ['amusement', '20 · 幻光遊樂園', '幻光摩天輪與深夜遊樂園', '#fb7185', '摩天輪與旋轉木馬', '遊戲攤位與巡遊燈車'],
  ['temple', '21 · 山城神社', '山城神社與千燈參道', '#fbbf24', '鳥居與本殿', '石階參道與祈願繪馬'],
  ['skyport', '22 · 磁浮航空港', '磁浮航空港與垂直起降場', '#38bdf8', '空港航站與航班塔', '磁浮穿梭機與登機橋'],
  ['aquarium', '23 · 深海穹頂館', '深海穹頂館與海底隧道', '#22d3ee', '鯨鯊穹頂與海底隧道', '珊瑚研究池與觀景廊'],
  ['crystal', '24 · 晶礦能源谷', '晶礦能源谷與採掘基地', '#a78bfa', '晶簇反應爐', '採掘吊架與輸送管線'],
  ['racetrack', '25 · 懸浮賽車場', '懸浮賽車場與霓虹維修區', '#f43f5e', '立體賽道與起跑門', '維修倉與觀眾看台'],
  ['waterstage', '26 · 水上劇場', '水上劇場與浮動水幕舞台', '#f472b6', '水幕舞台與觀景座席', '浮橋燈船與後台碼頭'],
  ['rainforest', '27 · 雨林木棧城', '雨林木棧城與樹冠居所', '#34d399', '樹冠高塔與空中廊橋', '雨林居所與生態燈徑'],
  ['orbital', '28 · 軌道電梯站', '軌道電梯站與天際發射環', '#818cf8', '軌道纜塔與發射環', '地面站與貨運月台'],
] as const).reduce((configs, [id, shortLabel, title, accentHex, focal, props], index) => {
  configs[id] = {
    id,
    shortLabel,
    title: `${title} · 豐富互動 3D 場景`,
    accentHex,
    accentTextHex: '#081020',
    scaleSummary: ['前中後景完整', '專屬動態系統', '高密度主題道具', '雙品質建模'],
    layerLabels: { focal, surround: '遠景建築與地貌', ground: '地坪道路與水面', props, scaleGrid: '比例網格' },
    presets: {
      hero: { id: 'hero', label: '主構圖', description: '完整主地標、前景引導線與多層次城市背景', position: [-15, 11.5, 23], target: [0, 3.1, -4], fov: 50 },
      focal: { id: 'focal', label: '地標特寫', description: `${focal}的結構、材質與霓虹細節`, position: [-7.5, 6.2, 11], target: [0, 3.4, -4], fov: 46 },
      scale: { id: 'scale', label: '比例透視', description: '人視高度觀看主題道具、動線與空間尺度', position: [-2, 2.2, 15], target: [0, 2.6, -5], fov: 52 },
      aerial: { id: 'aerial', label: '高空塊體', description: '俯瞰功能分區、道路系統、主地標與外圍環境', position: [-24, 28, 27], target: [0, 1.5, -7], fov: 47 },
    },
  };
  return configs;
}, {} as Record<ExpansionSceneId, SceneMetadataConfig>);

export const SCENE_CONFIGS: Record<SceneId, SceneMetadataConfig> = {
  street: {
    id: 'street',
    shortLabel: '01 · 霓虹街景',
    title: '低多邊形霓虹街景 · 建模拆解參考',
    accentHex: '#ff2a9d',
    accentTextHex: '#ffffff',
    scaleSummary: ['層高 3.6m', '行人 1.24m', '車長 4.3m', '配色 60/30/10'],
    layerLabels: {
      focal: '地標商店',
      surround: '周邊建築',
      ground: '道路倒影',
      props: '街道比例',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '二樓高度 · 26° 俯視 · 3/4 街景透視',
        position: [-2.4, 8.6, 15.8],
        target: [2.4, 1.3, -2.2],
        fov: 48,
      },
      focal: {
        id: 'focal',
        label: '地標特寫',
        description: '兩層地標商店、洋紅霓虹框與小吃攤',
        position: [-2.6, 5.2, 5.6],
        target: [7.4, 3.2, -4.6],
        fov: 44,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '街道視角 · 行人 1/3 層高與車輛一店面寬',
        position: [-6.8, 2.4, 10.6],
        target: [4.2, 2.2, -5.0],
        fov: 50,
      },
      aerial: {
        id: 'aerial',
        label: '高空塊體',
        description: '45° 俯瞰道路曲線、體塊分佈與高低層次',
        position: [-14.0, 23.0, 19.0],
        target: [2.2, 1.5, -8.0],
        fov: 45,
      },
    },
  },
  rooftop: {
    id: 'rooftop',
    shortLabel: '02 · 天台涼亭',
    title: '低多邊形天台涼亭與水塔 · 建模拆解參考',
    accentHex: '#e6a82e',
    accentTextHex: '#0c1026',
    scaleSummary: ['層高 3.6m', '植栽及膝 0.48m', '人高 1.24m', '配色 65/20/15'],
    layerLabels: {
      focal: '涼亭與水塔',
      surround: '遠景燈海',
      ground: '地坪與磚牆',
      props: '物件與比例',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '略高於天台面 · 17° 俯視 · 磚牆與植栽框景',
        position: [-6.4, 5.2, 10.2],
        target: [1.2, 0.9, -1.6],
        fov: 49,
      },
      focal: {
        id: 'focal',
        label: '涼亭水塔',
        description: '中右六角涼亭暖串燈與底座上照圓柱水塔',
        position: [-4.8, 3.3, 4.8],
        target: [1.8, 2.2, -2.4],
        fov: 44,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '天台人視 · 及膝植栽、及腰椅高與欄邊背影',
        position: [-7.2, 1.9, 3.8],
        target: [2.2, 1.4, -3.5],
        fov: 48,
      },
      aerial: {
        id: 'aerial',
        label: '高空塊體',
        description: '45° 俯瞰天台裂縫地坪、物件分佈與空中連廊',
        position: [-14.5, 19.0, 16.5],
        target: [0.5, 0.5, -3.2],
        fov: 45,
      },
    },
  },
  canal: {
    id: 'canal',
    shortLabel: '03 · 運河駁船',
    title: '低多邊形運河駁船與倉庫 · 建模拆解參考',
    accentHex: '#18d4e8',
    accentTextHex: '#081020',
    scaleSummary: ['層高 3.6m', '船寬約兩店面', '護欄 1.02m', '配色 65/20/15'],
    layerLabels: {
      focal: '駁船與倉庫',
      surround: '運河與遠橋',
      ground: '河堤與水倒影',
      props: '岸邊與比例',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '略高於石堤 · 23° 沿河俯視 · 護欄繫船柱框景',
        position: [10.2, 8.6, 12.4],
        target: [2.2, 0.9, -3.2],
        fov: 49,
      },
      focal: {
        id: 'focal',
        label: '駁船倉庫',
        description: '中左低矮駁船暖黃船頭燈與單層斜頂倉庫',
        position: [6.8, 4.8, 6.2],
        target: [1.8, 2.0, -3.6],
        fov: 45,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '碼頭視角 · 胸高石欄、木棧道跳板與人物剪影',
        position: [7.6, 3.2, 8.4],
        target: [2.2, 1.9, -5.0],
        fov: 48,
      },
      aerial: {
        id: 'aerial',
        label: '高空塊體',
        description: '45° 俯瞰彎曲運河引導線、兩岸體塊與遠橋',
        position: [19.0, 23.0, 17.5],
        target: [0.0, 0.5, -9.0],
        fov: 45,
      },
    },
  },
  station: {
    id: 'station',
    shortLabel: '04 · 夜間月台',
    title: '低多邊形夜間月台與列車 · 建模拆解參考',
    accentHex: '#d946ef',
    accentTextHex: '#ffffff',
    scaleSummary: ['車寬兩店面', '車門 2.2m', '長椅及腰', '配色 60/20/20'],
    layerLabels: {
      focal: '列車與雨棚',
      surround: '鐵軌與遠景',
      ground: '月台與積水',
      props: '長椅與旅客',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '略高於月台面 · 17° 沿軌俯視 · 長椅框景與列車主體',
        position: [6.8, 5.4, 15.6],
        target: [-1.0, 1.8, -4.2],
        fov: 49,
      },
      focal: {
        id: 'focal',
        label: '列車售票',
        description: '低矮塊狀列車、暖黃車窗、霓虹雨棚柱與售票亭',
        position: [4.6, 3.6, 6.4],
        target: [-1.4, 2.2, -3.5],
        fov: 45,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '月台視角 · 黃線、及腰長椅、高過頭車門與行李旅客',
        position: [4.9, 2.55, 11.2],
        target: [0.2, 1.9, -4.5],
        fov: 48,
      },
      aerial: {
        id: 'aerial',
        label: '高空塊體',
        description: '45° 俯瞰軌道延伸透視、月台結構與雨棚塊體',
        position: [17.5, 19.5, 18.0],
        target: [-0.5, 1.2, -7.5],
        fov: 45,
      },
    },
  },
  dock: {
    id: 'dock',
    shortLabel: '05 · 工業碼頭',
    title: '低多邊形工業碼頭倉庫與駁船 · 建模拆解參考',
    accentHex: '#f97316',
    accentTextHex: '#0c1026',
    scaleSummary: ['吊機兩層高', '護欄及胸', '船寬兩店面', '配色 60/20/20'],
    layerLabels: {
      focal: '倉庫與駁船',
      surround: '河道與遠橋',
      ground: '石堤與水倒影',
      props: '貨物與人員',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '略高於石堤 · 17° 沿河俯視 · 護欄貨物框景與成排倉庫',
        position: [9.8, 6.9, 15.2],
        target: [1.6, 1.9, -5.2],
        fov: 49,
      },
      focal: {
        id: 'focal',
        label: '倉庫吊機',
        description: '紅棕與暗灰倉庫立面、吊機霓虹色塊與停靠駁船',
        position: [5.4, 4.6, 5.8],
        target: [2.6, 2.5, -5.8],
        fov: 46,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '碼頭視角 · 胸高護欄、高過頭倉庫門與工人比例',
        position: [7.8, 3.1, 10.6],
        target: [3.2, 2.2, -5.5],
        fov: 48,
      },
      aerial: {
        id: 'aerial',
        label: '高空塊體',
        description: '45° 俯瞰彎曲河道引導線、倉庫列與遠處過河橋',
        position: [20.0, 22.0, 18.5],
        target: [0.8, 1.0, -9.0],
        fov: 45,
      },
    },
  },
  skybar: {
    id: 'skybar',
    shortLabel: '06 · 高空酒吧',
    title: '低多邊形天台高空酒吧 · 建模拆解參考',
    accentHex: '#38bdf8',
    accentTextHex: '#081020',
    scaleSummary: ['吧台及胸', '高腳凳及腰', '雨棚高過頭', '配色 60/20/20'],
    layerLabels: {
      focal: '吧台與雨棚',
      surround: '城市燈海',
      ground: '地坪與欄杆',
      props: '桌椅與人物',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '略高於天台 · 17° 俯視 · 前景高腳桌植栽與高空燈海',
        position: [-6.8, 5.1, 10.6],
        target: [1.2, 1.2, -2.0],
        fov: 49,
      },
      focal: {
        id: 'focal',
        label: '吧台酒架',
        description: '半開放長吧台、彩色酒瓶架、霓虹雨棚與吊燈',
        position: [-4.2, 2.9, 4.4],
        target: [2.4, 1.8, -1.6],
        fov: 45,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '天台視角 · 及腰高腳凳、及胸吧台與靠吧台人物',
        position: [-6.6, 1.9, 3.6],
        target: [2.2, 1.4, -2.2],
        fov: 48,
      },
      aerial: {
        id: 'aerial',
        label: '高空塊體',
        description: '45° 俯瞰酒吧區動線、串燈欄杆與下方遠景高樓',
        position: [-14.0, 18.5, 16.5],
        target: [0.8, 0.5, -3.2],
        fov: 45,
      },
    },
  },
  garage: {
    id: 'garage',
    shortLabel: '07 · 地下車庫',
    title: '低多邊形地下停車場夜間 · 建模拆解參考',
    accentHex: '#2dd4bf',
    accentTextHex: '#081020',
    scaleSummary: ['柱距兩車寬', '車寬約兩格', '護欄及腰 0.96m', '配色 65/20/15'],
    layerLabels: {
      focal: '柱列與斜坡',
      surround: '深處車庫網格',
      ground: '地坪與積水',
      props: '車輛與安全件',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '車道上方 15° 側俯視 · 柱列與燈管透視引導',
        position: [3.4, 3.05, 14.2],
        target: [-0.8, 1.35, -11.5],
        fov: 50,
      },
      focal: {
        id: 'focal',
        label: '柱列斜坡',
        description: '中景轉彎車道、出口斜坡護欄、電梯間與指示色塊',
        position: [-4.2, 2.7, 4.2],
        target: [5.5, 1.5, -12.5],
        fov: 48,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '車道人視 · 車輛寬度、限位塊、柱間距與角落油桶',
        position: [4.8, 1.85, 9.8],
        target: [-3.4, 1.25, -4.5],
        fov: 50,
      },
      aerial: {
        id: 'aerial',
        label: '室頂廣角',
        description: '天花板下方高角廣視 · 車位格線、風管與柱網佈局',
        position: [-10.5, 3.45, 15.6],
        target: [1.2, 0.85, -10.0],
        fov: 54,
      },
    },
  },
  village: {
    id: 'village',
    shortLabel: '08 · 湖畔山村',
    title: '低多邊形夜間湖畔山村 · 建模拆解參考',
    accentHex: '#f59e0b',
    accentTextHex: '#0c1026',
    scaleSummary: ['人高 1/3 層', '門框高過頭', '台階低於膝', '配色 60/25/15'],
    layerLabels: {
      focal: '山坡民居群',
      surround: '對岸山巒薄霧',
      ground: '石堤與湖倒影',
      props: '小船與雜物',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '略高於岸面 20° 俯視 · 錯落坡屋、燈串與湖面倒影',
        position: [-11.5, 9.2, 13.8],
        target: [7.8, 2.8, -6.4],
        fov: 50,
      },
      focal: {
        id: 'focal',
        label: '坡道聚落',
        description: '石階串燈、水井、雜貨棚與分層斜頂暖窗小屋',
        position: [-2.8, 6.2, 6.4],
        target: [10.4, 3.6, -5.8],
        fov: 46,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '木棧道視角 · 門框高過頭、膝下石階與岸邊小船',
        position: [-4.6, 3.1, 8.8],
        target: [6.8, 2.5, -4.2],
        fov: 48,
      },
      aerial: {
        id: 'aerial',
        label: '高空塊體',
        description: '45° 俯瞰彎曲湖岸、梯田聚落體塊與對岸遠山',
        position: [-22.0, 24.5, 22.0],
        target: [4.5, 1.2, -9.5],
        fov: 46,
      },
    },
  },
  konbini: {
    id: 'konbini',
    shortLabel: '09 · 雨夜超商',
    title: '低多邊形雨夜轉角超商 · 建模拆解參考',
    accentHex: '#22d3ee',
    accentTextHex: '#081020',
    scaleSummary: ['人高 1/3 層', '門框高過頭', '窗格等距', '配色 60/20/20'],
    layerLabels: {
      focal: '超商與內裝',
      surround: '雨霧遠街高樓',
      ground: '濕街與積水',
      props: '站牌雨絲人物',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '人行道上方 15° 轉角三四側面 · 冷白店面與霓虹倒影',
        position: [-9.2, 4.4, 10.6],
        target: [3.6, 1.9, -3.4],
        fov: 49,
      },
      focal: {
        id: 'focal',
        label: '櫥窗貨架',
        description: '淡藍玻璃門、室內貨架飲品櫃、雨棚立柱與菜單塊',
        position: [-3.4, 2.8, 5.8],
        target: [4.2, 1.85, -3.2],
        fov: 45,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '街邊視角 · 公車站長椅、傘架、行人與高過頭門框',
        position: [-8.4, 2.0, 6.2],
        target: [3.8, 1.7, -2.8],
        fov: 48,
      },
      aerial: {
        id: 'aerial',
        label: '高空塊體',
        description: '45° 俯瞰轉角建築錨點、斑馬線、積水區與彎曲雨街',
        position: [-18.0, 20.5, 18.0],
        target: [2.4, 1.2, -6.5],
        fov: 45,
      },
    },
  },
  boardwalk: {
    id: 'boardwalk',
    shortLabel: '10 · 海濱棧道',
    title: '低多邊形夜間海濱木棧道 · 建模拆解參考',
    accentHex: '#fbbf24',
    accentTextHex: '#0c1026',
    scaleSummary: ['護欄及胸 1.02m', '燈柱約兩層', '人高 1/3 層', '配色 65/20/15'],
    layerLabels: {
      focal: '燈柱與燈塔',
      surround: '海平面與對岸',
      ground: '棧道與海倒影',
      props: '長椅小艇人物',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '棧道上方 12° 三四側視 · 雙側燈串延伸至遠端燈塔',
        position: [-5.6, 5.1, 13.8],
        target: [0.4, 3.2, -22.0],
        fov: 50,
      },
      focal: {
        id: 'focal',
        label: '燈塔與亭',
        description: '遠端燈塔旋轉頂燈、中景小賣亭與海上波紋倒影',
        position: [-4.8, 5.4, -10.5],
        target: [0.6, 4.4, -38.5],
        fov: 46,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '棧道人視 · 胸高護欄、兩層燈柱、花槽與繫泊小艇',
        position: [-2.1, 3.55, 8.8],
        target: [0.2, 3.1, -18.0],
        fov: 49,
      },
      aerial: {
        id: 'aerial',
        label: '高空塊體',
        description: '45° 俯瞰海面長條月光倒影、木棧道走向與燈塔碼頭',
        position: [-18.5, 22.0, 14.0],
        target: [0.0, 1.5, -20.0],
        fov: 46,
      },
    },
  },
  cinema: {
    id: 'cinema',
    shortLabel: '11 · 復古劇院',
    title: '低多邊形夜間復古劇院立面 · 建模拆解參考',
    accentHex: '#f43f5e',
    accentTextHex: '#ffffff',
    scaleSummary: ['門框高過頭 2.65m', '台階低於膝', '人高 1/3 層', '配色 60/20/20'],
    layerLabels: {
      focal: '劇院立面雨棚',
      surround: '彎曲遠街樓群',
      ground: '廣場階梯積水',
      props: '海報架與觀眾',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '廣場上方 15° 正側三四視角 · 劇院雨棚霓虹與燈泡排',
        position: [-8.6, 5.2, 12.6],
        target: [0.8, 3.1, -4.2],
        fov: 49,
      },
      focal: {
        id: 'focal',
        label: '售票雨棚',
        description: '暖黃入口大廳、售票窗、排隊護欄、爆米花攤與招牌塊',
        position: [4.8, 3.8, 5.6],
        target: [-0.2, 3.2, -4.4],
        fov: 45,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '廣場人視 · 膝下入口台階、長樓梯欄杆與高過頭劇院門',
        position: [-6.4, 2.0, 8.8],
        target: [1.0, 2.3, -4.0],
        fov: 48,
      },
      aerial: {
        id: 'aerial',
        label: '高空塊體',
        description: '45° 俯瞰復古劇院階梯狀立面、廣場動線與彎曲街道',
        position: [-17.5, 21.0, 19.5],
        target: [0.4, 1.8, -6.0],
        fov: 46,
      },
    },
  },
  gasstation: {
    id: 'gasstation',
    shortLabel: '12 · 郊區油站',
    title: '低多邊形郊區夜間加油站 · 建模拆解參考',
    accentHex: '#3b82f6',
    accentTextHex: '#ffffff',
    scaleSummary: ['柱距約一車寬', '車寬兩油機位', '人高 1/3 層', '配色 60/25/15'],
    layerLabels: {
      focal: '頂棚油機超商',
      surround: '田野護欄林影',
      ground: '公路與站前地坪',
      props: '停靠車輛與路障',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '公路上方 15° 三四側視 · 公路與頂棚車道透視引導',
        position: [-14.2, 5.4, 13.6],
        target: [2.2, 2.0, -3.0],
        fov: 49,
      },
      focal: {
        id: 'focal',
        label: '頂棚油機',
        description: '暖白棚下照明、油機島、停靠車輛、價格燈箱與便利店棚',
        position: [-6.8, 3.4, 6.2],
        target: [1.4, 1.9, -3.4],
        fov: 46,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '路緣視角 · 一車柱距、兩油機位車寬與加油人物比例',
        position: [-9.8, 1.95, 7.6],
        target: [1.6, 1.7, -3.6],
        fov: 48,
      },
      aerial: {
        id: 'aerial',
        label: '高空塊體',
        description: '45° 俯瞰延伸至遠霧的夜間公路、油站佈局與鄉野田地',
        position: [-23.0, 22.0, 21.0],
        target: [1.0, 1.0, -3.0],
        fov: 46,
      },
    },
  },
  courtyard: {
    id: 'courtyard',
    shortLabel: '13 · 霓虹校園',
    title: '低多邊形夜間霓虹校園中庭 · 建模拆解參考',
    accentHex: '#ec4899',
    accentTextHex: '#ffffff',
    scaleSummary: ['人高 1/3 層', '門框 2.45m', '層高 3.6m', '配色 60/20/20'],
    layerLabels: {
      focal: '教學樓與球場',
      surround: '遠景建築剪影',
      ground: '步道與球場線',
      props: '公告欄與樹叢',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '中庭上方 15° 三四側視 · 步道引導視線至教學樓與球場',
        position: [-8.8, 5.4, 15.2],
        target: [1.2, 1.9, -6.2],
        fov: 49,
      },
      focal: {
        id: 'focal',
        label: '教學樓球場',
        description: '三層教學樓暖窗走廊、霓虹欄杆與中景籃球框',
        position: [-4.6, 4.2, 4.4],
        target: [2.8, 2.8, -10.5],
        fov: 46,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '步道視角 · 1/3 層高人物、高過頭門框與前景公告欄',
        position: [-5.8, 2.1, 11.4],
        target: [-1.5, 2.0, -8.0],
        fov: 48,
      },
      aerial: {
        id: 'aerial',
        label: '高空塊體',
        description: '45° 俯瞰合圍式教學樓塊體、中庭步道與籃球場分區',
        position: [-19.0, 22.5, 20.0],
        target: [0.5, 1.5, -7.5],
        fov: 46,
      },
    },
  },
  riverside: {
    id: 'riverside',
    shortLabel: '14 · 河畔公園',
    title: '低多邊形夜間霓虹河畔公園 · 建模拆解參考',
    accentHex: '#06b6d4',
    accentTextHex: '#081020',
    scaleSummary: ['護欄及胸 1.04m', '人高 1/3 層', '河岸倒影', '配色 60/20/20'],
    layerLabels: {
      focal: '護欄與木棧道',
      surround: '對岸暗紫林影',
      ground: '步道水塘河面',
      props: '花壇長椅小艇',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '步道上方 15° 沿河側俯視 · 彎曲石路、霓虹護欄與河面倒影',
        position: [-6.4, 5.2, 14.4],
        target: [2.8, 1.5, -6.8],
        fov: 49,
      },
      focal: {
        id: 'focal',
        label: '棧道與池塘',
        description: '中景河岸木棧道、繫泊小艇與園內水塘燈光倒影',
        position: [-5.2, 4.4, 3.6],
        target: [2.4, 1.4, -5.2],
        fov: 46,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '步道人視 · 及胸霓虹護欄、花壇、垃圾桶與散步人物',
        position: [-2.8, 2.85, 11.2],
        target: [1.2, 2.0, -8.5],
        fov: 48,
      },
      aerial: {
        id: 'aerial',
        label: '高空塊體',
        description: '45° 俯瞰彎曲河岸步道、小池塘與對岸深紫樹林剪影',
        position: [-18.5, 22.0, 18.0],
        target: [2.0, 1.2, -9.0],
        fov: 46,
      },
    },
  },
  overpass: {
    id: 'overpass',
    shortLabel: '15 · 霓虹天橋',
    title: '低多邊形夜間霓虹人行天橋 · 建模拆解參考',
    accentHex: '#a855f7',
    accentTextHex: '#ffffff',
    scaleSummary: ['橋面高 4.6m', '護欄及胸 1.06m', '人高 1/3 層', '配色 60/20/20'],
    layerLabels: {
      focal: '橋面階梯雨棚',
      surround: '遠景高樓街影',
      ground: '橋下馬路倒影',
      props: '車流路燈告示',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '橋面上方 20° 三四俯視 · 階梯與橋下街道形成雙重透視引導',
        position: [-11.4, 9.6, 12.6],
        target: [1.6, 3.2, -5.2],
        fov: 50,
      },
      focal: {
        id: 'focal',
        label: '橋面雨棚',
        description: '天橋木板橋面、霓虹邊條護欄、中央雨棚與雙側樓梯',
        position: [-9.2, 7.1, 4.6],
        target: [1.8, 5.2, -1.2],
        fov: 46,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '橋面人視 · 及胸護欄、前景告示牌與橋面通行人物',
        position: [-10.4, 6.2, 1.6],
        target: [4.5, 5.4, -0.4],
        fov: 49,
      },
      aerial: {
        id: 'aerial',
        label: '高空塊體',
        description: '45° 俯瞰跨越車道的天橋主體、雙向車流與城市街廓',
        position: [-18.5, 23.0, 21.0],
        target: [0.5, 2.5, -6.5],
        fov: 46,
      },
    },
  },
  library: {
    id: 'library',
    shortLabel: '16 · 夜間圖館',
    title: '低多邊形夜間霓虹圖書館閱覽室 · 建模拆解參考',
    accentHex: '#eab308',
    accentTextHex: '#0c1026',
    scaleSummary: ['書架約兩層高', '桌椅及腰 0.78m', '人高 1.24m', '配色 60/25/15'],
    layerLabels: {
      focal: '高書架與閱覽桌',
      surround: '牆面高窗遠門',
      ground: '地坪走道倒影',
      props: '書車踩凳讀者',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '桌面上方 10° 沿走道三四視角 · 兩層書架與暖黃吊燈引導縱深',
        position: [-1.8, 2.35, 12.2],
        target: [0.3, 1.55, -10.5],
        fov: 49,
      },
      focal: {
        id: 'focal',
        label: '書架與長桌',
        description: '木質閱覽長桌、書本色塊、暖黃檯燈與霓虹細邊高書架',
        position: [3.2, 2.2, 6.6],
        target: [-2.8, 1.7, -3.5],
        fov: 46,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '走道人視 · 及腰桌椅、金屬踩凳、落地書架與兩層書櫃比例',
        position: [1.4, 1.65, 9.6],
        target: [-1.8, 1.5, -5.5],
        fov: 48,
      },
      aerial: {
        id: 'aerial',
        label: '室頂廣角',
        description: '天花板下方高角廣視 · 平行書架陣列、長桌排布與遠端門光',
        position: [-4.6, 6.2, 13.5],
        target: [0.2, 1.2, -12.0],
        fov: 54,
      },
    },
  },
  terminal: {
    id: 'terminal',
    shortLabel: '17 · 巴士總站',
    title: '低多邊形夜間霓虹巴士總站 · 建模拆解參考',
    accentHex: '#14b8a6',
    accentTextHex: '#081020',
    scaleSummary: ['車長約三格位', '人高 1/3 層', '站台高 0.28m', '配色 60/20/20'],
    layerLabels: {
      focal: '巴士雨棚候車亭',
      surround: '遠景車道樓影',
      ground: '站台車位倒影',
      props: '長椅行李與旅客',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '站台上方 15° 三四側視 · 站台邊線與巴士列構成清晰透視',
        position: [-7.2, 4.9, 15.8],
        target: [1.4, 1.8, -7.5],
        fov: 49,
      },
      focal: {
        id: 'focal',
        label: '巴士與雨棚',
        description: '暖窗低模巴士、候車亭、發車資訊燈箱與霓虹邊條雨棚',
        position: [-4.6, 3.6, 7.6],
        target: [1.8, 2.0, -7.5],
        fov: 46,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '站台視角 · 長椅、行李箱、旅客與三車位長巴士比例',
        position: [-4.2, 2.1, 11.4],
        target: [0.2, 1.7, -7.0],
        fov: 48,
      },
      aerial: {
        id: 'aerial',
        label: '高空塊體',
        description: '45° 俯瞰巴士停靠泊位、候車雨棚與向外延伸的夜間車道',
        position: [-17.5, 22.0, 20.5],
        target: [2.0, 1.2, -9.0],
        fov: 46,
      },
    },
  },
  market: {
    id: 'market',
    shortLabel: '18 · 跳蚤廣場',
    title: '低多邊形夜間霓虹跳蚤市集廣場 · 建模拆解參考',
    accentHex: '#f472b6',
    accentTextHex: '#0c1026',
    scaleSummary: ['攤桌及腰 0.86m', '人高 1/3 層', '燈串步道', '配色 60/20/20'],
    layerLabels: {
      focal: '攤位遮陽傘燈串',
      surround: '遠景廣場建築',
      ground: '廣場鋪面與倒影',
      props: '木箱布墊與遊客',
      scaleGrid: '比例網格',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主構圖',
        description: '廣場上方 15° 三四側視 · 成排市集攤位與燈串引導視線縱深',
        position: [-6.8, 4.8, 15.6],
        target: [0.4, 1.5, -7.0],
        fov: 49,
      },
      focal: {
        id: 'focal',
        label: '攤位陳列',
        description: '暖黃燈串、多邊形遮陽傘、霓虹邊條與攤桌簡化商品色塊',
        position: [-3.4, 3.2, 7.4],
        target: [1.6, 1.5, -5.2],
        fov: 46,
      },
      scale: {
        id: 'scale',
        label: '比例透視',
        description: '市集走道視角 · 及腰攤桌、前景木箱長椅與漫步人潮',
        position: [-1.4, 1.9, 11.4],
        target: [0.4, 1.5, -8.0],
        fov: 48,
      },
      aerial: {
        id: 'aerial',
        label: '高空塊體',
        description: '45° 俯瞰開放廣場雙排攤位陣列、外圍攤傘與遠處低樓剪影',
        position: [-18.0, 22.0, 20.0],
        target: [0.0, 1.2, -7.5],
        fov: 46,
      },
    },
  },
  ...EXPANSION_SCENE_CONFIGS,
  aurora: {
    id: 'aurora',
    shortLabel: '29 · 極光冰原站',
    title: '極光冰原站與觀測穹頂 · 豐富互動 3D 場景',
    accentHex: '#2dd4bf',
    accentTextHex: '#081020',
    scaleSummary: ['前中後景完整', '極光光幕波動', '纜車與雪橇動態', '雙品質建模'],
    layerLabels: { focal: '觀測穹頂與纜車線', surround: '冰稜山脊與研究艙', ground: '雪原跑道與結冰湖', props: '補給設備與極光研究', scaleGrid: '比例網格' },
    presets: {
      hero: { id: 'hero', label: '主構圖', description: '穹頂、纜車線與三道極光光幕的完整夜雪構圖', position: [-15, 11.5, 23], target: [0, 5.5, -6], fov: 55 },
      focal: { id: 'focal', label: '地標特寫', description: '玻璃穹頂肋環、暖光核心與冰晶簇細節', position: [-7.5, 6.2, 11], target: [0, 3.4, -6], fov: 46 },
      scale: { id: 'scale', label: '比例透視', description: '人視高度觀看雪橇、補給箱與結冰湖尺度', position: [-2, 2.2, 15], target: [0, 2.6, -5], fov: 52 },
      aerial: { id: 'aerial', label: '高空塊體', description: '俯瞰穹頂、跑道、湖區與外環冰稜分區', position: [-24, 28, 27], target: [0, 1.5, -7], fov: 47 },
    },
  },
  z30: {
    id: 'z30',
    shortLabel: 'Z30 · 警衛崗',
    title: 'Z30 警衛值班崗 · 廢棄機構低多邊形場景',
    accentHex: '#8d9b8f',
    accentTextHex: '#0d100f',
    scaleSummary: ['3.5×3.0m', '層高 2.7m', '眼高 1.7m', '4200K 冷白管燈'],
    layerLabels: {
      focal: '監控螢幕與鑰匙櫃',
      surround: '混凝土牆面與鐵門',
      ground: '磨損地膠與低霧',
      props: '值班檯物件與塵埃',
      scaleGrid: '比例參考線',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主視角',
        description: '眼高 1.7m · 70° 人眼透視，直視北牆雪花監視器組、鋼製值班檯與東牆鑰匙櫃',
        position: [-1.12, 1.7, 1.18],
        target: [0.22, 1.12, -1.05],
        fov: 44,
      },
      focal: {
        id: 'focal',
        label: '值班檯特寫',
        description: '近觀北牆雪花監視器螢幕、翻開的登記簿、桌上無線電與舊鐵杯',
        position: [0.55, 1.38, 0.32],
        target: [-0.12, 1.08, -1.12],
        fov: 44,
      },
      scale: {
        id: 'scale',
        label: '西牆與折疊椅',
        description: '檢視西牆防踢漆帶、模糊值班表框架、折疊鐵椅與地膠磨痕',
        position: [1.15, 1.7, 1.08],
        target: [-0.75, 1.15, -0.45],
        fov: 44,
      },
      aerial: {
        id: 'aerial',
        label: '剖面俯視',
        description: '45° 建築剖面俯瞰 3.5×3.0m 警衛崗動線、半開鐵門與燈束範圍',
        position: [-3.9, 4.1, 3.8],
        target: [0.0, 0.9, -0.15],
        fov: 45,
      },
    },
  },
  z32: {
    id: 'z32',
    shortLabel: 'Z32 · 盥洗室',
    title: 'Z32 公用盥洗浴室 · 廢棄機構低多邊形場景',
    accentHex: '#849690',
    accentTextHex: '#0d1110',
    scaleSummary: ['6.0×3.5m', '層高 2.7m', '眼高 1.7m', '4000K 閃爍燈管'],
    layerLabels: {
      focal: '淋浴隔間與洗手檯',
      surround: '泛黃磁磚與通風柵',
      ground: '積水地磚與排水槽',
      props: '水桶拖把與滴水',
      scaleGrid: '比例參考線',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主視角',
        description: '眼高 1.7m · 由入口望向北側排水槽，左側霧面長鏡與洗手檯、右側拉開的淋浴簾',
        position: [-0.36, 1.7, 2.48],
        target: [0.12, 1.12, -1.85],
        fov: 44,
      },
      focal: {
        id: 'focal',
        label: '洗手檯特寫',
        description: '近觀缺角陶瓷盆、滴水龍頭、鏽漬垂痕與潮濕霧面長鏡',
        position: [0.42, 1.48, 0.78],
        target: [-1.42, 1.15, -0.58],
        fov: 44,
      },
      scale: {
        id: 'scale',
        label: '北側回望',
        description: '由排水槽與拖把水桶回望半開浴簾、閃爍燈管與毛玻璃鐵門',
        position: [-0.72, 1.7, -2.35],
        target: [0.35, 1.05, 1.85],
        fov: 44,
      },
      aerial: {
        id: 'aerial',
        label: '剖面俯視',
        description: '45° 建築剖面檢視三座淋浴間、洗手檯列與地面積水分布',
        position: [-5.2, 5.2, 5.4],
        target: [0.0, 0.9, -0.2],
        fov: 45,
      },
    },
  },
  z35: {
    id: 'z35',
    shortLabel: 'Z35 · 磁帶庫',
    title: 'Z35 磁帶存放庫 · 廢棄機構低多邊形場景',
    accentHex: '#b89468',
    accentTextHex: '#0e0d0b',
    scaleSummary: ['5.0×4.0m', '層高 2.9m', '眼高 1.7m', '2700K 琥珀吊燈'],
    layerLabels: {
      focal: '檢修工作檯與暗櫃',
      surround: '雙排磁帶鋼架與管線',
      ground: '捲邊膠墊與低霧',
      props: '散落磁帶盤與耳機',
      scaleGrid: '比例參考線',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主視角',
        description: '眼高 1.7m · 暖琥珀工作燈籠罩中央檢修磁帶座，南北雙排鋼架延伸至東牆暗櫃',
        position: [-1.88, 1.7, 0.84],
        target: [0.35, 1.06, -0.18],
        fov: 44,
      },
      focal: {
        id: 'focal',
        label: '檢修檯特寫',
        description: '近觀捲盤式檢修磁帶機、懸掛耳機、防塵布、標籤盒與筆記本',
        position: [-0.45, 1.38, 1.02],
        target: [0.0, 0.94, -0.05],
        fov: 44,
      },
      scale: {
        id: 'scale',
        label: '貨架走道',
        description: '由東牆嵌入式狹窄暗櫃回望西側觀察縫鐵門與頂部保溫管線',
        position: [1.72, 1.7, -0.82],
        target: [-1.6, 1.12, 0.08],
        fov: 44,
      },
      aerial: {
        id: 'aerial',
        label: '剖面俯視',
        description: '45° 建築剖面檢視南北磁帶鋼架陣列、中央工作檯與暗櫃配置',
        position: [-5.4, 5.1, 4.8],
        target: [0.0, 1.0, 0.0],
        fov: 45,
      },
    },
  },
  z38: {
    id: 'z38',
    shortLabel: 'Z38 · 監視機房',
    title: 'Z38 監視器機房 · 廢棄機構低多邊形場景',
    accentHex: '#7e97a3',
    accentTextHex: '#0c0f10',
    scaleSummary: ['5.0×4.5m', '層高 2.9m', '眼高 1.7m', '12 螢幕監控牆'],
    layerLabels: {
      focal: '監控牆與 VTR 機櫃',
      surround: '電纜橋架與值班床',
      ground: '警示框地坪與低霧',
      props: '散落螺絲帶盤與滅火器',
      scaleGrid: '比例參考線',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主視角',
        description: '眼高 1.7m · 十二面冷白螢幕牆映照操作檯、黃黑警示地框與東側值班床',
        position: [-1.58, 1.7, 1.28],
        target: [0.32, 1.14, -1.62],
        fov: 44,
      },
      focal: {
        id: 'focal',
        label: '螢幕牆特寫',
        description: '近觀十二組鋼框監視器雪花與走廊靜止畫面，以及操作檯切換器',
        position: [-0.15, 1.48, 0.25],
        target: [-0.22, 1.38, -2.0],
        fov: 44,
      },
      scale: {
        id: 'scale',
        label: 'VTR 機櫃列',
        description: '由東側值班床望向南牆四座錄影機櫃、閃爍紅綠訊號燈列與頂部電纜橋架',
        position: [1.38, 1.7, -1.18],
        target: [-0.75, 1.08, 1.78],
        fov: 44,
      },
      aerial: {
        id: 'aerial',
        label: '剖面俯視',
        description: '45° 建築剖面檢視監控牆、VTR 機櫃列、值班床與半開鐵門格局',
        position: [-5.6, 5.2, 5.2],
        target: [0.0, 1.0, 0.0],
        fov: 45,
      },
    },
  },
  z40: {
    id: 'z40',
    shortLabel: 'Z40 · 標本室',
    title: 'Z40 標本處理室 · 廢棄機構低多邊形場景',
    accentHex: '#849e88',
    accentTextHex: '#0c100d',
    scaleSummary: ['4.5×4.0m', '層高 2.9m', '眼高 1.7m', '4500K 微綠罩燈'],
    layerLabels: {
      focal: '不鏽鋼檯與玻璃櫃',
      surround: '排煙罩與染色磚牆',
      ground: '化學漬地坪與傾倒瓶',
      props: '推車手套與瀝水架',
      scaleGrid: '比例參考線',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主視角',
        description: '眼高 1.7m · 微綠排煙罩燈照亮中央不鏽鋼處理檯、東牆標本玻璃櫃與北牆水槽',
        position: [-1.42, 1.7, 1.44],
        target: [0.46, 1.12, -0.68],
        fov: 44,
      },
      focal: {
        id: 'focal',
        label: '處理檯特寫',
        description: '近觀分析托盤、清潔刷、側掛乳膠手套、攪拌容器與東側密封標本瓶',
        position: [-0.88, 1.35, 0.88],
        target: [0.22, 0.96, -0.04],
        fov: 44,
      },
      scale: {
        id: 'scale',
        label: '推車與入口門',
        description: '由東北角望向西側密封瓶推車、模糊標籤工具架與懸掛舊圍裙的入口鐵門',
        position: [1.28, 1.7, -1.36],
        target: [-1.15, 1.08, 0.65],
        fov: 44,
      },
      aerial: {
        id: 'aerial',
        label: '剖面俯視',
        description: '45° 建築剖面檢視不鏽鋼中島檯、東側標本櫃、水槽與化學溢漬位置',
        position: [-5.1, 4.9, 4.8],
        target: [0.0, 1.0, 0.0],
        fov: 45,
      },
    },
  },
  z43: {
    id: 'z43',
    shortLabel: 'Z43 · 觀察廊',
    title: 'Z43 單向玻璃觀察廊 · 廢棄機構低多邊形場景',
    accentHex: '#8d9692',
    accentTextHex: '#090b0b',
    scaleSummary: ['弧長 8.0×3.0m', '層高 3.4m', '眼高 1.7m', '單向鏡面長廊'],
    layerLabels: {
      focal: '單向玻璃與觀察座',
      surround: '弧形牆槽燈與鐵門',
      ground: '拋光石地與低霧',
      props: '鏡像倒影與記錄板',
      scaleGrid: '比例參考線',
    },
    presets: {
      hero: {
        id: 'hero',
        label: '主視角',
        description: '眼高 1.7m · 沿弧形觀察廊望向北端半開鐵門，西側深色單向玻璃映出淡淡倒影',
        position: [0.32, 1.7, 2.55],
        target: [-0.68, 1.32, -1.65],
        fov: 44,
      },
      focal: {
        id: 'focal',
        label: '單向玻璃特寫',
        description: '近觀西側單向玻璃、欄杆記錄板、觀察椅與深黑空間前的微弱室內映影',
        position: [0.68, 1.52, 0.92],
        target: [-1.45, 1.28, -0.35],
        fov: 44,
      },
      scale: {
        id: 'scale',
        label: '南端垂簾凹室',
        description: '由北端鐵門回望弧形東牆嵌入燈槽、不鏽鋼扶手與南端厚重布簾凹室',
        position: [0.24, 1.7, -2.85],
        target: [-0.35, 1.32, 2.25],
        fov: 44,
      },
      aerial: {
        id: 'aerial',
        label: '剖面俯視',
        description: '45° 建築剖面俯瞰弧形觀察廊道、西側深暗核心空間與圓環頂燈配置',
        position: [6.8, 6.2, 6.4],
        target: [-0.4, 1.1, 0.0],
        fov: 46,
      },
    },
  },
};

/** 網格所屬的 LOD：兩階段共用、僅低模、或僅高模。 */
export type QualityTier = 'both' | 'low' | 'high';

/** 寫入 mesh.userData.breakdown 的標記中繼資料，供線框／材質切換與 LOD 選用。 */
export interface TaggedMeshData {
  originalMaterial: THREE.Material | THREE.Material[];
  isEmissive?: boolean;
  isReflection?: boolean;
  isSky?: boolean;
  isOverlay?: boolean;
  qualityTier?: QualityTier;
}

/** 掛在動態物件（車、人）本機座標下的線框分段，隨物件一起動畫。 */
export interface DynamicWireframeItem {
  line: THREE.LineSegments;
  layer: SceneLayerName;
  qualityTier?: QualityTier;
}

/** 快取的一般燈光及其原始強度，供燈光倍率還原。 */
export interface CachedLightEntry {
  light: THREE.Light;
  isAmbient: boolean;
  baseIntensity: number;
}

/** 快取的點光源及其原始強度。 */
export interface CachedPointLightEntry {
  light: THREE.PointLight;
  baseIntensity: number;
}

/** 快取的已標記網格與其中繼資料。 */
export interface CachedTaggedMeshEntry {
  mesh: THREE.Mesh;
  meta: TaggedMeshData;
}

/** 可升級為高模的候選網格：所屬分層、材質、世界座標尺度與底部高度。 */
export interface HighDetailCandidate {
  layer: SceneLayerName;
  mat: THREE.Material;
  worldCenter: [number, number, number];
  quat: [number, number, number, number];
  w: number;
  h: number;
  d: number;
  worldBottomY: number;
}

/** 一個場景組裝完成後回傳的完整群組容器：各分層 Group、快取、線框與世界燈光參數。 */
export interface WorldSceneBundle {
  rootGroup: THREE.Group;
  skyGroup: THREE.Group;
  groundGroup: THREE.Group;
  focalGroup: THREE.Group;
  surroundGroup: THREE.Group;
  propsGroup: THREE.Group;
  scaleGridGroup: THREE.Group;
  lightsGroup: THREE.Group;
  wireframeGroup: THREE.Group;
  highDetailGroup?: THREE.Group;
  highLightsGroup?: THREE.Group;
  highWireframeGroup?: THREE.Group;
  highDetailCandidates?: HighDetailCandidate[];
  highDetailBuilt?: boolean;
  highWireframeBuilt?: boolean;
  cachedAllLights?: CachedLightEntry[];
  cachedPointLights?: CachedPointLightEntry[];
  cachedTaggedMeshes?: CachedTaggedMeshEntry[];
  cachedOverlayPoints?: THREE.Object3D[];
  dynamicWireframes: DynamicWireframeItem[];
  update: (dt: number, elapsed: number) => void;
  nightBgHex: number;
  nightFogHex: number;
  nightFogDensity: number;
  bloomStrength: number;
  bloomThreshold: number;
}
