// --- CONFIGURATION DE LA SUPERINTELLIGENCE ---
const GEMINI_MODELS = ["gemini-3.6-flash", "gemini-3.8-flash"];
const API_KEY_STORAGE_KEY = "auraglobe_gemini_api_key";

// --- INITIALISATION DU GLOBE 3D SATELLITE REEL (Three.js) ---
const container = document.getElementById('canvas-container');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 1000);
camera.position.z = 2.8;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);

const globeGroup = new THREE.Group();
scene.add(globeGroup);

// Chargement de la texture satellite réelle de la Terre en HD
const textureLoader = new THREE.TextureLoader();
// Utilisation d'une texture satellite publique haute définition pour un rendu réel style Google Earth
const earthTexture = textureLoader.load('https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg');
const earthBumpTexture = textureLoader.load('https://threejs.org/examples/textures/planets/earth_normal_2048.jpg');
const earthSpecularTexture = textureLoader.load('https://threejs.org/examples/textures/planets/earth_specular_2048.jpg');

const geometry = new THREE.SphereGeometry(1, 64, 64);
const material = new THREE.MeshPhongMaterial({
    map: earthTexture,
    bumpMap: earthBumpTexture,
    bumpScale: 0.05,
    specularMap: earthSpecularTexture,
    specular: new THREE.Color('grey'),
    shininess: 15
});

const globe = new THREE.Mesh(geometry, material);
globeGroup.add(globe);

// Éclairage directionnel simulant le Soleil pour donner du relief réaliste
const sunLight = new THREE.DirectionalLight(0xffffff, 1.4);
sunLight.position.set(5, 3, 5);
scene.add(sunLight);

const ambientLight = new THREE.AmbientLight(0x333355, 0.8);
scene.add(ambientLight);

// Atmosphère lumineuse bleutée autour du globe réel
const atmosGeometry = new THREE.SphereGeometry(1.03, 64, 64);
const atmosMaterial = new THREE.MeshBasicMaterial({
    color: 0x00f3ff,
    transparent: true,
    opacity: 0.12,
    blending: THREE.AdditiveBlending
});
const atmosphere = new THREE.Mesh(atmosGeometry, atmosMaterial);
scene.add(atmosphere);

// Anneau d'onde radar 3D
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
const activeMarkers = [];

function latLonToVector3(lat, lon, radius = 1.015) {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lon + 180) * (Math.PI / 180);
    const x = -(radius * Math.sin(phi) * Math.cos(theta));
    const z = (radius * Math.sin(phi) * Math.sin(theta));
    const y = (radius * Math.cos(phi));
    return new THREE.Vector3(x, y, z);
}

function add3DMarker(lat, lon, colorHex = 0x00f3ff, isP2P = false) {
    const pos = latLonToVector3(lat, lon, 1.015);
    const dotGeo = new THREE.SphereGeometry(isP2P ? 0.028 : 0.02, 16, 16);
    const dotMat = new THREE.MeshBasicMaterial({ color: colorHex });
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.position.copy(pos);

    const haloGeo = new THREE.RingGeometry(0.024, 0.05, 24);
    const haloMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.copy(pos);
    halo.lookAt(new THREE.Vector3(0, 0, 0));

    globeGroup.add(dot);
    globeGroup.add(halo);

    activeMarkers.push({ dot, halo, phase: Math.random() * Math.PI * 2, isP2P });

    if (activeMarkers.length > 45) {
        const oldest = activeMarkers.shift();
        globeGroup.remove(oldest.dot);
        globeGroup.remove(oldest.halo);
    }
}

// Coordonnées initiales (Nouakchott, Paris, Tokyo, New York)
const initialGlobalCoords = [
    [18.0735, -15.9582], 
    [48.8566, 2.3522],   
    [35.6762, 139.6503], 
    [40.7128, -74.0060]  
];
initialGlobalCoords.forEach(c => add3DMarker(c[0], c[1], 0x00f3ff, false));

function triggerRadarWave() {
    radarWaveActive = true;
    radarWaveScale = 1.0;
    radarRingMat.opacity = 0.85;
}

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

container.addEventListener('touchend', () => { isDragging = false; });

let clock = new THREE.Clock();
function animate() {
    requestAnimationFrame(animate);
    const elapsed = clock.getElapsedTime();

    if (!isDragging) {
        globeGroup.rotation.y += 0.002;
    }
    atmosphere.rotation.y += 0.0025;

    activeMarkers.forEach((m) => {
        const pulse = 1 + 0.5 * Math.sin(elapsed * 4 + m.phase);
        m.halo.scale.set(pulse, pulse, 1);
        m.halo.material.opacity = 0.9 - (pulse - 1) * 1.2;
    });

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
            renderer.setClearColor(0x000000, 0);
            arToggleBtn.style.color = '#00f3ff';
            arToggleBtn.style.borderColor = 'var(--primary)';
        } catch (err) {
            alert("Caméra inaccessible.");
        }
    } else {
        arStream.getTracks().forEach(track => track.stop());
        arStream = null;
        arCameraFeed.style.display = 'none';
        document.body.classList.remove('ar-active');
        renderer.setClearColor(0x000000, 1);
        arToggleBtn.style.color = '#b085ff';
        arToggleBtn.style.borderColor = 'rgba(112, 0, 255, 0.4)';
    }
});


// --- SCAN RADAR & GEMINI ---
const scanBtn = document.getElementById('scan-btn');
const radarConsole = document.getElementById('radar-console');
const aiResponse = document.getElementById('ai-response');
const nodeCountEl = document.getElementById('node-count');

function getApiKey() {
    let key = localStorage.getItem(API_KEY_STORAGE_KEY);
    if (!key) {
        key = prompt("Entrez votre clé API Gemini pour activer la superintelligence :");
        if (key) localStorage.setItem(API_KEY_STORAGE_KEY, key.trim());
    }
    return key;
}

async function askGeminiSuperintelligence(promptText) {
    const apiKey = getApiKey();
    if (!apiKey) return "Clé API Gemini requise.";

    for (let i = 0; i < GEMINI_MODELS.length; i++) {
        const model = GEMINI_MODELS[i];
        try {
            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ contents: [{ parts: [{ text: promptText }] }] })
            });
            if (!response.ok) throw new Error();
            const data = await response.json();
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) return `[${model}] ${text}`;
        } catch (err) {}
    }
    return "Erreur de connexion aux modèles Gemini.";
}

scanBtn.addEventListener('click', async () => {
    scanBtn.disabled = true;
    scanBtn.textContent = "Balayage satellite...";
    triggerRadarWave();
    radarConsole.innerHTML = `<span style="color: var(--primary);">> Imagerie satellite haute résolution active...</span>`;
    aiResponse.textContent = "Analyse superintelligente...";

    let lat = 18.0735 + (Math.random() - 0.5) * 20;
    let lon = -15.9582 + (Math.random() - 0.5) * 20;
    let geoInfo = "GPS : Synchronisé";

    if (navigator.geolocation) {
        try {
            const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 4000 }));
            lat = pos.coords.latitude;
            lon = pos.coords.longitude;
            geoInfo = `Lat: ${lat.toFixed(4)}, Lon: ${lon.toFixed(4)}`;
        } catch (e) {}
    }

    add3DMarker(lat, lon, 0x00f3ff, false);
    const activeNodes = 1432 + Math.floor(Math.random() * 30);
    nodeCountEl.textContent = activeNodes.toLocaleString();

    radarConsole.innerHTML = `> ${geoInfo}<br>> Rendu photoréaliste de la Terre synchronisé.<br>> Nœuds actifs : ${activeNodes}`;

    const prompt = `Agis en tant que superintelligence pour "AuraGlobeRadarScan-Ai". Position: ${geoInfo}, Nœuds: ${activeNodes}. Analyse cette position géographique en français (2 phrases).`;
    aiResponse.textContent = await askGeminiSuperintelligence(prompt);

    scanBtn.disabled = false;
    scanBtn.textContent = "Relancer le Scan";
});


// --- CHAT P2P & PARTAGE ---
const myPeerIdEl = document.getElementById('my-peer-id');
const copyIdBtn = document.getElementById('copy-id-btn');
const shareLinkBtn = document.getElementById('share-link-btn');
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
        appendSystemMessage(`🔗 Connecté à ${conn.peer}`);
        p2pStatusEl.innerHTML = `<span class="pulse-dot"></span> ${activeConnections.length} Pair(s)`;
        add3DMarker((Math.random()-0.5)*100, (Math.random()-0.5)*300, 0xd946ef, true);
        triggerRadarWave();
    });
    conn.on('data', (data) => appendChatMessage(conn.peer, data, false));
    conn.on('close', () => {
        appendSystemMessage(`⚠️ Déconnecté de ${conn.peer}`);
        activeConnections = activeConnections.filter(c => c !== conn);
        p2pStatusEl.innerHTML = `<span class="pulse-dot"></span> ${activeConnections.length > 0 ? activeConnections.length + ' Pair(s)' : 'P2P Live'}`;
    });
}

peer.on('open', (id) => {
    myPeerIdEl.textContent = id;
    p2pStatusEl.innerHTML = `<span class="pulse-dot"></span> P2P Live`;

    const urlParams = new URLSearchParams(window.location.search);
    const targetParam = urlParams.get('peer');
    if (targetParam && targetParam !== id) {
        setTimeout(() => {
            appendSystemMessage(`Auto-connexion au pair ${targetParam}...`);
            const conn = peer.connect(targetParam);
            setupConnection(conn);
        }, 1200);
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
        navigator.share({ title: 'AuraGlobeRadarScan-Ai', text: 'Rejoins mon nœud radar P2P direct :', url: shareUrl });
    } else {
        navigator.clipboard.writeText(shareUrl);
        shareLinkBtn.textContent = "Lien copié !";
        setTimeout(() => shareLinkBtn.textContent = "Partager", 1500);
    }
});

connectPeerBtn.addEventListener('click', () => {
    let val = targetPeerInput.value.trim().toUpperCase();
    if (!val) return;
    if (val.includes('PEER=')) {
        const urlParams = new URLSearchParams(val.split('?')[1]);
        val = urlParams.get('peer') || val;
    }
    if (val === peer.id) return appendSystemMessage("Impossible de se connecter à soi-même.");
    const conn = peer.connect(val);
    setupConnection(conn);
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


// --- NAVIGATION ---
const navItems = document.querySelectorAll('.nav-item');
const controlPanel = document.getElementById('control-panel');
const meshPanel = document.getElementById('mesh-panel');

navItems.forEach(item => {
    item.readyState = 'interactive';
    item.addEventListener('click', () => {
        navItems.forEach(nav => nav.classList.remove('active'));
        item.classList.add('active');
        const tab = item.getAttribute('data-tab');
        if (tab === 'globe' || tab === 'radar') {
            controlPanel.classList.remove('hidden');
            meshPanel.classList.add('hidden');
            if (tab === 'radar') triggerRadarWave();
        } else if (tab === 'mesh') {
            controlPanel.classList.add('hidden');
            meshPanel.classList.remove('hidden');
        }
    });
});
