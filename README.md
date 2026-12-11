# DepthCore Annotation

Public visualization showcase, diagnostic reports, and reference verification tools for DepthCore egocentric 3D annotation standards.

## Live Pages

- **Home**: https://depthcore-intelligence.github.io/depthcore-annotation/
- **WaterLane Egocentric Hand Continuity QA Showcase**: https://depthcore-intelligence.github.io/depthcore-annotation/waterlane/

## Repository Structure

```text
depthcore-annotation/
├── index.html                           # DepthCore Annotation landing page
├── shared/
│   ├── brand/depthcore-logo.svg         # Official DepthCore vector brand mark
│   └── styles/base.css                  # Shared DepthCore editorial design system
└── waterlane/
    ├── index.html                       # Interactive 1080p video theater, diagnostic gallery & download hub
    ├── style.css
    ├── app.js
    ├── data/telemetry.json              # Per-frame synchronized 2D/3D/head-rotation telemetry
    ├── media/
    │   ├── videos/                      # Native 1920x1080 778-vertex MANO showcase MP4s & posters
    │   ├── visuals/                     # Original-resolution 2x3 annotated MANO filmstrips
    │   └── figures/                     # Original 300-DPI physics & full-corpus statistical charts
    └── assets/
        ├── DepthCore_EgoHand_Continuity_QA_Handbook.pdf
        ├── handbook-cover-preview.png
        └── depthcore_hand_continuity_qa.py
```

---

© DepthCore · 北京深度核芯科技有限公司
