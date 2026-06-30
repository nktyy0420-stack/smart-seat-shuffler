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

export default function StudentsConfigPage() {
  const [students, setStudents] = useState<Student[]>([]);
  
  // フォーム用ステート
  const [num, setNum] = useState('');
  const [gender, setGender] = useState('未確定');
  const [name, setName] = useState('');
  const [furigana, setFurigana] = useState('');

  // モーダル管理用
  const [activeModalStudent, setActiveModalStudent] = useState<Student | null>(null);
  const [modalType, setModalType] = useState<'ng' | 'pair' | null>(null);

  // 編集用ステート
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editNum, setEditNum] = useState('');
  const [editGender, setEditGender] = useState('未確定');
  const [editName, setEditName] = useState('');
  const [editFurigana, setEditFurigana] = useState('');

  // 1. ローカルストレージからデータ読み込み
  useEffect(() => {
    const saved = localStorage.getItem('smart_seat_layout');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.students) {
          const adapted = parsed.students.map((s: any) => ({
            ...s,
            preference: s.preference || 'none', // 内部ロジック用として一応残すが、画面からは制御しない
            ngList: s.ngList || [],
            pairId: s.pairId || null
          }));
          // 出席番号順にソートしてセット
          adapted.sort((a: Student, b: Student) => Number(a.num) - Number(b.num));
          setStudents(adapted);
        }
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  // 2. ローカルストレージへ一括保存
  const saveToStorage = (updatedStudents: Student[]) => {
    updatedStudents.sort((a, b) => Number(a.num) - Number(b.num));
    setStudents(updatedStudents);

    const saved = localStorage.getItem('smart_seat_layout');
    let cols = 6, rows = 6, seats = [];
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        cols = parsed.cols || 6;
        rows = parsed.rows || 6;
        seats = parsed.seats || [];
      } catch (e) {
        console.error(e);
      }
    }

    localStorage.setItem('smart_seat_layout', JSON.stringify({
      cols,
      rows,
      seats,
      students: updatedStudents,
      needsReset: true // 生徒データが変わったら配置リセットを促すフラグ
    }));
  };

  // 生徒追加
  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!num || !name || !furigana) {
      alert('出席番号、氏名、ふりがな は必須入力です。');
      return;
    }

    const isDuplicate = students.some(s => s.num === num);
    if (isDuplicate) {
      alert(`出席番号 ${num} 番は既に登録されています。`);
      return;
    }

    const newStudent: Student = {
      id: crypto.randomUUID(),
      num,
      name,
      furigana,
      gender,
      preference: 'none',
      ngList: [],
      pairId: null
    };

    const nextList = [...students, newStudent];
    saveToStorage(nextList);

    // フォームリセット (出席番号はインクリメント)
    setNum(String(Number(num) + 1));
    setName('');
    setFurigana('');
    setGender('未確定');
  };

  // 編集開始
  const startEdit = (student: Student) => {
    setEditingStudentId(student.id);
    setEditNum(student.num);
    setEditGender(student.gender);
    setEditName(student.name);
    setEditFurigana(student.furigana);
  };

  // 編集保存
  const saveEdit = (id: string) => {
    if (!editNum || !editName || !editFurigana) {
      alert('空欄にはできません。');
      return;
    }

    const nextList = students.map(s => {
      if (s.id === id) {
        return { ...s, num: editNum, name: editName, furigana: editFurigana, gender: editGender };
      }
      return s;
    });

    saveToStorage(nextList);
    setEditingStudentId(null);
  };

  // 生徒削除
  const handleDeleteStudent = (id: string, name: string) => {
    if (!confirm(`「${name}」さんを名簿から削除しますか？\n(関連するNG設定やペア設定も自動解除されます)`)) return;

    let nextList = students.filter(s => s.id !== id);
    
    // 相互関係のクリーンアップ
    nextList = nextList.map(s => {
      let ng = s.ngList || [];
      if (ng.includes(id)) ng = ng.filter(nid => nid !== id);
      
      let pId = s.pairId;
      if (pId === id) pId = null;

      return { ...s, ngList: ng, pairId: pId };
    });

    saveToStorage(nextList);
  };

  // リスト全リセット
  const handleResetAll = () => {
    if (!confirm('登録されている生徒名簿、NG、ペア条件を【すべて消去】して初期化しますか？')) return;
    saveToStorage([]);
  };

  // CSVインポート
  const handleCSVLoad = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      if (!text) return;

      const lines = text.split(/\r?\n/);
      const importedStudents: Student[] = [];

      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        const cols = line.split(',');
        if (cols.length < 3) continue;

        const sNum = cols[0]?.replace(/"/g, '').trim() || String(i);
        const sName = cols[1]?.replace(/"/g, '').trim() || '';
        const sFuri = cols[2]?.replace(/"/g, '').trim() || '';
        const sGender = cols[3]?.replace(/"/g, '').trim() || '未確定';

        if (!sName) continue;

        importedStudents.push({
          id: crypto.randomUUID(),
          num: sNum,
          name: sName,
          furigana: sFuri,
          gender: sGender,
          preference: 'none',
          ngList: [],
          pairId: null
        });
      }

      if (importedStudents.length > 0) {
        if (confirm(`${importedStudents.length}名の生徒データを読み込みますか？\n(既存の名簿は上書きされます)`)) {
          saveToStorage(importedStudents);
        }
      } else {
        alert('有効な生徒データが検出できませんでした。CSVのフォーマットを確認してください。');
      }
    };
    reader.readAsText(file, 'shift-jis');
    e.target.value = ''; 
  };

// CSVテンプレート取得 (サンプルデータを無くし、入力用の空枠に変更)
  const downloadTemplate = () => {
    // ヘッダー行のみ（末尾に改行）にして、生徒データは完全な空白にします
    const csvContent = "出席番号,氏名,ふりがな,性別(男/女/空欄)\n";
    
    // Excelでの文字化けを防ぐため、UTF-8のBOM（Byte Order Mark）を先頭に付与します
    const bom = new Uint8Array([0xEF, 0xBB, 0xBF]);
    const csvData = new TextEncoder().encode(csvContent);
    
    // BOMとCSVデータを結合してBlobを作成
    const blob = new Blob([bom, csvData], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "席替え名簿");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // モーダル内でのNGトグル
  const toggleNGInModal = (targetId: string) => {
    if (!activeModalStudent) return;
    const currentStudentId = activeModalStudent.id;

    const nextList = students.map(s => {
      // 自分のNGリストを更新
      if (s.id === currentStudentId) {
        const list = s.ngList || [];
        const nextNg = list.includes(targetId) ? list.filter(id => id !== targetId) : [...list, targetId];
        return { ...s, ngList: nextNg };
      }
      // 相手のNGリストも更新 (相互NG)
      if (s.id === targetId) {
        const list = s.ngList || [];
        const nextNg = list.includes(currentStudentId) ? list.filter(id => id !== currentStudentId) : [...list, currentStudentId];
        return { ...s, ngList: nextNg };
      }
      return s;
    });

    saveToStorage(nextList);
    const updatedMe = nextList.find(s => s.id === currentStudentId);
    if (updatedMe) setActiveModalStudent(updatedMe);
  };

  // モーダル内でのペアトグル
  const togglePairInModal = (targetId: string) => {
    if (!activeModalStudent) return;
    const currentStudentId = activeModalStudent.id;
    const isAlreadyPair = activeModalStudent.pairId === targetId;

    const nextList = students.map(s => {
      // 自分側の処理
      if (s.id === currentStudentId) {
        return { ...s, pairId: isAlreadyPair ? null : targetId };
      }
      // 新しい相手側の処理 (既存のペアがあれば上書き解除)
      if (s.id === targetId) {
        return { ...s, pairId: isAlreadyPair ? null : currentStudentId };
      }
      // もし元々別の誰かとペアだった場合のクリーンアップ
      if (!isAlreadyPair) {
        if (s.pairId === currentStudentId) return { ...s, pairId: null };
        if (s.id === activeModalStudent.pairId) return { ...s, pairId: null };
      }
      return s;
    });

    saveToStorage(nextList);
    const updatedMe = nextList.find(s => s.id === currentStudentId);
    if (updatedMe) setActiveModalStudent(updatedMe);
  };

  return (
    <div className="min-h-screen w-screen bg-slate-100 flex flex-col font-sans overflow-x-hidden select-none pb-12">
      
      {/* 🧭 トップヘッダー */}
      <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex flex-col md:flex-row justify-between items-center shrink-0 shadow-2xs gap-4">
        <div className="flex items-center gap-2">
          <span className="text-2xl">✨</span>
          <h1 className="text-base font-black text-slate-800 tracking-tight">
            席替えシステム 〈① 生徒名簿・個別条件設定〉
          </h1>
        </div>
        <nav className="flex items-center bg-slate-100 p-1.5 rounded-2xl border border-slate-200 gap-1.5 shadow-2xs">
          <button type="button" className="px-5 py-2 rounded-xl text-sm font-black bg-white text-emerald-700 shadow-sm border border-slate-200/80">📋 ① 生徒・条件設定</button>
          <button type="button" onClick={() => window.location.href = '/dashboard/shuffle'} className="px-5 py-2 rounded-xl text-sm font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition duration-150">🎲 ② AIシャッフル・微調整</button>
          <button type="button" onClick={() => window.location.href = '/dashboard/manage'} className="px-5 py-2 rounded-xl text-sm font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition duration-150">🖨️ ③ 係入力・印刷プレビュー</button>
          <button type="button" onClick={() => window.location.href = '/dashboard/presentation'} className="px-5 py-2 rounded-xl text-sm font-bold text-purple-600 hover:bg-purple-50 transition duration-150">🚀 ④ 発表スクリーン</button>
        </nav>
      </header>

      {/* メインレイアウト */}
      <div className="flex-1 flex flex-col lg:flex-row p-4 gap-4 items-start w-full max-w-[1600px] mx-auto">
        
        {/* 左サイドバー: 生徒登録 & CSV連携 */}
        <div className="w-full lg:w-72 bg-white rounded-2xl border border-slate-200 p-4 flex flex-col shrink-0 shadow-xs gap-4">
          
          <div>
            <h2 className="text-sm font-black text-slate-700 flex items-center gap-1.5 mb-3">
              <span>➕ 生徒の新規登録</span>
            </h2>
            <form onSubmit={handleAddStudent} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 font-bold mb-0.5">出席番号 (必須)</label>
                  <input type="number" value={num} onChange={(e) => setNum(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-bold text-slate-800" placeholder="例: 1" />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 font-bold mb-0.5">性別 (任意)</label>
                  <select value={gender} onChange={(e) => setGender(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-bold text-slate-700">
                    <option value="未確定">未確定</option>
                    <option value="男">男</option>
                    <option value="女">女</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 font-bold mb-0.5">氏名 (必須)</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-bold text-slate-800" placeholder="範馬 勇次郎" />
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 font-bold mb-0.5">ふりがな (必須)</label>
                <input type="text" value={furigana} onChange={(e) => setFurigana(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-bold text-slate-800" placeholder="はんま ゆうじろう" />
              </div>

              <button type="submit" className="w-full bg-slate-800 hover:bg-slate-900 text-white font-black text-xs py-2.5 rounded-xl shadow-xs transition active:scale-98 cursor-pointer">
                リストに追加
              </button>
            </form>
          </div>

          <hr className="border-slate-100" />

          {/* CSV連携 */}
          <div className="space-y-2">
            <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-wider">💾 CSVデータ連携</h3>
            <button type="button" onClick={downloadTemplate} className="w-full bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 font-bold text-xs py-2 rounded-xl transition flex items-center justify-center gap-1.5 shadow-3xs cursor-pointer">
              📥 CSVテンプレート取得
            </button>
            <label className="w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-xs py-2 rounded-xl transition flex items-center justify-center gap-1.5 shadow-3xs cursor-pointer text-center">
              🗂️ CSVファイルから読込
              <input type="file" accept=".csv" onChange={handleCSVLoad} className="hidden" />
            </label>
          </div>

          <hr className="border-slate-100" />

          <button type="button" onClick={handleResetAll} className="w-full bg-white hover:bg-rose-50 border border-slate-200 text-slate-400 hover:text-rose-600 font-bold text-xs py-2 rounded-xl transition shadow-3xs cursor-pointer">
            🚨 登録リストを全てリセット
          </button>

          <button type="button" onClick={() => window.location.href = '/dashboard/shuffle'} className="w-full bg-linear-to-r from-teal-600 to-emerald-600 text-white font-black text-sm py-3 rounded-xl shadow-md transition transform hover:translate-y-[-1px] active:scale-98 mt-2 cursor-pointer flex items-center justify-center gap-1.5">
            次へ：座席配置 🎲
          </button>
        </div>

        {/* 右側メイン: 生徒名簿と個別条件一覧 */}
        <div className="flex-1 bg-white rounded-2xl border border-slate-200 p-4 shadow-xs w-full">
          <div className="flex justify-between items-center border-b border-slate-100 pb-3 mb-4">
            <h2 className="text-sm font-black text-slate-700 flex items-center gap-2">
              <span>📋 生徒名簿と個別条件設定</span>
            </h2>
            <span className="text-xs bg-slate-800 text-white font-mono px-2.5 py-0.5 rounded-full font-black">
              {students.length} 人
            </span>
          </div>

          {students.length === 0 ? (
            <div className="py-24 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
              <span className="text-3xl block mb-2">👋</span>
              <p className="text-xs text-slate-400 font-bold">まだ生徒が登録されていません。</p>
              <p className="text-[11px] text-slate-400 mt-1">左側のフォームから入力するか、CSVファイルを読み込んでください。</p>
            </div>
          ) : (
            /* グリッドレイアウト (座席希望欄を排除してスッキリ配置) */
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {students.map((student) => {
                const isEditing = editingStudentId === student.id;
                const pairPartner = students.find(s => s.id === student.pairId);

                return (
                  <div key={student.id} className="border border-slate-200 rounded-xl p-3 bg-white hover:border-slate-300 transition shadow-3xs flex flex-col justify-between gap-3">
                    
                    {/* カード上部: 基本情報 (インライン編集対応) */}
                    <div>
                      {isEditing ? (
                        <div className="space-y-2 bg-slate-50 p-2 rounded-lg border border-slate-200">
                          <div className="grid grid-cols-3 gap-1">
                            <input type="number" value={editNum} onChange={(e) => setEditNum(e.target.value)} className="bg-white border rounded p-1 text-xs font-bold text-center" placeholder="番号" />
                            <select value={editGender} onChange={(e) => setEditGender(e.target.value)} className="bg-white border rounded p-1 text-xs font-bold col-span-2">
                              <option value="未確定">未確定</option>
                              <option value="男">男</option>
                              <option value="女">女</option>
                            </select>
                          </div>
                          <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full bg-white border rounded p-1 text-xs font-bold" placeholder="氏名" />
                          <input type="text" value={editFurigana} onChange={(e) => setEditFurigana(e.target.value)} className="w-full bg-white border rounded p-1 text-xs font-bold" placeholder="ふりがな" />
                          <div className="flex justify-end gap-1 pt-1">
                            <button type="button" onClick={() => setEditingStudentId(null)} className="px-2 py-1 bg-slate-200 text-slate-600 rounded text-[10px] font-bold">キャンセル</button>
                            <button type="button" onClick={() => saveEdit(student.id)} className="px-2 py-1 bg-emerald-600 text-white rounded text-[10px] font-bold">保存</button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex justify-between items-start">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 text-[11px] font-bold text-slate-400 font-mono">
                              <span>No.{student.num}</span>
                              <span className="opacity-60">/</span>
                              <span className={student.gender === '男' ? 'text-blue-500' : student.gender === '女' ? 'text-rose-500' : 'text-slate-400'}>
                                {student.gender}
                              </span>
                            </div>
                            <p className="text-[10px] font-medium text-slate-400 truncate mt-0.5">{student.furigana}</p>
                            <h3 className="text-sm font-black text-slate-800 truncate tracking-wide mt-px">{student.name}</h3>
                          </div>
                          
                          <div className="flex gap-1 shrink-0">
                            <button type="button" onClick={() => startEdit(student)} className="text-[10px] font-bold border border-slate-200 text-slate-500 px-2 py-0.5 bg-slate-50 hover:bg-slate-100 rounded-md transition shadow-3xs cursor-pointer">✏️ 編集</button>
                            <button type="button" onClick={() => handleDeleteStudent(student.id, student.name)} className="text-[10px] font-bold border border-slate-100 text-slate-300 hover:text-rose-600 hover:bg-rose-50 px-1.5 py-0.5 rounded-md transition cursor-pointer" title="削除">🗑️</button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* カード下部: NG設定・ペア設定ボタンのみを表示 (座席希望トグルを削除) */}
                    <div className="space-y-1.5 pt-2 border-t border-dashed border-slate-100">
                      
                      {/* NGペアボタン */}
                      <button
                        type="button"
                        onClick={() => { setActiveModalStudent(student); setModalType('ng'); }}
                        className={`w-full text-left px-2 py-1.5 rounded-lg border text-[11px] font-bold flex justify-between items-center transition cursor-pointer ${
                          student.ngList && student.ngList.length > 0
                            ? 'bg-rose-50 border-rose-200 text-rose-700'
                            : 'bg-slate-50/50 border-slate-200 text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        <span className="flex items-center gap-1">🚫 🚨 NG設定:</span>
                        <span className="font-mono text-xs font-black">
                          {student.ngList && student.ngList.length > 0 ? `${student.ngList.length}人` : 'なし'} ⚙️
                        </span>
                      </button>

                      {/* 隣同士ペアボタン */}
                      <button
                        type="button"
                        onClick={() => { setActiveModalStudent(student); setModalType('pair'); }}
                        className={`w-full text-left px-2 py-1.5 rounded-lg border text-[11px] font-bold flex justify-between items-center transition cursor-pointer ${
                          student.pairId
                            ? 'bg-blue-50 border-blue-200 text-blue-700'
                            : 'bg-slate-50/50 border-slate-200 text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        <span className="flex items-center gap-1">🔗 🔗 ペア設定:</span>
                        <span className="truncate max-w-[120px] text-right text-xs font-black">
                          {pairPartner ? `${pairPartner.num}.${pairPartner.name}` : 'なし'} ⚙️
                        </span>
                      </button>

                    </div>

                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 👥 条件編集用ポップアップモーダル (NG / ペア選択) */}
      {activeModalStudent && modalType && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4" onClick={() => { setActiveModalStudent(null); setModalType(null); }}>
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md max-h-[80vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            
            {/* モーダルヘッダー */}
            <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 shrink-0">
              <div>
                <span className="text-[10px] font-mono font-bold text-slate-400">No.{activeModalStudent.num} {activeModalStudent.gender}</span>
                <h3 className="text-sm font-black text-slate-800">
                  「{activeModalStudent.name}」さんの{modalType === 'ng' ? '🚨 NG設定' : '🔗 隣同士ペア設定'}
                </h3>
              </div>
              <button type="button" onClick={() => { setActiveModalStudent(null); setModalType(null); }} className="text-slate-400 hover:text-slate-600 text-lg font-bold">✕</button>
            </div>

            <p className="text-[10px] text-slate-400 font-bold px-4 py-2 bg-amber-50 text-amber-800 shrink-0">
              {modalType === 'ng' 
                ? '💡 近くの席（前後左右・斜め）に配置したくない生徒を全員選択してください（相互に反映されます）。'
                : '💡 次の席替えで必ず「2連連番ブロック(1-2番、3-4番等)」の隣同士にする生徒を1名だけ選べます。'
              }
            </p>

            {/* 対象生徒リスト選択肢 */}
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {students
                .filter(s => s.id !== activeModalStudent.id) // 自分自身は除外
                .map(target => {
                  let isSelected = false;
                  if (modalType === 'ng') {
                    isSelected = activeModalStudent.ngList?.includes(target.id) || false;
                  } else {
                    isSelected = activeModalStudent.pairId === target.id;
                  }

                  return (
                    <button
                      key={target.id}
                      type="button"
                      onClick={() => modalType === 'ng' ? toggleNGInModal(target.id) : togglePairInModal(target.id)}
                      className={`w-full text-left px-3 py-2 rounded-xl border font-bold text-xs flex justify-between items-center transition ${
                        isSelected
                          ? modalType === 'ng'
                            ? 'bg-rose-50 border-rose-300 text-rose-700 shadow-3xs font-black'
                            : 'bg-blue-50 border-blue-300 text-blue-700 shadow-3xs font-black'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="font-mono">No.{target.num} &nbsp;{target.name} <span className="text-[10px] text-slate-400 font-normal">({target.gender})</span></span>
                      <span>{isSelected ? (modalType === 'ng' ? '🚨 解除する' : '🔗 解除する') : '＋ 設定する'}</span>
                    </button>
                  );
                })}
            </div>

            {/* モーダルプレビュー */}
            <div className="p-4 border-t border-slate-100 bg-slate-50 shrink-0 flex justify-end">
              <button
                type="button"
                onClick={() => { setActiveModalStudent(null); setModalType(null); }}
                className="bg-slate-800 hover:bg-slate-900 text-white font-black text-xs px-5 py-2 rounded-xl transition shadow-sm cursor-pointer"
              >
                設定を終了する
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}