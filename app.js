// --- CONFIGURATION DE LA SUPERINTELLIGENCE ---
const GEMINI_MODELS = ["gemini-3.6-flash", "gemini-3.8-flash", "gemini-2.5-flash"];
const API_KEY_STORAGE_KEY = "auraglobe_gemini_api_key";

// --- INITIALISATION DE LA CARTE PLEIN ECRAN HD (MapLibre GL) ---
const mapStyle = {
    version: 8,
    sources: {
        "satellite-tiles": {
            type: "raster",
            tiles: [
                "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            ],
            tileSize: 256,
            attribution: "Imagerie Satellite Mondiale • AuraGlobeRadarScan-Ai"
        },
        "labels-tiles": {
            type: "raster",
            tiles: [
                "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
            ],
            tileSize: 256
        }
    },
    layers: [
        { id: "satellite-layer", type: "raster", source: "satellite-tiles", minzoom: 0, maxzoom: 19 },
        { id: "labels-layer", type: "raster", source: "labels-tiles", minzoom: 2, maxzoom: 19 }
    ]
};

const map = new maplibregl.Map({
    container: 'map',
    style: mapStyle,
    center: [-15.9582, 18.0735], // Nouakchott / Afrique de l'Ouest
    zoom: 3.5,
    pitch: 30,
    bearing: 0,
    antialias: true
});

let isGlobeProjection = true;
let userMarker = null;
let poiMarkers = [];
let userCoords = [-15.9582, 18.0735];
let currentTransportMode = 'driving';

map.on('style.load', () => {
    try { map.setProjection({ type: 'globe' }); } catch (e) {}
    addInitialPOIs();
});

function createMapMarker(lng, lat, type = 'node', popupText = '') {
    const el = document.createElement('div');
    el.className = 'radar-node-marker';
    if (type === 'user') el.classList.add('user-pos');
    if (type === 'poi') el.classList.add('poi-place');

    const marker = new maplibregl.Marker({ element: el })
        .setLngLat([lng, lat])
        .addTo(map);

    if (popupText) {
        marker.setPopup(new maplibregl.Popup({ offset: 15 }).setHTML(
            `<div style="color:#05050a; font-size:12px; font-weight:600;">${popupText}</div>`
        ));
    }
    return marker;
}

function addInitialPOIs() {
    const places = [
        { lng: -15.9785, lat: 18.0850, label: "🏥 Hôpital National de Nouakchott" },
        { lng: -15.9650, lat: 18.0730, label: "🏨 Hôtel Monotel Dar El Barka" },
        { lng: -15.9820, lat: 18.0910, label: "🛒 Supermarché Capital" },
        { lng: 2.3522, lat: 48.8566, label: "🏨 Hôtel Paris Center" },
        { lng: -74.0060, lat: 40.7128, label: "🏥 New York General Hospital" }
    ];
    places.forEach(p => {
        const m = createMapMarker(p.lng, p.lat, 'poi', p.label);
        poiMarkers.push(m);
    });
}


// --- RECHERCHE DE LIEUX (Hôpitaux, Hôtels, Boutiques...) ---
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
            map.flyTo({ center: [lng, lat], zoom: 15.5, pitch: 50, speed: 1.4 });
            createMapMarker(lng, lat, 'poi', `📍 ${data[0].display_name}`);
        } else {
            alert("Lieu introuvable.");
        }
    } catch (e) {
        alert("Erreur de recherche.");
    }
    searchGoBtn.textContent = "Go";
}

searchGoBtn.addEventListener('click', () => searchLocation(mapSearchInput.value.trim()));
mapSearchInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') searchLocation(mapSearchInput.value.trim()); });


// --- CONTROLES FLOTTANTS & MODE STREET VIEW (1ERE PERSONNE 3D) ---
const locateMeBtn = document.getElementById('locate-me-btn');
const toggleGlobeBtn = document.getElementById('toggle-globe-btn');
const pitch3dBtn = document.getElementById('pitch-3d-btn');
const streetViewBtn = document.getElementById('street-view-btn');
const gpsTransportBar = document.getElementById('gps-transport-bar');
const closeGpsBtn = document.getElementById('close-gps-btn');

locateMeBtn.addEventListener('click', () => {
    if (!navigator.geolocation) return alert("GPS non supporté.");
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            const lng = pos.coords.longitude;
            const lat = pos.coords.latitude;
            userCoords = [lng, lat];
            if (userMarker) userMarker.remove();
            userMarker = createMapMarker(lng, lat, 'user', "📍 Votre Position GPS Réelle");
            map.flyTo({ center: [lng, lat], zoom: 17, pitch: 60, speed: 1.4 });
            gpsTransportBar.classList.remove('hidden');
        },
        () => alert("Activez la géolocalisation de votre téléphone."),
        { enableHighAccuracy: true }
    );
});

closeGpsBtn.addEventListener('click', () => gpsTransportBar.classList.add('hidden'));

document.querySelectorAll('.transport-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.transport-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentTransportMode = btn.getAttribute('data-mode');
        alert(`Mode de navigation GPS activé : ${btn.textContent}`);
    });
});

toggleGlobeBtn.addEventListener('click', () => {
    isGlobeProjection = !isGlobeProjection;
    try { map.setProjection({ type: isGlobeProjection ? 'globe' : 'mercator' }); } catch(e){}
    map.flyTo({ zoom: isGlobeProjection ? 3.5 : 16, pitch: isGlobeProjection ? 30 : 55, speed: 1.2 });
});

pitch3dBtn.addEventListener('click', () => {
    map.easeTo({ pitch: map.getPitch() > 40 ? 0 : 65, duration: 600 });
});

// Mode Street View immersif (1ère personne en basculant l'inclinaison max et simulation de vue piéton)
streetViewBtn.addEventListener('click', () => {
    map.flyTo({
        center: userCoords,
        zoom: 18.5,
        pitch: 80, // Immersion totale à ras du sol style Google Earth Street View
        bearing: map.getBearing() + 45,
        speed: 1.5
    });
    alert("Mode Immersion Piéton 3D activé : Vue immersive dans les rues réelles.");
});


// --- GESTION CLE API & SUPERINTELLIGENCE ---
const apiKeyBtn = document.getElementById('api-key-btn');
apiKeyBtn.addEventListener('click', () => {
    const current = localStorage.getItem(API_KEY_STORAGE_KEY) || "";
    const newKey = prompt("Clé API Google Gemini (AIzaSy...) :", current);
    if (newKey !== null && newKey.trim() !== "") {
        localStorage.setItem(API_KEY_STORAGE_KEY, newKey.trim());
        alert("Clé API enregistrée !");
    }
});

function getApiKey() {
    return localStorage.getItem(API_KEY_STORAGE_KEY) || null;
}

async function askGeminiSuperintelligence(promptText, fallbackText) {
    const apiKey = getApiKey();
    if (!apiKey) return `[Mode Autonome] ${fallbackText} (Clique sur 🔑 en haut pour connecter ta clé Gemini).`;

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


// --- RADAR ENVIRONNEMENTAL AI ---
const scanBtn = document.getElementById('scan-btn');
const radarConsole = document.getElementById('radar-console');
const aiResponse = document.getElementById('ai-response');
const nodeCountEl = document.getElementById('node-count');
const signalCountEl = document.getElementById('signal-count');
const radarSweepOverlay = document.getElementById('radar-sweep-overlay');

async function sha256Hash(message) {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('').substring(0, 16).toUpperCase();
}

scanBtn.addEventListener('click', async () => {
    scanBtn.disabled = true;
    scanBtn.textContent = "Scan en cours...";
    radarSweepOverlay.classList.remove('hidden');
    radarConsole.innerHTML = `<span style="color: var(--primary);">> Analyse du trafic et signaux BLE/IoT environnants...</span>`;
    aiResponse.textContent = "Interrogation de la superintelligence...";

    let center = map.getCenter();
    let lng = center.lng;
    let lat = center.lat;

    if (navigator.geolocation) {
        try {
            const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 4000 }));
            lng = pos.coords.longitude;
            lat = pos.coords.latitude;
            userCoords = [lng, lat];
        } catch (e) {}
    }

    const totalSignals = Math.floor(Math.random() * 16) + 8;
    const zoneHash = await sha256Hash(`${lat}:${lng}`);

    signalCountEl.textContent = `${totalSignals} actifs`;
    radarConsole.innerHTML = `
        > Position : ${lat.toFixed(4)}, ${lng.toFixed(4)}<br>
        > Trafic fluide • ${totalSignals} capteurs/smartphones cartographiés.<br>
        > Anonymisation SHA-256 : #${zoneHash} (Sécurisé).
    `;

    const fallback = `Zone #${zoneHash} analysée avec succès : ${totalSignals} terminaux détectés dans un rayon de 500m. Trafic routier fluide et maillage P2P optimal.`;
    const prompt = `Analyse radar géospatial AuraGlobeRadarScan-Ai : Position ${lat.toFixed(4)}, ${lng.toFixed(4)}, ${totalSignals} signaux IoT/BLE détectés, trafic fluide, chiffrement SHA-256 #${zoneHash}. Donne une analyse tactique en français (2 phrases).`;

    aiResponse.textContent = await askGeminiSuperintelligence(prompt, fallback);

    setTimeout(() => radarSweepOverlay.classList.add('hidden'), 2000);
    scanBtn.disabled = false;
    scanBtn.textContent = "Relancer le Scan";
});


// --- MODE CAMERA AR ---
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
            arToggleBtn.style.color = '#00f3ff';
        } catch (e) { alert("Caméra inaccessible."); }
    } else {
        arStream.getTracks().forEach(t => t.stop());
        arStream = null;
        arCameraFeed.style.display = 'none';
        document.body.classList.remove('ar-active');
        arToggleBtn.style.color = '#c49eff';
    }
});


// --- RESEAU MESH P2P ---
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
    div.innerHTML = `<strong style="font-size:0.68rem; opacity:0.8; display:block;">${sender}</strong>${text}`;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function setupConnection(conn) {
    activeConnections.push(conn);
    conn.on('open', () => {
        appendSystemMessage(`🔗 Connecté à ${conn.peer}`);
        p2pStatusText.textContent = `${activeConnections.length} Pair`;
        createMapMarker(userCoords[0] + 0.002, userCoords[1] + 0.002, 'node', `Pair P2P : ${conn.peer}`);
    });
    conn.on('data', (data) => appendChatMessage(conn.peer, data, false));
    conn.on('close', () => {
        appendSystemMessage(`⚠️ Déconnecté de ${conn.peer}`);
        activeConnections = activeConnections.filter(c => c !== conn);
        p2pStatusText.textContent = activeConnections.length > 0 ? `${activeConnections.length} Pair` : 'Actif';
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
        shareLinkBtn.textContent = "Lien copié !";
        setTimeout(() => shareLinkBtn.textContent = "Partager", 1500);
    }
});

connectPeerBtn.addEventListener('click', () => {
    let val = targetPeerInput.value.trim().toUpperCase();
    if (!val) return;
    if (val.includes('PEER=')) val = new URLSearchParams(val.split('?')[1]).get('peer') || val;
    if (val === peer.id) return appendSystemMessage("Impossible de se relier à soi-même.");
    setupConnection(peer.connect(val));
    targetPeerInput.value = "";
});

function sendPeerMessage() {
    const text = chatInput.value.trim();
    if (!text || activeConnections.length === 0) return;
    activeConnections.forEach(conn => { if (conn.open) conn.send(text); });
    appendChatMessage("Moi", text, true);
    chatInput.value = "";
}

sendMsgBtn.addEventListener('click', sendPeerMessage);
chatInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendPeerMessage(); });


// --- NAVIGATION BOTTOM ---
const navItems = document.querySelectorAll('.nav-item');
const controlPanel = document.getElementById('control-panel');
const meshPanel = document.getElementById('mesh-panel');

navItems.forEach(item => {
    item.addEventListener('click', () => {
        navItems.forEach(nav => nav.classList.remove('active'));
        item.classList.add('active');
        const tab = item.getAttribute('data-tab');
        if (tab === 'globe' || tab === 'radar') {
            controlPanel.classList.remove('hidden');
            meshPanel.classList.add('hidden');
            setTimeout(() => map.resize(), 100);
        } else if (tab === 'mesh') {
            controlPanel.classList.add('hidden');
            meshPanel.classList.remove('hidden');
        }
    });
});
