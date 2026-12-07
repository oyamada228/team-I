import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');

import express from 'express';
import Groq from 'groq-sdk';
import 'dotenv/config';

console.log('Groq APIキー読み込み確認:', process.env.GROQ_API_KEY ? 'あり' : 'なし（空です！）');

const app = express();
app.use(express.json());
app.use(express.static('.'));

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

app.post('/api/course', async (req, res) => {
  try {
    const { time, mood, move, count = '3店舗' } = req.body; // ← count を受け取る（未指定時は3店舗）
    const numCount = parseInt(count, 10) || 3; // "2店舗" から数値の 2 を取り出す

    const prompt = `
      お出かけ食べ歩きコースのプランを1つ考えてください。
      【条件】
      ・所要時間: ${time}
      ・今の気分: ${mood}
      ・移動手段: ${move}
      ・立ち寄り店舗数: ${numCount}個

      この条件に合う立ち寄りスポットの「ジャンル（Googleマップで検索するための短いキーワード）」を必ず${numCount}個提案してください。
      ※具体的な店名は書かず、「カフェ」「パン屋」「神社」「公園」「スイーツ」「ラーメン」のような検索キーワードにしてください。

      必ず以下のJSON形式のみで出力してください。queriesの要素数は必ず${numCount}個にしてください。
      {
        "title": "コースの魅力的なタイトル",
        "description": "コース全体の概要説明（2文程度）",
        "queries": ["キーワード1"]
      }
    `;

    const completion = await groq.chat.completions.create({
      model: 'openai/gpt-oss-120b',
      messages: [
        { role: 'system', content: '指示されたJSONフォーマットのみを正確に出力してください。' },
        { role: 'user', content: prompt }
      ],
      response_format: { type: 'json_object' },
      temperature: 0.7,
    });

    const rawText = completion.choices[0]?.message?.content;
    const plan = JSON.parse(rawText);

    res.json(plan);
  } catch (error) {
    console.error('★Groqサーバー側エラー詳細:', error);
    res.status(500).json({ error: 'コースの生成に失敗しました' });
  }
});

// ★Routes API を使って道路に沿ったルート線を取得する処理
app.post('/api/route', async (req, res) => {
  try {
    const { origin, destination, waypoints = [], move } = req.body;

    // 移動手段を Routes API の形式に変換
    const modeMap = {
      "徒歩": "WALK",
      "車": "DRIVE",
      "自転車": "BICYCLE",
      "電車": "TRANSIT"
    };
    const travelMode = modeMap[move] || "WALK";

    // Routes API に送るリクエストデータ
    const requestBody = {
      origin: { location: { latLng: { latitude: origin.lat, longitude: origin.lng } } },
      destination: { location: { latLng: { latitude: destination.lat, longitude: destination.lng } } },
      intermediates: travelMode === "TRANSIT" ? [] : waypoints.map((wp) => ({
        location: { latLng: { latitude: wp.lat, longitude: wp.lng } }
      })),
      travelMode: travelMode
    };

    // ① 正しいエンドポイントURLに修正
    const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': process.env.GOOGLE_MAPS_API_KEY,
        'X-Goog-FieldMask': 'routes.polyline.encodedPolyline,routes.viewport,routes.legs.endLocation'
      },
      body: JSON.stringify(requestBody)
    });

    const data = await response.json();
    if (!data.routes || data.routes.length === 0) {
      throw new Error('ルートが見つかりませんでした: ' + JSON.stringify(data));
    }

    // ② data.routes[0] を指定して返す
    const route = data.routes[0];
    res.json({
      encodedPolyline: route.polyline.encodedPolyline,
      viewport: route.viewport,
      legs: route.legs
    });
  } catch (error) {
    console.error('★Routes APIエラー:', error);
    res.status(500).json({ error: 'ルートの取得に失敗しました' });
  }
});

app.listen(3000, () => console.log('Server running on http://localhost:3000'));