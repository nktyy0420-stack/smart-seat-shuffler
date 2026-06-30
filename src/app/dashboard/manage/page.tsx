'use client';

import { useState, useEffect, Suspense } from 'react';

interface Student {
  id: string;
  num: string;
  name: string;
  furigana: string;
  gender: string;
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
  // --- 💡 以下の状態も一緒にまるごと保存できるように拡張します ---
  studentDuties?: Record<string, string>;
  studentCleanings?: Record<string, string>;
  customGroupMap?: Record<string, string>;
  customGroupPresets?: string[];
  dutyPreset?: string[];
  cleaningPreset?: string[];
  brokenNameIds?: Record<string, boolean>;
  studentFontScales?: Record<string, number>;
  groupType?: 'none' | '4person' | '6person' | 'custom';
}

// 💡 複数保存用のローカルストレージアイテムインターフェース
interface LoggedLayout {
  id: string;
  title: string;
  updatedAt: string;
  payload: SavedPayload;
}

function ManageStageFallback() {
  return <div className="min-h-screen bg-slate-100 flex items-center justify-center font-bold text-emerald-800">管理ステージを準備中...</div>;
}

function ManageStage() {
  const [payload, setPayload] = useState<SavedPayload | null>(null);
  const [isLoaded, setIsLoaded] = useState(false); 
  
  const [groupType, setGroupType] = useState<'none' | '4person' | '6person' | 'custom'>('none');
  
  const [customGroupPresets, setCustomGroupPresets] = useState<string[]>(['1班', '2班', '3班', '4班', '5班', '6班']);
  const [selectedCustomGroupName, setSelectedCustomGroupName] = useState<string>('1班');
  const [newCustomGroupInput, setNewCustomGroupInput] = useState<string>('');
  const [customGroupMap, setCustomGroupMap] = useState<Record<string, string>>({});

  const [isTeacherView, setIsTeacherView] = useState(false); 
  
  const [studentDuties, setStudentDuties] = useState<Record<string, string>>({}); 
  const [studentCleanings, setStudentCleanings] = useState<Record<string, string>>({}); 
  
  const [studentFontScales, setStudentFontScales] = useState<Record<string, number>>({});
  const [brokenNameIds, setBrokenNameIds] = useState<Record<string, boolean>>({}); 

  const [stampMode, setStampMode] = useState<'none' | 'duty' | 'cleaning' | 'customGroup' | 'lineBreak'>('none');
  const [selectedDuty, setSelectedDuty] = useState<string>('班長'); 
  const [selectedCleaning, setSelectedCleaning] = useState<string>('🧹 教室前方'); 

  const [showNum, useStateNum] = useState(true);
  const [showFurigana, setShowFurigana] = useState(true);
  const [showDuty, setShowDuty] = useState(true);
  const [showCleaning, setShowCleaning] = useState(true);

  const [customDutyInput, setCustomDutyInput] = useState('');
  const [customCleaningInput, setCustomCleaningInput] = useState('');
  
  const [dutyPreset, setDutyPreset] = useState(['班長', '名札', '生活記録', ]);
  const [cleaningPreset, setCleaningPreset] = useState(['教室ほうき', '教室雑巾', '廊下', '黒板', ]);

  const [editingDuty, setEditingDuty] = useState<string | null>(null);
  const [editingDutyValue, setEditingDutyValue] = useState('');
  const [editingCleaning, setEditingCleaning] = useState<string | null>(null);
  const [editingCleaningValue, setEditingCleaningValue] = useState('');

  const [editingCustomGroup, setEditingCustomGroup] = useState<string | null>(null);
  const [editingCustomGroupValue, setEditingCustomGroupValue] = useState('');

  const colorPalette = [
    'border-blue-400 bg-blue-50/60 text-blue-900 ring-2 ring-blue-100/50',
    'border-emerald-400 bg-emerald-50/60 text-emerald-900 ring-2 ring-emerald-100/50',
    'border-purple-400 bg-purple-50/60 text-purple-900 ring-2 ring-purple-100/50',
    'border-amber-400 bg-amber-50/60 text-amber-900 ring-2 ring-amber-100/50',
    'border-rose-400 bg-rose-50/60 text-rose-900 ring-2 ring-rose-100/50',
    'border-cyan-400 bg-cyan-50/60 text-cyan-900 ring-2 ring-cyan-100/50',
  ];

  // 💡 初回読み込み時に過去の保存からの復元か、AI直後かを判定
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const rawData = localStorage.getItem('smart_seat_layout');
      if (rawData) {
        try { 
          const decoded: SavedPayload = JSON.parse(rawData); 
          setPayload(decoded); 

          // 履歴から読み込まれた場合に各種スタンプ設定や配置データを復元
          if (decoded.groupType) setGroupType(decoded.groupType);
          if (decoded.studentDuties) setStudentDuties(decoded.studentDuties);
          if (decoded.studentCleanings) setStudentCleanings(decoded.studentCleanings);
          if (decoded.customGroupMap) setCustomGroupMap(decoded.customGroupMap);
          if (decoded.customGroupPresets) setCustomGroupPresets(decoded.customGroupPresets);
          if (decoded.dutyPreset) setDutyPreset(decoded.dutyPreset);
          if (decoded.cleaningPreset) setCleaningPreset(decoded.cleaningPreset);
          if (decoded.brokenNameIds) setBrokenNameIds(decoded.brokenNameIds);
          if (decoded.studentFontScales) setStudentFontScales(decoded.studentFontScales);
        } catch (e) {}
      }
      setIsLoaded(true); 
    }
  }, []);

  // 💡 追加：現在の状態に「名前をつけて保存」する関数
  const handleSaveLayout = () => {
    if (!payload) return;
    const title = prompt('この座席レイアウトの保存名を入力してください：\n（例：1学期 6月席替え）');
    if (!title || !title.trim()) return;

    // 現在の最新のすべての状態をひとつのオブジェクトにまとめる
    const currentPayload: SavedPayload = {
      ...payload,
      groupType,
      studentDuties,
      studentCleanings,
      customGroupMap,
      customGroupPresets,
      dutyPreset,
      cleaningPreset,
      brokenNameIds,
      studentFontScales
    };

    const newLayout: LoggedLayout = {
      id: 'layout_' + Date.now(),
      title: title.trim(),
      updatedAt: new Date().toLocaleString('ja-JP'),
      payload: currentPayload
    };

    try {
      const existingRaw = localStorage.getItem('smart_seat_saved_list');
      const existingList: LoggedLayout[] = existingRaw ? JSON.parse(existingRaw) : [];
      existingList.unshift(newLayout); // 新しいものを先頭に追加
      localStorage.setItem('smart_seat_saved_list', JSON.stringify(existingList));
      alert(`「${title}」として正常に保存しました！\n「📦 保存データ一覧」からいつでも呼び出せます。`);
    } catch (e) {
      alert('保存に失敗しました。容量制限の可能性があります。');
    }
  };

  if (!isLoaded) return <ManageStageFallback />;
  
  if (!payload || !payload.seats || payload.seats.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <h2 className="text-lg font-bold text-slate-800">座席データが見つかりません</h2>
        <button onClick={() => window.location.href = '/dashboard/shuffle'} className="mt-4 bg-emerald-600 text-white text-xs font-bold py-2 px-6 rounded-xl">🔄 シャッフル画面へ移動</button>
      </div>
    );
  }

  const { cols, rows, seats } = payload;

  const handleSeatClick = (e: React.MouseEvent, seatIndex: number) => {
    e.stopPropagation(); 
    const student = seats[seatIndex]?.currentStudent;
    if (!student) return;

    if (stampMode === 'duty') {
      setStudentDuties(prev => (prev[student.id] === selectedDuty ? { ...prev, [student.id]: '' } : { ...prev, [student.id]: selectedDuty }));
    } else if (stampMode === 'cleaning') {
      setStudentCleanings(prev => (prev[student.id] === selectedCleaning ? { ...prev, [student.id]: '' } : { ...prev, [student.id]: selectedCleaning }));
    } else if (stampMode === 'customGroup' && groupType === 'custom') {
      setCustomGroupMap(prev => (prev[student.id] === selectedCustomGroupName ? { ...prev, [student.id]: '' } : { ...prev, [student.id]: selectedCustomGroupName }));
    } else if (stampMode === 'lineBreak') {
      setBrokenNameIds(prev => ({ ...prev, [student.id]: !prev[student.id] }));
    }
  };

  const changeFontSizeScale = (e: React.MouseEvent, studentId: string, direction: 'up' | 'down') => {
    e.stopPropagation(); 
    setStudentFontScales(prev => {
      const current = prev[studentId] || 1.0;
      const next = direction === 'up' ? Math.min(current + 0.1, 1.5) : Math.max(current - 0.1, 0.4);
      return { ...prev, [studentId]: parseFloat(next.toFixed(1)) };
    });
  };

  const addCustomDuty = () => {
    if (!customDutyInput.trim()) return;
    setDutyPreset([...dutyPreset, customDutyInput.trim()]);
    setSelectedDuty(customDutyInput.trim());
    setStampMode('duty');
    setCustomDutyInput('');
  };

  const removeCustomDuty = (target: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!confirm(`「${target}」スタンプを削除しますか？\n（配置済みの生徒の文字は消えません）`)) return;
    const filtered = dutyPreset.filter(d => d !== target);
    setDutyPreset(filtered);
    if (selectedDuty === target) {
      if (filtered.length > 0) setSelectedDuty(filtered[0]);
      else setStampMode('none');
    }
  };

  const saveEditDuty = (oldValue: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newValue = editingDutyValue.trim();
    if (!newValue) return;
    
    const updated = dutyPreset.map(d => d === oldValue ? newValue : d);
    setDutyPreset(updated);
    if (selectedDuty === oldValue) setSelectedDuty(newValue);
    
    setStudentDuties(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(key => {
        if (next[key] === oldValue) next[key] = newValue;
      });
      return next;
    });
    
    setEditingDuty(null);
  };

  const addCustomCleaning = () => {
    if (!customCleaningInput.trim()) return;
    setCleaningPreset([...cleaningPreset, customCleaningInput.trim()]);
    setSelectedCleaning(customCleaningInput.trim());
    setStampMode('cleaning');
    setCustomCleaningInput('');
  };

  const removeCustomCleaning = (target: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!confirm(`「${target}」スタンプを削除しますか？\n（配置済みの生徒の文字は消えません）`)) return;
    const filtered = cleaningPreset.filter(c => c !== target);
    setCleaningPreset(filtered);
    if (selectedCleaning === target) {
      if (filtered.length > 0) setSelectedCleaning(filtered[0]);
      else setStampMode('none');
    }
  };

  const saveEditCleaning = (oldValue: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newValue = editingCleaningValue.trim();
    if (!newValue) return;

    const updated = cleaningPreset.map(c => c === oldValue ? newValue : c);
    setCleaningPreset(updated);
    if (selectedCleaning === oldValue) setSelectedCleaning(newValue);

    setStudentCleanings(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(key => {
        if (next[key] === oldValue) next[key] = newValue;
      });
      return next;
    });

    setEditingCleaning(null);
  };

  const addCustomGroupName = () => {
    const trimmed = newCustomGroupInput.trim();
    if (!trimmed) return;
    if (!customGroupPresets.includes(trimmed)) {
      setCustomGroupPresets([...customGroupPresets, trimmed]);
    }
    setSelectedCustomGroupName(trimmed);
    setStampMode('customGroup');
    setNewCustomGroupInput('');
  };

  const removeCustomGroupName = (nameToRemove: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!confirm(`カスタム班「${nameToRemove}」を削除しますか？\n（すでに配置されている生徒の班設定は解除されます）`)) return;
    
    const filtered = customGroupPresets.filter(name => name !== nameToRemove);
    setCustomGroupPresets(filtered);
    
    setCustomGroupMap(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(key => {
        if (next[key] === nameToRemove) next[key] = '';
      });
      return next;
    });

    if (selectedCustomGroupName === nameToRemove) {
      if (filtered.length > 0) setSelectedCustomGroupName(filtered[0]);
      else setStampMode('none');
    }
  };

  const saveEditCustomGroupName = (oldValue: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newValue = editingCustomGroupValue.trim();
    if (!newValue || newValue === oldValue) {
      setEditingCustomGroup(null);
      return;
    }

    const updated = customGroupPresets.map(name => name === oldValue ? newValue : name);
    setCustomGroupPresets(updated);
    if (selectedCustomGroupName === oldValue) setSelectedCustomGroupName(newValue);

    setCustomGroupMap(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(key => {
        if (next[key] === oldValue) next[key] = newValue;
      });
      return next;
    });

    setEditingCustomGroup(null);
  };

  const getGroupInfo = (index: number, studentId?: string) => {
    if (groupType === 'none') return null;
    let groupName = '';
    let paletteIndex = 0;
    if (groupType === 'custom') {
      if (!studentId || !customGroupMap[studentId]) return null;
      groupName = customGroupMap[studentId];
      paletteIndex = customGroupPresets.indexOf(groupName);
      if (paletteIndex === -1) paletteIndex = 0;
    } else {
      const r = Math.floor(index / cols);
      const c = index % cols;
      const rightBasedC = (cols - 1) - c; 
      let groupNum = 1;
      if (groupType === '4person') {
        groupNum = (Math.floor(rightBasedC / 2) * Math.ceil(rows / 2)) + Math.floor(r / 2) + 1;
      } else if (groupType === '6person') {
        groupNum = (Math.floor(rightBasedC / 2) * Math.ceil(rows / 3)) + Math.floor(r / 3) + 1;
      }
      groupName = `${groupNum}班`;
      paletteIndex = groupNum - 1;
    }
    if (!groupName) return null;
    return { num: groupName, color: colorPalette[paletteIndex % colorPalette.length] };
  };

  const renderStudentName = (student: Student, isBroken: boolean) => {
    if (!isBroken) {
      return <span className={`fit-name-text print-student-name tracking-tight ${student.name.length >= 8 ? 'long-name' : ''}`}>{student.name}</span>;
    }
    const parts = student.name.split(/[\s ]+/);
    if (parts.length > 1) {
      return (
        <div className="flex flex-col text-center leading-tight">
          <span className="fit-name-text print-student-name tracking-tight text-[11px] md:text-[13px]">{parts[0]}</span>
          <span className="fit-name-text print-student-name tracking-tight text-[11px] md:text-[13px]">{parts.slice(1).join(' ')}</span>
        </div>
      );
    }
    const mid = Math.ceil(student.name.length / 2);
    return (
      <div className="flex flex-col text-center leading-tight">
        <span className="fit-name-text print-student-name tracking-tight text-[11px] md:text-[13px]">{student.name.substring(0, mid)}</span>
        <span className="fit-name-text print-student-name tracking-tight text-[11px] md:text-[13px]">{student.name.substring(mid)}</span>
      </div>
    );
  };

  const BlackboardComponent = () => (
    <div className="w-full bg-slate-800 text-white border-2 border-slate-900 py-3 text-center font-black text-sm tracking-widest shadow-sm shrink-0 rounded-xl print:bg-white print:border-3 print:border-black print:text-black">
      {isTeacherView ? '⬆️ 手前（教卓視点）：黒板 ⬆️' : '⬇️ 前方：黒板・教卓 ⬇️'}
    </div>
  );

  return (
    <div 
      onClick={() => { setStampMode('none'); setEditingDuty(null); setEditingCleaning(null); setEditingCustomGroup(null); }}
      className="h-screen bg-slate-50 text-slate-800 flex flex-col font-sans overflow-hidden print:bg-white print:h-screen print:overflow-hidden select-none"
    >
      <style jsx global>{`
        @page { size: A4 landscape; margin: 6mm; }
        * { box-sizing: border-box !important; }
        .fit-name-text { font-size: clamp(11px, 1.35vw, 18px) !important; line-height: 1.2; font-weight: 800; white-space: nowrap !important; text-overflow: clip !important; }
        .fit-name-text.long-name { font-size: clamp(8px, 1.05vw, 13px) !important; display: inline-block; max-width: 100%; }
        .responsive-furigana { font-size: clamp(8px, 0.7vw, 10px) !important; line-height: 1; }
        .responsive-num { font-size: clamp(9px, 1.0vw, 12px) !important; }
        .responsive-badge { font-size: clamp(7px, 0.65vw, 9px) !important; padding: 1px clamp(3px, 0.4vw, 5px) !important; }
        .size-controller { opacity: 0; transition: opacity 0.15s ease; }
        .seat-card-hover:hover .size-controller { opacity: 1; }
        .grid-container-sturdy { display: grid !important; grid-template-rows: repeat(${rows}, minmax(0, 1fr)) !important; grid-template-columns: repeat(var(--grid-cols), minmax(0, 1fr)) !important; gap: 14px !important; padding: 10px !important; }
        .sturdy-card-item { background-clip: padding-box !important; height: 100% !important; width: 100% !important; }
        @media print {
          .print-hidden { display: none !important; }
          body, html { height: 100vh !important; overflow: hidden !important; background: white !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .print-wrapper { width: 100vw !important; height: 100vh !important; display: flex !important; align-items: center !important; justify-content: center !important; margin: 0 !important; padding: 0 !important; }
          .print-container { width: 98vw !important; height: 93vh !important; display: flex !important; flex-direction: column !important; justify-content: center !important; }
          .print-grid { flex: 1 1 auto !important; height: 0 !important; display: grid !important; grid-template-rows: repeat(${rows}, minmax(0, 1fr)) !important; grid-template-columns: repeat(var(--grid-cols), minmax(0, 1fr)) !important; gap: 12px !important; border: none !important; background: transparent !important; }
          .print-seat-card { border: 2.5px solid #1e293b !important; border-radius: 16px !important; background-color: #ffffff !important; height: 100% !important; padding: 6px 4px !important; display: flex !important; flex-direction: column !important; justify-content: space-between !important; box-shadow: none !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .print-student-name { font-size: clamp(12pt, 2vw, 15pt) !important; font-weight: 900 !important; color: #000000 !important; line-height: 1.1 !important; }
          .print-student-num { font-size: clamp(9pt, 1.5vw, 11pt) !important; font-weight: 700 !important; color: #475569 !important; }
          .print-badge-item-duty { font-size: 7.5pt !important; font-weight: 800 !important; border: 1px solid #2563eb !important; padding: 1px 4px !important; border-radius: 4px !important; background: #eff6ff !important; color: #1e40af !important; }
          .print-badge-item-cleaning { font-size: 7.5pt !important; font-weight: 800 !important; border: 1px solid #d97706 !important; padding: 1px 4px !important; border-radius: 4px !important; background: #fffbeb !important; color: #92400e !important; }
          .print-empty-hidden { border: none !important; background: transparent !important; opacity: 0 !important; pointer-events: none !important; }
        }
      `}</style>
      
      {/* 🧭 トップヘッダー */}
      <header onClick={(e) => e.stopPropagation()} className="bg-white border-b border-slate-200 px-6 py-3.5 flex flex-col md:flex-row justify-between items-center shrink-0 shadow-2xs print:hidden gap-4">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🖨️</span>
          <h1 className="text-base font-black text-slate-800 tracking-tight">席替えシステム 〈③ 係入力・印刷プレビュー〉</h1>
        </div>

        <nav className="flex items-center bg-slate-100 p-1.5 rounded-2xl border border-slate-200 gap-1.5 shadow-2xs">
          <button type="button" onClick={() => window.location.href = '/dashboard/students'} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition duration-150">📋 ① 生徒設定</button>
          <button type="button" onClick={() => window.location.href = '/dashboard/shuffle'} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition duration-150">🎲 ② AIシャッフル</button>
          <button type="button" className="px-4 py-2 rounded-xl text-xs font-black bg-white text-emerald-700 shadow-sm border border-slate-200/80">🖨️ ③ 係・印刷</button>
          <button type="button" onClick={() => window.location.href = '/dashboard/presentation'} className="px-4 py-2 rounded-xl text-xs font-bold text-purple-600 hover:bg-purple-50 transition duration-150">🚀 ④ 発表画面</button>
          {/* 💡 ナビゲーションに保存データ一覧へのリンクを追加 */}
          <button type="button" onClick={() => window.location.href = '/dashboard/saved-layouts'} className="px-4 py-2 rounded-xl text-xs font-bold text-amber-600 hover:bg-amber-50 transition duration-150">📦 保存データ一覧</button>
        </nav>

        {/* 💡 ボタンレイアウトを変更（保存ボタンを新設） */}
        <div className="flex items-center gap-2">
          <button onClick={handleSaveLayout} className="bg-amber-500 hover:bg-amber-600 text-white font-black px-5 py-3 rounded-xl text-sm transition shadow-md cursor-pointer active:scale-98">
            💾 名前をつけて保存
          </button>
          <button onClick={() => window.print()} className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:shadow-lg text-white font-black px-6 py-3 rounded-xl text-sm transition shadow-md cursor-pointer active:scale-98">
            🖨️ A4印刷
          </button>
        </div>
      </header>

      {/* ⚙️ 操作コントロールパネル */}
      <div onClick={(e) => e.stopPropagation()} className="bg-white border-b border-slate-200 p-4 grid grid-cols-1 md:grid-cols-4 gap-4 text-sm print:hidden shrink-0 max-h-[35vh] overflow-y-auto shadow-2xs">
        {/* ① 班設定 */}
        <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 flex flex-col justify-between gap-3 shadow-3xs">
          <span className="font-black block text-slate-600 uppercase tracking-wider text-xs">👥 ① 班のルール</span>
          <div className="flex flex-wrap gap-1.5">
            {['none', '4person', '6person', 'custom'].map(t => (
              <button key={t} type="button" onClick={() => { setGroupType(t as any); setStampMode(t === 'custom' ? 'customGroup' : 'none'); }} className={`px-3 py-2 rounded-xl border text-xs font-black transition cursor-pointer ${groupType === t ? 'bg-slate-800 text-white border-slate-800 shadow-sm' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'}`}>{t === 'none' ? 'なし' : t === 'custom' ? 'カスタム' : t === '4person' ? '4人班' : '6人班'}</button>
            ))}
          </div>
          {groupType === 'custom' && (
            <div className="flex gap-1.5 overflow-x-auto pb-1 max-w-full scrollbar-thin">
              {customGroupPresets.map(name => (
                <div key={name} className="relative group shrink-0">
                  {editingCustomGroup === name ? (
                    <div className="flex items-center bg-white border border-slate-400 rounded-lg p-0.5 gap-1 shadow-xs">
                      <input type="text" value={editingCustomGroupValue} onChange={e => setEditingCustomGroupValue(e.target.value)} className="w-14 px-1 py-0.5 text-[11px] font-bold focus:outline-none" />
                      <button type="button" onClick={(e) => saveEditCustomGroupName(name, e)} className="text-[10px] bg-slate-700 text-white px-1 py-0.5 rounded font-bold">✓</button>
                    </div>
                  ) : (
                    <>
                      <button 
                        type="button" 
                        onClick={() => { setStampMode('customGroup'); setSelectedCustomGroupName(name); }} 
                        className={`px-2.5 py-1.5 pr-7 rounded-lg border text-xs font-bold whitespace-nowrap shadow-3xs transition ${selectedCustomGroupName === name && stampMode === 'customGroup' ? 'bg-slate-700 text-white border-slate-700 shadow-sm' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'}`}
                      >
                        {name}
                      </button>
                      <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5 bg-slate-100 rounded p-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button type="button" onClick={(e) => { e.stopPropagation(); setEditingCustomGroup(name); setEditingCustomGroupValue(name); }} className="text-[8px] hover:bg-slate-200 p-px rounded" title="編集">✏️</button>
                        <button type="button" onClick={(e) => removeCustomGroupName(name, e)} className="text-[8px] text-rose-600 hover:bg-rose-50 p-px rounded" title="削除">❌</button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
          {groupType === 'custom' && (
            <div className="flex gap-2">
              <input type="text" value={newCustomGroupInput} onChange={e => setNewCustomGroupInput(e.target.value)} placeholder="新しい班名（例：7班）..." className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-slate-500" />
              <button onClick={addCustomGroupName} className="bg-slate-700 hover:bg-slate-800 text-white px-3 py-1.5 rounded-xl font-black text-xs shadow-3xs">追加</button>
            </div>
          )}
        </div>

        {/* ② 係スタンプ */}
        <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 flex flex-col justify-between gap-3 shadow-3xs">
          <span className="font-black block text-slate-600 uppercase tracking-wider text-xs">📌 ② 係スタンプ</span>
          <div className="flex gap-1.5 overflow-x-auto pb-1 max-w-full scrollbar-thin">
            {dutyPreset.map(d => (
              <div key={d} className="relative group shrink-0">
                {editingDuty === d ? (
                  <div className="flex items-center bg-white border border-blue-400 rounded-xl p-1 gap-1 shadow-xs">
                    <input type="text" value={editingDutyValue} onChange={e => setEditingDutyValue(e.target.value)} className="w-16 px-1 py-0.5 text-xs font-bold focus:outline-none" />
                    <button type="button" onClick={(e) => saveEditDuty(d, e)} className="text-[10px] bg-blue-600 text-white px-1.5 py-0.5 rounded font-bold">✓</button>
                  </div>
                ) : (
                  <>
                    <button 
                      type="button" 
                      onClick={() => { setStampMode('duty'); setSelectedDuty(d); }} 
                      className={`px-3.5 py-2 pr-7 rounded-xl border text-xs font-black whitespace-nowrap shadow-3xs transition ${selectedDuty === d && stampMode === 'duty' ? 'bg-blue-600 text-white border-blue-600 shadow-sm' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'}`}
                    >
                      {d}
                    </button>
                    <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5 bg-slate-100 rounded p-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button type="button" onClick={(e) => { e.stopPropagation(); setEditingDuty(d); setEditingDutyValue(d); }} className="text-[8px] hover:bg-slate-200 p-px rounded" title="編集">✏️</button>
                      <button type="button" onClick={(e) => removeCustomDuty(d, e)} className="text-[8px] text-rose-600 hover:bg-rose-50 p-px rounded" title="削除">❌</button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input type="text" value={customDutyInput} onChange={e => setCustomDutyInput(e.target.value)} placeholder="新しい係名を入力..." className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-blue-500" />
            <button onClick={addCustomDuty} className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-xl font-black text-xs shadow-3xs">追加</button>
          </div>
        </div>

        {/* ③ 清掃場所スタンプ */}
        <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 flex flex-col justify-between gap-3 shadow-3xs">
          <span className="font-black block text-slate-600 uppercase tracking-wider text-xs">🧹 ③ 清掃スタンプ</span>
          <div className="flex gap-1.5 overflow-x-auto pb-1 max-w-full scrollbar-thin">
            {cleaningPreset.map(c => (
              <div key={c} className="relative group shrink-0">
                {editingCleaning === c ? (
                  <div className="flex items-center bg-white border border-amber-400 rounded-xl p-1 gap-1 shadow-xs">
                    <input type="text" value={editingCleaningValue} onChange={e => setEditingCleaningValue(e.target.value)} className="w-16 px-1 py-0.5 text-xs font-bold focus:outline-none" />
                    <button type="button" onClick={(e) => saveEditCleaning(c, e)} className="text-[10px] bg-amber-600 text-white px-1.5 py-0.5 rounded font-bold">✓</button>
                  </div>
                ) : (
                  <>
                    <button 
                      type="button" 
                      onClick={() => { setStampMode('cleaning'); setSelectedCleaning(c); }} 
                      className={`px-3.5 py-2 pr-7 rounded-xl border text-xs font-black whitespace-nowrap shadow-3xs transition ${selectedCleaning === c && stampMode === 'cleaning' ? 'bg-amber-600 text-white border-amber-600 shadow-sm' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'}`}
                    >
                      {c}
                    </button>
                    <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5 bg-slate-100 rounded p-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button type="button" onClick={(e) => { e.stopPropagation(); setEditingCleaning(c); setEditingCleaningValue(c); }} className="text-[8px] hover:bg-slate-200 p-px rounded" title="編集">✏️</button>
                      <button type="button" onClick={(e) => removeCustomCleaning(c, e)} className="text-[8px] text-rose-600 hover:bg-rose-50 p-px rounded" title="削除">❌</button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input type="text" value={customCleaningInput} onChange={e => setCustomCleaningInput(e.target.value)} placeholder="新しい掃除場所..." className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-amber-500" />
            <button onClick={addCustomCleaning} className="bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-xl font-black text-xs shadow-3xs">追加</button>
          </div>
        </div>

        {/* ④ 表示項目切替 */}
        <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 flex flex-col justify-between gap-2 shadow-3xs">
          <span className="font-black block text-slate-600 text-xs">👁️ ④ 表示ON/OFF</span>
          <div className="grid grid-cols-2 gap-2 bg-white p-2.5 rounded-xl border border-slate-200">
            {[{v:showNum, s:useStateNum, l:'番号'},{v:showFurigana, s:setShowFurigana, l:'かな'},{v:showDuty, s:setShowDuty, l:'係項目'},{v:showCleaning, s:setShowCleaning, l:'掃除項目'}].map(i=>(
              <label key={i.l} className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 p-1 hover:bg-slate-50 rounded-lg transition"><input type="checkbox" checked={i.v} onChange={e=>i.s(e.target.checked)} className="w-4 h-4 rounded text-emerald-600 border-slate-300 focus:ring-emerald-500" />{i.l}</label>
            ))}
          </div>
        </div>
      </div>

      {/* 💻 メインレイアウト */}
      <div className="print-wrapper flex-1 p-4 flex flex-col items-center justify-center overflow-y-auto min-h-0 mx-auto w-full bg-slate-50/40 print:bg-white relative">
        
        {/* 🎯 文字改行モード独立ボタン */}
        <div className="fixed bottom-10 right-10 flex flex-col items-end gap-3 print:hidden z-50">
          {stampMode === 'lineBreak' && (
            <div className="bg-indigo-600 text-white text-xs font-black px-3 py-1.5 rounded-full shadow-lg animate-bounce">
              改行モード実行中！座席をクリックしてね
            </div>
          )}
          <button 
            type="button" 
            onClick={(e) => { e.stopPropagation(); setStampMode(stampMode === 'lineBreak' ? 'none' : 'lineBreak'); }} 
            className={`w-16 h-16 rounded-full flex flex-col items-center justify-center shadow-2xl transition-all active:scale-90 cursor-pointer border-2 ${stampMode === 'lineBreak' ? 'bg-indigo-600 border-indigo-400 text-white ring-4 ring-indigo-200' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="text-2xl mb-1">🔤</span>
            <span className="text-[10px] font-black leading-tight">文字改行</span>
          </button>
        </div>

        <div className="print-container w-full max-w-6xl flex flex-col justify-center h-full gap-2" onClick={(e) => e.stopPropagation()}>
          <div className="w-full flex justify-end print-hidden">
            <button onClick={() => setIsTeacherView(!isTeacherView)} className="text-xs font-black px-4 py-2 bg-white border border-slate-300 rounded-xl shadow-2xs text-slate-700 hover:bg-slate-50 active:scale-95 transition cursor-pointer">{isTeacherView ? '👀 生徒視点に変更' : '🧑‍🏫 教卓視点に変更'}</button>
          </div>

          {!isTeacherView && <BlackboardComponent />}

          {/* 座席グリッド */}
          <div 
            className="print-grid grid-container-sturdy w-full flex-1 bg-white rounded-3xl border border-slate-200 shadow-xs print:border-none print:p-0 h-full min-h-0 items-center overflow-hidden" 
            style={{ 
                '--grid-cols': cols,
                 gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` 
            } as any}
          >
            {(isTeacherView ? [...seats].reverse() : seats).map((seat) => {
              if (!seat) return null;
              const student = seat.currentStudent;
              const group = getGroupInfo(seat.index, student?.id);
              const currentScale = student ? (studentFontScales[student.id] || 1.0) : 1.0;
              const isEmpty = seat.type === 'empty' || !student;

              return (
                <div 
                  key={`m-seat-${seat.index}`} 
                  onClick={(e) => handleSeatClick(e, seat.index)} 
                  className={`print-seat-card seat-card-hover sturdy-card-item bg-white border rounded-xl p-2 flex flex-col justify-between text-center transition-all min-h-0 relative select-none w-full ${
                    isEmpty ? 'opacity-0 pointer-events-none' : group ? group.color : 'border-slate-200 shadow-xs hover:border-slate-400 cursor-pointer'
                  } ${stampMode === 'lineBreak' && !isEmpty ? 'ring-4 ring-indigo-400 border-indigo-500 scale-[1.02]' : ''}`}
                >
                  {group && !isEmpty && <span className="absolute top-0.5 right-0.5 text-[7px] bg-slate-800 text-white px-1 py-0.5 rounded-sm font-bold z-10">{group.num}</span>}
                  {!isEmpty && student && (
                    <div className="h-full flex flex-col justify-between w-full overflow-hidden">
                      <div className="min-h-[14px] flex justify-center pt-0.5">
                        {showDuty && studentDuties[student.id] && <span className="responsive-badge print-badge-item-duty font-black bg-blue-600 text-white rounded truncate max-w-[90%]">{studentDuties[student.id]}</span>}
                      </div>
                      <div className="flex-1 flex flex-col justify-center px-1" style={{ transform: `scale(${currentScale})` }}>
                        {showFurigana && <span className="responsive-furigana print-student-furigana text-slate-400 block truncate font-medium tracking-tight mb-0.5">{student.furigana}</span>}
                        <div className="flex items-center justify-center min-w-0">
                          {showNum && <span className="responsive-num print-student-num text-slate-400 font-mono font-bold mr-1">{student.num}.</span>}
                          {renderStudentName(student, !!brokenNameIds[student.id])}
                        </div>
                      </div>
                      <div className="min-h-[14px] flex justify-center pb-0.5">
                        {showCleaning && studentCleanings[student.id] && <span className="responsive-badge print-badge-item-cleaning font-black bg-amber-600 text-white rounded truncate max-w-[90%]">{studentCleanings[student.id]}</span>}
                      </div>
                      <div className="size-controller print-hidden absolute bottom-0.5 left-0.5 flex gap-0.5 bg-slate-800/90 text-white rounded p-0.5 z-20">
                        <button type="button" onClick={(e) => changeFontSizeScale(e, student.id, 'down')} className="w-3.5 h-3.5 flex items-center justify-center font-bold bg-slate-700 rounded text-[9px] hover:bg-slate-600 active:scale-90">-</button>
                        <button type="button" onClick={(e) => changeFontSizeScale(e, student.id, 'up')} className="w-3.5 h-3.5 flex items-center justify-center font-bold bg-slate-700 rounded text-[9px] hover:bg-slate-600 active:scale-90">+</button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {isTeacherView && <BlackboardComponent />}
        </div>
      </div>
    </div>
  );
}

export default function ManagePage() { return <Suspense fallback={<ManageStageFallback />}><ManageStage /></Suspense>; }