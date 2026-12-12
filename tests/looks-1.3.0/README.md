# Look tests (1.3.0)

Browser tests need Node with Playwright, a folder holding these files plus `kitty.mp4`, `poster.jpg`, `rf120.min.js` (from 1.2.0), `rf130.min.js` (this build), `insert.js` and `demo.html`, served with `python3 rangeserve.py <folder> 8790`. Paths inside the scripts point at `/home/claude/work`; change them to yours.

- `php look-php.php <path to src/Extension/ReelFishy.php>`: look names and tag attributes (18 checks).
- `node tlook.js`: old and unknown values draw like 1.2.0 (screenshots and the computed style of every element), Appropriate Chaos colours, contrast, dark mode, focus rings, progress bar, glow, reduced motion.
- `node tw2.js`: Appropriate Chaos never wraps the control row where Clean Chaos doesn't (380 to 760 px).
- `node tsmoke.js`: 1.2.0 features in both looks.
- `node tpopup.js`: the editor popup's Look field and old values.

## Popup in Joomla's admin template (atum.html, tatum.js)
`atum.html` opens the popup over Joomla's real admin CSS, in light (`?theme=light`) or dark (`?theme=dark`) mode. It needs `atum.css` next to it. That file isn't included: compile it from the joomla-cms source (`media_source/templates/administrator/atum/scss/template.scss`, with Bootstrap 5.3.8 and roboto-fontface 0.10.0 in `media/vendor`). `tatum.js` screenshots the dark-mode popup and prints text contrast against the popup background. `tcopy.js` checks the Copy button: copying, a refused clipboard, and an editor that refuses the tag.
