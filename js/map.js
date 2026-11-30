/* =========================================================
   ともり：独立した地図画面
   ・コース画面内の #map には触れない
   ・地図タブの #main-map だけを管理する
   ========================================================= */

(() => {
  // 自分のPCでAPIを動かす場合。チーム共有サーバーを使う場合はURLを変更。
  const API_BASE_URL = "http://localhost:5157/api";
  const DEFAULT_CENTER = { lat: 37.3980, lng: 140.3881 };
  const VISIT_LOG_KEY = "tomoriVisitedPath_v1";

  let mainMap = null;
  let mapReady = false;
  let shops = [];
  let shopMarkers = [];
  let visitedPolyline = null;
  let gpsWatchId = null;
  let currentMode = "discover";
  let infoWindow = null;
  let path = loadPath();

  const $ = (selector) => document.querySelector(selector);

  function loadPath() {
    try {
      const saved = JSON.parse(localStorage.getItem(VISIT_LOG_KEY) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  function savePath() {
    // ブラウザ内だけに保存。API/DBには送信しない。
    localStorage.setItem(VISIT_LOG_KEY, JSON.stringify(path));
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[ch]);
  }

  function mapsAvailable() {
    return !!(window.google && google.maps);
  }

  window.initMapCallback = function () {
    // Google Maps 読み込み完了後。地図タブが開いていれば初期化する。
    if (document.querySelector("#screen-map.active")) {
      window.initMainMap();
    }
  };

  window.initMainMap = async function () {
    const mapElement = $("#main-map");
    if (!mapElement) return;

    if (!mapsAvailable()) {
      mapElement.innerHTML = '<p style="padding:20px;font-size:13px;">地図を読み込み中です。少し待ってから地図タブを開き直してください。</p>';
      return;
    }

    if (!mainMap) {
      mainMap = new google.maps.Map(mapElement, {
        center: DEFAULT_CENTER,
        zoom: 13,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false
      });
      infoWindow = new google.maps.InfoWindow();
      mapReady = true;
      await loadAreaCenter();
      await loadShops();
      applyMode();
      drawVisitedPath();
    } else {
      google.maps.event.trigger(mainMap, "resize");
      applyMode();
    }
  };

  async function loadAreaCenter() {
    try {
      const response = await fetch(`${API_BASE_URL}/Areas`);
      if (!response.ok) throw new Error(`Areas API: ${response.status}`);
      const areas = await response.json();
      const koriyama = areas.find(area => area.name === "郡山市");
      if (koriyama) {
        mainMap.setCenter({
          lat: Number(koriyama.lat),
          lng: Number(koriyama.lng)
        });
      }
    } catch (error) {
      console.warn("地域情報を取得できませんでした。郡山駅を中心に表示します。", error);
    }
  }

  async function loadShops() {
    try {
      const response = await fetch(`${API_BASE_URL}/Shops`);
      if (!response.ok) throw new Error(`Shops API: ${response.status}`);
      shops = await response.json();
      renderShopMarkers();
    } catch (error) {
      console.error("店舗情報の取得に失敗しました:", error);
      const status = $("#lit-status");
      if (status) status.textContent = "店舗情報を取得できません。APIが起動しているか確認してください。";
    }
  }

  function clearShopMarkers() {
    shopMarkers.forEach(marker => marker.setMap(null));
    shopMarkers = [];
  }

  function renderShopMarkers() {
    if (!mainMap) return;
    clearShopMarkers();

    const keyword = ($("#map-shop-search")?.value || "").trim().toLowerCase();
    shops.forEach(shop => {
      const lat = Number(shop.lat);
      const lng = Number(shop.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      const foods = Array.isArray(shop.foods) ? shop.foods : [];
      const searchText = `${shop.name || ""} ${foods.map(food =>
        typeof food === "string" ? food : food.name || ""
      ).join(" ")}`.toLowerCase();
      if (keyword && !searchText.includes(keyword)) return;

      const marker = new google.maps.Marker({
        position: { lat, lng },
        map: mainMap,
        title: shop.name || "店舗"
      });

      const foodNames = foods.map(food =>
        typeof food === "string" ? food : food.name || ""
      ).filter(Boolean);

      const content = `
        <div style="max-width:260px;padding:8px;font-family:sans-serif;">
          <h3 style="margin:0 0 8px;font-size:16px;">${escapeHtml(shop.name || "店舗")}</h3>
          <p style="margin:5px 0;font-size:12px;">住所：${escapeHtml(shop.address || "未登録")}</p>
          <p style="margin:5px 0;font-size:12px;">種類：${escapeHtml(shop.kind || "未登録")}</p>
          <p style="margin:5px 0;font-size:12px;">${escapeHtml(shop.comment || "コメントはありません")}</p>
          <hr style="margin:8px 0;">
          <strong style="font-size:12px;">取り扱い料理</strong>
          <p style="margin:5px 0;font-size:12px;">${foodNames.length ? foodNames.map(escapeHtml).join("・") : "料理情報はありません"}</p>
        </div>`;

      marker.addListener("click", () => {
        infoWindow.setContent(content);
        infoWindow.open({ anchor: marker, map: mainMap });
      });
      shopMarkers.push(marker);
    });
  }

  function applyMode() {
    document.querySelectorAll("[data-map-mode]").forEach(button => {
      button.classList.toggle("active", button.dataset.mapMode === currentMode);
    });

    const litInfo = $("#lit-info");
    if (litInfo) litInfo.hidden = currentMode !== "lit";

    if (currentMode === "discover") {
      mainMap.setOptions({ styles: [] });
      renderShopMarkers();
    } else {
      clearShopMarkers();
      mainMap.setOptions({
        styles: [
          { elementType: "geometry", stylers: [{ color: "#171923" }] },
          { elementType: "labels.text.fill", stylers: [{ color: "#c8c3b8" }] },
          { elementType: "labels.text.stroke", stylers: [{ color: "#171923" }] },
          { featureType: "road", elementType: "geometry", stylers: [{ color: "#393746" }] },
          { featureType: "water", elementType: "geometry", stylers: [{ color: "#101b2a" }] },
          { featureType: "poi", elementType: "geometry", stylers: [{ color: "#252638" }] }
        ]
      });
      drawVisitedPath();
    }
    updateLitStatus();
  }

  function drawVisitedPath() {
    if (!mainMap || !mapsAvailable()) return;
    if (visitedPolyline) visitedPolyline.setMap(null);
    visitedPolyline = null;
    if (path.length < 2) return;

    visitedPolyline = new google.maps.Polyline({
      path: path.map(point => ({ lat: point.lat, lng: point.lng })),
      geodesic: true,
      strokeColor: "#ffd36a",
      strokeOpacity: 1,
      strokeWeight: 7,
      map: mainMap,
      zIndex: 10
    });

    // ぼんやりした光の縁取り
    new google.maps.Polyline({
      path: path.map(point => ({ lat: point.lat, lng: point.lng })),
      geodesic: true,
      strokeColor: "#ffb84d",
      strokeOpacity: 0.28,
      strokeWeight: 15,
      map: mainMap,
      zIndex: 9
    });
  }

  function updateLitStatus(message) {
    const status = $("#lit-status");
    if (!status) return;
    if (message) {
      status.textContent = message;
    } else if (gpsWatchId !== null) {
      status.textContent = `GPS記録中：${path.length}地点を記録しています。`;
    } else {
      status.textContent = `保存済み：${path.length}地点。記録を開始すると歩いた道をこの端末に保存します。`;
    }
  }

  function startRecording() {
    if (!navigator.geolocation) {
      updateLitStatus("このブラウザでは位置情報を利用できません。");
      return;
    }
    if (gpsWatchId !== null) return;

    gpsWatchId = navigator.geolocation.watchPosition(position => {
      const point = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        at: Date.now()
      };
      const previous = path[path.length - 1];

      // 数メートル以上移動した場合だけ追加して記録量を抑える
      if (!previous || distanceMeters(previous, point) >= 8) {
        path.push(point);
        if (path.length > 5000) path = path.slice(-5000);
        savePath();
        drawVisitedPath();
        if (path.length === 1 && mainMap) mainMap.setCenter(point);
        updateLitStatus();
      }
    }, error => {
      console.error("GPSエラー:", error);
      stopRecording();
      updateLitStatus("位置情報を取得できませんでした。ブラウザの位置情報許可とHTTPS接続を確認してください。");
    }, {
      enableHighAccuracy: true,
      maximumAge: 5000,
      timeout: 15000
    });

    updateLitStatus("GPS記録を開始しました。移動中は位置情報を使用します。");
  }

  function stopRecording() {
    if (gpsWatchId !== null) {
      navigator.geolocation.clearWatch(gpsWatchId);
      gpsWatchId = null;
    }
    updateLitStatus("GPS記録を停止しました。");
  }

  function distanceMeters(a, b) {
    const rad = value => value * Math.PI / 180;
    const dLat = rad(b.lat - a.lat);
    const dLng = rad(b.lng - a.lng);
    const x = Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) *
      Math.sin(dLng / 2) ** 2;
    return 6371000 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }

  document.addEventListener("click", event => {
    const modeButton = event.target.closest("[data-map-mode]");
    if (modeButton) {
      currentMode = modeButton.dataset.mapMode;
      if (mainMap) applyMode();
      return;
    }
    if (event.target.closest("#start-location-record")) {
      startRecording();
      return;
    }
    if (event.target.closest("#stop-location-record")) {
      stopRecording();
    }
  });

  $("#map-shop-search")?.addEventListener("input", () => {
    if (currentMode === "discover" && mainMap) renderShopMarkers();
  });

  document.addEventListener("visibilitychange", () => {
    // 画面を閉じてもGPSを勝手に継続しない
    if (document.hidden) stopRecording();
  });
})();
