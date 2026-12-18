/* =========================================================
   ごちたま — 郡山グルメアプリ
   画面: ホーム / みつける / コース / マイページ + シート2つ
   ========================================================= */

   // ログイン状態を確認
if (sessionStorage.getItem("isLogin") !== "true") {

    // ログインしていなければログイン画面へ
    window.location.href = "login.html";
}


/* ---------- データ ---------- */
const IMG = {
  bakery:     "https://images.unsplash.com/photo-1610963812725-3945efe1009f?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=88&w=900",
  bread:      "https://images.unsplash.com/photo-1624878358939-4f0ff98eb2a4?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=88&w=900",
  restaurant: "https://images.unsplash.com/photo-1782625513915-62bf808045b9?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=88&w=900",
  sweets:     "https://images.unsplash.com/photo-1758634553966-09a34168cc12?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=88&w=900",
};

const state = {
  posts: [
    { id: 1, user: "こおりやま食べ歩き部", avatar: "こ", place: "郡山駅前",   image: IMG.bakery,     caption: "今日のクリームボックス。ふわふわパンにミルククリームがたっぷり。郡山に来たらまず食べてほしい味。", time: "2時間前" },
    { id: 2, user: "まちの台所",           avatar: "ま", place: "郡山市中町", image: IMG.restaurant, caption: "見た目は真っ黒、味はすっきり。昔ながらの郡山ブラックであたたまりました。", time: "5時間前" },
    { id: 3, user: "ふくしまローカル",     avatar: "ふ", place: "郡山市",     image: IMG.sweets,     caption: "まち歩きの途中で見つけた季節の甘いもの。ごちそうさまでした。", time: "昨日" },
  ],
  compose: { image: IMG.bread, text: "" },
  course: { time: "90分", mood: "さっぱり", move: "徒歩", count: "3店舗",source: "登録店舗から選ぶ" }, // ← count を追加,
  stats:   { lamp: 0, courses: 0 },
  review: {
    rating: 0,
    comment: ""
},
logs: [
  ],
};

// 保存済みのログがあれば読み込み、なければ初期データを使う
const savedLogs = localStorage.getItem("gochitama_logs");
if (savedLogs) {
  try {
    state.logs = JSON.parse(savedLogs);
  } catch (e) {
    console.error("ログの読み込みに失敗しました", e);
  }
}

// ログをブラウザに保存する関数
function saveLogs() {
  localStorage.setItem("gochitama_logs", JSON.stringify(state.logs));
}

const TAGS = ["#クリームボックス", "#郡山ブラック", "#駅前ランチ", "#ごちそうさま"];

const SOUL_FOOD = [
  { name: "郡山ブラック", desc: "濃口醤油ラーメン",     image: IMG.restaurant, color: "#ff7567" },
  { name: "鯉料理",       desc: "伝統のうま煮・あらい", image: IMG.bread,      color: "#b9a6ff" },
  { name: "キャベツ餅",   desc: "県中エリアの郷土食",   image: IMG.sweets,     color: "#dfff3f" },
];

const DETAIL_SPOTS = [
  { name: "大友パン店",       note: "郡山駅から徒歩12分" },
  { name: "ベーカリーロミオ", note: "前のスポットから徒歩8分" },
  { name: "街なかベーカリー", note: "前のスポットから徒歩8分" },
];


const QUESTIONS = [
  {
    key: "time",
    title: "どのくらい時間がある？",
    options: ["10分", "30分", "60分", "90分", "半日"]
  },
  {
    key: "mood",
    title: "今日はどんな気分？",
    options: [
      "さっぱり",
      "がっつり",
      "甘いもの",
      "珍しいもの",
      "ほっとするもの",
      "少しだけ食べたい"
    ]
  },
  {
    key: "move",
    title: "移動方法は？",
    options: ["徒歩", "車", "自転車", "電車"]
  },
  {
    key: "count",
    title: "何店舗まわる？",
    options: ["1店舗", "2店舗", "3店舗"]
  },
  {
    key: "source",
    title: "お店の探し方は？",
    options: ["登録店舗から選ぶ", "周辺全体から探す"] // ← ここを追加！
  }
];

const API_BASE_URL = "http://192.168.4.34:5157/api";

const COURSES = {
  "郡山らしさ": { title: "郡山の定番、いいとこ取りコース",   description: "発祥グルメと昔ながらの味を、無理なく楽しめる順番にしました。", spots: ["クリームボックス", "郡山ブラック", "地元喫茶でひと休み"] },
  "甘いもの":   { title: "ごほうびスイーツさんぽ",           description: "パンと季節の甘いものを中心に、写真も撮りたくなるコースです。", spots: ["クリームボックス", "季節のフルーツ菓子", "レトロ喫茶"] },
  "ゆっくり":   { title: "のんびり、まちなか味わいコース",   description: "歩く距離を抑え、落ち着いて郡山の食文化に触れるプランです。",   spots: ["老舗ベーカリー", "鯉料理の小鉢", "駅前カフェ"] },
};

/* ---------- ユーティリティ ---------- */
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- 画面切り替え ---------- */
function showScreen(name) {
  $$(".screen").forEach((el) => el.classList.toggle("active", el.id === `screen-${name}`));
  $$("#tabbar button").forEach((b) => b.classList.toggle("active", b.dataset.go === name));
  window.scrollTo(0, 0);
  if (name === "mypage") {
    renderMyPage();
    renderLog(); // ← マイページを開いたときに最新のログを描画
  }
  if (name === "review") loadShops();

  // 地図画面を開いたときだけ地図を初期化（map.js 側で二重生成を防止）
  if (name === "map" && typeof window.initMainMap === "function") {
    window.initMainMap();
  }
}


// 店舗一覧を取得する（取得できない場合はテスト用店舗を入れる）
async function loadShops() {
    const select = $("#review-shop-select");
    if (!select) return;

    // テスト用の仮店舗リスト
    const dummyShops = [
        { id: "test-1", name: "大友パン店（テスト）" },
        { id: "test-2", name: "ベーカリーロミオ（テスト）" },
        { id: "test-3", name: "郡山ブラック 駅前店（テスト）" },
        { id: "test-4", name: "開成山カフェ（テスト）" }
    ];

    try {
        const response = await fetch("/tomori/shop_list.php");
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();

        if (!data.success || !Array.isArray(data.shops)) {
            throw new Error("店舗一覧の取得に失敗しました");
        }

        // 最初の選択肢以外を削除
        select.innerHTML = '<option value="">お店を選択してください</option>';

        // 本番の店舗を選択肢に追加
        data.shops.forEach(shop => {
            const option = document.createElement("option");
            option.value = shop.id;
            option.textContent = shop.name;
            select.appendChild(option);
        });

    } catch (error) {
        console.warn("本番店舗一覧を取得できないため、テスト店名を表示します:", error);

        // エラー時はアラートを出さずにテスト店舗をプルダウンに入れる
        select.innerHTML = '<option value="">お店を選択してください</option>';
        dummyShops.forEach(shop => {
            const option = document.createElement("option");
            option.value = shop.id;
            option.textContent = shop.name;
            select.appendChild(option);
        });
    }
}


/* ---------- シート開閉 ---------- */
function openSheet(name) {
  $(`#sheet-${name}`).hidden = false;
  if (name === "compose") $("#compose-text").focus();
}
function closeSheets() {
  $$(".backdrop").forEach((el) => (el.hidden = true));
}

/* =========================================================
   ① ホーム
   ========================================================= */
function postHTML(p) {
  return `
    <article class="post">
      <span class="avatar">${esc(p.avatar)}</span>
      <div class="post-body">
        <div class="post-head">
          <h2>${esc(p.user)}</h2><span class="time">· ${esc(p.time)}</span>
          <button class="more" aria-label="メニュー">•••</button>
        </div>
        <p class="place">📍 ${esc(p.place)}</p>
        <p class="caption">${esc(p.caption)}</p>
        <img src="${esc(p.image)}" alt="${esc(p.caption)}">
      </div>
    </article>`;
}
function renderHome() {
  $("#tags").innerHTML = TAGS.map((t) => `<span>${esc(t)}</span>`).join("");
  $("#feed").innerHTML = state.posts.map(postHTML).join("");
}

/* ---------- 新しい投稿 ---------- */
function renderCompose() {
  $("#compose-preview").src = state.compose.image;
  $("#share").disabled = !state.compose.text.trim();
  $("#presets").innerHTML = [IMG.bread, IMG.restaurant, IMG.sweets]
    .map((src) => `<button data-src="${src}" class="${state.compose.image === src ? "on" : ""}"><img src="${src}" alt=""></button>`)
    .join("");
}
function submitPost() {
  const text = state.compose.text.trim();
  if (!text) return;
  state.posts.unshift({
    id: Date.now(), user: "あなた", avatar: "G", place: "郡山市",
    image: state.compose.image, caption: text, time: "たった今",
  });
  const today = new Date().toLocaleDateString("ja-JP");
  state.logs.unshift({
    id: Date.now(),
    type: "post",
    shop: "郡山市",
    rating: 0,
    comment: text,
    date: today,
  });
  saveLogs();
  state.compose.text = "";
  $("#compose-text").value = "";
  closeSheets();
  renderHome();
}

/* =========================================================
   ② みつける
   ========================================================= */
function renderDiscover() {
  $("#hero").style.backgroundImage = `url(${IMG.bakery})`;
  $("#soulfood").innerHTML = SOUL_FOOD.map((f) => `
    <button class="food" data-open="detail">
      <img src="${f.image}" alt="">
      <div><i style="background:${f.color}"></i><h4>${esc(f.name)}</h4><p>${esc(f.desc)}</p></div>
    </button>`).join("");
  $("#detail-spots").innerHTML = DETAIL_SPOTS.map((s, i) => `
    <div class="detail-spot"><span class="n">0${i + 1}</span><div><h3>${esc(s.name)}</h3><p>${esc(s.note)}</p></div></div>`).join("");
}

/* =========================================================
   ③ コース
   ========================================================= */
function renderQuestions() {
  $("#questions").innerHTML = QUESTIONS.map((q, i) => `
    <section class="q">
      <p class="no">0${i + 1}</p>
      <h2>${esc(q.title)}</h2>
      <div class="opts">
        ${q.options.map((o) => `<button class="opt ${state.course[q.key] === o ? "on" : ""}" data-key="${q.key}" data-value="${o}">${o}</button>`).join("")}
      </div>
    </section>`).join("");
}

function getCurrentLocation() {
  // ★今だけ強制的に郡山駅を現在地として返す（テスト用）
  return Promise.resolve({ lat: 37.3981, lng: 140.3886 });

  /* ← 本番（実際のGPS取得）に戻すときは上の1行を消して、ここのコメントを外す
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve({ lat: 37.3981, lng: 140.3886 }); // 非対応ブラウザ用
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      (err) => {
        console.warn("位置情報の取得が拒否されたため郡山駅を使用します:", err);
        resolve({ lat: 37.3981, lng: 140.3886 }); // 拒否・エラー時のフォールバック
      },
      { timeout: 5000 }
    );
  });
  */
}


async function generateCourse() {
  const btn = $("#generate");
  btn.disabled = true;
  btn.textContent = "現在地とコースを検索中…";
  $("#result").hidden = true;
  $("#loading").hidden = false;

  try {
    console.log("★現在の state.course の中身:", state.course); // ← この1行を一番上に追加
    const { time, mood, move, count, source } = state.course;

    // ① ブラウザから現在地を取得
    const currentPos = await getCurrentLocation();

    // ② 「登録店舗から選ぶ」場合は、APIから取得（繋がらない場合はローカル仮データを使用）
    let shops = [];
    if (source === "登録店舗から選ぶ") {
      try {
        // 10秒でタイムアウトさせて待ち時間を短くする
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

        const shopsRes = await fetch(`${API_BASE_URL}/Shops`, {
          signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (!shopsRes.ok) throw new Error(`Shops API: ${shopsRes.status}`);
        const rawShops = await shopsRes.json();

        if (Array.isArray(rawShops)) {
          shops = rawShops;
        } else if (rawShops && typeof rawShops === "object") {
          const arrayValue = Object.values(rawShops).find((v) => Array.isArray(v));
          if (arrayValue) shops = arrayValue;
        }
        console.log("本番APIから店舗取得成功:", shops.length);
      } catch (apiErr) {
        console.warn("本番Shops APIに接続できないため、ローカル仮データを使用します:", apiErr.message);

        // ★動作確認用のローカル仮データ（APIと同じデータ構造）
        shops = [
          {
            id: 1,
            areaId: 1,
            name: "郡山駅前カフェ テスト1号店",
            address: "福島県郡山市駅前2-11-1",
            kind: "cafe",
            lat: 37.3985,
            lng: 140.3880,
            comment: "自家焙煎コーヒーと季節のフルーツタルトが人気",
            foods: ["フルーツタルト", "アイスコーヒー", "プリン"]
          },
          {
            id: 2,
            areaId: 1,
            name: "中町ベーカリー テスト2号店",
            address: "福島県郡山市中町10-5",
            kind: "bakery",
            lat: 37.3968,
            lng: 140.3845,
            comment: "名物クリームボックスと焼きたてパンの店",
            foods: ["クリームボックス", "カレーパン", "メロンパン"]
          },
          {
            id: 3,
            areaId: 1,
            name: "開成山公園そばの甘味処 テスト3号店",
            address: "福島県郡山市開成1-5-12",
            kind: "sweets",
            lat: 37.3992,
            lng: 140.3650,
            comment: "公園散歩の休憩にぴったりな冷たい抹茶パフェ",
            foods: ["抹茶パフェ", "かき氷", "冷やしぜんざい"]
          },
          {
            id: 4,
            areaId: 1,
            name: "駅前ラーメン横丁 テスト4号店",
            address: "福島県郡山市大町1-3-8",
            kind: "shokuji",
            lat: 37.4002,
            lng: 140.3868,
            comment: "濃厚な郡山ブラックラーメンと餃子が名物",
            foods: ["郡山ブラックラーメン", "焼き餃子", "チャーハン"]
          },
          {
            id: 5,
            areaId: 1,
            name: "うすい通り軽食スタンド テスト5号店",
            address: "福島県郡山市中町13-1",
            kind: "snack",
            lat: 37.3955,
            lng: 140.3832,
            comment: "食べ歩きに最適な一口コロッケとレモネード",
            foods: ["手作りコロッケ", "自家製レモネード", "ソフトクリーム"]
          }
        ];
      }
    }

    // ③ サーバーへ条件・現在地・取得した店舗一覧を確実に送信
    const response = await fetch("/api/course", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        time,
        mood,
        move,
        count,
        source,
        lat: currentPos.lat,
        lng: currentPos.lng,
        shops: shops, // ★ここが確実に渡っているか確認！
      }),
    });

    if (!response.ok) throw new Error("サーバーエラー");
    const plan = await response.json();

    let spots = [];

    // ④ モードによって店舗リストの確定方法を分岐
    if (plan.spots && plan.spots.length > 0) {
      // 【登録店舗モード】サーバーが選んだ店舗データをそのまま使用
      spots = plan.spots;
    } else if (plan.queries && plan.queries.length > 0) {
      // 【周辺検索モード】ブラウザ側の Google Maps Places API で実在店舗を検索
      const { Place } = await google.maps.importLibrary("places");

      const radiusMap = {
        "徒歩": 1000,
        "自転車": 3000,
        "車": 8000,
        "電車": 5000,
      };
      const radius = radiusMap[move] || 1500;

      let searchCenter = { lat: currentPos.lat, lng: currentPos.lng };
      const usedPlaceIds = new Set();

      for (const query of plan.queries) {
        const { places } = await Place.searchByText({
          textQuery: query,
          fields: ["id", "displayName", "location", "formattedAddress"],
          locationBias: {
            center: searchCenter,
            radius: radius,
          },
          language: "ja",
          maxResultCount: 5,
        });

        const found = places?.find((p) => !usedPlaceIds.has(p.id));
        if (found && found.location) {
          usedPlaceIds.add(found.id);
          const spotLat = found.location.lat();
          const spotLng = found.location.lng();
          spots.push({
            name: found.displayName,
            access: (found.formattedAddress || "").replace(/^日本、〒\d{3}-\d{4}\s*/, ""),
            lat: spotLat,
            lng: spotLng,
          });
          searchCenter = { lat: spotLat, lng: spotLng };
        }
      }
    }

    if (spots.length === 0) {
      throw new Error("条件に合うスポットが見つかりませんでした");
    }

    // ⑤ 以降はHTML組み立て・地図描画・ルート取得（既存コードのまま）

    // ④ HTMLの組み立て
    $("#result").innerHTML = `
      <div class="result-top">
        <div class="row"><span class="tagb">AI PICK</span><span class="meta">${esc(time)} · ${esc(move)}</span></div>
        <h2>${esc(plan.title)}</h2><p>${esc(plan.description)}</p>
      </div>
      <div class="result-body">
        <div class="spot"><span class="num">START</span>
          <div><h3>現在地</h3><p>ここからスタート</p></div></div>
        ${spots.map((spot, i) => `
          <div class="spot"><span class="num">0${i + 1}</span>
            <div><h3>${esc(spot.name)}</h3><p>${esc(spot.access)}</p></div></div>`).join("")}
        <button class="btn-dark" id="openGoogleMaps">Googleマップアプリでナビ開始 <span>→</span></button>
        <div id="map" style="height: 300px; width: 100%; margin: 16px 0; border-radius: 8px;"></div>
        <button class="retry" id="retry">別のコースを提案してもらう</button>
      </div>`;

    $("#loading").hidden = true;
    $("#result").hidden = false;

    // ⑤ 地図の生成とルート線の描画
    const mapElement = document.getElementById("map");
    if (mapElement && window.google && spots.length > 0) {
      const map = new google.maps.Map(mapElement, {
        center: currentPos,
        zoom: 14,
      });

      const lastSpot = spots[spots.length - 1];
      const waypoints = spots.slice(0, -1);

      const routeRes = await fetch("/api/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: currentPos,
          destination: lastSpot,
          waypoints: waypoints,
          move: move,
        }),
      });

      const routeData = await routeRes.json();

      if (routeRes.ok && routeData.encodedPolyline) {
        const { encoding } = await google.maps.importLibrary("geometry");
        const decodedPath = encoding.decodePath(routeData.encodedPolyline);

        new google.maps.Polyline({
          path: decodedPath,
          geodesic: true,
          strokeColor: "#1a73e8",
          strokeOpacity: 0.9,
          strokeWeight: 5,
          map: map,
        });

        new google.maps.Marker({
          position: currentPos,
          map: map,
          label: "S",
          title: "現在地",
        });

        if (routeData.legs) {
          routeData.legs.forEach((leg, index) => {
            const pos = {
              lat: leg.endLocation.latLng.latitude,
              lng: leg.endLocation.latLng.longitude,
            };
            new google.maps.Marker({
              position: pos,
              map: map,
              label: `${index + 1}`,
              title: spots[index]?.name || `スポット${index + 1}`,
            });
          });
        }

        if (routeData.viewport) {
          const bounds = new google.maps.LatLngBounds(
            {
              lat: routeData.viewport.low.latitude,
              lng: routeData.viewport.low.longitude,
            },
            {
              lat: routeData.viewport.high.latitude,
              lng: routeData.viewport.high.longitude,
            }
          );
          map.fitBounds(bounds);
        }
      } else {
        console.error("ルート描画失敗:", routeData);
        alert("ルート線の描画に失敗しました。");
      }
    }

    const retryBtn = document.getElementById("retry");
    if (retryBtn) retryBtn.addEventListener("click", generateCourse);

    // 「Googleマップアプリでナビ開始」ボタンの設定
    const openMapsBtn = document.getElementById("openGoogleMaps");
    if (openMapsBtn && spots.length > 0) {
      openMapsBtn.addEventListener("click", () => {
        const lastSpot = spots[spots.length - 1];
        const waypoints = spots.slice(0, -1);

        // 移動手段を Google Maps URL の形式に変換
        const travelModeMap = {
          "徒歩": "walking",
          "車": "driving",
          "自転車": "bicycling",
          "電車": "transit",
        };
        const travelmode = travelModeMap[move] || "walking";

        // Google Maps URL の組み立て
        // ドメインとパスを分けて指定することで、確実に正しいURLを作る
        const url = new URL("/maps/dir/", "https://www.google.com");
        url.searchParams.set("api", "1");
        url.searchParams.set("origin", `${currentPos.lat},${currentPos.lng}`);
        url.searchParams.set("destination", `${lastSpot.lat},${lastSpot.lng}`);
        url.searchParams.set("travelmode", travelmode);

        // 経由地（1つ目〜最後の手前まで）がある場合は「|」区切りで追加
        if (waypoints.length > 0) {
          const wpStr = waypoints.map((wp) => `${wp.lat},${wp.lng}`).join("|");
          url.searchParams.set("waypoints", wpStr);
        }

        // 新しいタブ（スマホならGoogleマップアプリ）で開く
        window.open(url.toString(), "_blank", "noopener,noreferrer");
      });
    }

  } catch (error) {
    console.error(error);
    $("#loading").hidden = true;
    alert("コースの提案中にエラーが発生しました。");
  } finally {
    btn.disabled = false;
    btn.textContent = "✦ AIにコースを提案してもらう";
  }
}

/* =========================================================
   ④ マイページ
   ========================================================= */
function renderMyPage() {
  $("#stats").innerHTML = [
    [state.stats.lamp, "灯"],
    [state.stats.courses, "コース"],
    [state.posts.length, "投稿"],
  ].map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join("");
  $("#my-posts").innerHTML = state.posts.slice(0, 6).map((p) => `<img src="${esc(p.image)}" alt="">`).join("");
  $$("#stats b").forEach((b) => countUp(b, Number(b.textContent)));
}

/* =========================================================
   ⑤ ログ
   ========================================================= */
let showAllLogs = false;

function renderLog() {
  const list = $("#log-list");
  if (!list) return;

  if (state.logs.length === 0) {
    list.innerHTML = `<p class="log-empty">まだログがありません。<br>QRコードの読み取りや投稿で記録が残ります。</p>`;
    return;
  }

  // 11件以上あり、まだ「すべて表示」が押されていない場合は先頭10件に絞る
  const isTruncated = !showAllLogs && state.logs.length > 10;
  const visibleLogs = isTruncated ? state.logs.slice(0, 10) : state.logs;

  let html = visibleLogs.map((item) => {
    const isVisit = item.type === "visit";
    const stars = isVisit && item.rating > 0
      ? `<div class="log-stars">${"★".repeat(item.rating)}${"☆".repeat(5 - item.rating)}</div>`
      : "";

    return `
      <article class="log-item">
        <div class="log-head">
          <span class="log-badge ${isVisit ? "review" : ""}">${isVisit ? "QR訪問・レビュー" : "グルメ投稿"}</span>
          <span class="log-date">${esc(item.date)}</span>
        </div>
        <h3>${esc(item.shop)}</h3>
        ${stars}
        <p>${esc(item.comment)}</p>
      </article>
    `;
  }).join("");

  // 11個目の位置に「すべて表示」ボタンを追加
  if (isTruncated) {
    html += `
      <button type="button" class="log-more-btn" id="btn-show-all-logs">
        すべて表示（全${state.logs.length}件）
      </button>
    `;
  }

  list.innerHTML = html;

  // ボタンクリックで11件目以降を展開
  const moreBtn = $("#btn-show-all-logs");
  if (moreBtn) {
    moreBtn.addEventListener("click", () => {
      showAllLogs = true;
      renderLog();
    });
  }
}

/* ---------- 店舗レビュー ---------- */
function submitReview() {
    const select = $("#review-shop-select");
    const selectedOption = select ? select.options[select.selectedIndex] : null;
    const shopName = (selectedOption && select.value)
        ? selectedOption.textContent.trim()
        : ($("#review-shop-name")?.textContent.trim() || "");

    const rating = state.review.rating;
    const comment = $("#review-comment").value.trim();

    if (!shopName || shopName === "店舗名" || shopName === "お店を選択してください") {
        alert("レビューするお店を選択してください。");
        return;
    }

    if (rating === 0) {
        alert("星評価を選択してください。");
        return;
    }

    if (comment === "") {
        alert("感想を入力してください。");
        return;
    }

    alert(
        "レビューを投稿しました！\n" +
        "店舗：" + shopName + "\n" +
        "評価：" + rating + "点\n" +
        "感想：" + comment
    );

    state.logs.unshift({
      id: Date.now(),
      type: "visit",
      shop: shopName,
      rating: rating,
      comment: comment,
      date: new Date().toLocaleDateString("ja-JP"),
    });
    saveLogs();
    renderLog(); // ログ一覧を即座に更新

    // 入力内容をリセット
    if (select) select.value = "";
    state.review.rating = 0;
    state.review.comment = "";
    $("#review-comment").value = "";

    // 星の表示もリセット
    $$(".review-stars button").forEach(button => {
        button.classList.remove("selected");
    });

    showScreen("home");
}
/* ---------- QRスキャナー ---------- */

let qrScanner = null;
let qrProcessing = false;

async function openScanner() {
    const el = $("#scanner");
    el.hidden = false;
    el.classList.remove("error");

    $("#scan-msg").textContent = "カメラを起動しています…";
    $("#scan-result").textContent = "";

    if (typeof Html5Qrcode === "undefined") {
        showScanError("QRコード読み取りライブラリを読み込めませんでした。");
        return;
    }

    try {
        qrScanner = new Html5Qrcode("reader");

        await qrScanner.start(
            { facingMode: "environment" },
            {
                fps: 10,
                qrbox: { width: 250, height: 250 }
            },

async (decodedText) => {
    if (qrProcessing) return;
    qrProcessing = true;

    try {
        // QRコードを読み取ったらスキャナーを停止
        await closeScanner();

        // 共通レビュー画面へ移動
        showScreen("review");

    } catch (err) {
        console.error(err);
        alert("レビュー画面への移動に失敗しました。");
    } finally {
        qrProcessing = false;
    }
},
            () => {
                // 読み取り途中のエラーは無視します
            }
        );

        $("#scan-msg").textContent = "QRコードを枠に合わせてください";

    } catch (err) {
        showScanError("カメラを起動できませんでした。カメラの使用を許可してください。");
        console.error(err);
    }
}

async function closeScanner() {
    if (qrScanner) {
        try {
            if (qrScanner.isScanning) {
                await qrScanner.stop();
            }
            qrScanner.clear();
        } catch (err) {
            console.error(err);
        }

        qrScanner = null;
    }

    $("#scanner").hidden = true;
}

function showScanError(text) {
    $("#scanner").classList.add("error");
    $("#scan-msg").textContent = text;
}

/* =========================================================
   イベント(クリックはまとめて委譲)
   ========================================================= */
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-scan]")) return openScanner();    
  if (e.target.closest("#scan-close")) return closeScanner();   
  const go    = e.target.closest("[data-go]");
  const open  = e.target.closest("[data-open]");
  const close = e.target.closest("[data-close]");
  const opt   = e.target.closest(".opt");
  const preset = e.target.closest("#presets button");

  // 星評価
const star = e.target.closest("[data-rating]");

if (star) {
    state.review.rating = Number(star.dataset.rating);

    $$(".review-stars button").forEach(button => {
        const rating = Number(button.dataset.rating);

        button.classList.toggle(
            "selected",
            rating <= state.review.rating
        );
    });

    return;
}

// レビュー投稿
if (e.target.closest("#review-submit")) {
    return submitReview();
}

  if (go)    return showScreen(go.dataset.go);
  if (open)  return openSheet(open.dataset.open);
  if (close) return closeSheets();
  if (e.target.classList.contains("backdrop")) return closeSheets();
  if (opt)   { state.course[opt.dataset.key] = opt.dataset.value; return renderQuestions(); }
  if (preset){ state.compose.image = preset.dataset.src; return renderCompose(); }
  if (e.target.id === "share")    return submitPost();
  if (e.target.id === "generate" || e.target.id === "retry") return generateCourse();
});

$("#compose-text").addEventListener("input", (e) => { state.compose.text = e.target.value; renderCompose(); });

$("#photo").addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => { state.compose.image = reader.result; renderCompose(); };
  reader.readAsDataURL(file);
});

document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeSheets(); closeScanner(); } });
/* ---------- 起動 ---------- */
renderHome();
renderDiscover();
renderQuestions();
renderCompose();
renderMyPage();
renderLog();

function countUp(el, to, ms = 600) {
  const start = performance.now();
  const tick = (now) => {
    const t = Math.min((now - start) / ms, 1);
    el.textContent = Math.round(to * (1 - Math.pow(1 - t, 3)));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ログアウトボタンを取得
const logoutButton = document.getElementById("logoutButton");

// ログアウトボタンが押されたとき
if (logoutButton) {
    logoutButton.addEventListener("click", function() {

        // ログイン状態を削除
        sessionStorage.removeItem("isLogin");
        
        // ログイン画面に戻る
        window.location.href = "login.html";

    });
}

// QRコード読み取り機能に対応しているか確認
if ("BarcodeDetector" in window) {
    console.log("QRコード読み取りに対応しています");
} else {
    console.log("QRコード読み取りに対応していません");
}

// URLにscreen=reviewが指定されていたらレビュー画面を開く
const params = new URLSearchParams(window.location.search);

if (params.get("screen") === "review") {
    showScreen("review");
}