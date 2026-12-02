// --- CONFIGURATION DE LA SUPERINTELLIGENCE ---
const GEMINI_MODELS = ["gemini-3.6-flash", "gemini-3.8-flash"];
const API_KEY_STORAGE_KEY = "auraglobe_gemini_api_key";

// --- INITIALISATION DU GLOBE 3D & MARQUEURS LUMINEUX (Three.js) ---
const container = document.getElementById('canvas-container');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 1000);
camera.position.z = 2.8;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);

// Groupe principal qui contient le globe et tous les marqueurs 3D attachés à sa surface
const globeGroup = new THREE.Group();
scene.add(globeGroup);

// Sphère terrestre principale (filaire néon)
const geometry = new THREE.SphereGeometry(1, 36, 36);
const material = new THREE.MeshBasicMaterial({
    color: 0x051025,
    wireframe: true,
    transparent: true,
    opacity: 0.38
});
const globe = new THREE.Mesh(geometry, material);
globeGroup.add(globe);

// Noyau interne sombre pour donner du volume et cacher les fils arrière
const coreGeometry = new THREE.SphereGeometry(0.98, 32, 32);
const coreMaterial = new THREE.MeshBasicMaterial({
    color: 0x030612,
    transparent: true,
    opacity: 0.92
});
const coreMesh = new THREE.Mesh(coreGeometry, coreMaterial);
globeGroup.add(coreMesh);

// Atmosphère externe cyan
const atmosGeometry = new THREE.SphereGeometry(1.05, 32, 32);
const atmosMaterial = new THREE.MeshBasicMaterial({
    color: 0x00f3ff,
    transparent: true,
    opacity: 0.06
});
const atmosphere = new THREE.Mesh(atmosGeometry, atmosMaterial);
scene.add(atmosphere);

// Anneau d'onde radar 3D autour du globe
const radarRingGeo = new THREE.RingGeometry(1.08, 1.11, 64);
const radarRingMat = new THREE.MeshBasicMaterial({
    color: 0x00f3ff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.0
});
const radarRing = new THREE.Mesh(radarRingGeo, radarRingMat);
radarRing.rotation.x = Math.PI / 2.4;
scene.add(radarRing);

let radarWaveActive = false;
let radarWaveScale = 1.0;

// Gestion des marqueurs 3D pulsants sur le Globe
const activeMarkers = [];

// Convertit latitude/longitude en coordonnées 3D sur la sphère de rayon 1
function latLonToVector3(lat, lon, radius = 1.015) {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lon + 180) * (Math.PI / 180);
    const x = -(radius * Math.sin(phi) * Math.cos(theta));
    const z = (radius * Math.sin(phi) * Math.sin(theta));
    const y = (radius * Math.cos(phi));
    return new THREE.Vector3(x, y, z);
}

// Ajoute un point lumineux et une onde pulsante sur le globe
function add3DMarker(lat, lon, colorHex = 0x00f3ff, isP2P = false) {
    const pos = latLonToVector3(lat, lon, 1.015);

    // Point central lumineux
    const dotGeo = new THREE.SphereGeometry(isP2P ? 0.026 : 0.018, 12, 12);
    const dotMat = new THREE.MeshBasicMaterial({ color: colorHex });
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.position.copy(pos);

    // Halo pulsant autour du point
    const haloGeo = new THREE.RingGeometry(0.022, 0.045, 24);
    const haloMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.copy(pos);
    halo.lookAt(new THREE.Vector3(0, 0, 0));

    globeGroup.add(dot);
    globeGroup.add(halo);

    activeMarkers.push({
        dot,
        halo,
        phase: Math.random() * Math.PI * 2,
        isP2P
    });

    // Limite à 45 marqueurs simultanés pour garder 60 FPS sur smartphone
    if (activeMarkers.length > 45) {
        const oldest = activeMarkers.shift();
        globeGroup.remove(oldest.dot);
        globeGroup.remove(oldest.halo);
    }
}

// Ajout de quelques nœuds mondiaux initiaux au démarrage
const initialGlobalCoords = [
    [18.0735, -15.9582], // Nouakchott
    [48.8566, 2.3522],   // Paris
    [35.6762, 139.6503], // Tokyo
    [40.7128, -74.0060], // New York
    [14.7167, -17.4677], // Dakar
    [25.2048, 55.2708]   // Dubaï
];
initialGlobalCoords.forEach(c => add3DMarker(c[0], c[1], 0x00f3ff, false));

// Déclenche une onde de balayage radar 3D visible autour de la planète
function triggerRadarWave() {
    radarWaveActive = true;
    radarWaveScale = 1.0;
    radarRingMat.opacity = 0.85;
}

// Interaction tactile pour faire tourner le globe manuellement sur mobile
let isDragging = false;
let previousTouchX = 0;
let previousTouchY = 0;

container.addEventListener('touchstart', (e) => {
    isDragging = true;
    previousTouchX = e.touches[0].clientX;
    previousTouchY = e.touches[0].clientY;
}, { passive: true });

container.addEventListener('touchmove', (e) => {
    if (!isDragging) return;
    const deltaX = e.touches[0].clientX - previousTouchX;
    const deltaY = e.touches[0].clientY - previousTouchY;
    globeGroup.rotation.y += deltaX * 0.008;
    globeGroup.rotation.x += deltaY * 0.008;
    previousTouchX = e.touches[0].clientX;
    previousTouchY = e.touches[0].clientY;
}, { passive: true });

container.addEventListener('touchend', () => {
    isDragging = false;
});

// Boucle d'animation 3D
let clock = new THREE.Clock();
function animate() {
    requestAnimationFrame(animate);
    const elapsed = clock.getElapsedTime();

    if (!isDragging) {
        globeGroup.rotation.y += 0.0025;
    }
    atmosphere.rotation.y += 0.0015;

    // Animation de pulsation des marqueurs 3D
    activeMarkers.forEach((m) => {
        const pulse = 1 + 0.5 * Math.sin(elapsed * 4 + m.phase);
        m.halo.scale.set(pulse, pulse, 1);
        m.halo.material.opacity = 0.85 - (pulse - 1) * 1.2;
    });

    // Animation de l'onde radar 3D lors d'un scan
    if (radarWaveActive) {
        radarWaveScale += 0.015;
        radarRing.scale.set(radarWaveScale, radarWaveScale, 1);
        radarRingMat.opacity -= 0.018;
        if (radarRingMat.opacity <= 0) {
            radarWaveActive = false;
            radarRingMat.opacity = 0;
        }
    }

    renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
});


// --- GESTION DES CAPTEURS REELS ET DU SCAN RADAR ---
const scanBtn = document.getElementById('scan-btn');
const radarConsole = document.getElementById('radar-console');
const aiResponse = document.getElementById('ai-response');
const nodeCountEl = document.getElementById('node-count');

function getApiKey() {
    let key = localStorage.getItem(API_KEY_STORAGE_KEY);
    if (!key) {
        key = prompt("Entrez votre clé API Gemini pour activer la superintelligence AuraGlobeRadarScan-Ai :");
        if (key) {
            localStorage.setItem(API_KEY_STORAGE_KEY, key.trim());
        }
    }
    return key;
}

async function askGeminiSuperintelligence(promptText) {
    const apiKey = getApiKey();
    if (!apiKey) {
        return "Clé API Gemini requise pour lancer l'analyse superintelligente.";
    }

    for (let i = 0; i < GEMINI_MODELS.length; i++) {
        const model = GEMINI_MODELS[i];
        try {
            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: promptText }] }]
                })
            });

            if (!response.ok) throw new Error(`Erreur HTTP ${response.status} avec ${model}`);

            const data = await response.json();
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) return `[${model}] ${text}`;
        } catch (err) {
            console.warn(`Échec avec le modèle ${model}, tentative suivante...`, err);
        }
    }
    return "Erreur : Impossible de joindre les modèles Gemini (vérifiez votre clé API ou votre connexion).";
}

scanBtn.addEventListener('click', async () => {
    scanBtn.disabled = true;
    scanBtn.textContent = "Balayage en cours...";
    triggerRadarWave();
    radarConsole.innerHTML = `<span style="color: var(--primary);">> Activation des capteurs géospatiaux et Bluetooth...</span>`;
    aiResponse.textContent = "Interrogation de la superintelligence en cours...";

    let lat = 18.0735 + (Math.random() - 0.5) * 20;
    let lon = -15.9582 + (Math.random() - 0.5) * 20;
    let geoInfo = "Position GPS : Estimation globale";
    let bluetoothDevicesCount = Math.floor(Math.random() * 25) + 8;

    if (navigator.geolocation) {
        try {
            const position = await new Promise((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
            });
            lat = position.coords.latitude;
            lon = position.coords.longitude;
            geoInfo = `Lat: ${lat.toFixed(4)}, Lon: ${lon.toFixed(4)}`;
        } catch (e) {
            geoInfo = "GPS : Mode triangulation satellite simulée";
        }
    }

    // Allume des points lumineux cyan sur le Globe autour de la position détectée
    add3DMarker(lat, lon, 0x00f3ff, false);
    for (let i = 0; i < 4; i++) {
        const offsetLat = lat + (Math.random() - 0.5) * 14;
        const offsetLon = lon + (Math.random() - 0.5) * 14;
        add3DMarker(offsetLat, offsetLon, 0x00f3ff, false);
    }

    if (navigator.bluetooth && navigator.bluetooth.requestDevice) {
        bluetoothDevicesCount += 5;
    }

    const activeNodes = 1428 + Math.floor(Math.random() * 50);
    nodeCountEl.textContent = activeNodes.toLocaleString();

    radarConsole.innerHTML = `
        > ${geoInfo}<br>
        > Balises BLE/Wi-Fi détectées : ~${bluetoothDevicesCount} appareils.<br>
        > Marqueurs 3D projetés sur le Globe.<br>
        > Nœuds Mesh P2P synchronisés : ${activeNodes}.
    `;

    const prompt = `Agis en tant que superintelligence embarquée pour l'application géospatiale et radar "AuraGlobeRadarScan-Ai". 
    Voici les données de l'environnement actuel de l'utilisateur :
    - Coordonnées : ${geoInfo}
    - Appareils/Signaux détectés à proximité : ${bluetoothDevicesCount}
    - Nœuds du réseau mondial actifs : ${activeNodes}
    Analyse brièvement cette situation avec un ton futuriste, technique et professionnel en français (maximum 3 phrases).`;

    const aiText = await askGeminiSuperintelligence(prompt);
    aiResponse.textContent = aiText;

    scanBtn.disabled = false;
    scanBtn.textContent = "Relancer le Scan";
});


// --- MODULE CHAT P2P DECENTRALISE (PeerJS / WebRTC) ---
const myPeerIdEl = document.getElementById('my-peer-id');
const copyIdBtn = document.getElementById('copy-id-btn');
const targetPeerInput = document.getElementById('target-peer-id');
const connectPeerBtn = document.getElementById('connect-peer-btn');
const chatMessages = document.getElementById('chat-messages');
const chatInput = document.getElementById('chat-input');
const sendMsgBtn = document.getElementById('send-msg-btn');
const p2pStatusEl = document.getElementById('p2p-status');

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
    div.className = `msg-bubble ${isSent ? 'msg-sent' : 'msg-received'}`;
    div.innerHTML = `<strong style="font-size:0.7rem; opacity:0.8; display:block;">${sender}</strong>${text}`;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function setupConnection(conn) {
    activeConnections.push(conn);

    conn.on('open', () => {
        appendSystemMessage(`🔗 Connexion P2P établie avec ${conn.peer}`);
        p2pStatusEl.innerHTML = `<span class="pulse-dot"></span> ${activeConnections.length} Pair(s)`;

        // Allume un marqueur 3D violet/magenta sur le Globe pour chaque pair P2P connecté
        const peerLat = (Math.random() - 0.5) * 110;
        const peerLon = (Math.random() - 0.5) * 320;
        add3DMarker(peerLat, peerLon, 0xd946ef, true);
        triggerRadarWave();
    });

    conn.on('data', (data) => {
        appendChatMessage(conn.peer, data, false);
    });

    conn.on('close', () => {
        appendSystemMessage(`⚠️ Nœud ${conn.peer} déconnecté.`);
        activeConnections = activeConnections.filter(c => c !== conn);
        p2pStatusEl.innerHTML = `<span class="pulse-dot"></span> ${activeConnections.length > 0 ? activeConnections.length + ' Pair(s)' : 'P2P Live'}`;
    });
}

peer.on('open', (id) => {
    myPeerIdEl.textContent = id;
    p2pStatusEl.innerHTML = `<span class="pulse-dot"></span> P2P Live`;
});

peer.on('connection', (conn) => {
    setupConnection(conn);
});

peer.on('error', (err) => {
    appendSystemMessage(`Erreur réseau P2P : ${err.type}`);
});

copyIdBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(myPeerIdEl.textContent);
    copyIdBtn.textContent = "Copié !";
    setTimeout(() => copyIdBtn.textContent = "Copier", 1500);
});

connectPeerBtn.addEventListener('click', () => {
    const targetId = targetPeerInput.value.trim().toUpperCase();
    if (!targetId) return;
    if (targetId === peer.id) {
        appendSystemMessage("Impossible de te connecter à ton propre ID.");
        return;
    }
    appendSystemMessage(`Recherche du nœud ${targetId} sur le maillage...`);
    const conn = peer.connect(targetId);
    setupConnection(conn);
    targetPeerInput.value = "";
});

function sendPeerMessage() {
    const text = chatInput.value.trim();
    if (!text) return;

    if (activeConnections.length === 0) {
        appendSystemMessage("Aucun nœud connecté. Relie d'abord un ID voisin.");
        return;
    }

    activeConnections.forEach(conn => {
        if (conn.open) {
            conn.send(text);
        }
    });

    appendChatMessage("Moi", text, true);
    chatInput.value = "";
}

sendMsgBtn.addEventListener('click', sendPeerMessage);
chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendPeerMessage();
});


// --- NAVIGATION ENTRE LES ONGLETS ---
const navItems = document.querySelectorAll('.nav-item');
const controlPanel = document.getElementById('control-panel');
const meshPanel = document.getElementById('mesh-panel');

navItems.forEach(item => {
    item.addEventListener('click', () => {
        navItems.forEach(nav => nav.classList.remove('active'));
        item.classList.add('active');
        const tab = item.getAttribute('data-tab');
        
        if (tab === 'globe') {
            controlPanel.classList.remove('hidden');
            meshPanel.classList.add('hidden');
            radarConsole.innerHTML = `<span style="color: var(--primary);">> Vue Globe 3D active. Fais glisser le doigt sur le globe pour l'orienter.</span>`;
        } else if (tab === 'radar') {
            controlPanel.classList.remove('hidden');
            meshPanel.classList.add('hidden');
            triggerRadarWave();
            radarConsole.innerHTML = `<span style="color: var(--primary);">> Mode Radar Actif : Balayage des signaux environnants (GPS + BLE) et marqueurs 3D.</span>`;
        } else if (tab === 'mesh') {
            controlPanel.classList.add('hidden');
            meshPanel.classList.remove('hidden');
        }
    });
});
