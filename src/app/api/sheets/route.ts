import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json({ error: 'URLが指定されていません。' }, { status: 400 });
    }

    // 1. スプレッドシートのURLから「スプレッドシートID」を抽出
    const matches = url.match(/\/d\/([a-zA-S0-9-_]+)/);
    if (!matches || !matches[1]) {
      return NextResponse.json({ error: '無効なGoogleスプレッドシートのURLです。' }, { status: 400 });
    }
    const spreadsheetId = matches[1];

    // 2. 公開されたスプレッドシートのデータをCSV形式で直接取得（認証不要！）
    // ※シート名が「シート1」であることを想定しています。もし異なる場合は「シート1」の部分を変更してください。
    const csvUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent('シート1')}`;
    
    const response = await fetch(csvUrl, { cache: 'no-store' });
    if (!response.ok) {
      return NextResponse.json({ error: 'Googleスプレッドシートからデータを受信できませんでした。公開設定を確認してください。' }, { status: 400 });
    }

    const csvText = await response.text();

    // 3. CSVデータを解析して生徒配列に変換
    const lines = csvText.split('\n');
    const students = [];

    // 最初の行はヘッダー（NO, 氏名, ふりがな, 性別）なので、2行目からループ
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      // カンマ区切り。クォーテーションマーク（"）をきれいに除去
      const columns = line.split(',').map(col => col.replace(/^"|"$/g, '').trim());
      
      // 最低限「NO」と「氏名」があるかチェック
      if (columns.length >= 2 && columns[0] && columns[1]) {
        const num = columns[0];
        const name = columns[1];
        const gender = columns[3] || '不明'; // 4列目が性別（男/女）

        // 以前のシステムと互換性のあるオブジェクトを作成
        students.push({
          id: `student-${num}-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`, // 被らない一意のID
          num: num,
          name: name,
          gender: gender,
          isFront: false,             // 初期値
          separateStudentIds: []       // 初期値
        });
      }
    }

    if (students.length === 0) {
      return NextResponse.json({ error: '生徒データが1件も見つかりませんでした。シートの列（A列:NO, B列:氏名）を確認してください。' }, { status: 400 });
    }

    // 正常に生徒一覧を返す
    return NextResponse.json({ students });

  } catch (error: any) {
    console.error('読み込みエラー:', error);
    return NextResponse.json({ error: `システムエラーが発生しました: ${error.message}` }, { status: 500 });
  }
}