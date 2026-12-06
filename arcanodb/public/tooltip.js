const API_BASE = (localStorage.getItem('apiBase') || '').replace(/\/$/, '');
// Tooltip stile Wowhead: qualsiasi link <a data-wh="item:19019"> mostra la scheda al passaggio del mouse.
const Tip = (() => {
  const el = document.getElementById('tip'), cache = {};
  async function get(kind, id) {
    const k = kind + id;
    if (!cache[k]) cache[k] = fetch(`${API_BASE}/api/${kind}/${id}`).then(r => r.json());
    return cache[k];
  }
  function html(kind, d) {
    if (d.error) return `<span class="err">${d.error}</span>`;
    if (kind === 'item') {
      const p = d.preview_item || {};
      const lines = [];
      if (p.binding) lines.push(p.binding.name);
      if (p.item_subclass || p.inventory_type) lines.push(`${p.inventory_type?.name || ''} ${p.item_subclass?.name || ''}`);
      if (p.weapon) lines.push(`${p.weapon.damage?.display_string || ''} · ${p.weapon.dps?.display_string || ''}`);
      if (p.armor) lines.push(p.armor.display?.display_string);
      (p.stats || []).forEach(s => lines.push(`<span class="stat">${s.display?.display_string || s.type.name + ' ' + s.value}</span>`));
      (p.spells || []).forEach(s => lines.push(`<span class="stat">${s.description}</span>`));
      if (p.requirements?.level) lines.push(p.requirements.level.display_string);
      if (p.description) lines.push(`<span class="gold">"${p.description}"</span>`);
      return `<h4 class="q-${d.quality?.type}">${d.name}</h4><div class="mut">Livello oggetto ${d.level}</div>${lines.filter(Boolean).join('<br>')}`;
    }
    if (kind === 'spell') return `<h4 class="gold">${d.name}</h4>${d.description || ''}`;
    if (kind === 'quest') return `<h4 class="gold">${d.title}</h4><span class="mut">Livello ${d.level || '?'}</span>`;
    return `<h4>${d.name}</h4>`;
  }
  document.addEventListener('mouseover', async e => {
    const a = e.target.closest('[data-wh]');
    if (!a) return;
    const [kind, id] = a.dataset.wh.split(':');
    el.hidden = false; el.textContent = '…';
    el.innerHTML = html(kind, await get(kind, id));
  });
  document.addEventListener('mousemove', e => {
    if (el.hidden) return;
    el.style.left = Math.min(e.clientX + 16, innerWidth - el.offsetWidth - 8) + 'px';
    el.style.top = Math.min(e.clientY + 16, innerHeight - el.offsetHeight - 8) + 'px';
  });
  document.addEventListener('mouseout', e => { if (e.target.closest('[data-wh]')) el.hidden = true; });
  return { html };
})();
