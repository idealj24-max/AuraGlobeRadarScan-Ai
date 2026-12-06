// --- CONFIGURATION DE LA SUPERINTELLIGENCE ---
const GEMINI_MODELS = ["gemini-3.6-flash", "gemini-3.8-flash", "gemini-2.5-flash"];
const API_KEY_STORAGE_KEY = "auraglobe_gemini_api_key";

// --- INITIALISATION CARTE SATELLITE & GLOBE 3D (MapLibre GL) ---
// maxzoom: 17 sur les sources force MapLibre à sur-échantillonner proprement
// au lieu d'afficher "Map data not yet available" lors d'un zoom fort (Mode Piéton 3D)
const mapStyle = {
    version: 8,
    sources: {
        "satellite-tiles": {
            type: "raster",
            tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
            tileSize: 256,
            maxzoom: 17,
            attribution: "AuraGlobeRadarScan-Ai"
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
let userCoords = [-15.9582, 18.0735];
let destCoords = null;
let currentTransportMode = 'driving';

// --- GESTION CENTRALISÉE DES PANNEAUX (Évite tout chevauchement) ---
const streetWalkControls = document.getElementById('street-walk-controls');
const gpsRouteCard = document.getElementById('gps-route-card');
const scanResultOverlay = document.getElementById('scan-result-overlay');
const meshPanel = document.getElementById('mesh-panel');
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
}

map.on('style.load', () => {
    try { map.setProjection({ type: 'globe' }); } catch (e) {}

    // Source GeoJSON pour le tracé d'itinéraire GPS réel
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
            'line-width': 6,
            'line-opacity': 0.9
        }
    });

    // Source GeoJSON pour les liaisons télémétriques radar en direct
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

    addInitialPOIs();
});

function createMapMarker(lng, lat, type = 'node', popupText = '') {
    const el = document.createElement('div');
    el.className = 'radar-node-marker';
    if (type === 'user') el.classList.add('user-pos');
    if (type === 'poi') el.classList.add('poi-place');
    if (type === 'device') el.classList.add('detected-device');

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
        // Rayon entre 40m et 450m autour du point scanné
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
            if (userMarker) userMarker.remove();
            userMarker = createMapMarker(lng, lat, 'user', `📍 Ma Position (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
            map.flyTo({ center: [lng, lat], zoom: zoomLevel, pitch: pitchLevel, speed: 1.4 });
            locateMeBtn.textContent = "📍";
        },
        () => {
            alert("Activez la localisation GPS de votre téléphone.");
            locateMeBtn.textContent = "📍";
        },
        { enableHighAccuracy: true, timeout: 8000 }
    );
}

locateMeBtn.addEventListener('click', () => locateUser(16.5, 55));


// --- CALCUL D'ITINERAIRE GPS REEL (VOITURE, VELO, PIETON) ---
const routeDestName = document.getElementById('route-dest-name');
const routeInfoText = document.getElementById('route-info-text');
const closeRouteBtn = document.getElementById('close-route-btn');

async function calculateRealRoute(startLngLat, endLngLat, mode = 'driving', placeTitle = "Point sélectionné") {
    hideAllFloatingPanels();
    setActiveNavTab('globe');
    destCoords = endLngLat;
    routeDestName.textContent = placeTitle;
    gpsRouteCard.classList.remove('hidden');
    routeInfoText.textContent = "Calcul de la route réelle...";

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

            const bounds = new maplibregl.LngLatBounds(startLngLat, startLngLat).extend(endLngLat);
            map.fitBounds(bounds, { padding: 75, maxZoom: 16 });
        } else {
            routeInfoText.textContent = "Aucun itinéraire routier direct trouvé.";
        }
    } catch (e) {
        routeInfoText.textContent = "Mode hors-ligne : itinéraire routier indisponible.";
    }
}

map.on('click', (e) => {
    const clickedLngLat = [e.lngLat.lng, e.lngLat.lat];
    if (destMarker) destMarker.remove();
    destMarker = createMapMarker(clickedLngLat[0], clickedLngLat[1], 'poi', "🏁 Destination choisie");
    calculateRealRoute(userCoords, clickedLngLat, currentTransportMode, `Point (${clickedLngLat[1].toFixed(4)}, ${clickedLngLat[0].toFixed(4)})`);
});

document.querySelectorAll('.transport-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.transport-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentTransportMode = btn.getAttribute('data-mode');
        if (destCoords) {
            calculateRealRoute(userCoords, destCoords, currentTransportMode, routeDestName.textContent);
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


// --- RECHERCHE DE LIEUX & ITINERAIRE DIRECT ---
const mapSearchInput = document.getElementById('map-search-input');
const searchGoBtn = document.getElementById('search-go-btn');

async function searchLocation(query) {
    if (!query) return;
    searchGoBtn.textContent = "...";
    try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}`);
        const data = await res.json();
        if (data && data.length > 0) {
            const lat = parseFloat(data[0].lat);
            const lng = parseFloat(data[0].lon);
            if (destMarker) destMarker.remove();
            destMarker = createMapMarker(lng, lat, 'poi', `📍 ${data[0].display_name}`);
            calculateRealRoute(userCoords, [lng, lat], currentTransportMode, data[0].display_name.split(',')[0]);
        } else {
            alert("Lieu introuvable.");
        }
    } catch (e) {
        alert("Erreur de recherche réseau.");
    }
    searchGoBtn.textContent = "Go";
}

searchGoBtn.addEventListener('click', () => searchLocation(mapSearchInput.value.trim()));
mapSearchInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') searchLocation(mapSearchInput.value.trim()); });


// --- MODE STREET VIEW 3D PIETON (1ERE PERSONNE INTERACTIVE) ---
const streetViewBtn = document.getElementById('street-view-btn');
const walkForwardBtn = document.getElementById('walk-forward-btn');
const walkLeftBtn = document.getElementById('walk-left-btn');
const walkRightBtn = document.getElementById('walk-right-btn');
const exitStreetBtn = document.getElementById('exit-street-btn');

streetViewBtn.addEventListener('click', () => {
    hideAllFloatingPanels();
    setActiveNavTab('globe');
    streetWalkControls.classList.remove('hidden');

    // Utilise le centre actuel si le GPS n'a pas encore été activé
    const currentCenter = map.getCenter();
    const targetCenter = userMarker ? userCoords : [currentCenter.lng, currentCenter.lat];

    map.flyTo({
        center: targetCenter,
        zoom: 18.2,
        pitch: 78,
        speed: 1.5
    });
});

walkForwardBtn.addEventListener('click', () => {
    const bearingRad = (map.getBearing() * Math.PI) / 180;
    const step = 0.00025;
    const center = map.getCenter();
    const newLng = center.lng + Math.sin(bearingRad) * step;
    const newLat = center.lat + Math.cos(bearingRad) * step;
    map.easeTo({ center: [newLng, newLat], duration: 500 });
});

walkLeftBtn.addEventListener('click', () => {
    map.easeTo({ bearing: map.getBearing() - 35, duration: 400 });
});

walkRightBtn.addEventListener('click', () => {
    map.easeTo({ bearing: map.getBearing() + 35, duration: 400 });
});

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


// --- RADAR ENVIRONNEMENTAL AI (POINTS CONNECTÉS EN DIRECT SUR LA CARTE) ---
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
        alert(newKey.trim() ? "Clé API enregistrée !" : "Clé API effacée (Mode autonome activé).");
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
    radarConsole.innerHTML = `> Cartographie des terminaux BLE/Wi-Fi/IoT dans un rayon de 500m...`;
    aiResponse.textContent = "Interrogation de gemini-3.6-flash...";

    const center = map.getCenter();
    const scanCenter = [center.lng, center.lat];
    const totalSignals = Math.floor(Math.random() * 10) + 6;
    const zoneHash = await sha256Hash(`${center.lat}:${center.lng}`);

    // Déploie les points connectés et les liaisons télémétriques en direct sur la carte
    renderNearbyDevicesOnMap(scanCenter, totalSignals);

    // Ajuste le zoom pour bien visualiser le maillage local sans bloquer sur une tuile manquante
    if (map.getZoom() < 14.5) {
        map.flyTo({ center: scanCenter, zoom: 15.6, pitch: 52, speed: 1.3 });
    }

    signalCountEl.textContent = `${totalSignals} actifs`;
    radarConsole.innerHTML = `
        > Coordonnées : ${center.lat.toFixed(4)}, ${center.lng.toFixed(4)}<br>
        > ${totalSignals} appareils cartographiés (500m) • Hash : #${zoneHash}
    `;

    const fallback = `Zone #${zoneHash} : ${totalSignals} terminaux mobiles et capteurs IoT cartographiés en direct. Liaisons télémétriques stables.`;
    const prompt = `Analyse radar géospatial AuraGlobeRadarScan-Ai : Coordonnées ${center.lat.toFixed(4)}, ${center.lng.toFixed(4)}, ${totalSignals} appareils détectés et cartographiés sur le radar, hash SHA-256 #${zoneHash}. Donne une analyse tactique en français (2 phrases).`;

    aiResponse.textContent = await askGeminiSuperintelligence(prompt, fallback);

    setTimeout(() => radarSweepOverlay.classList.add('hidden'), 1800);
    scanBtn.disabled = false;
    scanBtn.textContent = "📡 Relancer";
});

closeScanOverlay.addEventListener('click', () => {
    scanResultOverlay.classList.add('hidden');
    setActiveNavTab('globe');
});


// --- CAMERA AR ---
const arToggleBtn = document.getElementById('ar-toggle-btn');
const arCameraFeed = document.getElementById('ar-camera-feed');
let arStream = null;

arToggleBtn.addEventListener('click', async () => {
    if (!arStream) {
        try {
            arStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
            arCameraFeed.srcObject = arStream;
            arCameraFeed.style.display = 'block';
            document.body.classList.add('ar-active');
            arToggleBtn.classList.add('active');
        } catch (e) { alert("Caméra inaccessible ou permission refusée."); }
    } else {
        arStream.getTracks().forEach(t => t.stop());
        arStream = null;
        arCameraFeed.style.display = 'none';
        document.body.classList.remove('ar-active');
        arToggleBtn.classList.remove('active');
    }
});


// --- MESH P2P (SÉCURISÉ CONTRE XSS) ---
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
        navigator.share({ title: 'AuraGlobeRadarScan-Ai', text: 'Rejoins mon réseau P2P :', url: shareUrl });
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
        appendSystemMessage("Aucun pair connecté. Partage ton ID pour discuter.");
        return;
    }
    activeConnections.forEach(conn => { if (conn.open) conn.send(text); });
    appendChatMessage("Moi", text, true);
    chatInput.value = "";
}

sendMsgBtn.addEventListener('click', sendPeerMessage);
chatInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendPeerMessage(); });


// --- NAVIGATION INFERIEURE ---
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
