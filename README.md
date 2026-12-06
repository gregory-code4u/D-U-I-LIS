# MNLT web synth

Open `index.html` (no build, no dependencies).

- `index.html` – SVG stage, info text, photo card, bottom bar
- `css/style.css` – dark/light themes (CSS variables), layout. `--dot` sets the selector dot colour (default = ink)
- `js/synth.js` – sound stub: `Synth.bind('s3', { start(ctx){}, stop(ctx){} })`
- `js/main.js` – spiral shapes, flip buttons, selector line + dot, zoom/scroll, theme
- `assets/` – moth images; put photos in `assets/photos/<building>-<n>.jpg` (0-based) to replace placeholders

Controls: press and hold a fragment (finger or mouse button) = the camera zooms to it, the line and dot go to it,
it shows the photo placeholder; `Synth.bind('sN', {start, stop})` fires on press / release.
While holding: swipe / drag vertically or scroll = flip through the fragment's photo cells (the line and dot follow the current cell, the card shows its photo); past the last cell = next building. Release = zoom back.
Tap/drag in empty space aims the line. Scroll / vertical drag = next building. Pinch / ctrl+wheel / double tap = zoom. Tap the moth = theme.
