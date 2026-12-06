# Drawers — Public Site

Live site: **https://spskelly.github.io/drawers-site/**

Provenance-first registry of what scientific papers report about East & Southeast Asian fossil humans, one fact at a time, each paired with its printed value, exact quote, page number, and automated verification label.

## What is in this repository

This repository hosts the generated static web site (`index.html`, `style.css`, `app.js`, and on-demand JSON files under `data/`) built from the allowlisted public export of `drawers` (export `2026-12-06`, commit `78e4a36d85ef`).

- **Papers:** 238 extracted papers (130,224 records; 23,270 sources screened)
- **Canonical sites:** 76 sites (including 61 ranked East & SE Asian sites)
- **Canonical specimens:** 78 specimens
- **Assigned taxa:** 26 taxa
- **Proteomics SAP calls:** 177 trusted calls (56 `this_paper`), 59 molecular sampling events

## Full SQLite Database Download

The full public SQLite database (`drawers_public.sqlite.gz` + `manifest.json`) is published on the [GitHub Releases page](https://github.com/spskelly/drawers-site/releases/latest) rather than committed into Git history.

## Privacy & Copyright Boundary

- Scientific papers, PDFs, page text, page images, and full abstracts are **never** redistributed here—only short verbatim quotes with page numbers and DOI links.
- Every record is exported exclusively through the public allowlist (`unclassified_trust = 0`).

## Licenses & Citation

- **Data:** `CC-BY-4.0` (see `LICENSE-DATA`)
- **Code:** `MIT` (see `LICENSE`)
- **Citation:** Skelly, S. (2026). Drawers: East Asian hominin fossil records, public export 2026-12-06 (commit 78e4a36d85ef).
