
/* =========================================================
   ともり：独立した地図画面

   ・コース画面内の #map には触れない
   ・地図タブの #main-map だけを管理
   ・Google Mapsを使用
   ・店舗マーカー表示
   ・店舗の種類で絞り込み
   ・料理の種類で絞り込み
   ・店舗名、料理名でキーワード検索
   ・検索結果件数表示
   ・検索条件リセット
   ・見つけるモード / 灯したモード
   ・GPSで訪問した道を記録
   ========================================================= */

(() => {

    // =========================================
    // 基本設定
    // =========================================

   const API_BASE_URL = "http://192.168.4.34:5157/api";

    const DEFAULT_CENTER = {
        lat: 37.3980,
        lng: 140.3881
    };

    const VISIT_LOG_KEY = "tomoriVisitedPath_v1";

    let mainMap = null;
    let shops = [];
    let shopMarkers = [];

    let visitedPolyline = null;
    let glowPolyline = null;

    let gpsWatchId = null;
    let currentMode = "discover";

    let infoWindow = null;
    let path = loadPath();

    const $ = selector => document.querySelector(selector);


    // =========================================
    // GPS記録データの読み込み
    // =========================================

    function loadPath() {

        try {

            const saved = JSON.parse(
                localStorage.getItem(VISIT_LOG_KEY) || "[]"
            );

            return Array.isArray(saved) ? saved : [];

        } catch (error) {

            console.error("GPS記録の読み込みエラー:", error);

            return [];

        }

    }


    // =========================================
    // GPS記録データの保存
    // =========================================

    function savePath() {

        try {

            localStorage.setItem(
                VISIT_LOG_KEY,
                JSON.stringify(path)
            );

        } catch (error) {

            console.error("GPS記録の保存エラー:", error);

            updateLitStatus(
                "GPS記録を保存できませんでした。"
            );

        }

    }


    // =========================================
    // HTMLエスケープ
    // =========================================

    function escapeHtml(value) {

        return String(value ?? "").replace(/[&<>"']/g, ch => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[ch]);

    }


    // =========================================
    // Google Maps読み込み確認
    // =========================================

    function mapsAvailable() {

        return !!(
            window.google &&
            window.google.maps
        );

    }


    // =========================================
    // Google Mapsへのリンク
    // =========================================

    function makeGoogleMapsUrl(shop) {

        const queryParts = [
            shop.name,
            shop.address,
            "郡山市",
            "福島県"
        ].filter(value => value && String(value).trim());

        const query = queryParts.join(" ");

        const params = new URLSearchParams({
            api: "1",
            query: query
        });

        return `https://www.google.com/maps/search/?${params.toString()}`;

    }


    // =========================================
    // 店舗の料理名を取得
    // =========================================

    function getFoodNames(shop) {

        return (shop.foods || []).map(food => {

            if (typeof food === "string") {
                return food;
            }

            return food?.name || "";

        }).filter(Boolean);

    }


    // =========================================
    // Google Maps読み込み完了時
    // =========================================

    window.initMapCallback = function () {

        if ($("#screen-map")?.classList.contains("active")) {

            window.initMainMap();

        }

    };


    // =========================================
    // メイン地図初期化
    // =========================================

    window.initMainMap = async function () {

        const mapElement = $("#main-map");

        if (!mapElement) return;

        if (!mapsAvailable()) {

            console.log("Google Mapsを読み込み中です。");

            return;

        }

        // 初回だけ地図を作成
        if (!mainMap) {

            mainMap = new google.maps.Map(
                mapElement,
                {
                    center: DEFAULT_CENTER,
                    zoom: 13,

                    mapTypeControl: false,
                    streetViewControl: false,
                    fullscreenControl: false
                }
            );

            infoWindow = new google.maps.InfoWindow();

            await loadAreaCenter();

            await loadShops();

            applyMode();

            drawVisitedPath();

        } else {

            // 2回目以降は地図を再表示
            google.maps.event.trigger(
                mainMap,
                "resize"
            );

            applyMode();

        }

    };


    // =========================================
    // 地域情報取得
    // =========================================

    async function loadAreaCenter() {

        try {

            const response = await fetch(
                `${API_BASE_URL}/Areas`
            );

            if (!response.ok) {
                throw new Error("地域情報を取得できませんでした。");
            }

            const areas = await response.json();

            const koriyama = areas.find(
                area => area.name === "郡山市"
            );

            if (koriyama) {

                const center = {
                    lat: Number(koriyama.lat),
                    lng: Number(koriyama.lng)
                };

                if (
                    Number.isFinite(center.lat) &&
                    Number.isFinite(center.lng)
                ) {

                    mainMap.setCenter(center);

                }

            }

        } catch (error) {

            console.error(
                "地域情報取得エラー:",
                error
            );

        }

    }


    // =========================================
    // 店舗情報取得
    // =========================================

    async function loadShops() {

        try {

            const response = await fetch(
                `${API_BASE_URL}/Shops`
            );

            if (!response.ok) {
                throw new Error("店舗情報を取得できませんでした。");
            }

            const data = await response.json();

            shops = Array.isArray(data) ? data : [];

            console.log("取得した店舗データ:", shops);

            renderShopMarkers();

        } catch (error) {

            console.error(
                "店舗情報取得エラー:",
                error
            );

            const countElement =
                $("#map-filter-result-count");

            if (countElement) {

                countElement.textContent =
                    "店舗情報を取得できませんでした。";

            }

        }

    }


    // =========================================
    // 店舗マーカーをすべて削除
    // =========================================

    function clearShopMarkers() {

        shopMarkers.forEach(marker => {

            marker.setMap(null);

        });

        shopMarkers = [];

    }


    // =========================================
    // 店舗の絞り込み
    // =========================================

    function filterShops() {

        // キーワード
        const keyword = (
            $("#map-shop-search")?.value || ""
        ).trim().toLowerCase();

        // 店舗の種類
        const selectedKind =
            $("#map-kind-filter")?.value || "all";

        // 料理の種類
        const selectedFood =
            $("#map-food-filter")?.value || "all";


        // 郡山の郷土料理として扱う料理名
        const localFoods = [
            "クリームボックス",
            "郡山ブラック",
            "こおりやまグリーンカレー",
            "鯉",
            "馬刺し",
            "伊達鶏",
            "うねめ牛",
            "キャベツ餅",
            "いか人参",
            "御前人参",
            "箸鯉味"
        ];


        return shops.filter(shop => {

            const foodNames = getFoodNames(shop);


            // ---------------------------------
            // ① 店舗の種類
            // ---------------------------------

            const kindMatch =
                selectedKind === "all" ||
                shop.kind === selectedKind;


            // ---------------------------------
            // ② 料理の種類
            // ---------------------------------

            let foodMatch = true;

            if (selectedFood !== "all") {

                if (selectedFood === "郷土料理") {

                    foodMatch = foodNames.some(food =>

                        localFoods.some(localFood =>

                            food.includes(localFood)

                        )

                    );

                } else {

                    foodMatch = foodNames.some(food =>

                        food.includes(selectedFood)

                    );

                }

            }


            // ---------------------------------
            // ③ キーワード検索
            // ---------------------------------

            const searchTarget = [

                shop.name || "",
                shop.address || "",
                shop.comment || "",
                ...foodNames

            ].join(" ").toLowerCase();


            const keywordMatch =
                keyword === "" ||
                searchTarget.includes(keyword);


            // ---------------------------------
            // 3条件すべて一致した店舗だけ表示
            // ---------------------------------

            return (
                kindMatch &&
                foodMatch &&
                keywordMatch
            );

        });

    }


    // =========================================
    // 店舗マーカー表示
    // =========================================

    function renderShopMarkers() {

        if (!mainMap || !mapsAvailable()) return;

        // 以前のマーカーを削除
        clearShopMarkers();

        // 条件に合う店舗を取得
        const filteredShops = filterShops();


        // -------------------------------------
        // 検索結果件数
        // -------------------------------------

        const countElement =
            $("#map-filter-result-count");

        if (countElement) {

            countElement.textContent =
                `${filteredShops.length}件の店舗が見つかりました`;

        }


        // -------------------------------------
        // マーカー作成
        // -------------------------------------

        filteredShops.forEach(shop => {

            const lat = Number(shop.lat);
            const lng = Number(shop.lng);

            // 座標が正しくない店舗はスキップ
            if (
                !Number.isFinite(lat) ||
                !Number.isFinite(lng) ||
                (lat === 0 && lng === 0)
            ) {

                return;

            }


            const position = {
                lat: lat,
                lng: lng
            };


            const marker = new google.maps.Marker({

                position: position,

                map: mainMap,

                title: shop.name || "店舗"

            });


            // ---------------------------------
            // マーカークリック
            // ---------------------------------

            marker.addListener("click", () => {

                const foodText =
                    getFoodNames(shop).join("、");


                const content = `

                    <div class="map-info-window">

                        <h3>
                            ${escapeHtml(shop.name)}
                        </h3>

                        <p>
                            ${escapeHtml(shop.address || "住所未登録")}
                        </p>

                        <p>
                            ${escapeHtml(shop.comment || "")}
                        </p>

                        <p>
                            料理：
                            ${escapeHtml(foodText || "登録なし")}
                        </p>

                        <a
                            href="${makeGoogleMapsUrl(shop)}"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Google Mapsで写真・詳細を見る
                        </a>

                    </div>

                `;


                infoWindow.setContent(content);

                infoWindow.open(
                    mainMap,
                    marker
                );

            });


            shopMarkers.push(marker);

        });

    }


    // =========================================
    // 検索実行
    // =========================================

    function executeShopSearch() {

        if (
            currentMode === "discover" &&
            mainMap
        ) {

            renderShopMarkers();

        }

    }


    // =========================================
    // 検索ボタン
    // =========================================

    $("#map-search-button")?.addEventListener(
        "click",
        executeShopSearch
    );


    // =========================================
    // Enterキーで検索
    // =========================================

    $("#map-shop-search")?.addEventListener(
        "keydown",
        event => {

            if (event.key === "Enter") {

                event.preventDefault();

                executeShopSearch();

            }

        }
    );


    // =========================================
    // 店舗の種類が変更されたとき
    // =========================================

    $("#map-kind-filter")?.addEventListener(
        "change",
        executeShopSearch
    );


    // =========================================
    // 料理の種類が変更されたとき
    // =========================================

    $("#map-food-filter")?.addEventListener(
        "change",
        executeShopSearch
    );


    // =========================================
    // 検索条件リセット
    // =========================================

    $("#map-filter-reset")?.addEventListener(
        "click",
        () => {

            const keyword = $("#map-shop-search");
            const kind = $("#map-kind-filter");
            const food = $("#map-food-filter");

            if (keyword) {
                keyword.value = "";
            }

            if (kind) {
                kind.value = "all";
            }

            if (food) {
                food.value = "all";
            }

            executeShopSearch();

        }
    );


    // =========================================
    // 見つけるモード / 灯したモード
    // =========================================

    function applyMode() {

        if (!mainMap) return;


        // モードボタンの状態
        document.querySelectorAll("[data-map-mode]")
            .forEach(button => {

                button.classList.toggle(
                    "active",
                    button.dataset.mapMode === currentMode
                );

            });


        const litInfo = $("#lit-info");

        if (litInfo) {

            litInfo.hidden =
                currentMode !== "lit";

        }


        // -------------------------------------
        // 見つけるモード
        // -------------------------------------

        if (currentMode === "discover") {

            mainMap.setOptions({
                styles: []
            });

            renderShopMarkers();

        }


        // -------------------------------------
        // 灯したモード
        // -------------------------------------

        else {

            // 店舗マーカーを非表示
            clearShopMarkers();


            // 夜の地図デザイン
            mainMap.setOptions({

                styles: [

                    {
                        elementType: "geometry",

                        stylers: [
                            { color: "#171923" }
                        ]

                    },

                    {
                        elementType: "labels.text.fill",

                        stylers: [
                            { color: "#c8c3b8" }
                        ]

                    },

                    {
                        elementType: "labels.text.stroke",

                        stylers: [
                            { color: "#171923" }
                        ]

                    },

                    {
                        featureType: "road",

                        elementType: "geometry",

                        stylers: [
                            { color: "#393746" }
                        ]

                    },

                    {
                        featureType: "water",

                        elementType: "geometry",

                        stylers: [
                            { color: "#101b2a" }
                        ]

                    },

                    {
                        featureType: "poi",

                        elementType: "geometry",

                        stylers: [
                            { color: "#252638" }
                        ]

                    }

                ]

            });


            drawVisitedPath();

        }


        updateLitStatus();

    }


    // =========================================
    // 訪問した道を描画
    // =========================================

    function drawVisitedPath() {

        if (!mainMap || !mapsAvailable()) return;


        // 古い線を削除
        if (visitedPolyline) {

            visitedPolyline.setMap(null);

        }

        if (glowPolyline) {

            glowPolyline.setMap(null);

        }

        visitedPolyline = null;
        glowPolyline = null;


        // 2地点未満なら線を描かない
        if (path.length < 2) return;


        const routePath = path.map(point => ({

            lat: Number(point.lat),

            lng: Number(point.lng)

        }));


        // -------------------------------------
        // 光の縁取り
        // -------------------------------------

        glowPolyline = new google.maps.Polyline({

            path: routePath,

            geodesic: true,

            strokeColor: "#ffb84d",

            strokeOpacity: 0.28,

            strokeWeight: 15,

            map: mainMap,

            zIndex: 9

        });


        // -------------------------------------
        // 中心の明るい道
        // -------------------------------------

        visitedPolyline = new google.maps.Polyline({

            path: routePath,

            geodesic: true,

            strokeColor: "#ffd36a",

            strokeOpacity: 1,

            strokeWeight: 7,

            map: mainMap,

            zIndex: 10

        });

    }


    // =========================================
    // GPS記録の状態表示
    // =========================================

    function updateLitStatus(message) {

        const status = $("#lit-status");

        if (!status) return;


        if (message) {

            status.textContent = message;

        }

        else if (gpsWatchId !== null) {

            status.textContent =
                `GPS記録中：${path.length}地点を記録しています。`;

        }

        else {

            status.textContent =
                `保存済み：${path.length}地点。記録を開始すると歩いた道をこの端末に保存します。`;

        }

    }


    // =========================================
    // GPS記録開始
    // =========================================

    function startRecording() {

        if (!navigator.geolocation) {

            updateLitStatus(
                "このブラウザでは位置情報を利用できません。"
            );

            return;

        }


        if (gpsWatchId !== null) return;


        gpsWatchId = navigator.geolocation.watchPosition(

            position => {

                const point = {

                    lat: position.coords.latitude,

                    lng: position.coords.longitude,

                    at: Date.now()

                };


                const previous =
                    path[path.length - 1];


                // 8メートル以上移動した場合だけ保存
                if (

                    !previous ||

                    distanceMeters(previous, point) >= 8

                ) {

                    path.push(point);


                    // 最大5000地点
                    if (path.length > 5000) {

                        path = path.slice(-5000);

                    }


                    savePath();

                    drawVisitedPath();


                    if (path.length === 1 && mainMap) {

                        mainMap.setCenter(point);

                    }


                    updateLitStatus();

                }

            },


            error => {

                console.error(
                    "GPSエラー:",
                    error
                );

                stopRecording();

                updateLitStatus(
                    "位置情報を取得できませんでした。ブラウザの位置情報許可とHTTPS接続を確認してください。"
                );

            },


            {

                enableHighAccuracy: true,

                maximumAge: 5000,

                timeout: 15000

            }

        );


        updateLitStatus(
            "GPS記録を開始しました。移動中は位置情報を使用します。"
        );

    }


    // =========================================
    // GPS記録停止
    // =========================================

    function stopRecording() {

        if (gpsWatchId !== null) {

            navigator.geolocation.clearWatch(
                gpsWatchId
            );

            gpsWatchId = null;

        }

        updateLitStatus(
            "GPS記録を停止しました。"
        );

    }


    // =========================================
    // 2地点間の距離計算
    // =========================================

    function distanceMeters(a, b) {

        const rad = value =>
            value * Math.PI / 180;


        const dLat = rad(b.lat - a.lat);

        const dLng = rad(b.lng - a.lng);


        const x =

            Math.sin(dLat / 2) ** 2 +

            Math.cos(rad(a.lat)) *

            Math.cos(rad(b.lat)) *

            Math.sin(dLng / 2) ** 2;


        return (

            6371000 *

            2 *

            Math.atan2(

                Math.sqrt(x),

                Math.sqrt(1 - x)

            )

        );

    }


    // =========================================
    // モード切り替え・GPSボタン操作
    // =========================================

    document.addEventListener(
        "click",
        event => {

            // ---------------------------------
            // 地図モード切り替え
            // ---------------------------------

            const modeButton =
                event.target.closest("[data-map-mode]");

            if (modeButton) {

                currentMode =
                    modeButton.dataset.mapMode;

                if (mainMap) {

                    applyMode();

                }

                return;

            }


            // ---------------------------------
            // GPS記録開始
            // ---------------------------------

            if (
                event.target.closest("#start-location-record")
            ) {

                startRecording();

                return;

            }


            // ---------------------------------
            // GPS記録停止
            // ---------------------------------

            if (
                event.target.closest("#stop-location-record")
            ) {

                stopRecording();

            }

        }
    );


    // =========================================
    // ブラウザを閉じたり非表示にした場合
    // GPS記録を停止
    // =========================================

    document.addEventListener(
        "visibilitychange",
        () => {

            if (document.hidden) {

                stopRecording();

            }

        }
    );


})();
