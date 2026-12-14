
/* =========================================================
   ともり：Google Maps・店舗表示・GPS記録・灯す機能

   ・#main-map だけを管理する
   ・APIから郡山の店舗情報を取得
   ・店舗マーカー表示
   ・店舗名、料理名、種類で絞り込み
   ・Googleマップへのリンク
   ・見つける / 灯した モード切り替え
   ・GPSで歩いた道を記録
   ・歩いた道を黄色く光らせる
   ・GPS記録をlocalStorageに保存
========================================================= */

(() => {
    "use strict";

    /* =====================================================
       基本設定
    ===================================================== */

    const API_BASE_URL = "http://192.168.4.34:5157/api";

    const DEFAULT_CENTER = {
        lat: 37.3980,
        lng: 140.3881
    };

    const DEFAULT_ZOOM = 14;

    const VISIT_LOG_KEY = "tomoriVisitedPath_v1";

    const MIN_DISTANCE_METERS = 8;

    const MAX_PATH_POINTS = 5000;

    /* =====================================================
       変数
    ===================================================== */

    let mainMap = null;

    let infoWindow = null;

    let shopMarkers = [];

    let shops = [];

    let gpsWatchId = null;

    let currentMode = "discover";

    let path = loadPath();

    let glowPolyline = null;

    let mainPolyline = null;

    let mapInitialized = false;

    /* =====================================================
       HTML要素取得
    ===================================================== */

    const $ = (selector) => document.querySelector(selector);

    /* =====================================================
       Google Maps 初期化
    ===================================================== */

    window.initMap = function () {
        initializeMap();
    };

    function initializeMap() {
        const mapElement = $("#main-map");

        if (!mapElement) {
            console.warn("#main-map が見つかりません");
            return;
        }

        if (!window.google || !google.maps) {
            console.error("Google Mapsが読み込まれていません");
            return;
        }

        if (mapInitialized) return;

        mapInitialized = true;

        mainMap = new google.maps.Map(mapElement, {
            center: DEFAULT_CENTER,
            zoom: DEFAULT_ZOOM,

            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: true,

            gestureHandling: "greedy"
        });

        infoWindow = new google.maps.InfoWindow();

        loadShops();

        drawVisitedPath();

        updateGpsButtons();

        updateLitStatus();
    }

    /* =====================================================
       APIから店舗情報を取得
    ===================================================== */

    async function loadShops() {
        try {
            const response = await fetch(`${API_BASE_URL}/Shops`);

            if (!response.ok) {
                throw new Error(`店舗取得エラー：${response.status}`);
            }

            const data = await response.json();

            shops = Array.isArray(data) ? data : [];

            displayShops();

            console.log("店舗データ取得成功:", shops);

        } catch (error) {
            console.error("店舗データ取得失敗:", error);
        }
    }

    /* =====================================================
       店舗マーカー表示
    ===================================================== */

    function displayShops() {
        if (!mainMap) return;

        clearShopMarkers();

        const keyword = ($("#map-shop-search")?.value || "")
            .trim()
            .toLowerCase();

        const kindFilter = getSelectedShopKind();

        const filteredShops = shops.filter(shop => {
            const shopName = shop.name || "";

            const foods = Array.isArray(shop.foods)
                ? shop.foods.map(food => {
                    return typeof food === "string"
                        ? food
                        : food.name || "";
                }).join(" ")
                : "";

            const comment = shop.comment || "";

            const searchText = `${shopName} ${foods} ${comment}`
                .toLowerCase();

            const matchesKeyword =
                !keyword || searchText.includes(keyword);

            const matchesKind =
                !kindFilter ||
                kindFilter === "all" ||
                shop.kind === kindFilter;

            return matchesKeyword && matchesKind;
        });

        filteredShops.forEach(shop => {
            const lat = Number(shop.lat);
            const lng = Number(shop.lng);

            if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
                return;
            }

            const marker = new google.maps.Marker({
                position: {
                    lat: lat,
                    lng: lng
                },

                map: mainMap,

                title: shop.name || "店舗"
            });

            marker.addListener("click", () => {
                showShopInfo(shop, marker);
            });

            shopMarkers.push(marker);
        });
    }

    /* =====================================================
       店舗マーカーを削除
    ===================================================== */

    function clearShopMarkers() {
        shopMarkers.forEach(marker => {
            marker.setMap(null);
        });

        shopMarkers = [];
    }

    /* =====================================================
       店舗の種類を取得
    ===================================================== */

    function getSelectedShopKind() {
        const select = $("#map-shop-kind");

        if (select) {
            return select.value;
        }

        const checked = $('input[name="shop-kind"]:checked');

        if (checked) {
            return checked.value;
        }

        return "all";
    }

    /* =====================================================
       店舗情報ウィンドウ
    ===================================================== */

    function showShopInfo(shop, marker) {
        const foods = Array.isArray(shop.foods)
            ? shop.foods.map(food => {
                return typeof food === "string"
                    ? food
                    : food.name || "";
            }).filter(Boolean).join("、")
            : "登録なし";

        const name = escapeHtml(shop.name || "店舗名なし");

        const address = escapeHtml(shop.address || "住所情報なし");

        const kind = escapeHtml(shop.kind || "未分類");

        const comment = escapeHtml(shop.comment || "");

        const googleMapsUrl =
            `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                `${shop.name || ""} ${shop.address || ""}`
            )}`;

        const content = `
            <div style="max-width:260px; padding:5px;">
                <h3 style="margin:0 0 8px;">${name}</h3>

                <p style="margin:4px 0;">
                    <strong>住所：</strong>${address}
                </p>

                <p style="margin:4px 0;">
                    <strong>種類：</strong>${kind}
                </p>

                <p style="margin:4px 0;">
                    <strong>料理：</strong>${escapeHtml(foods)}
                </p>

                <p style="margin:4px 0;">
                    ${comment}
                </p>

                <p style="margin-top:10px;">
                    <a href="${googleMapsUrl}"
                       target="_blank"
                       rel="noopener noreferrer">
                        Googleマップで詳しく見る
                    </a>
                </p>
            </div>
        `;

        infoWindow.setContent(content);

        infoWindow.open(mainMap, marker);
    }

    /* =====================================================
       HTMLエスケープ
    ===================================================== */

    function escapeHtml(value) {
        return String(value)
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#039;");
    }

    /* =====================================================
       見つける / 灯した モード切り替え
    ===================================================== */

    function changeMapMode(mode) {
        currentMode = mode;

        document.querySelectorAll("[data-map-mode]").forEach(button => {
            const isActive = button.dataset.mapMode === mode;

            button.classList.toggle("active", isActive);

            button.setAttribute(
                "aria-pressed",
                String(isActive)
            );
        });

        if (!mainMap) return;

        if (mode === "lit") {
            clearShopMarkers();

            mainMap.setOptions({
                styles: getDarkMapStyle()
            });

            drawVisitedPath();

            updateLitStatus();

        } else {
            mainMap.setOptions({
                styles: []
            });

            displayShops();

            drawVisitedPath();
        }
    }

    /* =====================================================
       灯したモード用の暗い地図
    ===================================================== */

    function getDarkMapStyle() {
        return [
            {
                elementType: "geometry",
                stylers: [{ color: "#171923" }]
            },
            {
                elementType: "labels.text.fill",
                stylers: [{ color: "#a8a8b3" }]
            },
            {
                elementType: "labels.text.stroke",
                stylers: [{ color: "#171923" }]
            },
            {
                featureType: "road",
                elementType: "geometry",
                stylers: [{ color: "#343746" }]
            },
            {
                featureType: "road",
                elementType: "geometry.stroke",
                stylers: [{ color: "#252936" }]
            },
            {
                featureType: "water",
                elementType: "geometry",
                stylers: [{ color: "#101a2a" }]
            },
            {
                featureType: "poi",
                stylers: [{ visibility: "off" }]
            },
            {
                featureType: "transit",
                stylers: [{ visibility: "off" }]
            }
        ];
    }

    /* =====================================================
       GPS記録開始
    ===================================================== */

    function startRecording() {
        if (gpsWatchId !== null) {
            return;
        }

        if (!navigator.geolocation) {
            updateGpsButtons();

            updateLitStatus(
                "このブラウザでは位置情報を利用できません。"
            );

            return;
        }

        if (!window.isSecureContext) {
            updateGpsButtons();

            updateLitStatus(
                "GPSを使うにはHTTPSまたはlocalhostで開いてください。"
            );

            return;
        }

        try {
            gpsWatchId = navigator.geolocation.watchPosition(

                /* GPS位置情報を取得できたとき */
                position => {
                    const point = {
                        lat: position.coords.latitude,
                        lng: position.coords.longitude,
                        at: Date.now()
                    };

                    const previous = path[path.length - 1];

                    if (
                        !previous ||
                        distanceMeters(previous, point) >= MIN_DISTANCE_METERS
                    ) {
                        path.push(point);

                        if (path.length > MAX_PATH_POINTS) {
                            path = path.slice(-MAX_PATH_POINTS);
                        }

                        savePath();

                        drawVisitedPath();

                        if (path.length === 1 && mainMap) {
                            mainMap.setCenter(point);
                            mainMap.setZoom(17);
                        }

                        updateLitStatus();
                    }
                },

                /* GPS取得に失敗したとき */
                error => {
                    console.error("GPSエラー:", error);

                    stopRecording();

                    let message =
                        "位置情報を取得できませんでした。";

                    if (error.code === 1) {
                        message =
                            "位置情報の利用が拒否されています。ブラウザの設定を確認してください。";
                    } else if (error.code === 2) {
                        message =
                            "現在地を取得できません。GPSや通信環境を確認してください。";
                    } else if (error.code === 3) {
                        message =
                            "位置情報の取得がタイムアウトしました。";
                    }

                    updateLitStatus(message);
                },

                {
                    enableHighAccuracy: true,
                    maximumAge: 5000,
                    timeout: 15000
                }
            );

            updateGpsButtons();

            updateLitStatus(
                "GPS記録を開始しました。移動すると道が記録されます。"
            );

        } catch (error) {
            console.error("GPS開始エラー:", error);

            gpsWatchId = null;

            updateGpsButtons();

            updateLitStatus("GPSを開始できませんでした。");
        }
    }

    /* =====================================================
       GPS記録停止
    ===================================================== */

    function stopRecording() {
        if (gpsWatchId !== null) {
            navigator.geolocation.clearWatch(gpsWatchId);

            gpsWatchId = null;
        }

        updateGpsButtons();

        updateLitStatus("GPS記録を停止しました。");

        savePath();
    }

    /* =====================================================
       GPSボタンの有効・無効を切り替え
    ===================================================== */

    function updateGpsButtons() {
        const startButton = $("#start-location-record");

        const stopButton = $("#stop-location-record");

        const isRecording = gpsWatchId !== null;

        if (startButton) {
            startButton.disabled = isRecording;
        }

        if (stopButton) {
            stopButton.disabled = !isRecording;
        }
    }

    /* =====================================================
       GPS状態表示
    ===================================================== */

    function updateLitStatus(message) {
        const statusElement = $("#lit-status");

        if (!statusElement) return;

        if (message) {
            statusElement.textContent = message;
            return;
        }

        if (gpsWatchId !== null) {
            statusElement.textContent =
                `GPS記録中：${path.length}地点を記録しています。`;
        } else {
            statusElement.textContent =
                `保存済み：${path.length}地点。記録を開始すると歩いた道をこの端末に保存します。`;
        }
    }

    /* =====================================================
       歩いた距離を計算
    ===================================================== */

    function distanceMeters(point1, point2) {
        const R = 6371000;

        const lat1 = point1.lat * Math.PI / 180;

        const lat2 = point2.lat * Math.PI / 180;

        const deltaLat =
            (point2.lat - point1.lat) * Math.PI / 180;

        const deltaLng =
            (point2.lng - point1.lng) * Math.PI / 180;

        const a =
            Math.sin(deltaLat / 2) ** 2 +
            Math.cos(lat1) *
            Math.cos(lat2) *
            Math.sin(deltaLng / 2) ** 2;

        const c =
            2 * Math.atan2(
                Math.sqrt(a),
                Math.sqrt(1 - a)
            );

        return R * c;
    }

    /* =====================================================
       保存済みの道を地図に描画
    ===================================================== */

    function drawVisitedPath() {
        if (!mainMap || !window.google || !google.maps) {
            return;
        }

        if (glowPolyline) {
            glowPolyline.setMap(null);
            glowPolyline = null;
        }

        if (mainPolyline) {
            mainPolyline.setMap(null);
            mainPolyline = null;
        }

        if (path.length < 2) {
            return;
        }

        const coordinates = path.map(point => ({
            lat: Number(point.lat),
            lng: Number(point.lng)
        })).filter(point => {
            return Number.isFinite(point.lat) &&
                   Number.isFinite(point.lng);
        });

        if (coordinates.length < 2) return;

        /* 外側の光 */
        glowPolyline = new google.maps.Polyline({
            path: coordinates,

            geodesic: true,

            strokeColor: "#FFD54A",

            strokeOpacity: 0.35,

            strokeWeight: 15,

            clickable: false,

            map: mainMap,

            zIndex: 1
        });

        /* 中央の黄色い線 */
        mainPolyline = new google.maps.Polyline({
            path: coordinates,

            geodesic: true,

            strokeColor: "#FFE680",

            strokeOpacity: 1,

            strokeWeight: 5,

            clickable: false,

            map: mainMap,

            zIndex: 2
        });
    }

    /* =====================================================
       GPS記録を保存
    ===================================================== */

    function savePath() {
        try {
            localStorage.setItem(
                VISIT_LOG_KEY,
                JSON.stringify(path)
            );
        } catch (error) {
            console.error("GPS記録の保存に失敗:", error);
        }
    }

    /* =====================================================
       GPS記録を読み込み
    ===================================================== */

    function loadPath() {
        try {
            const saved = localStorage.getItem(VISIT_LOG_KEY);

            if (!saved) return [];

            const data = JSON.parse(saved);

            if (!Array.isArray(data)) return [];

            return data.filter(point => {
                return (
                    Number.isFinite(Number(point.lat)) &&
                    Number.isFinite(Number(point.lng))
                );
            });

        } catch (error) {
            console.error("GPS記録の読み込みに失敗:", error);

            return [];
        }
    }

    /* =====================================================
       イベント設定
    ===================================================== */

    document.addEventListener("click", event => {

        /* 見つける / 灯した */
        const modeButton = event.target.closest("[data-map-mode]");

        if (modeButton) {
            changeMapMode(modeButton.dataset.mapMode);
            return;
        }

        /* GPS記録開始 */
        if (event.target.closest("#start-location-record")) {
            startRecording();
            return;
        }

        /* GPS記録停止 */
        if (event.target.closest("#stop-location-record")) {
            stopRecording();
            return;
        }
    });

    /* =====================================================
       検索・絞り込みイベント
    ===================================================== */

    const searchInput = $("#map-shop-search");

    if (searchInput) {
        searchInput.addEventListener("input", () => {
            if (currentMode === "discover") {
                displayShops();
            }
        });
    }

    const kindSelect = $("#map-shop-kind");

    if (kindSelect) {
        kindSelect.addEventListener("change", () => {
            if (currentMode === "discover") {
                displayShops();
            }
        });
    }

    document.querySelectorAll('input[name="shop-kind"]').forEach(input => {
        input.addEventListener("change", () => {
            if (currentMode === "discover") {
                displayShops();
            }
        });
    });

    /* =====================================================
       ページを離れたときGPSを停止
    ===================================================== */

    document.addEventListener("visibilitychange", () => {
        if (document.hidden && gpsWatchId !== null) {
            stopRecording();
        }
    });

    /* =====================================================
       初期状態
    ===================================================== */

    updateGpsButtons();

    updateLitStatus();

    /* =====================================================
       Google Mapsの読み込み状態確認
    ===================================================== */

    if (window.google && google.maps) {
        initializeMap();
    }

})();
