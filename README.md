# 🌍 AuraGlobeRadarScan-Ai

[![Live Demo](https://img.shields.io/badge/Démo_Live-GitHub_Pages-00f3ff?style=for-the-badge)](https://idealj24-max.github.io/AuraGlobeRadarScan-Ai/)
[![PWA](https://img.shields.io/badge/PWA-Offline_Ready-00ff88?style=for-the-badge)]()
[![AI](https://img.shields.io/badge/Gemini_AI-3.6_/_3.8_Flash-7000ff?style=for-the-badge)]()

**AuraGlobeRadarScan-Ai** est une Progressive Web App (PWA) géospatiale et décentralisée conçue pour la navigation 3D interactive, l'analyse tactique de l'environnement par intelligence artificielle et la communication Peer-to-Peer (P2P) sans serveur central.

---

## ✨ Fonctionnalités Principales

* **🌐 Globe 3D & Cartographie Satellite Haute Résolution :** Propulsion via **MapLibre GL JS** avec bascule fluide entre vue Globe 3D et projection plane, inclinaison dynamique et mode **Immersion Piéton 3D (1ère personne)**.
* **🧭 Navigation GPS Multi-Modale :** Calcul d'itinéraires réels (**Voiture, Vélo, Piéton**) via OSRM et recherche mondiale d'adresses via Nominatim, avec géolocalisation GPS en temps réel.
* **📡 Radar Environnemental & Superintelligence Gemini :** Détection des signaux actifs de zone avec empreinte cryptographique **SHA-256** et analyse tactique générée par **Google Gemini (`gemini-3.6-flash` avec bascule automatique vers `gemini-3.8-flash`)** + mode autonome hors-ligne.
* **📷 Mode Réalité Augmentée (AR) :** Superposition de la carte et des données radar directement sur le flux caméra arrière du smartphone.
* **🔗 Réseau Maillé P2P Décentralisé :** Messagerie chiffrée directe entre appareils via **WebRTC / PeerJS**, avec partage rapide d'identifiant ou de lien de connexion directe (`?peer=ID`).
* **📱 Architecture PWA Légère & Hors-Ligne :** Installable sur Android et iOS via Service Worker (`sw.js`) et Manifest (`manifest.json`), développée avec une approche *Mobile-First* sans dépendance backend lourde.

---

## 🛠️ Stack Technique

* **Frontend :** HTML5, CSS3 (Glassmorphism UI, `100dvh` mobile-first), JavaScript Vanilla (ES6+)
* **Cartographie & Routage :** MapLibre GL JS v4.7.1, ArcGIS World Imagery, OSRM API, OpenStreetMap Nominatim
* **Intelligence Artificielle :** Google Gemini API (`gemini-3.6-flash`, `gemini-3.8-flash`, `gemini-2.5-flash`)
* **Réseau P2P & Sécurité :** PeerJS v1.5.4 (WebRTC), Web Crypto API (`SHA-256`)

---

## 🚀 Utilisation Rapide

1. **Ouvrir l'application :** Accédez directement à [https://idealj24-max.github.io/AuraGlobeRadarScan-Ai/](https://idealj24-max.github.io/AuraGlobeRadarScan-Ai/) depuis votre navigateur mobile ou desktop.
2. **Configurer l'IA (Optionnel) :** Appuyez sur l'icône **🔑** en haut à droite pour renseigner votre clé API Google Gemini (stockée uniquement en local dans votre navigateur). Sans clé, l'application bascule automatiquement en **Mode Autonome**.
3. **Naviguer :** Touchez n'importe quel point sur la carte ou utilisez la barre de recherche pour tracer un itinéraire GPS, ou activez le bouton **🚶‍♂️** pour explorer les rues en 3D.
4. **Communiquer en P2P :** Ouvrez l'onglet **🔗 Mesh P2P**, partagez votre lien ou votre ID (`AURA-XXXXX`) à un proche et échangez directement sans serveur intermédiaire.

---

## 👤 Auteur

Développé par **Idrissa Sall** ([@idealj24-max](https://github.com/idealj24-max))
