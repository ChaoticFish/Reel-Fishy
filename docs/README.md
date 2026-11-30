# Reel Fishy docs

- `Reel-Fishy-Cheat-Sheet-Adding-Videos-1.2.0.pdf`: two-page cheat sheet for editors.
- `Reel-Fishy-Training-Adding-Videos-1.2.0.pdf`: the full training guide (27 pages).
- `ROADMAP.md`: what shipped in each version, what was decided, and ideas for later.

- `cheatsheet/`: the cheat sheet's source (`sheet.html` and its images). Print it to PDF at Letter size (page size and zero margins are set in the file).
- `training/`: the training guide's build scripts and screenshots. `node build-manual.js` writes `raw.docx` and `toc.json` (needs the `docx` package from npm); render the .docx to PDF, run `pages.py` on the PDF to get `pages.json`, then run `build-manual.js pages.json` again and `finish.py raw.docx <output>.docx` to fill in the Contents page numbers. `pages.py` needs `pdfinfo` and `pdftotext` (poppler). The finished Word file isn't in the repo; the PDF above is the 1.2.0 result.
