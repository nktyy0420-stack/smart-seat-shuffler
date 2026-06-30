'use client';

import { useState, useEffect } from 'react';

type SeatPreference = 'none' | 'front' | 'back' | 'left' | 'right';

interface Student {
  id: string;
  num: string;
  name: string;
  furigana: string;
  gender: string;
  preference?: SeatPreference;
  ngList?: string[];
  pairId?: string | null;
}

interface Seat {
  index: number;
  type: 'normal' | 'empty';
  currentStudent: Student | null;
  isLocked?: boolean;
}

export default function ShufflePage() {
  const [cols, setCols] = useState(6);
  const [rows, setRows] = useState(6);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [activeSelectIndex, setActiveSelectIndex] = useState<number | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem('smart_seat_layout');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const currentCols = parsed.cols || 6;
        const currentRows = parsed.rows || 6;
        setCols(currentCols);
        setRows(currentRows);

        let currentStudents = parsed.students || [];

        currentStudents = currentStudents.map((s: any) => {
          let pref: SeatPreference = 'none';
          if (s.preference) {
            pref = s.preference;
          } else if (s.isFront) {
            pref = 'front';
          }
          return {
            ...s,
            preference: pref,
            ngList: s.ngList || [],
            pairId: s.pairId || null
          };
        });

        if (parsed.needsReset === true) {
          currentStudents = currentStudents.map((s: Student) => ({ ...s, preference: 'none' as const }));
          const clearedSeats = (parsed.seats || []).map((s: any, idx: number) => ({
            index: s.index !== undefined ? s.index : idx,
            type: s.type || 'normal',
            currentStudent: null,
            isLocked: false
          }));

          setStudents(currentStudents);
          setSeats(clearedSeats);
          saveAll(clearedSeats, currentStudents, currentCols, currentRows);
          return;
        }

        setStudents(currentStudents);
        if (parsed.seats && parsed.seats.length === currentCols * currentRows) {
          const adaptedSeats = parsed.seats.map((s: any, idx: number) => ({
            index: s.index !== undefined ? s.index : idx,
            type: s.type || 'normal',
            currentStudent: s.currentStudent ? {
              ...s.currentStudent,
              preference: s.currentStudent.preference || 'none',
              ngList: s.currentStudent.ngList || [],
              pairId: s.currentStudent.pairId || null
            } : null,
            isLocked: s.isLocked || false
          }));
          setSeats(adaptedSeats);
        } else {
          generateEmptyLayout(currentCols, currentRows, currentStudents);
        }
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  const generateEmptyLayout = (c: number, r: number, currentStudents: Student[]) => {
    const total = c * r;
    const newSeats: Seat[] = Array.from({ length: total }, (_, i) => ({
      index: i,
      type: 'normal',
      currentStudent: null,
      isLocked: false
    }));
    setSeats(newSeats);
    localStorage.setItem('smart_seat_layout', JSON.stringify({ cols: c, rows: r, seats: newSeats, students: currentStudents, needsReset: false }));
  };

  const saveAll = (updatedSeats: Seat[], updatedStudents: Student[] = students, currentCols = cols, currentRows = rows) => {
    setSeats(updatedSeats);
    setStudents(updatedStudents);
    localStorage.setItem('smart_seat_layout', JSON.stringify({
      cols: currentCols,
      rows: currentRows,
      seats: updatedSeats,
      students: updatedStudents,
      needsReset: false
    }));
  };

  const handleGridSizeChange = (newRows: number, newCols: number) => {
    if (newRows < 1 || newCols < 1) return;
    setRows(newRows);
    setCols(newCols);
    generateEmptyLayout(newCols, newRows, students);
  };

  const cyclePreference = (studentId: string) => {
    const order: SeatPreference[] = ['none', 'front', 'back', 'left', 'right'];
    const updatedStudents = students.map(s => {
      if (s.id === studentId) {
        const currentIdx = order.indexOf(s.preference || 'none');
        const nextIdx = (currentIdx + 1) % order.length;
        return { ...s, preference: order[nextIdx] };
      }
      return s;
    });

    const targetStudent = updatedStudents.find(s => s.id === studentId);
    const updatedSeats = seats.map(seat => {
      if (seat.currentStudent && seat.currentStudent.id === studentId && targetStudent) {
        return {
          ...seat,
          currentStudent: { ...seat.currentStudent, preference: targetStudent.preference }
        };
      }
      return seat;
    });

    saveAll(updatedSeats, updatedStudents);
  };

  // 座席カード上で希望（前後左右）をピンポイント指定・トグルできる関数
  const setSpecificPreference = (studentId: string, pref: SeatPreference) => {
    const updatedStudents = students.map(s => {
      if (s.id === studentId) {
        const nextPref = s.preference === pref ? 'none' : pref;
        return { ...s, preference: nextPref };
      }
      return s;
    });

    const targetStudent = updatedStudents.find(s => s.id === studentId);
    const updatedSeats = seats.map(seat => {
      if (seat.currentStudent && seat.currentStudent.id === studentId && targetStudent) {
        return {
          ...seat,
          currentStudent: { ...seat.currentStudent, preference: targetStudent.preference }
        };
      }
      return seat;
    });

    saveAll(updatedSeats, updatedStudents);
  };

  const toggleSeatLock = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated: Seat[] = seats.map(s => {
      if (s.index === index && s.currentStudent) {
        return { ...s, isLocked: !s.isLocked };
      }
      return s;
    });
    saveAll(updated, students);
  };

  const getAssignedStudentIds = (currentSeats: Seat[]) => {
    return currentSeats
      .filter(s => s.currentStudent)
      .map(s => s.currentStudent!.id);
  };

  const handleShuffle = () => {
    if (students.length === 0) return;

    const lockedStudentIds = seats
      .filter(s => s.isLocked && s.currentStudent)
      .map(s => s.currentStudent!.id);

    const poolStudents = students.filter(s => !lockedStudentIds.includes(s.id));
    
    const targetSeatIndices = seats
      .filter(s => s.type === 'normal' && !s.isLocked)
      .map(s => s.index);

    if (targetSeatIndices.length < poolStudents.length) {
      alert(`配置可能な通常座席数が足りません！\n配置が必要な生徒: ${poolStudents.length}人 / 空き通常席: ${targetSeatIndices.length}席`);
      return;
    }

    let bestAssignment: { [seatIndex: number]: Student | null } = {};
    let bestScore = -999999;
    let bestNgErrors = 0;
    let bestPairErrors = 0;
    let bestPrefErrors = 0;

    for (let attempt = 0; attempt < 250; attempt++) {
      const currentAssignment: { [seatIndex: number]: Student | null } = {};
      
      seats.forEach(s => {
        currentAssignment[s.index] = s.isLocked ? s.currentStudent : null;
      });

      const shuffledStudents = [...poolStudents].sort(() => Math.random() - 0.5);
      const shuffledSeatIndices = [...targetSeatIndices].sort(() => Math.random() - 0.5);

      shuffledStudents.forEach((student, idx) => {
        if (idx < shuffledSeatIndices.length) {
          currentAssignment[shuffledSeatIndices[idx]] = student;
        }
      });

      let score = 0;
      let ngErrors = 0;
      let pairErrors = 0;
      let prefErrors = 0;

      seats.forEach(seat => {
        const student = currentAssignment[seat.index];
        if (!student) return;

        const currentRow = Math.floor(seat.index / cols);
        const currentCol = seat.index % cols;

        const pref = student.preference || 'none';
        if (pref === 'front') {
          if (currentRow <= 1) score += 200;
          else { prefErrors++; score -= 100; }
        } else if (pref === 'back') {
          if (currentRow >= rows - 2) score += 200;
          else { prefErrors++; score -= 100; }
        } else if (pref === 'left') {
          if (currentCol < cols / 2) score += 200;
          else { prefErrors++; score -= 100; }
        } else if (pref === 'right') {
          if (currentCol >= cols / 2) score += 200;
          else { prefErrors++; score -= 100; }
        }

        for (let rOffset = -1; rOffset <= 1; rOffset++) {
          for (let cOffset = -1; cOffset <= 1; cOffset++) {
            if (rOffset === 0 && cOffset === 0) continue;

            const nRow = currentRow + rOffset;
            const nCol = currentCol + cOffset;

            if (nRow >= 0 && nRow < rows && nCol >= 0 && nCol < cols) {
              const neighborIndex = nRow * cols + nCol;
              const neighborStudent = currentAssignment[neighborIndex];
              if (!neighborStudent) continue;

              if (student.ngList && student.ngList.includes(neighborStudent.id)) {
                ngErrors++;
                score -= 4000;
              }

              if (student.pairId === neighborStudent.id) {
                if (rOffset === 0 && Math.abs(cOffset) === 1) {
                  const minCol = Math.min(currentCol, nCol);
                  if (minCol % 2 === 0) {
                    score += 800; 
                  } else {
                    pairErrors++;
                    score -= 300;
                  }
                } else {
                  pairErrors++;
                  score -= 400;
                }
              }
            }
          }
        }

        if (student.pairId) {
          const hasPairInCorrectBlock = seats.some(s => {
            const st = currentAssignment[s.index];
            if (!st || st.id !== student.pairId) return false;
            const sRow = Math.floor(s.index / cols);
            const sCol = s.index % cols;
            return sRow === currentRow && Math.abs(sCol - currentCol) === 1 && Math.min(currentCol, sCol) % 2 === 0;
          });
          if (!hasPairInCorrectBlock) {
            pairErrors += 2;
            score -= 1500;
          }
        }
      });

      if (score > bestScore) {
        bestScore = score;
        bestAssignment = { ...currentAssignment };
        bestNgErrors = Math.floor(ngErrors / 2);
        bestPairErrors = Math.floor(pairErrors / 2);
        bestPrefErrors = prefErrors;
      }
    }

    const nextSeats = seats.map(s => ({
      ...s,
      currentStudent: bestAssignment[s.index] || null
    }));

    saveAll(nextSeats);

    if (bestNgErrors > 0 || bestPairErrors > 0 || bestPrefErrors > 0) {
      let msg = `⚠️ シャッフルを行いましたが、設定された条件が非常に厳しいため、一部の配置を妥協しました。\n\n【未達成の条件】\n`;
      if (bestNgErrors > 0) msg += `・NGペアが近くに配置された箇所: ${bestNgErrors}組\n`;
      if (bestPairErrors > 0) msg += `・指定ブロックのペア(1-2, 3-4, 5-6)になれなかった箇所: ${bestPairErrors}組\n`;
      if (bestPrefErrors > 0) msg += `・位置希望（前後左右）が叶わなかった生徒: ${bestPrefErrors}名\n`;
      
      msg += `\n💡 「① 生徒・条件設定」画面に戻り、設定を少し緩めるか、条件が重複しすぎていないか確認してください。`;
      alert(msg);
    }
  };

  const handleResetLayout = () => {
    if (!confirm('現在の配置と固定（ロック）をすべて解除して、初期状態に戻しますか？')) {
      return;
    }
    const resetSeats = seats.map(s => ({
      ...s,
      type: 'normal' as const,
      currentStudent: null,
      isLocked: false
    }));
    saveAll(resetSeats);
    setActiveSelectIndex(null);
  };

  const handleSeatClick = (index: number) => {
    const target = seats.find(s => s.index === index);
    if (!target) return;

    if (target.currentStudent) {
      if (target.isLocked) return;
      const updated = seats.map(s => s.index === index ? { ...s, type: 'empty' as const, currentStudent: null, isLocked: false } : s);
      saveAll(updated);
    } else if (target.type === 'empty') {
      const updated = seats.map(s => s.index === index ? { ...s, type: 'normal' as const, currentStudent: null, isLocked: false } : s);
      saveAll(updated);
    } else {
      setActiveSelectIndex(activeSelectIndex === index ? null : index);
    }
  };

  const toggleEmptySeatDirect = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = seats.map(s => s.index === index ? { ...s, type: 'empty' as const, currentStudent: null, isLocked: false } : s);
    saveAll(updated);
    setActiveSelectIndex(null);
  };

  const handleSelectStudentForSeat = (seatIndex: number, studentId: string) => {
    const selectedStudent = students.find(s => s.id === studentId);
    if (!selectedStudent) return;

    const updated = seats.map(s => {
      if (s.index === seatIndex) {
        return { ...s, currentStudent: selectedStudent, isLocked: true };
      }
      return s;
    });
    saveAll(updated);
    setActiveSelectIndex(null);
  };

  const handleRemoveStudentFromSeat = (seatIndex: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = seats.map(s => s.index === seatIndex ? { ...s, currentStudent: null, isLocked: false } : s);
    saveAll(updated);
  };

  const handleDragStart = (index: number) => {
    setDraggedIndex(index);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (dropIndex: number) => {
    if (draggedIndex === null || draggedIndex === dropIndex) return;

    const nextSeats = [...seats];
    const sourceSeat = nextSeats.find(s => s.index === draggedIndex);
    const targetSeat = nextSeats.find(s => s.index === dropIndex);

    if (sourceSeat && targetSeat && sourceSeat.type === 'normal' && targetSeat.type === 'normal') {
      const tempStudent = sourceSeat.currentStudent;
      sourceSeat.currentStudent = targetSeat.currentStudent;
      targetSeat.currentStudent = tempStudent;

      sourceSeat.isLocked = false;
      targetSeat.isLocked = false;

      saveAll(nextSeats);
    }
    setDraggedIndex(null);
  };

  const assignedIds = getAssignedStudentIds(seats);
  const unassignedStudents = students.filter(s => !assignedIds.includes(s.id));

  const getPrefBadge = (pref: SeatPreference) => {
    switch (pref) {
      case 'front': return { label: '前', style: 'bg-amber-500 border-amber-600 text-white' };
      case 'back': return { label: '後', style: 'bg-indigo-500 border-indigo-600 text-white' };
      case 'left': return { label: '左', style: 'bg-teal-500 border-teal-600 text-white' };
      case 'right': return { label: '右', style: 'bg-purple-500 border-purple-600 text-white' };
      default: return { label: '希望なし', style: 'bg-white border-slate-300 text-slate-500 hover:bg-slate-100' };
    }
  };

  return (
    <div className="h-screen w-screen bg-slate-100 flex flex-col font-sans overflow-hidden select-none">
      
      <style jsx global>{`
        .shuffle-name-text-wrapper {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          min-width: 0;
          overflow: hidden;
        }
        .shuffle-name-text-core {
          white-space: nowrap !important;
          text-overflow: clip !important;
        }
        .shuffle-name-text-core.is-long-name-detected {
          font-size: clamp(0.65rem, 1.25vw, 1.1rem) !important;
          display: inline-block;
          max-width: 100%;
          transform: scale(0.96);
          transform-origin: center center;
        }
      `}</style>

      {/* 🧭 トップヘッダー - いい感じの視認性の高いサイズ感に統一 */}
      <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex flex-col md:flex-row justify-between items-center shrink-0 shadow-2xs gap-4">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🎲</span>
          <h1 className="text-base font-black text-slate-800 tracking-tight">
            席替えシステム 〈② AIシャッフル・手動入れ替え調整〉
          </h1>
        </div>
        <nav className="flex items-center bg-slate-100 p-1.5 rounded-2xl border border-slate-200 gap-1.5 shadow-2xs">
          <button type="button" onClick={() => window.location.href = '/dashboard/students'} className="px-5 py-2 rounded-xl text-sm font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition duration-150">📋 ① 生徒・条件設定</button>
          <button type="button" className="px-5 py-2 rounded-xl text-sm font-black bg-white text-emerald-700 shadow-sm border border-slate-200/80">🎲 ② AIシャッフル・微調整</button>
          <button type="button" onClick={() => window.location.href = '/dashboard/manage'} className="px-5 py-2 rounded-xl text-sm font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition duration-150">🖨️ ③ 係入力・印刷プレビュー</button>
          <button type="button" onClick={() => window.location.href = '/dashboard/presentation'} className="px-5 py-2 rounded-xl text-sm font-bold text-purple-600 hover:bg-purple-50 transition duration-150">🚀 ④ 発表スクリーン</button>
        </nav>
      </header>

      <div className="flex-1 h-0 flex w-full p-4 gap-4 overflow-hidden">
        {/* 左サイドバー */}
        <div className="w-80 bg-white rounded-2xl border border-slate-200 p-4 flex flex-col shrink-0 shadow-xs overflow-hidden gap-3">
          
          <div className="shrink-0 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
            <h3 className="text-xs font-black text-slate-500 uppercase tracking-wider mb-2">🎛️ 教室の座席サイズ指定</h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-slate-400 font-bold mb-0.5">縦の行数（前後）</label>
                <input type="number" value={rows} onChange={(e) => handleGridSizeChange(Number(e.target.value), cols)} className="w-full bg-white border border-slate-200 rounded-lg p-1 text-xs font-black text-center" min="1" max="10" />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 font-bold mb-0.5">横の列数（左右）</label>
                <input type="number" value={cols} onChange={(e) => handleGridSizeChange(rows, Number(e.target.value))} className="w-full bg-white border border-slate-200 rounded-lg p-1 text-xs font-black text-center" min="1" max="10" />
              </div>
            </div>
          </div>

          <div className="shrink-0">
            <h3 className="text-sm font-black text-slate-700 flex items-center justify-between">
              <span>👥 クラス生徒一覧</span>
              <span className="text-[11px] bg-slate-100 px-2 py-0.5 rounded-md font-mono">{students.length}人</span>
            </h3>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
            {students.map((student) => {
              const isSeated = assignedIds.includes(student.id);
              const pref = student.preference || 'none';
              const badgeInfo = getPrefBadge(pref);
              
              return (
                <div 
                  key={student.id} 
                  className={`p-2 rounded-xl border flex items-center justify-between transition ${
                    isSeated
                      ? 'bg-slate-100/50 border-slate-200 opacity-50'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-1">
                    <span className="font-mono text-[9px] font-bold text-slate-400 shrink-0">No.{student.num}</span>
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="text-xs font-black text-slate-800 truncate max-w-[90px]">{student.name}</span>
                        {pref !== 'none' && (
                          <span className="text-[8px] font-extrabold bg-slate-800 text-white px-1 rounded-sm text-center min-w-[14px]">
                            {badgeInfo.label}
                          </span>
                        )}
                      </div>
                      <div className="flex gap-0.5 mt-0.5">
                        {student.pairId && <span className="text-[7px] font-extrabold bg-blue-50 text-blue-600 px-1 py-px rounded border border-blue-200 leading-none">🔗ペア</span>}
                        {student.ngList && student.ngList.length > 0 && <span className="text-[7px] font-extrabold bg-rose-50 text-rose-600 px-1 py-px rounded border border-rose-200 leading-none">🚨NG</span>}
                      </div>
                    </div>
                  </div>
                  
                  <button
                    type="button"
                    disabled={isSeated}
                    onClick={() => cyclePreference(student.id)}
                    className={`text-[9px] font-black px-2 py-1 rounded-md border transition tracking-tighter ${
                      isSeated
                        ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                        : badgeInfo.style
                    }`}
                  >
                    👁️ {pref === 'none' ? '希望設定' : `${badgeInfo.label}希望`}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t shrink-0 space-y-2">
            <button
              type="button"
              onClick={handleShuffle}
              className="w-full bg-linear-to-r from-emerald-600 to-teal-600 text-white font-black text-sm py-3.5 rounded-xl shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 active:scale-98 cursor-pointer"
            >
              🚀 席替えを実行する (AI)
            </button>
            <button
              type="button"
              onClick={handleResetLayout}
              className="w-full bg-white hover:bg-rose-50 border border-slate-200 text-slate-500 hover:text-rose-600 font-black text-xs py-2 rounded-xl transition flex items-center justify-center gap-1.5 active:scale-98 shadow-3xs cursor-pointer"
            >
              🔄 配置をすべてリセット
            </button>
          </div>
        </div>

        {/* 右メイン: 座席表 */}
        <div className="flex-1 bg-white rounded-2xl border border-slate-200 flex flex-col overflow-hidden shadow-xs h-full max-h-full">
          <div className="w-full p-3 bg-stone-800 text-stone-200 text-center font-bold text-sm tracking-widest shadow-md shrink-0 flex items-center justify-center gap-2">
            ⬇️ 前方：黒板 ⬇️
          </div>

          <div className="flex-1 p-6 overflow-hidden flex items-center justify-center bg-slate-50/40 min-h-0">
            <div 
              className="grid gap-3 p-6 bg-white border border-slate-200 rounded-3xl shadow-xs relative max-w-full max-h-full overflow-hidden"
              style={{
                gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
                width: '100%',
                height: '100%',
                aspectRatio: `${cols} / ${rows}`
              }}
            >
              {seats.map((seat) => {
                const isLongName = seat.currentStudent ? (seat.currentStudent.name.length >= 8) : false;

                return (
                  <div
                    key={seat.index}
                    onClick={() => handleSeatClick(seat.index)}
                    draggable={seat.type === 'normal' && seat.currentStudent !== null}
                    onDragStart={() => handleDragStart(seat.index)}
                    onDragOver={handleDragOver}
                    onDrop={() => handleDrop(seat.index)}
                    className={`group w-full h-full border border-slate-200 rounded-2xl flex flex-col items-center justify-center p-2 transition-all relative min-h-0 overflow-hidden bg-white shadow-xs ${
                      seat.type === 'empty'
                        ? 'bg-slate-50 border-dashed border-slate-200 text-slate-300 cursor-pointer'
                        : draggedIndex === seat.index
                          ? 'bg-slate-100 opacity-40 cursor-grabbing scale-95'
                          : seat.currentStudent
                            ? 'cursor-grab active:cursor-grabbing hover:border-slate-400 hover:shadow-md'
                            : 'bg-slate-50/50 border-dashed border-slate-200 text-slate-300 cursor-pointer hover:bg-slate-50'
                    }`}
                  >
                    {seat.type === 'empty' ? (
                      <span className="text-[12px] font-bold tracking-wider text-slate-400 select-none">× 空席</span>
                    ) : seat.currentStudent ? (
                      <div className="w-full h-full flex flex-col justify-center items-center relative py-0.5" onClick={(e) => e.stopPropagation()}>
                        
                        {/* 性別ピン留めアイコン */}
                        <span className="absolute top-0.5 right-1 text-[10px] opacity-40">
                          {seat.currentStudent.gender === '女' ? '🚺' : '🚹'}
                        </span>
                        
                        {/* メインの氏名と出席番号表示 */}
                        <div className="w-full text-center flex flex-col justify-center items-center min-h-0 flex-1">
                          {/* 上のフリガナ */}
                          <p className="text-[11px] font-medium text-slate-400 tracking-wide truncate w-full px-1 mb-0.5">
                            {seat.currentStudent.furigana}
                          </p>
                          
                          {/* 出席番号 ＋ 氏名 */}
                          <div className="shuffle-name-text-wrapper px-1">
                            <span className="text-sm md:text-base font-bold text-slate-400 font-mono shrink-0 mr-1.5">
                              {seat.currentStudent.num}.
                            </span>
                            <span className={`text-base md:text-xl font-bold text-slate-700 tracking-wide shuffle-name-text-core ${isLongName ? 'is-long-name-detected' : ''}`}>
                              {seat.currentStudent.name}
                            </span>
                          </div>
                        </div>

                        {/* 🛠️ シャッフル画面上の座席カード内で直感的に編集できる「前後左右」指定トグルボタン */}
                        <div className="flex justify-center gap-0.5 mt-0.5 mb-1 shrink-0">
                          {([
                            { key: 'front', label: '前', activeClass: 'bg-amber-500 text-white border-amber-600' },
                            { key: 'back', label: '後', activeClass: 'bg-indigo-500 text-white border-indigo-600' },
                            { key: 'left', label: '左', activeClass: 'bg-teal-500 text-white border-teal-600' },
                            { key: 'right', label: '右', activeClass: 'bg-purple-500 text-white border-purple-600' }
                          ] as const).map(b => (
                            <button
                              key={b.key}
                              type="button"
                              onClick={() => setSpecificPreference(seat.currentStudent!.id, b.key)}
                              className={`px-1 py-0.5 text-[9px] font-black rounded border transition ${
                                seat.currentStudent?.preference === b.key
                                  ? `${b.activeClass} shadow-3xs scale-105 font-extrabold`
                                  : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100 hover:text-slate-600'
                              }`}
                            >
                              {b.label}
                            </button>
                          ))}
                        </div>

                        {/* 条件サマリーバッジ（足元に配置） */}
                        <div className="flex gap-0.5 justify-center h-3.5 mt-0.5 mb-0.5 shrink-0 opacity-60">
                          {seat.currentStudent.pairId && (
                            <span className="bg-slate-100 text-slate-500 text-[8px] font-bold px-1 rounded-sm border">ペア</span>
                          )}
                          {seat.currentStudent.ngList && seat.currentStudent.ngList.length > 0 && (
                            <span className="bg-slate-100 text-slate-500 text-[8px] font-bold px-1 rounded-sm border">NG</span>
                          )}
                          {seat.isLocked && (
                            <span className="bg-amber-100 text-amber-700 text-[8px] font-bold px-1 rounded-sm border border-amber-200">固定</span>
                          )}
                        </div>

                        {/* 🛠️ ホバー操作ボタン */}
                        <div className="absolute inset-x-0 bottom-0 top-0 bg-white/95 flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-150 rounded-2xl">
                          <button
                            type="button"
                            onClick={(e) => handleRemoveStudentFromSeat(seat.index, e)}
                            className="text-xs bg-slate-100 hover:bg-rose-50 text-rose-600 font-bold px-2 py-1 rounded-lg border border-slate-200 transition shadow-3xs"
                            title="座席から外す"
                          >
                            ❌ 外す
                          </button>
                          <button
                            type="button"
                            onClick={(e) => toggleSeatLock(seat.index, e)}
                            className={`text-xs font-black px-3 py-1 rounded-lg transition shadow-3xs flex items-center gap-1 ${
                              seat.isLocked ? 'bg-amber-500 text-white border border-amber-600' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                            }`}
                          >
                            📌 {seat.isLocked ? '固定解除' : '位置固定'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* 空席枠 */
                      <div className="text-center flex flex-col items-center justify-center w-full h-full p-1 justify-between">
                        <span className="text-[11px] font-bold text-slate-300 select-none flex-1 flex items-center">＋ 固定</span>
                        <button
                          type="button"
                          onClick={(e) => toggleEmptySeatDirect(seat.index, e)}
                          className="text-[9px] font-bold text-slate-400 bg-slate-50 hover:bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md transition opacity-0 group-hover:opacity-100"
                        >
                          🚫 空席にする
                        </button>
                      </div>
                    )}

                    {/* PopUp Menu */}
                    {activeSelectIndex === seat.index && (
                      <div className="absolute z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-40 bg-white border border-slate-200 rounded-xl shadow-xl max-h-32 overflow-y-auto p-1">
                        <p className="text-[8px] text-slate-400 font-bold px-1.5 py-0.5 border-b mb-0.5">生徒を選択</p>
                        {unassignedStudents.length === 0 ? (
                          <p className="text-[8px] text-slate-400 p-1 text-center">全員配置済み</p>
                        ) : (
                          unassignedStudents.map(student => (
                            <button
                              key={student.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectStudentForSeat(seat.index, student.id);
                              }}
                              className="w-full text-left px-1.5 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100 rounded transition flex justify-between items-center"
                            >
                              <span>{student.num}. {student.name}</span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}