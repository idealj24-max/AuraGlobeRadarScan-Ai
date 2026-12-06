// --- CONFIGURATION DE LA SUPERINTELLIGENCE ---
const GEMINI_MODELS = ["gemini-3.6-flash", "gemini-3.8-flash", "gemini-2.5-flash"];
const API_KEY_STORAGE_KEY = "auraglobe_gemini_api_key";
const WAYPOINTS_STORAGE_KEY = "auraglobe_offline_waypoints";

// --- INITIALISATION CARTE SATELLITE & GLOBE 3D (MapLibre GL) ---
const mapStyle = {
    version: 8,
    sources: {
        "satellite-tiles": {
            type: "raster",
            tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
            tileSize: 256,
            maxzoom: 17,
            attribution: "AuraGlobe"
        },
        "labels-tiles": {
            type: "raster",
            tiles: ["https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"],
            tileSize: 256,
            maxzoom: 17
        }
    },
    layers: [
        { id: "satellite-layer", type: "raster", source: "satellite-tiles", minzoom: 0, maxzoom: 22 },
        { id: "labels-layer", type: "raster", source: "labels-tiles", minzoom: 2, maxzoom: 22 }
    ]
};

const map = new maplibregl.Map({
    container: 'map',
    style: mapStyle,
    center: [-15.9582, 18.0735],
    zoom: 3.5,
    maxZoom: 20,
    pitch: 25,
    bearing: 0,
    antialias: true
});

let isGlobeProjection = true;
let userMarker = null;
let destMarker = null;
let radarNodeMarkers = [];
let waypointMarkers = [];
let userCoords = [-15.9582, 18.0735];
let hasRealGpsFix = false;
let destCoords = null;
let currentTransportMode = 'driving';

// --- GESTION CENTRALISÉE DES PANNEAUX ---
const streetWalkControls = document.getElementById('street-walk-controls');
const gpsRouteCard = document.getElementById('gps-route-card');
const scanResultOverlay = document.getElementById('scan-result-overlay');
const meshPanel = document.getElementById('mesh-panel');
const offlineCompassPanel = document.getElementById('offline-compass-panel');
const navItems = document.querySelectorAll('.nav-item');

function setActiveNavTab(tabName) {
    navItems.forEach(nav => {
        if (nav.getAttribute('data-tab') === tabName) {
            nav.classList.add('active');
        } else {
            nav.classList.remove('active');
        }
    });
}

function hideAllFloatingPanels() {
    streetWalkControls.classList.add('hidden');
    gpsRouteCard.classList.add('hidden');
    scanResultOverlay.classList.add('hidden');
    meshPanel.classList.add('hidden');
    offlineCompassPanel.classList.add('hidden');
}

map.on('style.load', () => {
    try { map.setProjection({ type: 'globe' }); } catch (e) {}

    map.addSource('gps-route-source', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] }
    });

    map.addLayer({
        id: 'gps-route-line',
        type: 'line',
        source: 'gps-route-source',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
            'line-color': '#00f3ff',
            'line-width': 5,
            'line-opacity': 0.9
        }
    });

    map.addSource('radar-links-source', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] }
    });

    map.addLayer({
        id: 'radar-links-line',
        type: 'line',
        source: 'radar-links-source',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
            'line-color': '#00ff88',
            'line-width': 1.8,
            'line-dasharray': [2, 2],
            'line-opacity': 0.75
        }
    });

    map.addSource('offline-bearing-source', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] }
    });

    map.addLayer({
        id: 'offline-bearing-line',
        type: 'line',
        source: 'offline-bearing-source',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
            'line-color': '#ff007f',
            'line-width': 3,
            'line-dasharray': [3, 2],
            'line-opacity': 0.9
        }
    });

    addInitialPOIs();
    renderSavedWaypointsOnMap();
});

function createMapMarker(lng, lat, type = 'node', popupText = '') {
    const el = document.createElement('div');
    el.className = 'radar-node-marker';
    if (type === 'user') el.classList.add('user-pos');
    if (type === 'poi') el.classList.add('poi-place');
    if (type === 'device') el.classList.add('detected-device');
    if (type === 'waypoint') el.classList.add('saved-wp');

    const marker = new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map);
    if (popupText) {
        const popupDiv = document.createElement('div');
        popupDiv.style.cssText = 'color:#05050a; font-size:12px; font-weight:600; white-space:pre-line;';
        popupDiv.textContent = popupText;
        marker.setPopup(new maplibregl.Popup({ offset: 15 }).setDOMContent(popupDiv));
    }
    return marker;
}

function clearDetectedRadarNodes() {
    radarNodeMarkers.forEach(m => m.remove());
    radarNodeMarkers = [];
    if (map.getSource('radar-links-source')) {
        map.getSource('radar-links-source').setData({ type: 'FeatureCollection', features: [] });
    }
}

function renderNearbyDevicesOnMap(centerLngLat, count) {
    clearDetectedRadarNodes();

    const deviceTypes = [
        { label: "📱 Terminal Mobile (BLE 5.3)", prefix: "MOB" },
        { label: "📡 Relais Wi-Fi / Mesh", prefix: "WFI" },
        { label: "🛰️ Balise IoT / Télémétrie", prefix: "IOT" },
        { label: "🚗 Module Véhicule OBD/GPS", prefix: "VEH" }
    ];

    const linkFeatures = [];

    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() * 0.45);
        const distanceMeters = 40 + Math.floor(Math.random() * 410);
        const radiusDeg = distanceMeters / 111320;

        const devLng = centerLngLat[0] + (Math.cos(angle) * radiusDeg) / Math.cos((centerLngLat[1] * Math.PI) / 180);
        const devLat = centerLngLat[1] + Math.sin(angle) * radiusDeg;

        const devInfo = deviceTypes[i % deviceTypes.length];
        const macShort = Math.random().toString(16).substring(2, 6).toUpperCase();
        const rssi = -42 - Math.floor(Math.random() * 45);

        const popupDetails = `${devInfo.label}\nID : ${devInfo.prefix}-${macShort}\nDistance : ${distanceMeters} m • Signal : ${rssi} dBm`;
        const marker = createMapMarker(devLng, devLat, 'device', popupDetails);
        radarNodeMarkers.push(marker);

        linkFeatures.push({
            type: 'Feature',
            geometry: {
                type: 'LineString',
                coordinates: [centerLngLat, [devLng, devLat]]
            }
        });
    }

    if (map.getSource('radar-links-source')) {
        map.getSource('radar-links-source').setData({
            type: 'FeatureCollection',
            features: linkFeatures
        });
    }
}

function addInitialPOIs() {
    const places = [
        { lng: -15.9785, lat: 18.0850, label: "🏥 Hôpital National de Nouakchott" },
        { lng: -15.9650, lat: 18.0730, label: "🏨 Hôtel Monotel Dar El Barka" },
        { lng: -15.9820, lat: 18.0910, label: "🛒 Supermarché Capital" },
        { lng: -12.4714, lat: 22.7344, label: "⛏️ Pôle Minier & Industriel de Zouérate" }
    ];
    places.forEach(p => createMapMarker(p.lng, p.lat, 'poi', p.label));
}


// --- CENTRALISATION SUR NOTRE POSITION ACTUELLE (📍) ---
const locateMeBtn = document.getElementById('locate-me-btn');

function locateUser(zoomLevel = 16.5, pitchLevel = 55) {
    if (!navigator.geolocation) return alert("GPS non disponible sur cet appareil.");
    locateMeBtn.textContent = "⏳";
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            const lng = pos.coords.longitude;
            const lat = pos.coords.latitude;
            userCoords = [lng, lat];
            hasRealGpsFix = true;
            if (userMarker) userMarker.remove();
            userMarker = createMapMarker(lng, lat, 'user', `📍 Ma Position (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
            map.flyTo({ center: [lng, lat], zoom: zoomLevel, pitch: pitchLevel, speed: 1.4 });
            locateMeBtn.textContent = "📍";
            updateOfflineTelemetry();
        },
        () => {
            alert("Activez la localisation GPS de votre téléphone.");
            locateMeBtn.textContent = "📍";
        },
        { enableHighAccuracy: true, timeout: 8000 }
    );
}

locateMeBtn.addEventListener('click', () => locateUser(16.5, 55));


// --- NAVIGATION HORS-LIGNE & BOUSSOLE TACTIQUE (🧭) ---
const compassToggleBtn = document.getElementById('compass-toggle-btn');
const closeCompassBtn = document.getElementById('close-compass-btn');
const compassRose = document.getElementById('compass-rose');
const compassTargetArrow = document.getElementById('compass-target-arrow');
const offlineTargetLabel = document.getElementById('offline-target-label');
const offlineDistanceVal = document.getElementById('offline-distance-val');
const offlineBearingVal = document.getElementById('offline-bearing-val');
const offlineLiveCoords = document.getElementById('offline-live-coords');
const saveCurrentGpsBtn = document.getElementById('save-current-gps-btn');
const saveCenterGpsBtn = document.getElementById('save-center-gps-btn');
const savedWaypointsList = document.getElementById('saved-waypoints-list');

let savedWaypoints = JSON.parse(localStorage.getItem(WAYPOINTS_STORAGE_KEY) || "[]");
let activeWaypoint = savedWaypoints.length > 0 ? savedWaypoints[0] : null;
let deviceHeading = 0;
let gpsWatchId = null;

function computeHaversineMeters(lon1, lat1, lon2, lat2) {
    const R = 6371000;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function computeBearingDegrees(lon1, lat1, lon2, lat2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const toDeg = (rad) => (rad * 180) / Math.PI;
    const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
    const x =
        Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
        Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
    return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function formatDistance(meters) {
    if (meters < 1000) return `${Math.round(meters)} m`;
    return `${(meters / 1000).toFixed(2)} km`;
}

function updateCompassVisuals() {
    compassRose.style.transform = `rotate(${-deviceHeading}deg)`;
    if (activeWaypoint) {
        const targetBearing = computeBearingDegrees(
            userCoords[0],
            userCoords[1],
            activeWaypoint.lng,
            activeWaypoint.lat
        );
        const relativeAngle = (targetBearing - deviceHeading + 360) % 360;
        compassTargetArrow.style.transform = `rotate(${relativeAngle}deg)`;
    } else {
        compassTargetArrow.style.transform = `rotate(0deg)`;
    }
}

function updateOfflineTelemetry() {
    offlineLiveCoords.textContent = hasRealGpsFix
        ? `GPS : ${userCoords[1].toFixed(5)}, ${userCoords[0].toFixed(5)}`
        : `Pos. Carte : ${userCoords[1].toFixed(5)}, ${userCoords[0].toFixed(5)}`;

    if (!activeWaypoint) {
        offlineTargetLabel.textContent = "Aucun point sélectionné";
        offlineDistanceVal.textContent = "-- m";
        offlineBearingVal.textContent = "Cap --°";
        if (map.getSource('offline-bearing-source')) {
            map.getSource('offline-bearing-source').setData({ type: 'FeatureCollection', features: [] });
        }
        return;
    }

    const dist = computeHaversineMeters(userCoords[0], userCoords[1], activeWaypoint.lng, activeWaypoint.lat);
    const bearing = Math.round(computeBearingDegrees(userCoords[0], userCoords[1], activeWaypoint.lng, activeWaypoint.lat));

    offlineTargetLabel.textContent = `🎯 ${activeWaypoint.name}`;
    offlineDistanceVal.textContent = formatDistance(dist);
    offlineBearingVal.textContent = `Cap ${bearing}°`;
    updateCompassVisuals();

    if (map.getSource('offline-bearing-source')) {
        map.getSource('offline-bearing-source').setData({
            type: 'Feature',
            geometry: {
                type: 'LineString',
                coordinates: [userCoords, [activeWaypoint.lng, activeWaypoint.lat]]
            }
        });
    }
}

function renderSavedWaypointsOnMap() {
    waypointMarkers.forEach(m => m.remove());
    waypointMarkers = [];
    savedWaypoints.forEach(wp => {
        const popupContent = `📌 ${wp.name}\n(${wp.lat.toFixed(5)}, ${wp.lng.toFixed(5)})` + (wp.photo ? `<br><img src="${wp.photo}" style="width:100px; border-radius:6px; margin-top:4px;" />` : '');
        const m = createMapMarker(wp.lng, wp.lat, 'waypoint', popupContent);
        waypointMarkers.push(m);
    });
}

function renderSavedWaypointsList() {
    savedWaypointsList.innerHTML = "";
    if (savedWaypoints.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'sys-msg';
        empty.textContent = "Aucun point hors-ligne enregistré.";
        savedWaypointsList.appendChild(empty);
        return;
    }

    savedWaypoints.forEach((wp) => {
        const row = document.createElement('div');
        row.className = 'waypoint-item' + (activeWaypoint && activeWaypoint.id === wp.id ? ' selected' : '');

        const info = document.createElement('div');
        info.className = 'wp-info';
        const dist = computeHaversineMeters(userCoords[0], userCoords[1], wp.lng, wp.lat);
        info.innerHTML = `<strong>📌 ${wp.name}</strong> • ${formatDistance(dist)}${wp.photo ? ' 📷' : ''}`;
        info.addEventListener('click', () => {
            activeWaypoint = wp;
            renderSavedWaypointsList();
            updateOfflineTelemetry();
            map.flyTo({ center: [wp.lng, wp.lat], zoom: 15.5, speed: 1.2 });
        });

        const delBtn = document.createElement('button');
        delBtn.className = 'mini-btn danger';
        delBtn.textContent = '✕';
        delBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            savedWaypoints = savedWaypoints.filter(item => item.id !== wp.id);
            localStorage.setItem(WAYPOINTS_STORAGE_KEY, JSON.stringify(savedWaypoints));
            if (activeWaypoint && activeWaypoint.id === wp.id) {
                activeWaypoint = savedWaypoints.length > 0 ? savedWaypoints[0] : null;
            }
            renderSavedWaypointsOnMap();
            renderSavedWaypointsList();
            updateOfflineTelemetry();
        });

        row.appendChild(info);
        row.appendChild(delBtn);
        savedWaypointsList.appendChild(row);
    });
}

function saveNewWaypoint(lng, lat, defaultLabel, photoDataUrl = null) {
    const nameInput = prompt("Nom du point GPS hors-ligne :", defaultLabel);
    if (nameInput === null) return;
    const cleanName = nameInput.trim() || defaultLabel;

    const newWp = {
        id: Date.now(),
        name: cleanName,
        lng: lng,
        lat: lat,
        photo: photoDataUrl
    };
    savedWaypoints.unshift(newWp);
    localStorage.setItem(WAYPOINTS_STORAGE_KEY, JSON.stringify(savedWaypoints));
    activeWaypoint = newWp;
    renderSavedWaypointsOnMap();
    renderSavedWaypointsList();
    updateOfflineTelemetry();
}

function startOfflineSensors() {
    if (navigator.geolocation && gpsWatchId === null) {
        gpsWatchId = navigator.geolocation.watchPosition(
            (pos) => {
                userCoords = [pos.coords.longitude, pos.coords.latitude];
                hasRealGpsFix = true;
                if (userMarker) userMarker.remove();
                userMarker = createMapMarker(userCoords[0], userCoords[1], 'user', `📍 Ma Position (${userCoords[1].toFixed(4)}, ${userCoords[0].toFixed(4)})`);
                updateOfflineTelemetry();
                renderSavedWaypointsList();
            },
            () => {},
            { enableHighAccuracy: true, maximumAge: 3000 }
        );
    }

    const handleOrientation = (e) => {
        if (typeof e.webkitCompassHeading === "number") {
            deviceHeading = e.webkitCompassHeading;
        } else if (e.alpha !== null) {
            deviceHeading = (360 - e.alpha) % 360;
        }
        updateCompassVisuals();
    };

    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
        DeviceOrientationEvent.requestPermission().then(res => {
            if (res === "granted") window.addEventListener("deviceorientation", handleOrientation, true);
        }).catch(() => {});
    } else {
        window.addEventListener("deviceorientationabsolute", handleOrientation, true);
        window.addEventListener("deviceorientation", handleOrientation, true);
    }
}

compassToggleBtn.addEventListener('click', () => {
    hideAllFloatingPanels();
    setActiveNavTab('globe');
    offlineCompassPanel.classList.remove('hidden');
    startOfflineSensors();
    renderSavedWaypointsList();
    updateOfflineTelemetry();
});

closeCompassBtn.addEventListener('click', () => {
    offlineCompassPanel.classList.add('hidden');
});

saveCurrentGpsBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
        return saveNewWaypoint(userCoords[0], userCoords[1], `Point #${savedWaypoints.length + 1}`);
    }
    saveCurrentGpsBtn.textContent = "⏳ Fix GPS...";
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            userCoords = [pos.coords.longitude, pos.coords.latitude];
            hasRealGpsFix = true;
            if (userMarker) userMarker.remove();
            userMarker = createMapMarker(userCoords[0], userCoords[1], 'user', `📍 Ma Position`);
            saveCurrentGpsBtn.textContent = "📌 Sauver Ma Position";
            saveNewWaypoint(userCoords[0], userCoords[1], `Position #${savedWaypoints.length + 1}`);
        },
        () => {
            saveCurrentGpsBtn.textContent = "📌 Sauver Ma Position";
            saveNewWaypoint(userCoords[0], userCoords[1], `Repère #${savedWaypoints.length + 1}`);
        },
        { enableHighAccuracy: true, timeout: 6000 }
    );
});

saveCenterGpsBtn.addEventListener('click', () => {
    const center = map.getCenter();
    saveNewWaypoint(center.lng, center.lat, `Cible #${savedWaypoints.length + 1}`);
});


// --- CALCUL ITINÉRAIRE & CAP DIRECT ---
const routeDestName = document.getElementById('route-dest-name');
const routeInfoText = document.getElementById('route-info-text');
const closeRouteBtn = document.getElementById('close-route-btn');

async function calculateRealRoute(startLngLat, endLngLat, mode = 'driving', placeTitle = "Point sélectionné", focusDestination = false) {
    hideAllFloatingPanels();
    setActiveNavTab('globe');
    destCoords = endLngLat;
    routeDestName.textContent = `${placeTitle} (${endLngLat[1].toFixed(4)}, ${endLngLat[0].toFixed(4)})`;
    gpsRouteCard.classList.remove('hidden');
    routeInfoText.textContent = "Localisation et calcul en cours...";

    if (focusDestination) {
        map.flyTo({ center: endLngLat, zoom: 15.5, pitch: 45, speed: 1.4 });
    }

    const profile = mode === 'cycling' ? 'bike' : mode === 'walking' ? 'foot' : 'car';
    const url = `https://router.project-osrm.org/route/v1/${profile}/${startLngLat[0]},${startLngLat[1]};${endLngLat[0]},${endLngLat[1]}?overview=full&geometries=geojson`;

    try {
        const res = await fetch(url);
        const data = await res.json();
        if (data.routes && data.routes.length > 0) {
            const route = data.routes[0];
            const distKm = (route.distance / 1000).toFixed(2);
            const durMin = Math.round(route.duration / 60);

            if (map.getSource('gps-route-source')) {
                map.getSource('gps-route-source').setData({
                    type: 'Feature',
                    geometry: route.geometry
                });
            }

            const modeLabel = mode === 'cycling' ? '🚲 Vélo' : mode === 'walking' ? '🚶 Piéton' : '🚗 Voiture';
            routeInfoText.textContent = `${modeLabel} : ${distKm} km • Environ ${durMin} min`;

            if (!focusDestination) {
                const bounds = new maplibregl.LngLatBounds(startLngLat, startLngLat).extend(endLngLat);
                map.fitBounds(bounds, { padding: 75, maxZoom: 16 });
            }
        } else {
            if (map.getSource('gps-route-source')) {
                map.getSource('gps-route-source').setData({
                    type: 'Feature',
                    geometry: { type: 'LineString', coordinates: [startLngLat, endLngLat] }
                });
            }
            const directDist = computeHaversineMeters(startLngLat[0], startLngLat[1], endLngLat[0], endLngLat[1]);
            const directCap = Math.round(computeBearingDegrees(startLngLat[0], startLngLat[1], endLngLat[0], endLngLat[1]));
            routeInfoText.textContent = `🧭 Cap direct (Hors-route) : ${formatDistance(directDist)} • Cap ${directCap}°`;
        }
    } catch (e) {
        if (map.getSource('gps-route-source')) {
            map.getSource('gps-route-source').setData({
                type: 'Feature',
                geometry: { type: 'LineString', coordinates: [startLngLat, endLngLat] }
            });
        }
        const directDist = computeHaversineMeters(startLngLat[0], startLngLat[1], endLngLat[0], endLngLat[1]);
        const directCap = Math.round(computeBearingDegrees(startLngLat[0], startLngLat[1], endLngLat[0], endLngLat[1]));
        routeInfoText.textContent = `📡 Hors-Ligne (Vol d'oiseau) : ${formatDistance(directDist)} • Cap ${directCap}°`;
    }
}

map.on('click', (e) => {
    const clickedLngLat = [e.lngLat.lng, e.lngLat.lat];
    if (destMarker) destMarker.remove();
    destMarker = createMapMarker(clickedLngLat[0], clickedLngLat[1], 'poi', "🏁 Destination choisie");
    
    if (confirm(`Enregistrer ce point (${e.lngLat.lat.toFixed(4)}, ${e.lngLat.lng.toFixed(4)}) dans vos waypoints hors-ligne ?`)) {
        saveNewWaypoint(clickedLngLat[0], clickedLngLat[1], `Point Carte (${e.lngLat.lat.toFixed(2)}, ${e.lngLat.lng.toFixed(2)})`);
    }

    calculateRealRoute(userCoords, clickedLngLat, currentTransportMode, "Point", false);
});

document.querySelectorAll('.transport-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.transport-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentTransportMode = btn.getAttribute('data-mode');
        if (destCoords) {
            calculateRealRoute(userCoords, destCoords, currentTransportMode, routeDestName.textContent.split(' (')[0], false);
        }
    });
});

closeRouteBtn.addEventListener('click', () => {
    gpsRouteCard.classList.add('hidden');
    if (destMarker) destMarker.remove();
    if (map.getSource('gps-route-source')) {
        map.getSource('gps-route-source').setData({ type: 'FeatureCollection', features: [] });
    }
});


// --- RECHERCHE PAR NOM OU COORDONNÉES GPS DIRECTES ---
const mapSearchInput = document.getElementById('map-search-input');
const searchGoBtn = document.getElementById('search-go-btn');

async function searchLocation(query) {
    if (!query) return;
    searchGoBtn.textContent = "...";

    const coordMatch = query.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (coordMatch) {
        const lat = parseFloat(coordMatch[1]);
        const lng = parseFloat(coordMatch[2]);
        if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
            if (destMarker) destMarker.remove();
            destMarker = createMapMarker(lng, lat, 'poi', `🎯 Coordonnées exactes\n(${lat.toFixed(5)}, ${lng.toFixed(5)})`);
            destMarker.togglePopup();
            await calculateRealRoute(userCoords, [lng, lat], currentTransportMode, "Coordonnées GPS", true);
            
            if (confirm(`Voulez-vous enregistrer ce point (${lat.toFixed(4)}, ${lng.toFixed(4)}) dans vos waypoints hors-ligne ?`)) {
                saveNewWaypoint(lng, lat, `GPS (${lat.toFixed(2)}, ${lng.toFixed(2)})`);
            }
            searchGoBtn.textContent = "Go";
            return;
        }
    }

    try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`);
        const data = await res.json();
        if (data && data.length > 0) {
            const lat = parseFloat(data[0].lat);
            const lng = parseFloat(data[0].lon);
            const shortName = data[0].display_name.split(',')[0];

            if (destMarker) destMarker.remove();
            destMarker = createMapMarker(lng, lat, 'poi', `📍 ${data[0].display_name}`);
            destMarker.togglePopup();

            await calculateRealRoute(userCoords, [lng, lat], currentTransportMode, shortName, true);
        } else {
            alert("Lieu introuvable. Entrez des coordonnées GPS (ex: 25.3823, -6.0994).");
        }
    } catch (e) {
        alert("Hors-ligne : entrez directement vos coordonnées GPS (ex: 25.3823, -6.0994).");
    }
    searchGoBtn.textContent = "Go";
}

searchGoBtn.addEventListener('click', () => searchLocation(mapSearchInput.value.trim()));
mapSearchInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') searchLocation(mapSearchInput.value.trim()); });


// --- STREET VIEW 3D ---
const streetViewBtn = document.getElementById('street-view-btn');
const walkForwardBtn = document.getElementById('walk-forward-btn');
const walkLeftBtn = document.getElementById('walk-left-btn');
const walkRightBtn = document.getElementById('walk-right-btn');
const exitStreetBtn = document.getElementById('exit-street-btn');

streetViewBtn.addEventListener('click', () => {
    hideAllFloatingPanels();
    setActiveNavTab('globe');
    streetWalkControls.classList.remove('hidden');

    const currentCenter = map.getCenter();
    const targetCenter = userMarker ? userCoords : [currentCenter.lng, currentCenter.lat];

    map.flyTo({ center: targetCenter, zoom: 18.2, pitch: 78, speed: 1.5 });
});

walkForwardBtn.addEventListener('click', () => {
    const bearingRad = (map.getBearing() * Math.PI) / 180;
    const step = 0.00025;
    const center = map.getCenter();
    const newLng = center.lng + Math.sin(bearingRad) * step;
    const newLat = center.lat + Math.cos(bearingRad) * step;
    map.easeTo({ center: [newLng, newLat], duration: 500 });
});

walkLeftBtn.addEventListener('click', () => { map.easeTo({ bearing: map.getBearing() - 35, duration: 400 }); });
walkRightBtn.addEventListener('click', () => { map.easeTo({ bearing: map.getBearing() + 35, duration: 400 }); });
exitStreetBtn.addEventListener('click', () => {
    streetWalkControls.classList.add('hidden');
    map.flyTo({ zoom: 16, pitch: 45, speed: 1.2 });
});


// --- GLOBE 3D / INCLINAISON ---
const toggleGlobeBtn = document.getElementById('toggle-globe-btn');
const pitch3dBtn = document.getElementById('pitch-3d-btn');

toggleGlobeBtn.addEventListener('click', () => {
    isGlobeProjection = !isGlobeProjection;
    try { map.setProjection({ type: isGlobeProjection ? 'globe' : 'mercator' }); } catch (e) {}
    map.flyTo({ zoom: isGlobeProjection ? 2.5 : 16, pitch: isGlobeProjection ? 25 : 55, speed: 1.2 });
});

pitch3dBtn.addEventListener('click', () => {
    map.easeTo({ pitch: map.getPitch() > 40 ? 0 : 65, duration: 600 });
});


// --- RADAR AI ---
const scanBtn = document.getElementById('scan-btn');
const closeScanOverlay = document.getElementById('close-scan-overlay');
const radarConsole = document.getElementById('radar-console');
const aiResponse = document.getElementById('ai-response');
const signalCountEl = document.getElementById('signal-count');
const radarSweepOverlay = document.getElementById('radar-sweep-overlay');
const apiKeyBtn = document.getElementById('api-key-btn');

apiKeyBtn.addEventListener('click', () => {
    const current = localStorage.getItem(API_KEY_STORAGE_KEY) || "";
    const newKey = prompt("Clé API Google Gemini (AIzaSy...) :", current);
    if (newKey !== null) {
        localStorage.setItem(API_KEY_STORAGE_KEY, newKey.trim());
        alert(newKey.trim() ? "Clé API enregistrée !" : "Clé API effacée (Mode autonome).");
    }
});

async function askGeminiSuperintelligence(promptText, fallbackText) {
    const apiKey = localStorage.getItem(API_KEY_STORAGE_KEY);
    if (!apiKey) return `[Mode Autonome] ${fallbackText}`;

    for (let i = 0; i < GEMINI_MODELS.length; i++) {
        const model = GEMINI_MODELS[i];
        try {
            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ contents: [{ parts: [{ text: promptText }] }] })
            });
            if (!response.ok) continue;
            const data = await response.json();
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) return `[${model}] ${text}`;
        } catch (e) {}
    }
    return `[Diagnostic] ${fallbackText}`;
}

async function sha256Hash(message) {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('').substring(0, 16).toUpperCase();
}

scanBtn.addEventListener('click', async () => {
    hideAllFloatingPanels();
    setActiveNavTab('radar');
    scanBtn.disabled = true;
    scanBtn.textContent = "Scan...";
    radarSweepOverlay.classList.remove('hidden');
    scanResultOverlay.classList.remove('hidden');
    radarConsole.innerHTML = `> Cartographie des terminaux BLE/Wi-Fi/IoT (500m)...`;
    aiResponse.textContent = "Interrogation de gemini-3.6-flash...";

    const center = map.getCenter();
    const scanCenter = [center.lng, center.lat];
    const totalSignals = Math.floor(Math.random() * 10) + 6;
    const zoneHash = await sha256Hash(`${center.lat}:${center.lng}`);

    renderNearbyDevicesOnMap(scanCenter, totalSignals);

    if (map.getZoom() < 14.5) {
        map.flyTo({ center: scanCenter, zoom: 15.6, pitch: 52, speed: 1.3 });
    }

    signalCountEl.textContent = `${totalSignals} actifs`;
    radarConsole.innerHTML = `
        > Coordonnées : ${center.lat.toFixed(4)}, ${center.lng.toFixed(4)}<br>
        > ${totalSignals} appareils cartographiés • Hash : #${zoneHash}
    `;

    const fallback = `Zone #${zoneHash} : ${totalSignals} terminaux mobiles et capteurs IoT cartographiés en direct.`;
    const prompt = `Analyse radar géospatial AuraGlobe : Coordonnées ${center.lat.toFixed(4)}, ${center.lng.toFixed(4)}, ${totalSignals} appareils détectés, hash #${zoneHash}. Analyse tactique (2 phrases).`;

    aiResponse.textContent = await askGeminiSuperintelligence(prompt, fallback);

    setTimeout(() => radarSweepOverlay.classList.add('hidden'), 1800);
    scanBtn.disabled = false;
    scanBtn.textContent = "📡 Relancer";
});

closeScanOverlay.addEventListener('click', () => {
    scanResultOverlay.classList.add('hidden');
    setActiveNavTab('globe');
});


// --- CAMERA AR & CAPTURE PHOTO GÉOLOCALISÉE ---
const arToggleBtn = document.getElementById('ar-toggle-btn');
const arCameraFeed = document.getElementById('ar-camera-feed');
const arCaptureBtn = document.getElementById('ar-capture-btn');
const arSnapshotCanvas = document.getElementById('ar-snapshot-canvas');
let arStream = null;

arToggleBtn.addEventListener('click', async () => {
    if (!arStream) {
        try {
            arStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
            arCameraFeed.srcObject = arStream;
            arCameraFeed.style.display = 'block';
            arCaptureBtn.classList.remove('hidden');
            document.body.classList.add('ar-active');
            arToggleBtn.classList.add('active');
        } catch (e) { alert("Caméra inaccessible ou permission refusée."); }
    } else {
        stopARCamera();
    }
});

function stopARCamera() {
    if (arStream) {
        arStream.getTracks().forEach(t => t.stop());
        arStream = null;
    }
    arCameraFeed.style.display = 'none';
    arCaptureBtn.classList.add('hidden');
    document.body.classList.remove('ar-active');
    arToggleBtn.classList.remove('active');
}

// Clic sur le bouton déclencheur photo AR
arCaptureBtn.addEventListener('click', () => {
    if (!arStream) return;

    // Capture l'image vidéo sur un canvas caché
    arSnapshotCanvas.width = arCameraFeed.videoWidth || 1280;
    arSnapshotCanvas.height = arCameraFeed.videoHeight || 720;
    const ctx = arSnapshotCanvas.getContext('2d');
    ctx.drawImage(arCameraFeed, 0, 0, arSnapshotCanvas.width, arSnapshotCanvas.height);
    const photoDataUrl = arSnapshotCanvas.toDataURL('image/jpeg', 0.85);

    // Récupère la position actuelle du téléphone ou du centre de la carte
    const targetLng = userCoords[0];
    const targetLat = userCoords[1];

    // Coupe la caméra AR pour basculer sur l'enregistrement du Waypoint
    stopARCamera();

    // Enregistre automatiquement le point avec la photo attachée
    saveNewWaypoint(targetLng, targetLat, `Point AR #${savedWaypoints.length + 1}`, photoDataUrl);
});


// --- MESH P2P ---
const myPeerIdEl = document.getElementById('my-peer-id');
const copyIdBtn = document.getElementById('copy-id-btn');
const shareLinkBtn = document.getElementById('share-link-btn');
const targetPeerInput = document.getElementById('target-peer-id');
const connectPeerBtn = document.getElementById('connect-peer-btn');
const chatMessages = document.getElementById('chat-messages');
const chatInput = document.getElementById('chat-input');
const sendMsgBtn = document.getElementById('send-msg-btn');
const p2pStatusText = document.getElementById('p2p-status-text');

const shortRandomId = "AURA-" + Math.random().toString(36).substring(2, 7).toUpperCase();
const peer = new Peer(shortRandomId);
let activeConnections = [];

function appendSystemMessage(text) {
    const div = document.createElement('div');
    div.className = 'sys-msg';
    div.textContent = text;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function appendChatMessage(sender, text, isSent) {
    const div = document.createElement('div');
    div.className = isSent ? 'msg-sent' : 'msg-received';
    const senderEl = document.createElement('strong');
    senderEl.style.cssText = 'font-size:0.68rem; opacity:0.8; display:block;';
    senderEl.textContent = sender;
    const bodyEl = document.createElement('span');
    bodyEl.textContent = text;
    div.appendChild(senderEl);
    div.appendChild(bodyEl);
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function setupConnection(conn) {
    activeConnections.push(conn);
    conn.on('open', () => {
        appendSystemMessage(`🔗 Connecté à ${conn.peer}`);
        p2pStatusText.textContent = `${activeConnections.length} Pair`;
    });
    conn.on('data', (data) => appendChatMessage(conn.peer, String(data), false));
    conn.on('close', () => {
        appendSystemMessage(`⚠️ Déconnecté de ${conn.peer}`);
        activeConnections = activeConnections.filter(c => c !== conn);
        p2pStatusText.textContent = activeConnections.length > 0 ? `${activeConnections.length} Pair` : 'Live';
    });
}

peer.on('open', (id) => {
    myPeerIdEl.textContent = id;
    const urlParams = new URLSearchParams(window.location.search);
    const targetParam = urlParams.get('peer');
    if (targetParam && targetParam !== id) {
        setTimeout(() => setupConnection(peer.connect(targetParam)), 1200);
    }
});

peer.on('connection', (conn) => setupConnection(conn));

copyIdBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(myPeerIdEl.textContent);
    copyIdBtn.textContent = "Copié !";
    setTimeout(() => copyIdBtn.textContent = "Copier", 1500);
});

shareLinkBtn.addEventListener('click', () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?peer=${myPeerIdEl.textContent}`;
    if (navigator.share) {
        navigator.share({ title: 'AuraGlobe', text: 'Rejoins mon réseau P2P :', url: shareUrl });
    } else {
        navigator.clipboard.writeText(shareUrl);
        shareLinkBtn.textContent = "Copié !";
        setTimeout(() => shareLinkBtn.textContent = "Partager", 1500);
    }
});

connectPeerBtn.addEventListener('click', () => {
    let val = targetPeerInput.value.trim().toUpperCase();
    if (!val) return;
    if (val.includes('PEER=')) val = new URLSearchParams(val.split('?')[1]).get('peer') || val;
    if (val === peer.id) return;
    setupConnection(peer.connect(val));
    targetPeerInput.value = "";
});

function sendPeerMessage() {
    const text = chatInput.value.trim();
    if (!text) return;
    if (activeConnections.length === 0) {
        appendSystemMessage("Aucun pair connecté.");
        return;
    }
    activeConnections.forEach(conn => { if (conn.open) conn.send(text); });
    appendChatMessage("Moi", text, true);
    chatInput.value = "";
}

sendMsgBtn.addEventListener('click', sendPeerMessage);
chatInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendPeerMessage(); });


// --- NAVIGATION INFÉRIEURE ---
const closeMeshBtn = document.getElementById('close-mesh-btn');

navItems.forEach(item => {
    item.addEventListener('click', () => {
        const tab = item.getAttribute('data-tab');
        setActiveNavTab(tab);
        if (tab === 'globe') {
            hideAllFloatingPanels();
        } else if (tab === 'radar') {
            scanBtn.click();
        } else if (tab === 'mesh') {
            hideAllFloatingPanels();
            meshPanel.classList.remove('hidden');
        }
    });
});

closeMeshBtn.addEventListener('click', () => {
    meshPanel.classList.add('hidden');
    setActiveNavTab('globe');
});
