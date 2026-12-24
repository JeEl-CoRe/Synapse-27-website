# Synapse'27 — Interactive Festival Landing Experience

**Live Production URL:** https://synapse-27-chi.vercel.app

A high-craft, *Pirates of the Caribbean*-themed cinematic landing page for **Synapse'27** built with **React 19**, **TypeScript 5 (strict)**, **Vite 6**, and custom **WebGL2 GLSL ES 3.00** shaders.

---

## Experience Architecture

The landing flow is orchestrated as a deterministic 3-stage state machine (`intro` → `video` → `explore`) with strict GPU context lifecycle isolation so only one heavy graphics surface is resident at any time:

```text
[1. UpIsDownLoader (WebGL2)]
   0° → 180° underwater Black Pearl flip + animated hover waves
        │  click "Join the Crew" (starts 50% theme soundtrack, releases WebGL2 context)
        ▼
[2. IntroVideo (Adaptive Faststart MP4)]
   Crisp desktop HD / fast mobile H.264 stream with coral/starfish Synapse'27 emergence
        │  onEnded (explicitly unloads hardware video decoder)
        ▼
[3. ScrollExperience (WebGL2 + LRU Preloader)]
   288 Full HD frames scrubbed with 3-frame temporal crossfade + inertia
   → Choreographed story beats → Captain's Command Deck & Coming Soon modals
```

### Engineering Highlights

- **Mobile-Safe Sliding-Window LRU Bitmap Cache (`src/engine/framePreloader.ts`):**
  Decoding 288 `1920×1080` frames naively consumes ~2.4 GB of uncompressed GPU/RAM memory and triggers mobile OOM crashes. `FramePreloader` adapts via `getDeviceProfile()`:
  - **Mobile / constrained devices:** Decodes bitmaps at `960×540` via `createImageBitmap` resize options, enforces a 26-bitmap LRU ceiling (~50 MB peak memory) with explicit `ImageBitmap.close()` eviction, retains 16 sparse anchor keyframes for instant scrollbar jumps, and delegates long-term storage to immutable CDN HTTP caching.
  - **Desktop:** Caches compressed Blobs in memory (~130 MB) and maintains a 96-frame LRU cache of full `1920×1080` bitmaps around the active scroll head.
- **Custom WebGL2 Pipeline (`src/engine/`):**
  - Isolated GLSL ES 3.00 shaders (`upIsDownShaders.ts`, `scrollBlendShaders.ts`) sharing `webglUtils.ts` compilation, texture creation, DPR clamping, and explicit `WEBGL_lose_context` disposal.
  - Velocity-adaptive 3-frame temporal crossfade (`uTexA`, `uTexB`, `uTexTrail`) paired with frame-rate-independent exponential scroll inertia (`1 - Math.exp(-k * dt)`), plus automatic Canvas 2D fallback.
- **Accessibility & Resilience:**
  - Respects `prefers-reduced-motion` across both React animation hooks (`useReducedMotion`) and CSS.
  - Focus-managed `ComingSoonModal` with automatic focus entry, Escape dismissal, scroll locking, and focus restoration.
  - Top-level React `ErrorBoundary` with clean recovery UI and `:focus-visible` keyboard navigation styling.
  - Immutable `Cache-Control: public, max-age=31536000, immutable` edge caching for static media & frames via `vercel.json`.

---

## Project Structure

```text
├── index.html                        # Entry document with OpenGraph / Twitter metadata & SVG favicon
├── vercel.json                       # Vercel static build config + immutable CDN cache headers
├── eslint.config.js                  # ESLint 9 flat config (TypeScript + React Hooks)
├── public/
│   ├── frames/                       # 288 Full HD (1920×1080) scroll-sequence frames
│   └── media/
│       ├── intro-hd.mp4              # Crisp faststart H.264 intro stream (desktop)
│       ├── intro-mobile.mp4          # Fast low-latency H.264 intro stream (mobile)
│       ├── theme.mp3                 # Looping soundtrack (played at 50% volume)
│       └── up-is-down-ship.jpg       # 1:1 HD underwater Black Pearl master texture
└── src/
    ├── config/
    │   ├── content.ts                # Festival copy, story beats, highlights & portal metadata
    │   └── media.ts                  # Media paths, timing constants & frame URL resolver
    ├── engine/
    │   ├── shaders/
    │   │   ├── scrollBlendShaders.ts # 3-frame temporal crossfade GLSL ES 3.00 shaders
    │   │   └── upIsDownShaders.ts    # 180° flip, caustics & interactive wave GLSL shaders
    │   ├── framePreloader.ts         # Device-aware LRU ImageBitmap preloader
    │   ├── scrollFrameRenderer.ts    # WebGL2 + Canvas 2D fallback frame renderer
    │   └── webglUtils.ts             # Shared WebGL2 shader, texture & context disposal utilities
    ├── hooks/
    │   ├── useReducedMotion.ts       # Reactive prefers-reduced-motion hook
    │   ├── useScrollLock.ts          # Document scroll-lock lifecycle hook
    │   └── useThemeAudio.ts          # Volume-capped soundtrack controller
    ├── utils/
    │   ├── device.ts                 # Device capability & memory tier profiling
    │   └── math.ts                   # Pure interpolation & chapter-visibility math
    ├── components/
    │   ├── ComingSoonModal.tsx       # Focus-managed wax-sealed dialog
    │   ├── ErrorBoundary.tsx         # Graceful runtime recovery UI
    │   ├── EventHub.tsx              # Captain's Command Deck & 4 festival portals
    │   ├── IntroVideo.tsx            # Mobile/in-app-browser-safe 60fps video player
    │   ├── Navbar.tsx                # Floating navigation header
    │   ├── ScrollExperience.tsx      # WebGL2 scroll runway & HUD orchestrator
    │   ├── StoryBeats.tsx            # Scroll-choreographed chapter cards
    │   └── UpIsDownLoader.tsx        # 180° underwater ship loader & wave-hover CTA
    ├── styles/
    │   └── index.css                 # Responsive design tokens & component styles
    ├── App.tsx                       # Top-level stage state machine
    ├── main.tsx                      # React 19 entry point
    └── types.ts                      # Shared domain TypeScript interfaces
```

---

## Local Development & Quality Checks

```bash
# Install dependencies
npm install

# Start local dev server (http://127.0.0.1:5173)
npm run dev

# Run full verification suite (strict TypeScript + ESLint + production build)
npm run check

# Preview production bundle locally (http://127.0.0.1:4173)
npm run preview
```

## Deployment

Configured for zero-config production deployments on Vercel (`vercel.json`):

```bash
npx vercel --prod
```

## License

See [LICENSE](./LICENSE).
