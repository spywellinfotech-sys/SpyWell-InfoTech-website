/* Industry Lite Apps (phase 1): "मेरे बिज़नेस ऐप्स" card on studio home.
   - Industries come from the user's visiting cards (content_json.fields.industry) and can be added/removed here.
   - Modules are linked to industries (lc_industry_modules); the user installs/uninstalls them (lc_user_modules).
   - Uninstalling only hides the module; no data is deleted. All rows are protected by RLS (auth.uid() = user_id). */
(function () {
  var c = null, uid = '', IND = [], MOD = [], IM = [], UI = [], UM = {};

  function el(t, cls, txt) { var e = document.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function btn(txt, fn, style) { var b = el('button', '', txt); b.type = 'button'; b.onclick = fn; b.style.cssText = style || ''; return b; }

  function start() {
    var t = setInterval(function () { if (!window.__sb) return; clearInterval(t); c = window.__sb; init(); }, 300);
  }

  function note(m) { var h = document.getElementById('c-modapps'); if (h) { h.hidden = false; h.textContent = m; } }

  async function init() {
    try {
      var u = await c.auth.getUser();
      uid = u && u.data && u.data.user && u.data.user.id;
      if (!uid) { note('लॉगिन नहीं मिला। पहले livecard.in/studio/ पर लॉगिन करें।'); return; }
      /* testing phase: visible to admins only */
      var ad = await c.rpc('studio_is_admin');
      if (!ad || ad.data !== true) { if (/\/studio\/apps\//.test(location.pathname)) note('यह फ़ीचर अभी Admin टेस्टिंग में है, जल्द सबके लिए आएगा।'); return; }
      var host = document.getElementById('c-modapps');
      if (!host) return;
      window.__lcModHost = host; /* My Saved Cards overlay shows this card */
      var ok = await load();
      if (ok) draw();
    } catch (e) { note('त्रुटि: ' + (e && e.message ? e.message : e)); }
  }

  async function load() {
    var q = await Promise.all([
      c.from('studio_industries').select('id,name_hi,sort').order('sort', { ascending: true }),
      c.from('lc_user_industries').select('industry_id').eq('user_id', uid),
      c.from('lc_industry_modules').select('industry_id,module_id'),
      c.from('lc_modules').select('id,name_hi,description_hi,icon,open_url,sort').eq('status', 'live').order('sort', { ascending: true }),
      c.from('lc_user_modules').select('module_id,enabled').eq('user_id', uid),
      c.from('studio_designs').select('content_json').eq('user_id', uid).eq('product_type', 'visiting').limit(50)
    ]);
    var err = q[0].error || q[1].error || q[2].error || q[3].error || q[4].error;
    if (err) { note('ऐप्स लोड नहीं हुए: ' + (err.message || err)); return false; }
    IND = (q[0].data || []);
    UI = (q[1].data || []).map(function (r) { return r.industry_id; });
    IM = (q[2].data || []);
    MOD = (q[3].data || []);
    UM = {};
    (q[4].data || []).forEach(function (r) { UM[r.module_id] = r.enabled; });

    // Industries already chosen on the user's visiting cards are added automatically (once).
    var fromCards = [];
    (q[5].data || []).forEach(function (d) {
      var f = d && d.content_json && d.content_json.fields && d.content_json.fields.industry;
      if (f && IND.some(function (i) { return i.id === f; }) && UI.indexOf(f) < 0 && fromCards.indexOf(f) < 0) fromCards.push(f);
    });
    if (fromCards.length) {
      await c.from('lc_user_industries').upsert(fromCards.map(function (id) { return { user_id: uid, industry_id: id }; }), { onConflict: 'user_id,industry_id' });
      UI = UI.concat(fromCards);
    }
    return true;
  }

  function nameOf(id) { var x = IND.filter(function (i) { return i.id === id; })[0]; return x ? x.name_hi : id; }

  function moduleIdsForUser() {
    var ids = [];
    IM.forEach(function (r) { if (UI.indexOf(r.industry_id) >= 0 && ids.indexOf(r.module_id) < 0) ids.push(r.module_id); });
    return ids;
  }

  function draw() {
    var host = document.getElementById('c-modapps');
    host.textContent = '';
    host.hidden = false;
    host.appendChild(el('b', '', '🧩 मेरे बिज़नेस ऐप्स'));
    host.appendChild(el('div', 'k', 'आपकी इंडस्ट्री के हिसाब से काम के ऐप्स'));

    // Industry chips
    var chips = el('div', '');
    chips.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:10px 0';
    UI.forEach(function (id) {
      var ch = el('span', '', nameOf(id) + ' ×');
      ch.style.cssText = 'background:#fff1f1;color:#7a0a10;border:1px solid #f3c2c2;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:700;cursor:pointer';
      ch.onclick = async function () { await c.from('lc_user_industries').delete().eq('user_id', uid).eq('industry_id', id); UI = UI.filter(function (x) { return x !== id; }); draw(); };
      chips.appendChild(ch);
    });
    host.appendChild(chips);

    var sel = el('select');
    sel.style.cssText = 'width:100%;padding:9px;border-radius:10px;border:1px solid #ddd;font-size:14px;margin-bottom:10px';
    sel.appendChild(new Option('+ इंडस्ट्री जोड़ें', ''));
    IND.forEach(function (i) { if (UI.indexOf(i.id) < 0) sel.appendChild(new Option(i.name_hi, i.id)); });
    sel.onchange = async function () {
      var id = sel.value; if (!id) return;
      await c.from('lc_user_industries').upsert({ user_id: uid, industry_id: id }, { onConflict: 'user_id,industry_id' });
      UI.push(id); await load(); draw();
    };
    host.appendChild(sel);

    if (!UI.length) { host.appendChild(el('div', 'k', 'ऊपर से अपनी इंडस्ट्री चुनें, उसके ऐप्स यहाँ दिखेंगे।')); return; }

    var ids = moduleIdsForUser();
    var shown = [];
    UI.forEach(function (ind) {
      var mods = MOD.filter(function (m) { return IM.some(function (r) { return r.industry_id === ind && r.module_id === m.id; }); });
      if (!mods.length) return;
      var g = el('div', ''); g.style.cssText = 'margin-top:12px;border-top:1px solid #f1e6e4;padding-top:8px';
      g.appendChild(el('div', '', '🏷️ ' + nameOf(ind)));
      g.firstChild.style.cssText = 'font-weight:800;font-size:14px;color:#7a0a10';
      mods.forEach(function (m) { if (shown.indexOf(m.id) >= 0) return; shown.push(m.id); g.appendChild(row(m, UM[m.id] === true)); });
      host.appendChild(g);
    });
    if (!shown.length) host.appendChild(el('div', 'k', 'इन इंडस्ट्री के लिए अभी कोई ऐप नहीं है।'));
  }

  function row(m, installed) {
    var r = el('div', '');
    r.style.cssText = 'display:flex;align-items:center;flex-wrap:wrap;gap:10px;padding:12px;border:1px solid #e5e7eb;border-radius:14px;margin:8px 0;background:#fff;box-sizing:border-box;width:100%';
    var ic = el('div', '', m.icon || '🧩'); ic.style.cssText = 'font-size:24px;flex:0 0 auto;width:36px;height:36px;border-radius:10px;background:#fff1f2;display:flex;align-items:center;justify-content:center';
    var mid = el('div', ''); mid.style.cssText = 'flex:1 1 140px;min-width:120px;word-break:normal;overflow-wrap:break-word';
    var tt = el('b', '', m.name_hi); tt.style.cssText = 'display:block;font-size:15px;line-height:1.3;color:#111827';
    var ds = el('div', 'k', m.description_hi || ''); ds.style.cssText = 'font-size:12.5px;line-height:1.35;color:#64748b;margin-top:2px';
    mid.appendChild(tt);
    mid.appendChild(ds);
    r.appendChild(ic); r.appendChild(mid);
    var acts = el('div', ''); acts.style.cssText = 'display:flex;align-items:center;gap:6px;flex:0 0 auto;margin-left:auto';
    if (installed) {
      if (m.open_url) {
        var a = el('a', '', 'खोलें →'); a.href = m.open_url;
        a.style.cssText = 'flex:0 0 auto;width:auto;margin:0;background:#d4141c;color:#fff;border-radius:10px;padding:8px 12px;font-weight:800;font-size:13px;text-decoration:none;white-space:nowrap;display:inline-flex;align-items:center';
        acts.appendChild(a);
      }
      acts.appendChild(btn('हटाएँ', async function () {
        await c.from('lc_user_modules').update({ enabled: false }).eq('user_id', uid).eq('module_id', m.id);
        UM[m.id] = false; draw();
      }, 'flex:0 0 auto;width:auto;margin:0;min-height:0;background:#fff;color:#555;border:1px solid #d1d5db;border-radius:10px;padding:8px 12px;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center'));
    } else {
      acts.appendChild(btn('+ जोड़ें', async function () {
        await c.from('lc_user_modules').upsert({ user_id: uid, module_id: m.id, enabled: true }, { onConflict: 'user_id,module_id' });
        UM[m.id] = true; draw();
      }, 'flex:0 0 auto;width:auto;margin:0;min-height:0;background:#16a34a;color:#fff;border:0;border-radius:10px;padding:8px 14px;font-weight:800;font-size:13px;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center'));
    }
    r.appendChild(acts);
    return r;
  }

  start();
})();
