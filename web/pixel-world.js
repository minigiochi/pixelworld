// Resa pixel art del mondo aperto e delle stanze 3D: il rendering Three.js originale va su un buffer a bassa risoluzione,
// ingrandito senza smussature e con la palette ridotta (filtro SVG). Per tornare al look originale: ?gfx=3d o localStorage.dba_gfx='3d'.
(function () {
  let off = false; try { off = /[?&]gfx=3d/.test(location.search) || localStorage.getItem('dba_gfx') === '3d'; } catch (e) {}
  if (off) return;
  const ps = () => { let s = 0; try { s = parseFloat(localStorage.getItem('dba_px_size')); } catch (e) {} if (s >= 2 && s <= 8) return s; return Math.max(3, Math.min(5, Math.round(Math.min(screen.width, screen.height) / 130))); };
  // mondo 2D a tile (pixelworld.js): il canvas 3D resta ma minuscolo e nascosto. Disattivabile con localStorage.dba_px2d='0' (resta il 3D pixelato)
  let p2d = true; try { p2d = localStorage.getItem('dba_px2d') !== '0'; } catch (e) {}
  window.__dbaPx2D = p2d; window.__dbaPxFixCam = p2d;
  window.__dbaPxPR = function (max) { return max === 2 && p2d ? 0.05 : 1 / ps(); };
  // la risoluzione adattiva dell'originale non deve scendere sotto un minimo ragionevole
  try { Object.defineProperty(window, '__dbaMinPR', { get: () => 0.2, set: () => {}, configurable: true }); } catch (e) {}
  let post = false; try { post = localStorage.getItem('dba_px_post') === '1'; } catch (e) {}  // palette ridotta: opzionale (dba_px_post=1), rende il terreno rumoroso
  window.__dbaPxCss = ';--dbapx:1;image-rendering:pixelated;image-rendering:crisp-edges;image-rendering:pixelated' + (post ? ';filter:url(#dbaPxF) contrast(1.06) saturate(1.2)' : '');
  const mk = () => {
    if (document.getElementById('dbaPxSvg')) return; const L = [0, .14, .29, .43, .57, .71, .86, 1].join(' ');
    const d = document.createElement('div'); d.id = 'dbaPxSvg'; d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    d.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0"><filter id="dbaPxF" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="discrete" tableValues="' + L + '"/><feFuncG type="discrete" tableValues="' + L + '"/><feFuncB type="discrete" tableValues="' + L + '"/></feComponentTransfer></filter></svg>';
    document.body.appendChild(d);
  };
  if (document.body) mk(); else document.addEventListener('DOMContentLoaded', mk);
})();
