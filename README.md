# 🌍 AuraGlobe

**AuraGlobe** est une application web progressive (PWA) de navigation géospatiale tactique, de cartographie 3D interactive et de communication décentralisée de pair à pair (P2P). Conçue pour fonctionner de manière fluide et 100 % autonome sur le terrain (mobile et smartphone), elle ne nécessite aucune installation de l'infrastructure lourde et s'exécute directement depuis le navigateur.

---

## 🔗 Liens du Projet

* **Application Live (GitHub Pages) :** [https://idealj24-max.github.io/AuraGlobe/](https://idealj24-max.github.io/AuraGlobe/) *(Remplace le nom du dépôt si nécessaire)*
* **Dépôt GitHub :** [https://github.com/idealj24-max/AuraGlobe](https://github.com/idealj24-max/AuraGlobe)
* **Auteur :** Idrissa Sall ([@idealj24-max](https://github.com/idealj24-max))

---

## 🚀 Fonctionnalités Clés

* **🗺️ Cartographie Globe 3D & Satellite :** Moteur 3D interactif haute performance (propulsé par MapLibre GL) avec bascule instantanée entre la vue Globe sphérique et la projection Mercator, imagerie satellite ArcGIS haute résolution et contrôle de l'inclinaison (pitch).
* **🧭 Boussole & GPS Hors-Ligne :** Enregistrement de waypoints locaux persistants via le stockage du navigateur (`localStorage`), calcul dynamique de distance par la formule de Haversine, relèvement de cap et indicateur directionnel de boussole opérationnel sans connexion internet.
* **📸 Capture Photo AR Géolocalisée :** Activation de la caméra arrière en mode réalité augmentée pour viser un point d'intérêt sur le terrain, prise de vue instantanée convertie et liée aux coordonnées GPS du moment pour un enregistrement visuel direct dans vos waypoints hors-ligne.
* **🔍 Recherche Universelle & Coordonnées GPS Directes :** Barre de recherche intelligente permettant de chercher n'importe quel lieu géographique dans le monde (via Nominatim) ou de saisir directement des coordonnées GPS exactes (ex: `25.3823, -6.0994`) pour centrer la carte et lancer un guidage immédiat.
* **📡 Radar IoT / BLE & Superintelligence IA :** Cartographie de proximité des terminaux et balises environnants avec génération de hash de zone et analyse tactique automatisée par l'intelligence artificielle Google Gemini (`gemini-3.6-flash`). Possibilité de renseigner sa propre clé API via l'icône **🔑** (stockée exclusivement en local). En l'absence de clé, l'application bascule en **Mode Autonome**.
* **🔗 Mesh P2P Décentralisé :** Réseau de communication chiffré de pair à pair (sans serveur intermédiaire) basé sur PeerJS. Partagez votre lien ou votre ID de nœud (`AURA-XXXXX`) pour dialoguer en direct avec un proche.
* **🚶‍♂️ Immersion Piéton 3D :** Mode de déplacement immersif en première personne pour une exploration rapprochée du terrain.

---

## 🛠️ Stack Technique & Architecture

* **Frontend :** HTML5, CSS3, JavaScript (Vanilla ES6+), Architecture PWA modulaire (offline-first).
* **Cartographie & Rendu :** MapLibre GL JS, ArcGIS World Imagery & World Boundaries.
* **Réseau P2P & WebRTC :** PeerJS pour la signalisation et les flux de messages chiffrés.
* **IA & Routage :** API Google Gemini, OSRM (Open Source Routing Machine), Nominatim OpenStreetMap.
* **Stockage Local :** `localStorage` pour la persistance des waypoints GPS et des préférences utilisateur.

---

## 📱 Installation & Utilisation sur Mobile

Étant une Progressive Web App (PWA) optimisée pour mobile, **AuraGlobe** peut être ouverte directement depuis le navigateur de votre smartphone et ajoutée à l'écran d'accueil pour un usage plein écran hors-ligne.

1. Rendez-vous sur le lien de l'application : [https://idealj24-max.github.io/AuraGlobe/](https://idealj24-max.github.io/AuraGlobe/)
2. Dans le menu de votre navigateur mobile (Chrome / Samsung Internet), sélectionnez **"Ajouter à l'écran d'accueil"** ou **"Installer l'application"**.
3. Autorisez l'accès à la géolocalisation GPS et à la boussole lorsque cela vous est demandé pour profiter pleinement des fonctionnalités de terrain.

---

## 📄 Licence

Ce projet est open-source et disponible sous licence libre. 

---

## 👤 Auteur

Développé avec passion et résilience sur mobile par **Idrissa Sall** (`@idealj24-max`).
