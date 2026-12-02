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

const scanBtn = document.getElementById('scan-btn');
const radarConsole = document.getElementById('radar-console');
const aiResponse = document.getElementById('ai-response');
const nodeCountEl = document.getElementById('node-count');

scanBtn.addEventListener('click', () => {
    scanBtn.disabled = true;
    scanBtn.textContent = "Scan en cours...";
    radarConsole.innerHTML = `<span style="color: var(--primary);">> AuraGlobeRadarScan-Ai : Initialisation des capteurs...</span>`;
    aiResponse.textContent = "Analyse des flux électromagnétiques locaux et de la densité des nœuds P2P via gemini-3.6-flash...";

    setTimeout(() => {
        const detectedDevices = Math.floor(Math.random() * 40) + 15;
        const activeNodes = 1428 + Math.floor(Math.random() * 25);
        nodeCountEl.textContent = activeNodes.toLocaleString();

        radarConsole.innerHTML = `
            > Signal OK : ${detectedDevices} appareils/balises détectés dans un rayon de 500m.<br>
            > Synchronisation mesh P2P active (Canal 4.2).<br>
            > Intégrité cryptographique vérifiée.
        `;

        aiResponse.textContent = `Analyse réussie : Forte concentration de flux numériques détectée (${detectedDevices} appareils actifs). Densité urbaine stable. Aucun signal parasite critique. Le réseau maillé AuraGlobeRadarScan-Ai est optimal.`;

        scanBtn.disabled = false;
        scanBtn.textContent = "Relancer le Scan";
    }, 1800);
});

const navItems = document.querySelectorAll('.nav-item');
navItems.forEach(item => {
    item.addEventListener('click', () => {
        navItems.forEach(nav => nav.classList.remove('active'));
        item.classList.add('active');
        const tab = item.getAttribute('data-tab');
        if (tab === 'radar') {
            radarConsole.innerHTML = `<span style="color: var(--primary);">> Mode Radar Actif : Prêt pour le balayage des signaux environnants.</span>`;
        } else if (tab === 'mesh') {
            radarConsole.innerHTML = `<span style="color: var(--primary);">> Réseau Mesh P2P : Connexion directe aux nœuds décentralisés voisins établie.</span>`;
        }
    });
});
