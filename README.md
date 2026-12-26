<div align="center">

<h1><em><strong>RESQVANTA 2.0</strong></em></h1>

<p><strong>From Human Panic to Informed Action — in under 2 seconds.</strong></p>

<p>
  <a href="https://resqvanta-ai.vercel.app"><strong>🌐 Live Website</strong></a> ·
  <a href="https://resqvanta-ai.vercel.app/globe-poc"><strong>🛰️ Free 3D Satellite POC</strong></a> ·
  <a href="https://github.com/harshitraj0073-star/RESQVANTA-2.0"><strong>📦 Source Code</strong></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Next.js-16.4.2-04070d?style=flat-square&logo=next.js&logoColor=22d3ee" alt="Next.js" />
  <img src="https://img.shields.io/badge/Three.js-WebGL-04070d?style=flat-square&logo=three.js&logoColor=22d3ee" alt="Three.js" />
  <img src="https://img.shields.io/badge/MapLibre_GL-Hybrid_Satellite-04070d?style=flat-square&color=0891b2" alt="MapLibre GL" />
  <img src="https://img.shields.io/badge/Gemini-3.5_Flash-04070d?style=flat-square&logo=google&logoColor=10b981" alt="Gemini 3.5 Flash" />
  <img src="https://img.shields.io/badge/i18n-EN_%7C_%E0%A4%B9%E0%A4%BF%E0%A4%82_%7C_%E0%A4%AE_%7C_%E0%AA%97%E0%AB%81-04070d?style=flat-square&color=10b981" alt="Languages" />
  <img src="https://img.shields.io/badge/Tests-15%2F15_PASS-10b981?style=flat-square" alt="Tests" />
</p>

</div>

---

## ✨ What’s New in 2.0

**RESQVANTA 2.0** pairs a **cinematic 3D scroll experience** with a **100% live Google Gemini emergency triage engine** inside a single dark-obsidian (`#04070d`) web app — zero external redirects, zero map API keys required.

| Chapter | Experience |
| :--- | :--- |
| **`01 · REAL-TIME`** | Sunlit Three.js Earth with NASA Blue Marble relief, night city lights, drifting clouds & smooth `BackSide` Fresnel halo |
| **`02 · SIGNAL IGNITION`** | Full-globe pullback with animated great-circle signal arcs converging toward India |
| **`03 · EPISTEMIC VERIFICATION`** | Relief dive over the Indian subcontinent with live GPS-locked pulse beacon |
| **`04 · LIVE DISPATCH CONSOLE`** | Frosted dark glass console with real `InputConsole` (Voice · Photo · GPS), `ActionCard`, and `IncidentRadar` |
| **`05 · HYBRID SATELLITE FINALE`** | Seamless handoff into interactive **MapLibre GL JS** Esri Satellite + Roads + Labels with **Nominatim place search**, **`Dive Pune`**, **`Labels` toggle**, **`112`**, and **`Radar` drawer** |

---

## 🧭 Architecture Flow

```mermaid
flowchart LR
    A["Ch 01–04<br/>Three.js 3D Globe<br/>(Lenis Scroll)"] --> B["Ch 04 Console<br/>Voice · Photo · GPS<br/>EN / हिं / म / ગુ"]
    B --> C["POST /api/analyze<br/>Gemini 3.5 Flash<br/>(8s failover → Lite)"]
    C --> D["Live ActionCard<br/>3 Steps · Warnings<br/>112 Dispatch Packet"]
    D --> E["Ch 05 Finale<br/>MapLibre Hybrid Satellite<br/>(Zero API Key)"]
```

---

## 🛠️ Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript 5, Tailwind CSS v4
- **3D & Geospatial:** Three.js + React Three Fiber (Ch `01–04`), MapLibre GL JS + Esri World Imagery / Roads / Labels (Ch `05` Finale & `/globe-poc`), OpenStreetMap Nominatim search
- **AI & Safety:** `@google/genai` (`gemini-3.5-flash` with 8s timeout failover to `gemini-3.5-flash-lite`), Zod schema validation, 20s client abort safety
- **Motion & i18n:** Lenis smooth scroll (`lerp: 0.075`), full whole-page localization (`en-IN`, `hi-IN`, `mr-IN`, `gu-IN`)

---

## 🚀 Run Locally

```bash
git clone https://github.com/harshitraj0073-star/RESQVANTA-2.0.git
cd RESQVANTA-2.0
npm install
cp .env.example .env.local   # add your GEMINI_API_KEY
npm run dev
```

Open **http://localhost:3000** (or **http://localhost:3000/globe-poc** for the standalone zero-API-key 3D satellite globe).

### Verify Tests & Build
```bash
npm test
npm run build
```

---

<div align="center">
  <p>Built for <strong>PromptWars 2026 × ALTA School of Technology</strong> · Always call <strong>112</strong> directly in a real life-threatening emergency.</p>
</div>
