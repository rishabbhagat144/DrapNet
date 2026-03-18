# DrapeNet MVP - Real-Time Camera Try-On with Inventory Switching

## 1. MVP Goal

Build a usable MVP where a user opens the camera, selects garments from available inventory, and sees near real-time virtual cloth switching on their body.

## 2. Product Target

### Primary Experience
1. User opens web app on mobile/desktop.
2. User grants camera permission.
3. User browses available in-stock items.
4. User taps any item.
5. Virtual garment overlay updates immediately on live video feed.

### Core Promise
- "What you see is what is currently available to buy."
- Fast visual switching between garments without page reload.

## 3. MVP Scope

### In Scope
- Live camera stream in browser
- Body landmark tracking (upper body first)
- Inventory API with only available SKUs
- Garment selector UI (category + item cards)
- Real-time overlay switching for selected garment
- Basic session telemetry (latency, selection events)

### Out of Scope (for MVP)
- Full 3D body mesh reconstruction
- Personalized body measurements
- Physics-based cloth simulation
- Advanced stylist agent and RAG
- Multi-person frame support
- Checkout flow

## 4. User Stories

1. As a shopper, I can open my camera and preview clothes quickly.
2. As a shopper, I can switch between available garments instantly.
3. As a product team, I can ensure only in-stock items are shown.
4. As an engineer, I can measure render latency and drop frames.

## 5. Success Metrics

- Time to first camera frame: <= 2.5s
- Garment switch visual update: <= 300ms (target), <= 500ms (max)
- Tracking stability: >= 24 FPS on mid-tier mobile
- Session completion (opened camera + switched >= 3 items): >= 40%

## 6. MVP Architecture

```mermaid
flowchart LR
  U[User] --> FE[Next.js Frontend]
  FE --> CAM[Web Camera Module]
  FE --> TRACK[Pose Tracking: MediaPipe]
  FE --> RENDER[2D Overlay Renderer]
  FE --> INVAPI[Inventory API]

  INVAPI --> INVDB[(Inventory DB)]
  INVAPI --> FE

  FE --> ASSET[Garment Asset CDN]
  ASSET --> RENDER
  TRACK --> RENDER
  CAM --> RENDER

  RENDER --> PREVIEW[Live Try-On Preview]
  FE --> LOG[Telemetry Events]
```

## 7. End-to-End Flow

```mermaid
sequenceDiagram
  participant User
  participant FE as Frontend
  participant INV as Inventory API
  participant CDN as Asset CDN
  participant CV as Pose Tracker + Renderer

  User->>FE: Open try-on page
  FE->>User: Request camera permission
  User-->>FE: Allow
  FE->>INV: GET /inventory?inStock=true
  INV-->>FE: Available items list
  User->>FE: Select garment
  FE->>CDN: Fetch garment overlay asset
  CDN-->>FE: Asset URL/content
  FE->>CV: Apply garment on tracked body landmarks
  CV-->>User: Live updated preview
  User->>FE: Select another garment
  FE->>CV: Swap garment asset in render pipeline
  CV-->>User: New overlay in near real-time
```

## 8. Technical Slice (Minimal Build)

### Frontend
- Next.js 14 page for `/tryon/live`
- Camera stream via `getUserMedia`
- MediaPipe Pose for key landmarks
- Canvas/WebGL 2D compositing for cloth overlay
- Item rail UI (thumbnail, name, size tag, stock badge)

### Backend
- `GET /inventory?inStock=true&category=...`
- Optional `GET /garment/:id/overlay` metadata endpoint
- Cache headers for garment assets

### Data Contract (Example)

```json
{
  "id": "SKU_10293",
  "name": "Linen Summer Shirt",
  "category": "tops",
  "sizeRange": ["S", "M", "L"],
  "inStock": true,
  "overlayAssetUrl": "https://cdn.example.com/garments/SKU_10293.png",
  "anchorProfile": "upper_torso_v1"
}
```

## 9. Delivery Plan (2-3 Weeks)

1. Week 1
- Camera module + permission handling
- Inventory endpoint integration
- Basic UI for SKU selection

2. Week 2
- Landmark tracking + overlay renderer
- Real-time garment switching optimization
- Asset caching and preload for top N items

3. Week 3
- Telemetry instrumentation
- Device testing (desktop + Android + iOS Safari)
- Bug fixes and demo hardening

## 10. Key Risks and Mitigations

- Pose jitter on low-end devices
  - Mitigation: smoothing filter + FPS adaptive quality
- Slow garment switching due to network
  - Mitigation: preload visible inventory assets
- Misalignment across body types
  - Mitigation: anchor profiles per garment category
- Camera permission drop-offs
  - Mitigation: clear pre-permission UX copy

## 11. MVP Demo Definition

MVP is complete when:
1. User can open camera in browser.
2. User sees only currently available inventory.
3. User can switch at least 10 garments in one session.
4. Overlay updates in near real-time without app reload.
5. Basic metrics dashboard shows latency and session stats.
