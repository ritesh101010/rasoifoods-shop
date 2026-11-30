/* Rasoi zoeken: live resultaten (producten, recepten, categorieën) in een venster.
   Werkt op elke pagina met shop.js en products.js. Openen: knop [data-search-open] of de toets "/".
   In Shopify wordt dit de Predictive Search API; de synoniemen gaan naar Search & Discovery. */
(function () {
  const Shop = window.RasoiShop, P = window.RasoiProducts;
  if (!Shop || !P) return;

  // Synoniemen: elke groep vindt elkaar terug
  const SYN = [
    ['rijst', 'rice', 'basmati', 'chawal'], ['kurkuma', 'turmeric', 'haldi', 'geelwortel'], ['komijn', 'komijnzaad', 'cumin', 'jeera', 'zeera'],
    ['kardemom', 'cardamom', 'elaichi', 'elaichie'], ['saffraan', 'saffron', 'kesar'], ['ghee', 'boter', 'butter', 'geklaarde'],
    ['dal', 'daal', 'linzen', 'lentils', 'toor', 'arhar', 'peulvruchten'], ['atta', 'meel', 'flour', 'bloem', 'chapati', 'roti', 'tarwe'],
    ['masala', 'kruiden', 'specerijen', 'spices', 'kruidenmix'], ['pistache', 'pistachio', 'amandel', 'almond', 'noten', 'nuts'],
    ['biryani', 'briyani', 'biriyani'], ['kheer', 'rijstpudding', 'dessert', 'toetje']
  ];
  const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/<[^>]+>/g, ' ').replace(/[^a-z0-9 ]/g, ' ');
  const expand = term => { const out = new Set([term]); SYN.forEach(g => { if (g.some(w => w.startsWith(term) || term.startsWith(w))) g.forEach(w => out.add(w)); }); return [...out]; };

  // Zoekindex per product: naam (NL en EN), categorie, beschrijving, ingrediënten
  const docs = Object.keys(Shop.CATALOG).filter(id => P.D[id]).map(id => {
    const c = Shop.CATALOG[id], d = P.D[id], cat = P.CATS[d.cat];
    return { id, name: norm(`${c.name} ${c.en || ''}`), rest: norm(`${cat.nl} ${cat.en} ${d.nl.lead} ${d.en.lead} ${d.nl.ing} ${d.en.ing}`) };
  });
  function score(doc, q) {
    const terms = norm(q).split(/\s+/).filter(Boolean); if (!terms.length) return 0;
    let total = 0;
    for (const t of terms) {
      const alts = expand(t); let best = 0;
      for (const a of alts) {
        if (doc.name.split(' ').some(w => w.startsWith(a))) best = Math.max(best, a === t ? 10 : 8);
        else if (doc.name.includes(a)) best = Math.max(best, 6);
        else if (doc.rest.split(' ').some(w => w.startsWith(a))) best = Math.max(best, a === t ? 4 : 3);
      }
      if (!best) return 0; total += best;
    }
    return total;
  }
  const searchProducts = q => docs.map(d => [d.id, score(d, q)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const searchRecipes = (q, lang) => { const nq = norm(q); if (nq.length < 2) return [];
    const nameIds = new Set(docs.filter(d => score({ name: d.name, rest: '' }, q) > 0).map(d => d.id));
    const titleHit = r => expand(nq).some(a => norm(r.nl.t + ' ' + r.en.t).includes(a));
    return P.RECIPES.filter(r => titleHit(r) || r.pids.some(p => nameIds.has(p))); };
  const searchCats = (q, lang) => { const nq = norm(q); if (nq.length < 2) return []; return Object.keys(P.CATS).filter(k => expand(nq).some(a => norm(P.CATS[k].nl + ' ' + P.CATS[k].en + ' ' + k).includes(a))); };

  const T = {
    nl: { open: 'Zoeken', ph: 'Zoek op product, recept of kruid', close: 'Sluit zoeken', products: 'Producten', recipes: 'Recepten', cats: 'Categorieën', all: q => `Bekijk alle resultaten voor "${q}"`,
      none: q => `Geen resultaten voor "${q}".`, tryT: 'Probeer bijvoorbeeld', popular: 'Populair', hint: 'Tip: druk op / om te zoeken', count: n => n === 1 ? '1 resultaat' : `${n} resultaten` },
    en: { open: 'Search', ph: 'Search for a product, recipe or spice', close: 'Close search', products: 'Products', recipes: 'Recipes', cats: 'Categories', all: q => `See all results for "${q}"`,
      none: q => `No results for "${q}".`, tryT: 'Try for example', popular: 'Popular', hint: 'Tip: press / to search', count: n => n === 1 ? '1 result' : `${n} results` }
  };
  const SUGGEST = { nl: ['basmati', 'dal', 'garam masala', 'haldi', 'biryani'], en: ['basmati', 'dal', 'garam masala', 'haldi', 'biryani'] };

  const css = `.srch-btn{display:inline-grid;place-items:center;width:38px;height:38px;border-radius:99px;border:1.5px solid #fff8;background:transparent;color:#fff;cursor:pointer;flex:none}
  .srch-btn:hover{background:#fff;color:#1E1B16}.srch-btn svg{width:18px;height:18px}
  .srch{border:0;padding:0;margin:72px auto auto;width:min(680px,calc(100% - 32px));max-height:calc(100vh - 110px);border-radius:16px;background:#FAF7F0;color:#1E1B16;box-shadow:0 20px 60px #0006}
  .srch::backdrop{background:#17130Ecc}
  .srch .sh{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid #E2DACB;background:#fff;position:sticky;top:0}
  .srch .sh svg{width:20px;height:20px;color:#5E574B;flex:none}
  .srch input{flex:1;font:500 18px Inter,sans-serif;border:0;outline:0;background:transparent;color:#1E1B16;min-width:0}
  .srch .sx{font:600 13px Inter;border:1px solid #E2DACB;border-radius:8px;background:#fff;padding:5px 9px;cursor:pointer;color:#1E1B16}
  .srch .sb{padding:12px 16px 18px;overflow:auto;max-height:calc(100vh - 190px)}
  .srch h3{font:600 12px Inter;letter-spacing:1.5px;text-transform:uppercase;color:#8A4B12;margin:12px 0 6px}
  .srch ul{list-style:none;display:flex;flex-direction:column;gap:2px}
  .srch a.sr{display:flex;align-items:center;gap:12px;padding:8px;border-radius:10px;text-decoration:none;color:#1E1B16}
  .srch a.sr:hover,.srch a.sr[aria-selected=true]{background:#F1EBDD}
  .srch a.sr img{width:48px;height:48px;border-radius:8px;object-fit:cover;background:#fff;flex:none}
  .srch a.sr .pk{object-fit:contain}
  .srch a.sr b{font:700 16px Fraunces,serif;display:block}.srch a.sr span{font-size:13px;color:#5E574B}
  .srch a.sr .pr{margin-left:auto;font-weight:600;font-size:14px;color:#1E1B16}
  .srch mark{background:#FDEBD3;color:inherit;border-radius:3px}
  .srch .chips{display:flex;gap:8px;flex-wrap:wrap}.srch .chips button{font:500 14px Inter;border:1.5px solid #E2DACB;border-radius:99px;padding:6px 12px;background:#fff;cursor:pointer;color:#1E1B16}
  .srch .allr{display:block;margin-top:12px;padding:12px;border-radius:10px;background:#1E1B16;color:#fff;text-align:center;font-weight:600;text-decoration:none}
  .srch .muted{color:#5E574B;font-size:14px}.srch .hint{font-size:12px;color:#5E574B;margin-top:14px}
  .srch .vh{position:absolute;left:-9999px}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
  const dlg = document.createElement('dialog'); dlg.className = 'srch'; dlg.setAttribute('aria-labelledby', 'srch-lbl');
  document.body.appendChild(dlg);
  let lang = 'nl', sel = -1;
  const t = k => T[lang][k], L = u => lang === 'en' ? (u.includes('?') ? u + '&lang=en' : u.replace(/(\.html)/, '$1?lang=en')) : u;
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hl = (text, q) => { let out = esc(text); norm(q).split(/\s+/).filter(w => w.length > 1).forEach(w => { out = out.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig'), '<mark>$1</mark>'); }); return out; };

  function shell() {
    lang = (document.documentElement.lang === 'en') ? 'en' : 'nl';
    dlg.innerHTML = `<div class="sh">${icon}<label id="srch-lbl" class="vh" for="srch-in">${t('open')}</label><input id="srch-in" type="search" autocomplete="off" placeholder="${t('ph')}" role="combobox" aria-expanded="true" aria-controls="srch-res" aria-autocomplete="list"><button class="sx" type="button" data-sclose aria-label="${t('close')}">Esc</button></div><div class="sb" id="srch-res" role="listbox" aria-label="${t('open')}"></div><p class="vh" role="status" id="srch-live"></p>`;
  }
  function results(q) {
    const box = document.getElementById('srch-res'), live = document.getElementById('srch-live'); sel = -1;
    if (!q.trim()) {
      box.innerHTML = `<h3>${t('popular')}</h3><div class="chips">${SUGGEST[lang].map(s => `<button type="button" data-sq="${s}">${s}</button>`).join('')}</div><p class="hint">${t('hint')}</p>`; live.textContent = ''; return;
    }
    const prods = searchProducts(q), recs = searchRecipes(q, lang), cats = searchCats(q, lang);
    const n = prods.length + recs.length + cats.length; live.textContent = t('count')(n);
    if (!n) { box.innerHTML = `<p class="muted">${t('none')(esc(q))} ${t('tryT')}:</p><div class="chips" style="margin-top:10px">${SUGGEST[lang].map(s => `<button type="button" data-sq="${s}">${s}</button>`).join('')}</div>`; return; }
    const P2 = prods.slice(0, 6).map(id => { const c = Shop.CATALOG[id]; return `<li><a class="sr" role="option" href="${L(`product.html?p=${id}`)}"><img class="pk" src="${c.img}" alt=""><span><b>${hl(Shop.nameOf(c, lang), q)}</b><span>${Shop.sizeOf(c, lang)} · ${P.CATS[P.D[id].cat][lang]}</span></span><span class="pr">${Shop.money(c.price, lang)}</span></a></li>`; }).join('');
    const R2 = recs.map(r => `<li><a class="sr" role="option" href="${lang === 'en' ? 'mockup.html?lang=en' : 'mockup.html'}#recept-${r.id}"><img src="${r.img}" alt=""><span><b>${hl(r[lang].t, q)}</b><span>${r[lang].m}</span></span></a></li>`).join('');
    const C2 = cats.map(k => `<li><a class="sr" role="option" href="${L(`categorie.html?c=${k}`)}"><img src="${P.CATS[k].img}" alt=""><span><b>${hl(P.CATS[k][lang], q)}</b></span></a></li>`).join('');
    box.innerHTML = (P2 ? `<h3>${t('products')}</h3><ul>${P2}</ul>` : '') + (R2 ? `<h3>${t('recipes')}</h3><ul>${R2}</ul>` : '') + (C2 ? `<h3>${t('cats')}</h3><ul>${C2}</ul>` : '') +
      (prods.length ? `<a class="allr" href="${L(`categorie.html?q=${encodeURIComponent(q.trim())}`)}">${t('all')(esc(q.trim()))}</a>` : '');
  }
  function open(prefill) {
    shell(); dlg.showModal(); const inp = document.getElementById('srch-in');
    if (prefill) inp.value = prefill; results(inp.value); inp.focus();
    inp.addEventListener('input', () => results(inp.value));
    inp.addEventListener('keydown', e => {
      const opts = [...dlg.querySelectorAll('a.sr, a.allr')];
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!opts.length) return; sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length;
        opts.forEach((o, i) => o.setAttribute('aria-selected', i === sel)); opts[sel].scrollIntoView({ block: 'nearest' }); inp.setAttribute('aria-activedescendant', ''); }
      if (e.key === 'Enter') { e.preventDefault(); if (sel >= 0 && opts[sel]) location.href = opts[sel].href; else if (inp.value.trim()) location.href = L(`categorie.html?q=${encodeURIComponent(inp.value.trim())}`); }
    });
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-search-open]')) { e.preventDefault(); open(); return; }
    if (e.target.closest('[data-sclose]') || e.target === dlg) { dlg.close(); return; }
    const sq = e.target.closest('[data-sq]'); if (sq) { const inp = document.getElementById('srch-in'); inp.value = sq.dataset.sq; results(inp.value); inp.focus(); }
    const a = e.target.closest('.srch a.sr'); if (a && a.getAttribute('href').includes('#recept-') && location.pathname.endsWith('mockup.html')) { dlg.close(); setTimeout(() => location.reload(), 0); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !dlg.open && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); open(); }
  });
  document.querySelectorAll('[data-search-open]').forEach(b => { if (!b.innerHTML.trim()) b.innerHTML = icon; });
  window.RasoiSearch = { searchProducts, open, label: () => T[document.documentElement.lang === 'en' ? 'en' : 'nl'].open };
})();
