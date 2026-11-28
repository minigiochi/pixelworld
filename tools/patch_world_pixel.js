// Applica a web/world.bundle.js e web/orig/script_13.js i ganci per la resa pixel art del mondo aperto (idempotente).
// Uso: node tools/patch_world_pixel.js
const fs = require('fs');
const PR = (m) => `(window.__dbaPxPR?window.__dbaPxPR(${m}):Math.min(devicePixelRatio,${m}))`;
function patch(file, reps) {
  let s = fs.readFileSync(file, 'utf8'), n = 0;
  if (s.includes('__dbaPxFixCam') || s.includes('dba_ow_px1')) { console.log(file, 'già patchato'); return; }
  for (const [a, b] of reps) { const parts = s.split(a); if (parts.length > 1) { n += parts.length - 1; s = parts.join(b); } }
  fs.writeFileSync(file, s); console.log(file, 'sostituzioni:', n);
}
patch('web/world.bundle.js', [
  ['rd.setPixelRatio(Math.min(devicePixelRatio,2))', 'rd.setPixelRatio(' + PR(2) + ')'],
  ['ba=Math.min(devicePixelRatio||1,2)', 'ba=' + PR(2)],
  ['rd.setPixelRatio(Math.min(devicePixelRatio,1.5))', 'rd.setPixelRatio(' + PR(1.5) + ')'],
  ['new $2({antialias:!0,powerPreference:"high-performance"})', 'new $2({antialias:!window.__dbaPxPR,powerPreference:"high-performance"})'],
  ['pr=Math.max(.12,Math.min(1.7,pr+camJoy.y*.9*dt));', 'pr=Math.max(.12,Math.min(1.7,pr+camJoy.y*.9*dt));if(window.__dbaPxFixCam)cy=P;'],
  ['get lead(){', 'get hs(){return hs},get party(){return cfg.party},get zm(){return zm},get lead(){'],
  ['c.style.cssText="display:block;width:100%;height:100%;touch-action:none"', 'c.style.cssText="display:block;width:100%;height:100%;touch-action:none"+(window.__dbaPxCss||"")'],
]);
if (!fs.readFileSync('web/orig/script_13.js', 'utf8').includes('dba_ow_px1')) patch('web/orig/script_13.js', [
  ['return localStorage.getItem("dba_ow_view")||"third"', 'if(window.__dbaPxPR&&!localStorage.getItem("dba_ow_px1")){localStorage.setItem("dba_ow_px1","1");localStorage.setItem("dba_ow_view","wide")}return localStorage.getItem("dba_ow_view")||"third"'],
]);
