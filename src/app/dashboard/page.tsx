'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

interface Student {
  id: string;
  num: string;
  name: string;
  furigana: string;
  gender: string;
  isFront: boolean;
  separateStudentIds: string[];
}

export default function DashboardPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [students, setStudents] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  
  // 設定用モーダルの状態
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);

  useEffect(() => {
    const rawData = searchParams.get('data');
    if (rawData) {
      try {
        const decoded = JSON.parse(decodeURIComponent(rawData));
        if (Array.isArray(decoded)) setStudents(decoded);
      } catch (e) { console.error(e); }
    }
  }, [searchParams]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsLoading(true); setError(''); setSuccessMsg('');

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const lines = text.split('\n');
        const parsed: Student[] = [];
        for (let i = 1; i < lines.length; i++) {
          const columns = lines[i].split(/,|\t/).map(c => c.replace(/^"|"$/g, '').trim());
          if (columns.length >= 2 && columns[0] && columns[1]) {
            parsed.push({
              id: `st-${columns[0]}-${Date.now()}-${Math.random().toString(36).substr(2,4)}`,
              num: columns[0], name: columns[1], furigana: columns[2] || '', gender: columns[3] || '不明',
              isFront: false, separateStudentIds: []
            });
          }
        }
        setStudents(parsed);
        setSuccessMsg(`🎉 ${parsed.length} 名を読み込みました。次は各生徒の条件を設定してください。`);
      } catch (err) { setError('読み込み失敗'); } finally { setIsLoading(false); }
    };
    reader.readAsText(file, 'UTF-8');
  };

// 前方希望の切り替え
  const toggleFront = (id: string) => {
    setStudents(prev => prev.map(s => s.id === id ? { ...s, isFront: !s.isFront } : s));
    // ✨ モーダル内の表示も連動して更新する
    setEditingStudent(prev => prev && prev.id === id ? { ...prev, isFront: !prev.isFront } : prev);
  };
  // 離すリストの更新
  const updateSeparate = (studentId: string, targetId: string) => {
    setStudents(prev => prev.map(s => {
      if (s.id === studentId) {
        const ids = s.separateStudentIds.includes(targetId)
          ? s.separateStudentIds.filter(id => id !== targetId)
          : [...s.separateStudentIds, targetId];
        return { ...s, separateStudentIds: ids };
      }
      return s;
    }));
  };

  const handleGoToShuffle = () => {
    if (students.length === 0) return;
    router.push(`/dashboard/shuffle?data=${encodeURIComponent(JSON.stringify(students))}`);
  };

  return (
    <div className="min-h-screen bg-slate-50 p-8 flex flex-col items-center font-sans">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-xl p-8 space-y-6 border border-slate-200">
        <h1 className="text-2xl font-bold text-emerald-700 flex items-center gap-2 border-b pb-4">
          🏫 席替えAIシステム：名簿と条件設定
        </h1>

        {students.length === 0 ? (
          <div className="space-y-4">
            <div className="border-2 border-dashed border-slate-300 rounded-2xl p-12 text-center bg-slate-50 relative">
              <input type="file" accept=".csv" onChange={handleFileUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
              <p className="text-slate-500 font-bold">CSVファイルをここにドラッグ＆ドロップ</p>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {students.map(st => (
                <div key={st.id} className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm flex justify-between items-center hover:border-emerald-400 transition">
                  <div>
                    <div className="text-[10px] text-slate-400">No.{st.num} {st.furigana && `(${st.furigana})`}</div>
                    <div className="font-bold text-slate-800">{st.name}</div>
                    <div className="flex gap-1 mt-1">
                      {st.isFront && <span className="text-[9px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-bold">前方希望</span>}
                      {st.separateStudentIds.length > 0 && <span className="text-[9px] bg-red-50 text-red-600 px-1.5 py-0.5 rounded-full font-bold">回避:{st.separateStudentIds.length}名</span>}
                    </div>
                  </div>
                  <button 
                    onClick={() => setEditingStudent(st)}
                    className="bg-slate-100 hover:bg-emerald-100 text-slate-600 hover:text-emerald-700 p-2 rounded-xl transition"
                  >
                    ⚙️ 設定
                  </button>
                </div>
              ))}
            </div>

            <button onClick={handleGoToShuffle} className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl shadow-lg transition">
              座席配置の作成に進む ➔
            </button>
          </div>
        )}
      </div>

      {/* 設定モーダル */}
      {editingStudent && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
            <div className="bg-emerald-600 p-6 text-white">
              <h3 className="text-xl font-bold">{editingStudent.name} さんの個別設定</h3>
            </div>
            <div className="p-6 space-y-6">
              <label className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl cursor-pointer hover:bg-emerald-50 transition">
                <span className="font-bold text-slate-700">一番前の列を希望する</span>
                <input type="checkbox" checked={editingStudent.isFront} onChange={() => toggleFront(editingStudent.id)} className="w-5 h-5 rounded text-emerald-600" />
              </label>

              <div className="space-y-2">
                <p className="font-bold text-slate-700 text-sm">隣にしたくない生徒を選択</p>
                <div className="max-h-40 overflow-y-auto border rounded-xl p-2 space-y-1">
                  {students.filter(s => s.id !== editingStudent.id).map(s => (
                    <label key={s.id} className="flex items-center gap-2 p-2 hover:bg-slate-50 rounded-lg cursor-pointer text-sm">
                      <input 
                        type="checkbox" 
                        checked={students.find(orig => orig.id === editingStudent.id)?.separateStudentIds.includes(s.id)} 
                        onChange={() => updateSeparate(editingStudent.id, s.id)}
                        className="rounded text-red-500"
                      />
                      {s.name}
                    </label>
                  ))}
                </div>
              </div>
              <button onClick={() => setEditingStudent(null)} className="w-full py-3 bg-slate-800 text-white font-bold rounded-xl">完了</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
