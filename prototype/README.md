# Golden material and appearance controls

From `Legend With Server`, run `node prototype/serve.js` and visit
`http://127.0.0.1:4186/`. This independent preview never calls the layout
manager. Its browser storage belongs to port 4186. `#pearl` and `#obsidian`
open temporary review views. Selecting an appearance removes the fragment;
System clears the saved appearance and follows the device again.

- `theme.js` must execute before styles. It resolves `labs.golden.theme.v1`
  (`pearl` or `obsidian`) and handles system and same-origin storage events.
- `study.js` coordinates the controls and the eclipse transition. Its graphics
  setting uses `labs.golden.quality.v1` and can inherit the existing homepage
  quality without modifying it.
- `render.js` owns one frame callback and one `LabsPerformance` policy. The
  server maps `/performance.js` to the original controller. `backends.js`
  initializes one backend at a time. Keep `satin.wgsl` and `satin.frag` visually
  aligned. The four WebP stills were rendered from the approved Phase 4 shader.
- The control bar and settings panel demonstrate navigation and card surfaces.
  The actual homepage, games, tools and layout registry are outside this study.

With the server running, run `node prototype/render-check.js`, then
`node prototype/theme-check.js`, then `node prototype/check.js` separately.
The last command refreshes `.checks/golden-phase6/` for `/views`. Tests use
fresh Chrome profiles. Only the forced WebGPU run uses software GPU flags.
Injected failures, synthetic frame timings and emulated viewports do not
establish device performance.
