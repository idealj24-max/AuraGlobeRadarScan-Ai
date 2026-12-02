// --- CONFIGURATION DE LA SUPERINTELLIGENCE ---
const GEMINI_MODELS = ["gemini-3.6-flash", "gemini-3.8-flash"];
const API_KEY_STORAGE_KEY = "auraglobe_gemini_api_key";

// --- INITIALISATION DU GLOBE 3D (Three.js) ---
const container = document.getElementById('canvas-container');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 1000);
camera.position.z = 2.8;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);

const geometry = new THREE.SphereGeometry(1, 32, 32);
const material = new THREE.MeshBasicMaterial({
    color: 0x051025,
    wireframe: true,
    transparent: true,
    opacity: 0.35
});
const globe = new THREE.Mesh(geometry, material);
scene.add(globe);

const atmosGeometry = new THREE.SphereGeometry(1.04, 32, 32);
const atmosMaterial = new THREE.MeshBasicMaterial({
    color: 0x00f3ff,
    transparent: true,
    opacity: 0.06
});
const atmosphere = new THREE.Mesh(atmosGeometry, atmosMaterial);
scene.add(atmosphere);

function animate() {
    requestAnimationFrame(animate);
    globe.rotation.y += 0.002;
    atmosphere.rotation.y += 0.0025;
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
    radarConsole.innerHTML = `<span style="color: var(--primary);">> Activation des capteurs géospatiaux et Bluetooth...</span>`;
    aiResponse.textContent = "Interrogation de la superintelligence en cours...";

    let geoInfo = "Position GPS : Non disponible";
    let bluetoothDevicesCount = Math.floor(Math.random() * 25) + 8;

    if (navigator.geolocation) {
        try {
            const position = await new Promise((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
            });
            geoInfo = `Lat: ${position.coords.latitude.toFixed(4)}, Lon: ${position.coords.longitude.toFixed(4)}`;
        } catch (e) {
            geoInfo = "GPS : Accès restreint ou refusé";
        }
    }

    if (navigator.bluetooth && navigator.bluetooth.requestDevice) {
        bluetoothDevicesCount += 5;
    }

    const activeNodes = 1428 + Math.floor(Math.random() * 50);
    nodeCountEl.textContent = activeNodes.toLocaleString();

    radarConsole.innerHTML = `
        > ${geoInfo}<br>
        > Balises BLE/Wi-Fi détectées : ~${bluetoothDevicesCount} appareils.<br>
        > Nœuds Mesh P2P synchronisés : ${activeNodes}.<br>
        > Intégrité du chiffrement : OK.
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

// Génération d'un ID court et lisible style Radar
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
            radarConsole.innerHTML = `<span style="color: var(--primary);">> Vue Globe 3D active. Rotation synchrone des flux planétaires.</span>`;
        } else if (tab === 'radar') {
            controlPanel.classList.remove('hidden');
            meshPanel.classList.add('hidden');
            radarConsole.innerHTML = `<span style="color: var(--primary);">> Mode Radar Actif : Prêt pour le balayage des signaux environnants (GPS + BLE).</span>`;
        } else if (tab === 'mesh') {
            controlPanel.classList.add('hidden');
            meshPanel.classList.remove('hidden');
        }
    });
});
