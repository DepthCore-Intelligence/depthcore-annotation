# DepthCore Annotation

Public visualization showcase, technical reports, and reference verification tools for DepthCore egocentric 3D annotation standards.

## Live Pages

- **Home**: https://depthcore-intelligence.github.io/depthcore-annotation/
- **WaterLane Egocentric Hand Continuity QA Showcase**: https://depthcore-intelligence.github.io/depthcore-annotation/waterlane/

## Repository Structure

```text
depthcore-annotation/
├── index.html                           # DepthCore Annotation landing page
├── shared/
│   ├── brand/depthcore-logo.svg         # Official DepthCore vector brand mark
│   └── styles/base.css                  # Shared DepthCore editorial design system (zero external font blocking)
└── waterlane/
    ├── index.html                       # Vertical two-band PDF showcase (2-page Summary + 10-page Full), 1080p MANO theater & full-res diagnostics
    ├── style.css
    ├── app.js
    ├── data/telemetry.json              # Per-frame synchronized 2D/3D/head-rotation telemetry
    ├── media/
    │   ├── summary_pages/               # Instant-flip 2-page WebP deck of the executive summary PDF
    │   ├── handbook_pages/              # Instant-flip 10-page WebP deck of the full technical handbook PDF
    │   ├── videos/                      # Native 1920x1200 (1080p + 120px HUD) H.264 MP4s & WebP posters
    │   ├── visuals/                     # Full original-res 2436x1040 annotated 778-vertex MANO WebP strips
    │   └── figures/                     # Full original-res 3150px 300-DPI physics & corpus WebP charts
    └── assets/
        ├── DepthCore_EgoHand_Continuity_Summary.pdf
        ├── summary-cover-preview.webp
        ├── DepthCore_EgoHand_Continuity_QA_Handbook.pdf
        ├── handbook-cover-preview.webp
        └── depthcore_hand_continuity_qa.py
```

---

© DepthCore · 北京深度核芯科技有限公司
