import React from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS: ReadonlyArray<{
  title: string;
  items: ReadonlyArray<{ keys: string; desc: string }>;
}> = [
  {
    title: '場景導覽、導演與攝影機',
    items: [
      { keys: 'K / /', desc: '開啟 24 場景搜尋與收藏指令面板' },
      { keys: '[ / ]', desc: '切換上一個 / 下一個場景' },
      { keys: 'X', desc: '隨機跳轉至未探索場景（驚喜漫遊）' },
      { keys: '1 – 4', desc: '切換主構圖 / 特寫 / 比例 / 高空視角' },
      { keys: 'F', desc: '循環切換軌道 / 街頭漫遊 / 無人機飛行' },
      { keys: 'WASD / E C', desc: '漫遊或飛行模式下移動（Shift 加速）' },
      { keys: 'T', desc: '開始 / 停止電影自動巡覽' },
      { keys: 'D', desc: '開啟 / 關閉電影導演關鍵影格抽屜' },
      { keys: 'C', desc: '循環切換 24 小時 6 大標竿晝夜時段' },
      { keys: 'R', desc: '重設至場景主構圖視角' },
    ],
  },
  {
    title: '模型鑑賞、攝影與檢視工具',
    items: [
      { keys: 'B', desc: '開啟 / 關閉 3D 模型鑑賞室（50 款）' },
      { keys: '← / →', desc: '在模型鑑賞室內快速切換前 / 後模型' },
      { keys: 'O', desc: '開啟 / 關閉攝影工坊（構圖線與濾鏡）' },
      { keys: 'V', desc: '循環切換實景 / 黏土 / 線框 / 光圖' },
      { keys: 'Q', desc: '切換版本 1 低模 / 版本 2 電影高模' },
      { keys: 'I', desc: '開啟 / 關閉 3D 物件點擊檢視器' },
      { keys: 'E', desc: '顯示 / 隱藏 3D 地標探索信標（軌道模式）' },
      { keys: 'G', desc: '顯示 / 隱藏比例網格輔助線' },
      { keys: 'Space', desc: '暫停 / 繼續微動態與光影動畫' },
      { keys: 'M', desc: '開啟 / 靜音城市與設施程序化環境音' },
      { keys: 'P', desc: '顯示 / 隱藏 FPS 與 DrawCalls 效能遙測' },
      { keys: 'H', desc: '純淨畫面模式（隱藏所有 UI）' },
      { keys: '?', desc: '開啟 / 關閉此快捷鍵參考清單' },
    ],
  },
];

export const ShortcutModal: React.FC<ShortcutModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#040714]/70 px-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="快捷鍵一覽"
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-[#090d20]/95 shadow-[0_24px_80px_rgba(0,0,0,0.72)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Keyboard className="h-4 w-4 text-cyan-300" />
            鍵盤快捷鍵參考 · v2.5.0
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/15 hover:text-white"
            aria-label="關閉快捷鍵清單"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} className="space-y-2">
              <div className="text-[11px] font-semibold tracking-wider text-cyan-300">
                {group.title}
              </div>
              <div className="space-y-1.5">
                {group.items.map((item) => (
                  <div
                    key={item.keys}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/5 bg-white/[0.03] px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="text-slate-300">{item.desc}</span>
                    <kbd className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-200">
                      {item.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
