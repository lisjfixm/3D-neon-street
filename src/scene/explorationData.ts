import { HORROR_SCENE_IDS } from './horrorSpecs';
import { SCENE_CONFIGS, SceneId } from './types';

export type LandmarkCategory = 'architecture' | 'lighting' | 'microlife' | 'anomaly';

export interface ExplorationLandmark {
  id: string;
  sceneId: SceneId;
  title: string;
  tip: string;
  category: LandmarkCategory;
  position: [number, number, number];
}

export type BadgeIconId =
  | 'compass'
  | 'aperture'
  | 'layers'
  | 'zap'
  | 'eye'
  | 'shield'
  | 'sparkles'
  | 'crown'
  | 'radar'
  | 'flame'
  | 'cube'
  | 'trophy';

export interface ExplorationBadge {
  id: string;
  title: string;
  description: string;
  icon: BadgeIconId;
}

export interface ExplorationProgress {
  discoveredLandmarkIds: string[];
  visitedSceneIds: SceneId[];
  inspectedCount: number;
  screenshotsTaken: number;
  highPolyUsed: boolean;
  galleryOpened?: boolean;
  photoStudioUsed?: boolean;
  speedScoutWins?: number;
  timeOfDayUsed?: boolean;
  directorPlayed?: boolean;
  favoritesCount?: number;
  moodBundleUsed?: boolean;
  specCopiedCount?: number;
  randomJumpsCount?: number;
  modelsInspectedCount?: number;
}

export const DEFAULT_EXPLORATION_PROGRESS: ExplorationProgress = {
  discoveredLandmarkIds: [],
  visitedSceneIds: [],
  inspectedCount: 0,
  screenshotsTaken: 0,
  highPolyUsed: false,
  galleryOpened: false,
  photoStudioUsed: false,
  speedScoutWins: 0,
  timeOfDayUsed: false,
  directorPlayed: false,
  favoritesCount: 0,
  moodBundleUsed: false,
  specCopiedCount: 0,
  randomJumpsCount: 0,
  modelsInspectedCount: 0,
};

/**
 * 70 Curated 3D Modeling Landmarks & Neon Anomalies (2 per scene across all 35 scenes).
 */
export const EXPLORATION_LANDMARKS: readonly ExplorationLandmark[] = [
  // 01 street
  { id: 'lm-street-1', sceneId: 'street', title: '洋紅霓虹地標框', tip: '二層商店以 60/30/10 配色錨定街景視覺焦點', category: 'lighting', position: [6.8, 4.6, -4.0] },
  { id: 'lm-street-2', sceneId: 'street', title: '三相位街角號誌', tip: '懸臂鋼構搭配紅黃綠相位切換與蒸氣孔蓋微動態', category: 'microlife', position: [-4.6, 3.8, 5.2] },
  // 02 rooftop
  { id: 'lm-rooftop-1', sceneId: 'rooftop', title: '六角涼亭串燈核', tip: '以暖色串燈與冷色遠景燈海建立天台色溫反差', category: 'lighting', position: [1.8, 2.4, -2.0] },
  { id: 'lm-rooftop-2', sceneId: 'rooftop', title: '天台抽風渦輪座', tip: '屋頂鍍鋅風管與旋轉六葉排風扇增添工業剪影', category: 'architecture', position: [-3.8, 1.1, -3.2] },
  // 03 canal
  { id: 'lm-canal-1', sceneId: 'canal', title: '運河暖燈駁船', tip: '低矮船身與水面長條倒影構成斜向構圖引導線', category: 'architecture', position: [1.6, 1.8, -3.4] },
  { id: 'lm-canal-2', sceneId: 'canal', title: '鑄鐵雙角繫船柱', tip: '盤繞纜繩環與琥珀邊界燈點亮石堤碼頭比例', category: 'microlife', position: [7.2, 2.2, 0.4] },
  // 04 station
  { id: 'lm-station-1', sceneId: 'station', title: '夜間列車與雨棚', tip: '2.2m 車門高度對照旅客 1/3 層高建立尺度感', category: 'architecture', position: [-1.2, 2.4, -3.6] },
  { id: 'lm-station-2', sceneId: 'station', title: '月台全息導覽柱', tip: '單體暗鋁柱體與雙面發光地圖強化夜間視覺節點', category: 'lighting', position: [3.6, 2.2, 5.2] },
  // 05 dock
  { id: 'lm-dock-1', sceneId: 'dock', title: '兩層高工業吊機', tip: '紅棕倉庫與高聳鋼構吊機形成明確垂直塊體層次', category: 'architecture', position: [2.6, 4.2, -5.8] },
  { id: 'lm-dock-2', sceneId: 'dock', title: '碼頭排風蒸氣口', tip: '旋轉抽風機與上升蒸氣團為靜態貨櫃注入生命力', category: 'microlife', position: [5.1, 2.6, -2.2] },
  // 06 skybar
  { id: 'lm-skybar-1', sceneId: 'skybar', title: '霓虹雨棚長吧台', tip: '及胸吧台與及腰高腳凳遵循標準室內人因比例', category: 'architecture', position: [2.4, 2.1, -1.6] },
  { id: 'lm-skybar-2', sceneId: 'skybar', title: '高空快遞無人機', tip: '四軸貨艙無人機於高空燈海間巡航並投射高度陰影', category: 'microlife', position: [1.5, 4.3, -3.2] },
  // 07 garage
  { id: 'lm-garage-1', sceneId: 'garage', title: '柱列燈管透視軸', tip: '兩車寬柱距與頂部冷白燈管引導視線至轉彎斜坡', category: 'lighting', position: [0.2, 2.5, -8.5] },
  { id: 'lm-garage-2', sceneId: 'garage', title: '車庫巡弋監視器', tip: '左右擺動鏡頭搭配紅光錄影指示燈與體積掃描錐', category: 'anomaly', position: [-2.6, 3.1, 4.5] },
  // 08 village
  { id: 'lm-village-1', sceneId: 'village', title: '坡道串燈暖窗屋', tip: '錯落斜頂民居沿梯田石階逐層抬升形成天際線', category: 'architecture', position: [8.8, 3.8, -5.6] },
  { id: 'lm-village-2', sceneId: 'village', title: '湖畔深夜拉麵車', tip: '輻條木輪、弧面暖簾與上升湯氣點亮湖岸角落', category: 'microlife', position: [2.4, 1.8, 2.8] },
  // 09 konbini
  { id: 'lm-konbini-1', sceneId: 'konbini', title: '雨夜轉角玻璃櫥窗', tip: '冷白室內貨架與濕潤路面霓虹倒影形成冷暖對比', category: 'lighting', position: [4.2, 2.0, -3.2] },
  { id: 'lm-konbini-2', sceneId: 'konbini', title: '轉角霓虹電話亭', tip: '洋紅頂燈箱與透明肋條玻璃亭豐富街角剪影', category: 'architecture', position: [-4.6, 2.1, -0.6] },
  // 10 boardwalk
  { id: 'lm-boardwalk-1', sceneId: 'boardwalk', title: '遠端海濱燈塔', tip: '雙側木棧道燈串將透視收束於旋轉燈塔焦點', category: 'lighting', position: [0.6, 5.0, -36.0] },
  { id: 'lm-boardwalk-2', sceneId: 'boardwalk', title: '海面漂浮暖燈籠', tip: '隨海風輕微搖擺的暖色浮燈映照深藍海平面', category: 'microlife', position: [-5.2, 2.5, -12.0] },
  // 11 cinema
  { id: 'lm-cinema-1', sceneId: 'cinema', title: '復古劇院燈泡雨棚', tip: '階梯狀立面與成排暖光燈泡營造經典劇院氛圍', category: 'lighting', position: [0.2, 4.2, -4.2] },
  { id: 'lm-cinema-2', sceneId: 'cinema', title: '廣場復古街機台', tip: '傾斜 CRT 螢幕、搖桿面板與發光頂牌重現街頭情懷', category: 'microlife', position: [4.6, 1.6, 2.2] },
  // 12 gasstation
  { id: 'lm-gasstation-1', sceneId: 'gasstation', title: '公路油站發光頂棚', tip: '一車柱距與暖白棚下照明於深藍田野中成為光島', category: 'lighting', position: [1.4, 3.4, -3.4] },
  { id: 'lm-gasstation-2', sceneId: 'gasstation', title: '郊區變壓器電桿', tip: '陶瓷絕緣子與圓筒變壓器勾勒公路天際細節', category: 'architecture', position: [7.8, 5.2, -6.8] },
  // 13 courtyard
  { id: 'lm-courtyard-1', sceneId: 'courtyard', title: '中庭即時籃球對決', tip: '標準 28:15 球場比例搭配即時運球與投籃動畫', category: 'microlife', position: [5.4, 2.6, -2.5] },
  { id: 'lm-courtyard-2', sceneId: 'courtyard', title: '校園全息導覽柱', tip: '洋紅發光頂冠與雙面地圖標記中庭動線交會點', category: 'lighting', position: [-4.6, 2.1, 6.2] },
  // 14 riverside
  { id: 'lm-riverside-1', sceneId: 'riverside', title: '河畔木棧護欄', tip: '1.04m 及胸護欄與水面倒影強化夜間景深層次', category: 'architecture', position: [1.2, 1.6, -3.0] },
  { id: 'lm-riverside-2', sceneId: 'riverside', title: '河岸漂浮紙燈群', tip: '暖光燈籠於河面緩慢起伏呼應對岸暗紫林影', category: 'microlife', position: [3.8, 1.4, -4.0] },
  // 15 overpass
  { id: 'lm-overpass-1', sceneId: 'overpass', title: '高架橋墩結構軸', tip: '巨型混凝土橋墩與下方車道形成強烈空間壓迫感', category: 'architecture', position: [0.5, 4.8, -5.0] },
  { id: 'lm-overpass-2', sceneId: 'overpass', title: '橋下三色號誌架', tip: '同步倒數號誌與蒸氣孔蓋強化高架橋下都市感', category: 'microlife', position: [-4.6, 3.8, 4.4] },
  // 16 library
  { id: 'lm-library-1', sceneId: 'library', title: '圖書館階梯暖光廳', tip: '大面積暖白閱覽窗展現夜間知識殿堂的靜謐感', category: 'architecture', position: [0.5, 3.4, -5.0] },
  { id: 'lm-library-2', sceneId: 'library', title: '館前霓虹電話亭', tip: '冷青導覽柱與洋紅電話亭平衡廣場左右構圖', category: 'lighting', position: [5.2, 2.0, 3.8] },
  // 17 terminal
  { id: 'lm-terminal-1', sceneId: 'terminal', title: '航廈大跨距雨棚', tip: '挑高金屬雨棚與發光登機指示帶建立交通樞紐感', category: 'architecture', position: [0.0, 4.5, -5.5] },
  { id: 'lm-terminal-2', sceneId: 'terminal', title: '航廈巡弋攝影機', tip: '高懸監視鏡頭定期掃描出入口動線區域', category: 'anomaly', position: [4.2, 3.6, 2.0] },
  // 18 market
  { id: 'lm-market-1', sceneId: 'market', title: '夜市暖簾拉麵攤', tip: '木構餐車與上升熱氣重現深夜夜市煙火氣息', category: 'microlife', position: [-3.2, 1.9, 3.6] },
  { id: 'lm-market-2', sceneId: 'market', title: '巷口復古街機角', tip: '橘紅發光燈箱與復古機台成為夜市亮點道具', category: 'lighting', position: [4.2, 1.6, 2.2] },
  // Z30 Guard Booth
  { id: 'lm-z30-1', sceneId: 'z30', title: 'Z30 雙螢幕監控機櫃', tip: '19 吋鋼櫃內嵌螢光掃描 CRT 與多組狀態指示燈', category: 'anomaly', position: [1.32, 1.35, -1.25] },
  { id: 'lm-z30-2', sceneId: 'z30', title: '警衛室牆角監視頭', tip: '低照度室內中緩慢掃描的紅燈鏡頭增添警戒感', category: 'lighting', position: [-1.55, 2.4, -1.45] },
  // Z32 Shared Bathroom
  { id: 'lm-z32-1', sceneId: 'z32', title: 'Z32 潮濕蒸氣洩漏口', tip: '冰冷磁磚地面升起緩慢擴散的灰綠薄霧蒸氣', category: 'anomaly', position: [1.2, 0.9, -1.8] },
  { id: 'lm-z32-2', sceneId: 'z32', title: '浴室頂角監控鏡頭', tip: '廢棄機構仍運作中的異常壁掛監視單元', category: 'lighting', position: [-1.85, 2.45, -2.55] },
  // Z35 Tape Archive
  { id: 'lm-z35-1', sceneId: 'z35', title: 'Z35 磁帶檔案示波台', tip: '機櫃雙螢幕微光照亮塵封的機構檔案室角落', category: 'anomaly', position: [-1.85, 1.35, -2.1] },
  { id: 'lm-z35-2', sceneId: 'z35', title: '檔案室掃描警戒燈', tip: '低頻閃爍與掃描光錐突顯室內景深與壓迫感', category: 'lighting', position: [1.95, 2.48, -2.55] },
  // Z38 Surveillance Room
  { id: 'lm-z38-1', sceneId: 'z38', title: 'Z38 主控監控機櫃', tip: '高密度按鈕與雙色 CRT 螢光強化監控中樞氛圍', category: 'anomaly', position: [-1.78, 1.35, -1.75] },
  { id: 'lm-z38-2', sceneId: 'z38', title: '中控室反監控鏡頭', tip: '監控室內部的自動巡弋鏡頭暗示雙向觀測', category: 'lighting', position: [1.78, 2.48, -2.1] },
  // Z40 Specimen Room
  { id: 'lm-z40-1', sceneId: 'z40', title: 'Z40 左側生物收容槽', tip: '螺栓法蘭厚玻璃圓筒內懸浮微光多面體樣本核', category: 'anomaly', position: [-1.42, 1.15, -1.95] },
  { id: 'lm-z40-2', sceneId: 'z40', title: 'Z40 右側生物收容槽', tip: '雙收容槽對稱配置搭配頂部監視鏡頭建立焦點', category: 'anomaly', position: [1.42, 1.15, -1.95] },
  // Z43 Observation Corridor
  { id: 'lm-z43-1', sceneId: 'z43', title: 'Z43 走廊收容樣本艙', tip: '狹長走廊透視線中孤立發光的收容裝置', category: 'anomaly', position: [-0.78, 1.15, -4.2] },
  { id: 'lm-z43-2', sceneId: 'z43', title: '深處走廊巡弋鏡頭', tip: '走廊盡頭的紅光監視器引導視線至黑暗深處', category: 'lighting', position: [0.82, 2.48, -6.2] },
  { id: 'lm-greenhouse-1', sceneId: 'greenhouse', title: '雲頂生態穹頂', tip: '十六根結構肋與四道霓虹環包覆多層熱帶植栽', category: 'architecture', position: [0, 4.2, -5] },
  { id: 'lm-greenhouse-2', sceneId: 'greenhouse', title: '科研棧道與種植水渠', tip: '雙側實驗室以架高棧道連接穹頂生態系統', category: 'architecture', position: [5.5, 2.2, -5] },
  { id: 'lm-amusement-1', sceneId: 'amusement', title: '幻光摩天輪', tip: '十六組車廂、雙色輪緣與放射支架形成夜城地標', category: 'architecture', position: [0, 7.2, -8] },
  { id: 'lm-amusement-2', sceneId: 'amusement', title: '旋轉木馬與遊戲攤街', tip: '動態木馬、售票門與六座主題攤位構成完整遊園動線', category: 'microlife', position: [8, 2.2, -1] },
  { id: 'lm-temple-1', sceneId: 'temple', title: '五重鳥居參道', tip: '沿石階抬升的五座鳥居建立強烈透視與儀式感', category: 'architecture', position: [0, 4.2, -2] },
  { id: 'lm-temple-2', sceneId: 'temple', title: '千燈山城本殿', tip: '層疊殿頂、祈願繪馬與兩列呼吸燈共同烘托本殿', category: 'lighting', position: [0, 6, -14] },
  { id: 'lm-skyport-1', sceneId: 'skyport', title: '磁浮航站與航班塔', tip: '玻璃航站、指揮塔與登機橋組成完整垂直起降樞紐', category: 'architecture', position: [-6, 6, -11] },
  { id: 'lm-skyport-2', sceneId: 'skyport', title: '三機位懸浮停機坪', tip: '三座發光機位與巡航穿梭機呈現多層空中交通', category: 'microlife', position: [0, 2, 2] },
  { id: 'lm-aquarium-1', sceneId: 'aquarium', title: '鯨鯊生態穹頂', tip: '巨型鯨鯊與五組魚群在結構穹頂內持續洄游', category: 'microlife', position: [0, 4.5, -7] },
  { id: 'lm-aquarium-2', sceneId: 'aquarium', title: '海底隧道與珊瑚研究池', tip: '連續拱架步道穿過珊瑚、氣泡與深海水體', category: 'architecture', position: [0, 2.3, 2] },
  { id: 'lm-crystal-1', sceneId: 'crystal', title: '晶簇反應爐', tip: '大型發光晶簇與四層異向能量環組成礦谷核心', category: 'anomaly', position: [0, 4, -6] },
  { id: 'lm-crystal-2', sceneId: 'crystal', title: '採掘吊架與礦車線', tip: '雙採掘塔、輸送管線和移動礦車呈現完整生產鏈', category: 'architecture', position: [10, 5, -8] },
  { id: 'lm-racetrack-1', sceneId: 'racetrack', title: '雙環懸浮賽道', tip: '高架橢圓賽道、雙色護緣與八輛競速載具形成動態主體', category: 'microlife', position: [0, 2, -5] },
  { id: 'lm-racetrack-2', sceneId: 'racetrack', title: '維修倉與階梯看台', tip: '七座維修倉、起跑門和大型觀眾看台補齊賽事機能', category: 'architecture', position: [18, 3, -7] },
  { id: 'lm-waterstage-1', sceneId: 'waterstage', title: '浮動水幕舞台', tip: '三重霓虹拱架、水幕立柱和十二組噴泉構成演出核心', category: 'lighting', position: [0, 3.5, -9] },
  { id: 'lm-waterstage-2', sceneId: 'waterstage', title: '環形座席與燈船碼頭', tip: '階梯座席、雙浮橋和七艘燈船環繞水上舞台', category: 'architecture', position: [7, 1.5, 2] },
  { id: 'lm-rainforest-1', sceneId: 'rainforest', title: '樹冠高塔群', tip: '五座不同高度的樹屋以空中廊橋串成立體居所', category: 'architecture', position: [0, 8, -6] },
  { id: 'lm-rainforest-2', sceneId: 'rainforest', title: '雨林生態燈徑', tip: '六十四棵樹、研究小屋、流螢和巡航機營造多層生態', category: 'lighting', position: [-8, 3, 4] },
  { id: 'lm-orbital-1', sceneId: 'orbital', title: '軌道纜塔與發射環', tip: '高塔、長纜與四道旋轉發射環建立垂直城市尺度', category: 'architecture', position: [0, 18, -7] },
  { id: 'lm-orbital-2', sceneId: 'orbital', title: '升降艙與太陽能貨運站', tip: '動態升降艙、雙地面站、太陽能陣列與貨櫃區完整銜接', category: 'microlife', position: [0, 8, -3.8] },
  { id: 'lm-aurora-1', sceneId: 'aurora', title: '極光光幕與觀測穹頂', tip: '三道加法混合光幕以雙正弦波連續波動，玻璃穹頂肋環與暖光核心相映', category: 'architecture', position: [0, 22, -10] },
  { id: 'lm-aurora-2', sceneId: 'aurora', title: '補給纜車與雪橇巡邏', tip: '纜車沿垂弧纜線往返、雙雪橇外環巡邏、雷達掃描與蒸汽排口構成後勤動態', category: 'microlife', position: [-2, 8, -6] },
] as const;

export const EXPLORATION_BADGES: readonly ExplorationBadge[] = [
  { id: 'first-scan', title: '初探夜鏡', description: '收錄第 1 處 3D 建模地標', icon: 'compass' },
  { id: 'scout-5', title: '街角觀察員', description: '累積收錄 5 處地標', icon: 'eye' },
  { id: 'scout-15', title: '霓虹獵影者', description: '累積收錄 15 處地標', icon: 'aperture' },
  { id: 'scout-30', title: '空間建築師', description: '累積收錄 30 處地標', icon: 'layers' },
  { id: 'scout-all', title: '全境收藏家', description: '收錄全部 70 處地標', icon: 'crown' },
  { id: 'traveler-6', title: '夜城旅人', description: '造訪至少 6 個不同場景', icon: 'sparkles' },
  { id: 'traveler-18', title: '城市巡禮者', description: '造訪至少 18 個不同場景', icon: 'radar' },
  { id: 'traveler-24', title: '全圖踏破', description: '造訪全系列 35 個場景', icon: 'trophy' },
  { id: 'horror-agent', title: '異常檔案調查員', description: '造訪全 6 處廢棄設施（Z30–Z43）', icon: 'shield' },
  { id: 'inspector-pro', title: '拓撲鑑識師', description: '使用 3D 物件檢視器分析 3 次以上', icon: 'cube' },
  { id: 'highpoly-fan', title: '電影高模鑑賞', description: '切換至版本 2 電影高模檢視', icon: 'zap' },
  { id: 'shutterbug', title: '霓虹攝影師', description: '匯出至少 1 張 PNG 建模參考圖', icon: 'flame' },
  { id: 'model-curator', title: '高模鑑賞家', description: '開啟 3D 模型鑑賞室檢視精雕道具', icon: 'cube' },
  { id: 'photo-director', title: '光影攝影指導', description: '於攝影工坊套用構圖輔助或色調濾鏡', icon: 'aperture' },
  { id: 'speed-scout', title: '極速勘景手', description: '完成至少 1 次限時勘景挑戰', icon: 'zap' },
  { id: 'master-archivist', title: '夜城首席典藏家', description: '達成 10 項以上探索與互動成就', icon: 'crown' },
  { id: 'time-sculptor', title: '晝夜光影師', description: '體驗 24 小時動態晝夜光影調控', icon: 'sparkles' },
  { id: 'cinematic-director', title: '新銳運鏡導演', description: '播放一次電影導演關鍵影格運鏡劇本', icon: 'aperture' },
  { id: 'scene-collector', title: '夜城景點收藏家', description: '收藏至少 3 座喜愛的 3D 場景', icon: 'crown' },
  { id: 'grand-architect', title: '極致全能建築師', description: '累積解鎖 14 枚以上探索成就徽章', icon: 'trophy' },
  { id: 'mood-stylist', title: '電影風格調色師', description: '於攝影工坊套用任一組一鍵電影風格套組', icon: 'sparkles' },
  { id: 'spec-analyst', title: '拓撲規格分析師', description: '透過物件檢視卡複製 3D 模型幾何與 PBR 規格', icon: 'cube' },
  { id: 'tram-watcher', title: '叮叮追光者', description: '造訪至少 12 座 3D 霓虹夜城或廢棄機構場景', icon: 'radar' },
  { id: 'night-chronicler', title: '夜城終極紀實家', description: '累計解鎖至少 18 枚探索與攝影成就徽章', icon: 'trophy' },
  { id: 'random-hopper', title: '隨機漫遊者', description: '使用 X 鍵或指令面板執行 1 次驚喜隨機場景跳轉', icon: 'compass' },
  { id: 'gallery-curator', title: '模型鑑賞師', description: '於 3D 精雕模型鑑賞室瀏覽至少 5 款不同主角模型', icon: 'cube' },
  { id: 'v25-pioneer', title: '五十模型藏家', description: '造訪至少 16 座場景並探索 v2.5 五十款模型陣容', icon: 'sparkles' },
  { id: 'cinematic-master', title: '全能視覺總監', description: '累計解鎖至少 22 枚探索與攝影成就徽章', icon: 'crown' },
] as const;

export function getLandmarksForScene(sceneId: SceneId): ExplorationLandmark[] {
  return EXPLORATION_LANDMARKS.filter((lm) => lm.sceneId === sceneId);
}

export function evaluateUnlockedBadges(progress: ExplorationProgress): string[] {
  const unlocked: string[] = [];
  const lmCount = progress.discoveredLandmarkIds.length;
  const visitedSet = new Set(progress.visitedSceneIds);
  const visitedCount = visitedSet.size;

  if (lmCount >= 1) unlocked.push('first-scan');
  if (lmCount >= 5) unlocked.push('scout-5');
  if (lmCount >= 15) unlocked.push('scout-15');
  if (lmCount >= 30) unlocked.push('scout-30');
  if (lmCount >= EXPLORATION_LANDMARKS.length) unlocked.push('scout-all');
  if (visitedCount >= 6) unlocked.push('traveler-6');
  if (visitedCount >= 18) unlocked.push('traveler-18');
  if (visitedCount >= Object.keys(SCENE_CONFIGS).length) unlocked.push('traveler-24');
  if (HORROR_SCENE_IDS.every((id) => visitedSet.has(id))) unlocked.push('horror-agent');
  if (progress.inspectedCount >= 3) unlocked.push('inspector-pro');
  if (progress.highPolyUsed) unlocked.push('highpoly-fan');
  if (progress.screenshotsTaken >= 1) unlocked.push('shutterbug');
  if (progress.galleryOpened) unlocked.push('model-curator');
  if (progress.photoStudioUsed) unlocked.push('photo-director');
  if ((progress.speedScoutWins ?? 0) >= 1) unlocked.push('speed-scout');
  if (unlocked.length >= 10) unlocked.push('master-archivist');
  if (progress.timeOfDayUsed) unlocked.push('time-sculptor');
  if (progress.directorPlayed) unlocked.push('cinematic-director');
  if ((progress.favoritesCount ?? 0) >= 3) unlocked.push('scene-collector');
  if (unlocked.length >= 14) unlocked.push('grand-architect');
  if (progress.moodBundleUsed) unlocked.push('mood-stylist');
  if ((progress.specCopiedCount ?? 0) >= 1) unlocked.push('spec-analyst');
  if (progress.visitedSceneIds.length >= 12) unlocked.push('tram-watcher');
  if (unlocked.length >= 18) unlocked.push('night-chronicler');
  if ((progress.randomJumpsCount ?? 0) >= 1) unlocked.push('random-hopper');
  if ((progress.modelsInspectedCount ?? 0) >= 5) unlocked.push('gallery-curator');
  if (visitedCount >= 16 && progress.galleryOpened) unlocked.push('v25-pioneer');
  if (unlocked.length >= 22) unlocked.push('cinematic-master');

  return unlocked;
}

export function getPhotographerRank(discoveredCount: number): string {
  if (discoveredCount >= 48) return 'S 級 · 霓虹總建築師';
  if (discoveredCount >= 32) return 'A 級 · 首席視覺導演';
  if (discoveredCount >= 18) return 'B 級 · 資深街景建模師';
  if (discoveredCount >= 6) return 'C 級 · 夜間勘景專員';
  return 'D 級 · 見習探索者';
}

const EXPLORATION_STORAGE_KEY = 'neon-street-exploration-v21';
const VALID_LANDMARK_IDS = new Set(EXPLORATION_LANDMARKS.map((l) => l.id));
const VALID_SCENE_IDS = new Set(Object.keys(SCENE_CONFIGS));

export function sanitizeExplorationProgress(raw: unknown): ExplorationProgress {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_EXPLORATION_PROGRESS, discoveredLandmarkIds: [], visitedSceneIds: [] };
  }
  const obj = raw as Record<string, unknown>;
  const discoveredLandmarkIds = Array.isArray(obj.discoveredLandmarkIds)
    ? Array.from(
        new Set(
          obj.discoveredLandmarkIds.filter(
            (id): id is string => typeof id === 'string' && VALID_LANDMARK_IDS.has(id),
          ),
        ),
      )
    : [];
  const visitedSceneIds = Array.isArray(obj.visitedSceneIds)
    ? Array.from(
        new Set(
          obj.visitedSceneIds.filter(
            (id): id is SceneId => typeof id === 'string' && VALID_SCENE_IDS.has(id),
          ),
        ),
      )
    : [];
  const inspectedCount =
    typeof obj.inspectedCount === 'number' && Number.isFinite(obj.inspectedCount) && obj.inspectedCount >= 0
      ? Math.floor(obj.inspectedCount)
      : 0;
  const screenshotsTaken =
    typeof obj.screenshotsTaken === 'number' &&
    Number.isFinite(obj.screenshotsTaken) &&
    obj.screenshotsTaken >= 0
      ? Math.floor(obj.screenshotsTaken)
      : 0;
  const highPolyUsed = Boolean(obj.highPolyUsed);
  const galleryOpened = Boolean(obj.galleryOpened);
  const photoStudioUsed = Boolean(obj.photoStudioUsed);
  const timeOfDayUsed = Boolean(obj.timeOfDayUsed);
  const directorPlayed = Boolean(obj.directorPlayed);
  const favoritesCount = typeof obj.favoritesCount === 'number' && Number.isFinite(obj.favoritesCount) && obj.favoritesCount >= 0 ? Math.floor(obj.favoritesCount) : 0;
  const moodBundleUsed = Boolean(obj.moodBundleUsed);
  const specCopiedCount =
    typeof obj.specCopiedCount === 'number' && Number.isFinite(obj.specCopiedCount) && obj.specCopiedCount >= 0
      ? Math.floor(obj.specCopiedCount)
      : 0;
  const randomJumpsCount =
    typeof obj.randomJumpsCount === 'number' && Number.isFinite(obj.randomJumpsCount) && obj.randomJumpsCount >= 0
      ? Math.floor(obj.randomJumpsCount)
      : 0;
  const modelsInspectedCount =
    typeof obj.modelsInspectedCount === 'number' && Number.isFinite(obj.modelsInspectedCount) && obj.modelsInspectedCount >= 0
      ? Math.floor(obj.modelsInspectedCount)
      : 0;
  const speedScoutWins =
    typeof obj.speedScoutWins === 'number' && Number.isFinite(obj.speedScoutWins) && obj.speedScoutWins >= 0
      ? Math.floor(obj.speedScoutWins)
      : 0;

  return {
    discoveredLandmarkIds,
    visitedSceneIds,
    inspectedCount,
    screenshotsTaken,
    highPolyUsed,
    galleryOpened,
    photoStudioUsed,
    speedScoutWins,
    timeOfDayUsed,
    directorPlayed,
    favoritesCount,
    moodBundleUsed,
    specCopiedCount,
    randomJumpsCount,
    modelsInspectedCount,
  };
}

export function loadExplorationProgress(storage?: Pick<Storage, 'getItem'>): ExplorationProgress {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return sanitizeExplorationProgress(null);
    const raw = store.getItem(EXPLORATION_STORAGE_KEY);
    if (!raw) return sanitizeExplorationProgress(null);
    return sanitizeExplorationProgress(JSON.parse(raw));
  } catch {
    return sanitizeExplorationProgress(null);
  }
}

export function persistExplorationProgress(
  progress: ExplorationProgress,
  storage?: Pick<Storage, 'setItem'>,
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return;
    store.setItem(EXPLORATION_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}
