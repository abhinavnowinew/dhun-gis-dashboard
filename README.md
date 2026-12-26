# Dhun × FreeDesign — Regenerative Landscape GIS & Sampling Dashboard

Offline planning tool for the **Dhun regenerative landscape pilot** (50-acre barren site <500 m from Dhon, earmarked for team accommodation and future institutions).

This site combines a **GIS sampling calculator** (see exactly where PLFA, soil, water, infiltration, vegetation and climate samples sit on a 50-acre plot) with a **regeneration dashboard** covering pilot scope & intent, the three pillars of the engagement, the DMRV framework, and next steps.

> Illustrative scope and fees, not a quotation. Nothing is sent or published — choices stay in this browser session.

## What it does

| Section | Purpose |
|---|---|
| **Regeneration Dashboard** | 50-acre site stats, pilot scope, three pillars, DMRV at a glance |
| **GIS Sampling Calculator** | Canvas-based GIS view showing where each sample is taken per test layer; PLFA cost calculator (assays round to even, min 4) |
| **Pilot Scope & Intent** | Site, goal, approach, conditions, key people (Sunil, Vinod), school programme |
| **Three Pillars** | Scientific documentation · Traditional knowledge + technology · Regenerative agriculture economics |
| **DMRV Framework** | Measure · Report · Verify (ERA engagement noted) |
| **Next Steps** | Written proposal to Dhon; workshop at Dhin on 29 Dec; boundary & baseline hold |

## PLFA calculation (default)

- 16 assays: 8 baseline + 8 matched repeats
- 16 × ₹18,940 = ₹3,03,040
- + ₹1,00,000 handling allowance
- **= ₹4,03,040 before tax**
- Assay count rounds to nearest even number (minimum 4)

## Deploy to GitHub Pages

1. Create a new repository on GitHub (e.g. `dhun-gis-dashboard`).
2. In this folder:

```bash
git init
git add .
git commit -m "Initial: Dhun GIS sampling dashboard"
git branch -M main
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```

3. In the GitHub repo: **Settings → Pages → Build and deployment → Branch: main → Save**.
4. The site will be live at `https://<your-username>.github.io/<repo-name>/`.

## File structure

```
dhun-gis-dashboard/
├── index.html
├── README.md
├── .gitignore
├── css/
│   └── style.css
└── js/
    └── app.js
```

## Notes

- Pure HTML/CSS/JS — no build step, no backend, no data leaves the browser.
- The GIS map is an illustrative schematic (not georeferenced). Replace the canvas with real KML/SHP/GeoJSON layers once Dhun's verified boundary is available.
- Costs are illustrative planning allowances, not vendor quotations.

## Attribution

Prepared by Abhinav Dey | FreeDesign · Offline prototype · 26 December 2026.
