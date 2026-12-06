# 🌍 AuraGlobeRadarScan-Ai

[![Live Demo](https://img.shields.io/badge/Démo_Live-GitHub_Pages-00f3ff?style=for-the-badge)](https://idealj24-max.github.io/AuraGlobeRadarScan-Ai/)
[![PWA](https://img.shields.io/badge/PWA-Offline_Ready-00ff88?style=for-the-badge)]()
[![AI](https://img.shields.io/badge/Gemini_AI-3.6_/_3.8_Flash-7000ff?style=for-the-badge)]()

**AuraGlobeRadarScan-Ai** est une Progressive Web App (PWA) géospatiale et décentralisée conçue pour la navigation 3D interactive, la navigation GPS 100 % hors-ligne par boussole, l'analyse tactique de l'environnement par intelligence artificielle et la communication Peer-to-Peer (P2P) sans serveur central.

---

## ✨ Fonctionnalités Principales

* **🌐 Globe 3D & Cartographie Satellite Haute Résolution :** Propulsion via **MapLibre GL JS** avec bascule fluide entre vue Globe 3D et projection plane, inclinaison dynamique et mode **Immersion Piéton 3D (1ère personne)** optimisé (sur-échantillonnage intelligent sans coupure de tuiles).
* **🧭 Navigation GPS 100 % Hors-Ligne & Boussole Tactique :** Système de guidage fonctionnel en zone isolée (désert, chantier) utilisant les capteurs magnétiques et la puce GPS pure du smartphone. Permet d'enregistrer des repères (Waypoints) en local (`localStorage`) et de suivre la distance et le cap exacts en direct avec une boussole animée.
* **📡 Radar Environnemental & Cartographie en Direct :** Détection et affichage dynamique sur la carte des terminaux actifs environnants (BLE, Wi-Fi, IoT, véhicules) dans un rayon de 500 m reliés par télémétrie, sécurisés par empreinte cryptographique **SHA-256** et analysés par **Google Gemini** (`gemini-3.6-flash` / `gemini-3.8-flash`) + mode autonome hors-ligne.
* **📷 Mode Réalité Augmentée (AR) :** Superposition de la carte et des données radar directement sur le flux caméra arrière du smartphone.
* **🔗 Réseau Maillé P2P Décentralisé :** Messagerie chiffrée directe entre appareils via **WebRTC / PeerJS**, avec partage rapide d'identifiant ou de lien de connexion directe (`?peer=ID`).
* **📱 Architecture PWA Légère & Hors-Ligne :** Installable sur Android et iOS via Service Worker (`sw.js`) et Manifest (`manifest.json`), développée avec une approche *Mobile-First* sans dépendance backend lourde.

---

## 🛠️ Stack Technique

* **Frontend :** HTML5, CSS3 (Glassmorphism UI, `100dvh` mobile-first), JavaScript Vanilla (ES6+)
* **Cartographie & Routage :** MapLibre GL JS v4.7.1, ArcGIS World Imagery, OSRM API, OpenStreetMap Nominatim
* **Navigation & Capteurs :** Haversine & Azimut math formulas, Web Geolocation API, DeviceOrientation Sensor API
* **Intelligence Artificielle :** Google Gemini API (`gemini-3.6-flash`, `gemini-3.8-flash`, `gemini-2.5-flash`)
* **Réseau P2P & Sécurité :** PeerJS v1.5.4 (WebRTC), Web Crypto API (`SHA-256`), LocalStorage (Waypoints)

---

## 🚀 Utilisation Rapide

1. **Ouvrir l'application :** Accédez directement à [https://idealj24-max.github.io/AuraGlobeRadarScan-Ai/](https://idealj24-max.github.io/AuraGlobeRadarScan-Ai/) depuis votre navigateur mobile ou desktop.
2. **Utiliser le GPS Hors-Ligne & la Boussole :** Appuyez sur l'icône **🧭** pour ouvrir le panneau de boussole tactique. Enregistrez votre position actuelle ou un point de visée sur la carte, puis laissez la flèche directionnelle vous guider pas à pas même sans connexion internet.
3. **Configurer l'IA (Optionnel) :** Appuyez sur l'icône **🔑** en haut à droite pour renseigner votre clé API Google Gemini (stockée uniquement en local dans votre navigateur). Sans clé, l'application bascule automatiquement en **Mode Autonome**.
4. **Explorer en 3D & Radar :** Touchez le bouton **🚶‍♂️** pour l'immersion piéton, ou **📡 Activer le Scan** pour cartographier les terminaux des environs avec analyse tactique par l'IA.
5. **Communiquer en P2P :** Ouvrez l'onglet **🔗 Mesh P2P**, partagez votre lien ou votre ID (`AURA-XXXXX`) à un proche et échangez directement sans serveur intermédiaire.

---

## 👤 Auteur

Développé par **Idrissa Sall** ([@idealj24-max](https://github.com/idealj24-max))
