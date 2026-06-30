'use client';

import { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { useRouter } from 'next/navigation';

interface Student {
  id: string;
  num: string;
  name: string;
}

interface SeatState {
  index: number;
  type: 'normal' | 'empty';
  currentStudent: Student | null;
}

interface SavedPayload {
  cols: number;
  rows: number;
  seats: SeatState[];
  students: Student[];
}

export default function PresentationPage() {
  const router = useRouter();
  const [payload, setPayload] = useState<SavedPayload | null>(null);
  const [displaySeats, setDisplaySeats] = useState<SeatState[]>([]);
  const [status, setStatus] = useState<'ready' | 'shuffling' | 'finished'>('ready');
  const shuffleIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // localStorageからデータを復元
  useEffect(() => {
    const rawData = localStorage.getItem('smart_seat_layout');
    if (rawData) {
      try {
        const decoded: SavedPayload = JSON.parse(rawData);
        setPayload(decoded);
        
        // 初期状態は名前を隠して「？」を表示
        const initial = decoded.seats.map(s => ({
          ...s,
          currentStudent: s.currentStudent ? { ...s.currentStudent, name: '？', num: '' } : null
        }));
        setDisplaySeats(initial);
      } catch (e) {
        console.error('データ読み込み失敗', e);
      }
    }
  }, []);

  if (!payload) {
    return (
      <div className="h-screen bg-slate-50 flex items-center justify-center font-bold text-slate-400">
        座席データを読み込んでいます...
      </div>
    );
  }

  const { cols, seats, students } = payload;

  // シャッフルスタート
  const startShuffle = () => {
    if (students.length === 0) return;
    setStatus('shuffling');

    shuffleIntervalRef.current = setInterval(() => {
      setDisplaySeats(prev =>
        prev.map(seat => {
          if (seat.type === 'empty' || !seat.currentStudent) return seat;
          const randomStudent = students[Math.floor(Math.random() * students.length)];
          return {
            ...seat,
            currentStudent: { ...seat.currentStudent, name: randomStudent.name, num: randomStudent.num }
          };
        })
      );
    }, 40);
  };

  // ストップ
  const stopShuffle = () => {
    if (shuffleIntervalRef.current) clearInterval(shuffleIntervalRef.current);
    setDisplaySeats(seats);
    setStatus('finished');

    // 🎉 シンプルな画面に映える爽やかな紙吹雪
    const duration = 2.0 * 1000;
    const end = Date.now() + duration;

    (function frame() {
      confetti({ particleCount: 4, angle: 60, spread: 55, origin: { x: 0, y: 0.8 }, colors: ['#3b82f6', '#10b981', '#f59e0b', '#64748b'] });
      confetti({ particleCount: 4, angle: 120, spread: 55, origin: { x: 1, y: 0.8 }, colors: ['#3b82f6', '#10b981', '#f59e0b', '#64748b'] });
      if (Date.now() < end) requestAnimationFrame(frame);
    }());
  };

  return (
    <div className="h-screen bg-slate-50 text-slate-800 flex flex-col p-6 font-sans select-none overflow-hidden relative presentation-container-root">
      
      {/* 💡 長い名前を絶対に1行で枠に収めるための魔法のCSS */}
      <style jsx global>{`
        .presentation-container-root { container-type: inline-size; }
        .p-name-flex-box {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          min-width: 0;
          white-space: nowrap !important;
          overflow: hidden;
        }
        .p-name-core-text {
          white-space: nowrap !important;
          text-overflow: clip !important;
          font-weight: 800;
          color: #1e293b;
          /* 通常時のサイズ（グリッド幅に合わせて最大化） */
          font-size: clamp(16px, 6.5cqw, 28px) !important;
          line-height: 1.2;
        }
        /* 8文字以上の長い名前用ルール：1行にガッチリロック */
        .p-name-core-text.long-name-lock {
          font-size: clamp(10px, 4.8cqw, 18px) !important;
          display: inline-block;
          max-width: 100%;
          transform: scale(0.96);
          transform-origin: center center;
          letter-spacing: -0.03em;
        }
      `}</style>

      {/* 📋 上部ヘッダー（無駄のないシンプルな白デザイン） */}
      <header className="flex justify-between items-center shrink-0 pb-4 mb-4 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-2">
            🪑 席替え発表
          </h1>
          <p className="text-xs text-slate-400 font-bold mt-0.5">プロジェクターに映してルーレットを回そう</p>
        </div>

        {/* コントロールボタン（無彩色・シンプル） */}
        <div className="flex gap-3">
          {status === 'ready' && (
            <button onClick={startShuffle} className="bg-blue-600 hover:bg-blue-700 text-white font-black px-8 py-3 rounded-xl text-base shadow-xs transition transform active:scale-95 cursor-pointer">
              🎰 スタート！
            </button>
          )}
          {status === 'shuffling' && (
            <button onClick={stopShuffle} className="bg-rose-600 hover:bg-rose-700 text-white font-black px-10 py-3 rounded-xl text-base shadow-xs transition transform active:scale-95 animate-pulse cursor-pointer">
              🛑 ストップ！！！
            </button>
          )}
          {status === 'finished' && (
            <button onClick={() => router.push('/dashboard/manage')} className="bg-white hover:bg-slate-100 text-slate-600 font-bold px-6 py-3 rounded-xl text-sm transition border border-slate-200 shadow-3xs cursor-pointer">
              ← 印刷画面へ戻る
            </button>
          )}
        </div>
      </header>

      {/* 🏫 メインエリア */}
      <main className="flex-1 flex flex-col justify-center items-center my-auto min-h-0 w-full">
        
        {/* ⬜️ 前方：シンプルなライトグレーの黒板・教卓表示 */}
        <div className="w-full max-w-md bg-slate-200/70 border border-slate-300 rounded-xl py-2 text-center mb-6 shadow-3xs shrink-0">
          <span className="text-xs font-bold tracking-[0.5em] ml-[0.5em] text-slate-500 font-sans">
            ⬇️ 前方：黒板・教卓 ⬇️
          </span>
        </div>

        {/* 🪑 座席グリッド（均等配置 ＆ 枠幅・高さを完全に統一） */}
        <div 
          className="w-full flex-1 grid gap-3 max-w-7xl h-full min-h-0"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {displaySeats.map((seat) => {
            if (!seat) return null;
            const student = seat.currentStudent;
            const isLongName = student ? (student.name.length >= 8) : false;

            return (
              <div
                key={`p-seat-${seat.index}`}
                className={`
                  w-full h-full rounded-xl flex flex-col justify-center items-center p-3 border border-slate-200 transition-all text-center min-h-0 relative aspect-[4/3]
                  ${seat.type === 'empty' ? 'opacity-0 pointer-events-none' : 'bg-white text-slate-800 shadow-3xs'}
                  ${status === 'shuffling' && seat.type !== 'empty' ? 'bg-slate-50 border-blue-500 scale-[0.98]' : ''}
                `}
              >
                {student && (
                  <div className="w-full flex flex-col items-center justify-center px-1">
                    {/* 出席番号（小さく、グレーで控えめに固定） */}
                    {status !== 'shuffling' && student.num ? (
                      <span className="text-[10px] md:text-xs font-mono font-bold text-slate-400 block mb-1">
                        No.{parseInt(student.num, 10)}
                      </span>
                    ) : (
                      <span className="text-[10px] md:text-xs block mb-1 opacity-0">No.00</span>
                    )}
                    
                    {/* 氏名コンテナ（枠サイズを壊さず自動縮小） */}
                    <div className="p-name-flex-box">
                      <span className={`fit-name-text p-name-core-text ${isLongName ? 'long-name-lock' : ''} ${status === 'shuffling' ? 'text-blue-600 font-black' : ''}`}>
                        {student.name}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </main>

      {/* 下部案内テキスト */}
      <footer className="text-center pt-4 text-[11px] font-bold text-slate-400 tracking-wider shrink-0">
        {status === 'ready' && '✨ ボタンを押すとシャッフルが始まります'}
        {status === 'shuffling' && '🔥 ドキドキ... 好きなタイミングでストップを押してね'}
        {status === 'finished' && '🎉 新しい座席が決定しました！'}
      </footer>
    </div>
  );
}