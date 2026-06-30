'use client';

import { useState, useEffect } from 'react';

interface LoggedLayout {
  id: string;
  title: string;
  updatedAt: string;
  payload: any;
}

export default function SavedLayoutsPage() {
  const [savedList, setSavedList] = useState<LoggedLayout[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // 初回読み込み時にローカルストレージから一覧を取得
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const rawData = localStorage.getItem('smart_seat_saved_list');
      if (rawData) {
        try {
          setSavedList(JSON.parse(rawData));
        } catch (e) {}
      }
      setIsLoaded(false);
      setIsLoaded(true);
    }
  }, []);

  // 💡 選択したレイアウトを「現在の作業用データ」として上書き復元し、編集画面へ
  const handleLoadLayout = (layout: LoggedLayout) => {
    if (!confirm(`「${layout.title}」を編集画面に読み込みますか？\n※現在編集中の未保存データは上書きされます。`)) return;
    
    localStorage.setItem('smart_seat_layout', JSON.stringify(layout.payload));
    // 編集・印刷ページへ移動
    window.location.href = '/dashboard/manage'; 
  };

  // 💡 レイアウトの名前を変更
  const handleRenameLayout = (id: string, currentTitle: string) => {
    const newTitle = prompt('新しい保存名を入力してください：', currentTitle);
    if (!newTitle || !newTitle.trim() || newTitle === currentTitle) return;

    const updated = savedList.map(item => {
      if (item.id === id) {
        return { ...item, title: newTitle.trim() };
      }
      return item;
    });

    setSavedList(updated);
    localStorage.setItem('smart_seat_saved_list', JSON.stringify(updated));
  };

  // 💡 保存データを削除
  const handleDeleteLayout = (id: string, title: string) => {
    if (!confirm(`「${title}」の保存データを完全に削除しますか？\n（この操作は取り消せません）`)) return;

    const filtered = savedList.filter(item => item.id !== id);
    setSavedList(filtered);
    localStorage.setItem('smart_seat_saved_list', JSON.stringify(filtered));
  };

  if (!isLoaded) {
    return <div className="min-h-screen bg-slate-100 flex items-center justify-center font-bold text-emerald-800">読み込み中...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-6 font-sans">
      <div className="max-w-5xl mx-auto">
        
        {/* ヘッダー */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-slate-200 pb-5 mb-6 gap-4">
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              <span>📦</span> 保存済みの座席レイアウト一覧
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              これまでに名前をつけて保存した座席データ（係・清掃・班・文字サイズ設定を含む）を管理・復元できます。
            </p>
          </div>
          <button 
            onClick={() => window.location.href = '/dashboard/manage'} 
            className="bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold px-4 py-2 rounded-xl text-xs transition shadow-3xs"
          >
            ⬅️ 編集・印刷画面に戻る
          </button>
        </div>

        {/* リスト表示 */}
        {savedList.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 border-dashed p-12 text-center shadow-3xs">
            <span className="text-4xl block mb-3">📁</span>
            <h3 className="text-sm font-bold text-slate-700">保存された座席データがありません</h3>
            <p className="text-xs text-slate-400 mt-1">「③ 係・印刷」画面の右上にある「名前をつけて保存」ボタンから保存してください。</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savedList.map((layout) => (
              <div 
                key={layout.id} 
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between shadow-2xs hover:shadow-xs transition"
              >
                <div>
                  <div className="flex justify-between items-start gap-2">
                    <h2 className="text-base font-black text-slate-800 tracking-tight break-all">
                      {layout.title}
                    </h2>
                    <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md whitespace-nowrap">
                      {layout.payload?.cols}列 × {layout.payload?.rows}行
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-2 flex items-center gap-1">
                    <span>📅 保存日時:</span>
                    <span className="font-medium">{layout.updatedAt}</span>
                  </div>
                  
                  {/* 内訳ミニチップス */}
                  <div className="flex flex-wrap gap-1 mt-3">
                    <span className="text-[10px] px-2 py-0.5 bg-blue-50 text-blue-700 font-bold rounded">
                      👤 生徒 {layout.payload?.students?.length || 0}名
                    </span>
                    <span className="text-[10px] px-2 py-0.5 bg-purple-50 text-purple-700 font-bold rounded">
                      ルール: {layout.payload?.groupType === 'none' ? '班なし' : layout.payload?.groupType === 'custom' ? 'カスタム班' : layout.payload?.groupType === '4person' ? '4人班' : '6人班'}
                    </span>
                  </div>
                </div>

                {/* 操作アクション */}
                <div className="border-t border-slate-100 mt-5 pt-3.5 flex justify-between items-center gap-2">
                  <div className="flex gap-1">
                    <button 
                      onClick={() => handleRenameLayout(layout.id, layout.title)}
                      className="text-slate-500 hover:text-slate-800 text-xs font-bold px-2.5 py-1.5 rounded-lg hover:bg-slate-100 transition"
                    >
                      ✏️ 名前変更
                    </button>
                    <button 
                      onClick={() => handleDeleteLayout(layout.id, layout.title)}
                      className="text-rose-600 hover:text-rose-700 text-xs font-bold px-2.5 py-1.5 rounded-lg hover:bg-rose-50 transition"
                    >
                      ❌ 削除
                    </button>
                  </div>
                  
                  <button 
                    onClick={() => handleLoadLayout(layout)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black px-4 py-2 rounded-xl shadow-3xs transition active:scale-95"
                  >
                    🔄 この座席を読み込む
                  </button>
                </div>

              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}