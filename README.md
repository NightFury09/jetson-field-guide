# Jetson Field Guide

An interactive NVIDIA Jetson guide for RP Tech India's Sales and FAE teams.

It has two modes:

- **Training**
  - An edge-versus-cloud inspection simulation.
  - The module portfolio and a breakdown of the three parts of every Jetson product.
  - Developer kits and a use-case recommendation flow with a fit matrix.
  - A side-by-side module comparison.
  - Videos, FAE escalation triggers and FAQs.
- **Sales mode**
  - A customer-facing showcase and a needs finder.
  - An opportunity capture sheet that exports a formatted A4 PDF.

## Run it

It is a static site, so no build step is needed.

- **Locally:** open `index.html` in a browser, or serve the folder with any static server, for example `python3 -m http.server 8000`.
- **Hosted:** copy the folder to any static host, such as an intranet web server, GitHub Pages or a SharePoint site that serves HTML.

Viewers need internet access. Fonts load from Google Fonts, and the PDF library (jsPDF 2.5.1 with jspdf-autotable 3.8.2) loads from cdnjs.

## Files

| Path | Contents |
|---|---|
| `index.html` | Page structure and styles |
| `app.js` | Behaviour: simulation, flows, comparison, capture sheet, PDF export |
| `data.js` | Content: modules, kits, use cases, comparison pairs, videos, escalation triggers, FAQ |
| `img/` | Product photography and video thumbnails |

## Editing content

Specs, use cases and FAQs live in `data.js`, and the page renders from it. For example, to add a module, add an entry to `modules` and a rating for it in each use case's `ratings` list. The ratings are in module order.

## Notes

- **Capture sheets** are saved only in the viewer's own browser (localStorage). Nothing is sent to a server; share the exported PDF.
- **Specifications** come from NVIDIA product pages and the JetPack 7.2 release notes. Confirm them against the current NVIDIA datasheet before quoting.
- **Image rights:** product photos and video thumbnails belong to NVIDIA. Check NVIDIA's partner image-use terms before hosting this on a public website.
