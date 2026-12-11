import { ExplorationProgress } from './explorationData';

export interface PhotoMission {
  id: string;
  title: string;
  description: string;
  current: number;
  target: number;
  completed: boolean;
}

/**
 * Evaluates 8 curated cyber-photography & exploration missions from the user's progress.
 */
export function evaluatePhotoMissions(
  progress: ExplorationProgress,
  favoritesCount = 0,
): PhotoMission[] {
  const specs: ReadonlyArray<{
    id: string;
    title: string;
    description: string;
    current: number;
    target: number;
  }> = [
    {
      id: 'mission-neon-shooter',
      title: '雨夜霓虹拍手',
      description: '使用攝影工坊或快門按鈕匯出 3 張 PNG 參考圖',
      current: progress.screenshotsTaken,
      target: 3,
    },
    {
      id: 'mission-model-inspector',
      title: '拓撲結構解構師',
      description: '開啟物件檢視器點擊分析 5 個 3D 場景模型',
      current: progress.inspectedCount,
      target: 5,
    },
    {
      id: 'mission-city-scout',
      title: '霓虹街廓勘景員',
      description: '探索並收錄 10 處 3D 建模地標信標',
      current: progress.discoveredLandmarkIds.length,
      target: 10,
    },
    {
      id: 'mission-director-reel',
      title: '電影運鏡導演',
      description: '在導演抽屜中播放一次關鍵影格運鏡劇本',
      current: progress.directorPlayed ? 1 : 0,
      target: 1,
    },
    {
      id: 'mission-time-traveler',
      title: '晝夜光影旅人',
      description: '於氛圍抽屜體驗 24 小時晝夜光影調控',
      current: progress.timeOfDayUsed ? 1 : 0,
      target: 1,
    },
    {
      id: 'mission-scene-curator',
      title: '夜城景點收藏家',
      description: '於指令面板收藏 3 座喜愛的 3D 場景',
      current: favoritesCount,
      target: 3,
    },
    {
      id: 'mission-mood-stylist',
      title: '電影風格調色師',
      description: '於攝影工坊套用任一組一鍵「電影風格套組」',
      current: progress.moodBundleUsed ? 1 : 0,
      target: 1,
    },
    {
      id: 'mission-spec-archivist',
      title: '3D 拓撲規格書記',
      description: '於物件檢視卡一鍵複製 1 次模型規格資料',
      current: progress.specCopiedCount ?? 0,
      target: 1,
    },
    {
      id: 'mission-random-explorer',
      title: '隨機霓虹跳躍者',
      description: '按下 X 鍵或於指令面板執行 1 次隨機場景探索跳轉',
      current: progress.randomJumpsCount ?? 0,
      target: 1,
    },
    {
      id: 'mission-model-connoisseur',
      title: '五十精雕鑑賞家',
      description: '於 3D 模型鑑賞室依序檢視 5 款不同主角模型',
      current: progress.modelsInspectedCount ?? 0,
      target: 5,
    },
  ];

  return specs.map((s) => ({
    ...s,
    current: Math.min(s.target, Math.max(0, s.current)),
    completed: s.current >= s.target,
  }));
}
