/* LiveCard – simple edit form (no editor needed).
   LCQuickEdit.open(sb, designId, {photo:true, done:fn}) opens a full-screen form: photos, details in sections,
   social media in its own section, ⭐ on required fields, one Save button. Design/theme stay in the full editor. */
(function () {
  var R = function () { return window.StudioRender || {}; };
  var SECT = {
    visiting: [
      ['👤 ज़रूरी जानकारी', ['name', 'mobile', 'business', 'designation', 'whatsapp', 'email']],
      ['📍 पता', ['address', 'city', 'state', 'pin', 'maplink']],
      ['🏪 कारोबार के बारे में', ['dealsin', 'about', 'hours']],
      ['🌐 सोशल मीडिया और लिंक', ['facebook', 'instagram', 'youtube', 'linkedin', 'website', 'gbiz', 'ytvideo']]
    ],
    invitation: [
      ['💌 ज़रूरी जानकारी', ['bride', 'groom', 'date', 'time', 'venue']],
      ['📍 स्थल', ['address', 'maplink']],
      ['📞 संपर्क', ['c1_name', 'c1_phone', 'c2_name', 'c2_phone']],
      ['📝 संदेश', ['message', 'extra']]
    ]
  };
  var REQ = { visiting: { name: 1, mobile: 1 }, invitation: { bride: 1 } };
  var PH = { visiting: [['photo', 'प्रोफ़ाइल फ़ोटो', 108], ['logo', 'लोगो', 56]], invitation: [['couple', 'जोड़े की फ़ोटो', 150]] };
  function T(h) { try { return window.I18N && I18N.tr ? (I18N.tr(h, I18N.lang) || h) : h; } catch (e) { return h; } }
  function el(t, css, txt) { var e = document.createElement(t); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }
  function shrink(file, png) {
    return new Promise(function (res) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(u); var m = png ? 700 : 1000, s = Math.min(1, m / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
        var x = c.getContext('2d'); if (!png) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(function (b) { res(b || file); }, png ? 'image/png' : 'image/jpeg', 0.72);
      };
      img.onerror = function () { URL.revokeObjectURL(u); res(null); }; img.src = u;
    });
  }
  async function open(sb, id, o) {
    o = o || {};
    var q = await sb.from('studio_designs').select('id,user_id,product_type,title,status,slug,content_json,template_id').eq('id', id).single();
    if (q.error || !q.data) { alert(T('कार्ड खुल नहीं पाया। दोबारा कोशिश करें।')); return; }
    var D = q.data, type = D.product_type === 'invitation' ? 'invitation' : 'visiting';
    var C = JSON.parse(JSON.stringify(D.content_json || {})); C.fields = C.fields || {}; C.images = C.images || {};
    var FL = {}; ((R().FIELDS || {})[type] || []).forEach(function (f) { FL[f[0]] = f; });
    if (type === 'invitation') { try { var oc = (R().OCCASIONS || {})[(C.style && C.style.occasion) || 'wedding'] || {}; var L = oc.labels || {}; if (L.bride && FL.bride) FL.bride = ['bride', L.bride, 'text', 60]; if (L.groom && FL.groom) FL.groom = ['groom', L.groom, 'text', 60]; } catch (e) { } }
    var ov = el('div', 'position:fixed;inset:0;z-index:99990;background:#f6f3f2;overflow:auto;font-family:inherit');
    var top = el('div', 'position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;padding:12px 14px;background:linear-gradient(135deg,#d4141c,#8b1a2b);color:#fff');
    var bk = el('button', 'flex:none;width:40px;height:40px;margin:0;padding:0;min-height:0;border:0;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;font-size:22px', '←'); bk.type = 'button';
    var tt = el('div', 'flex:1;font-weight:800;font-size:18px', type === 'invitation' ? 'कार्ड की जानकारी बदलें' : 'कार्ड की जानकारी बदलें');
    top.appendChild(bk); top.appendChild(tt); ov.appendChild(top);
    var wrap = el('div', 'max-width:560px;margin:0 auto;padding:12px 12px 110px'); ov.appendChild(wrap);
    wrap.appendChild(el('div', 'font-size:13px;color:#6b5b5b;margin:2px 4px 10px', '⭐ वाले खाने ज़रूरी हैं, बाकी चाहें तो खाली छोड़ दें।'));
    var dirty = false, inputs = {};
    function card(title) { var c = el('div', 'background:#fff;border-radius:16px;padding:14px;margin-bottom:12px;box-shadow:0 1px 4px rgba(0,0,0,.06)'); c.appendChild(el('div', 'font-weight:800;font-size:16px;color:#7a0a10;margin-bottom:8px', title)); wrap.appendChild(c); return c; }
    /* photos */
    var pc = card('📷 फ़ोटो'), pmsg = el('div', 'font-size:13px;color:#b00020;margin-top:6px');
    var prow = el('div', 'display:flex;gap:14px;flex-wrap:wrap'); pc.appendChild(prow); pc.appendChild(pmsg);
    var firstPick = null;
    (PH[type] || []).forEach(function (d) {
      var k = d[0], box = el('div', 'display:flex;flex-direction:column;align-items:center;gap:6px;width:110px');
      var th = el('div', 'width:96px;height:96px;border-radius:' + (k === 'logo' ? '16px' : '50%') + ';background:#f1e8e7 center/cover no-repeat;border:2px dashed #e0b9bb;display:flex;align-items:center;justify-content:center;font-size:30px;color:#c9a3a5');
      function paint() { var im = C.images[k]; if (im && im.url) { th.style.backgroundImage = 'url("' + im.url + '")'; th.style.backgroundSize = k === 'logo' ? 'contain' : 'cover'; th.style.border = '2px solid #e0b9bb'; th.textContent = ''; } else { th.style.backgroundImage = ''; th.textContent = '＋'; } }
      paint();
      var fi = el('input'); fi.type = 'file'; fi.accept = 'image/jpeg,image/png,image/webp'; fi.style.display = 'none';
      var bt = el('button', 'margin:0;min-height:0;width:auto;padding:7px 10px;border:0;border-radius:10px;background:#d4141c;color:#fff;font-weight:800;font-size:13px', (C.images[k] && C.images[k].url) ? '📷 बदलें' : '📷 जोड़ें'); bt.type = 'button';
      bt.onclick = function () { fi.click(); }; th.onclick = function () { fi.click(); };
      fi.onchange = async function () {
        var f = fi.files[0]; if (!f) return; pmsg.textContent = '';
        if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { pmsg.textContent = 'सिर्फ JPG, PNG या WEBP फ़ोटो चलेगी।'; return; }
        if (f.size > 5 * 1024 * 1024) { pmsg.textContent = 'फ़ोटो 5 MB से छोटी होनी चाहिए।'; return; }
        bt.disabled = true; bt.textContent = '⏳'; var blob = await shrink(f, k === 'logo' && f.type === 'image/png');
        if (!blob) { pmsg.textContent = 'यह फ़ोटो खुल नहीं पाई। दूसरी फ़ोटो चुनें।'; bt.disabled = false; bt.textContent = '📷 जोड़ें'; return; }
        var path = D.user_id + '/' + D.id + '/' + k + '-' + Date.now() + (blob.type === 'image/png' ? '.png' : '.jpg');
        var up = await sb.storage.from('studio-assets').upload(path, blob, { contentType: blob.type, upsert: false, cacheControl: '31536000' });
        bt.disabled = false;
        if (up.error) { pmsg.textContent = 'फ़ोटो अपलोड नहीं हुई। दोबारा कोशिश करें।'; bt.textContent = '📷 जोड़ें'; return; }
        try { await sb.from('studio_assets').insert({ user_id: D.user_id, design_id: D.id, path: path, mime: blob.type, size_bytes: blob.size }); } catch (e) { }
        var old = C.images[k] || {}; C.images[k] = { url: (R().BUCKET || '') + path, size: old.size || d[2] || 0, pos: old.pos == null ? 50 : old.pos };
        dirty = true; paint(); bt.textContent = '📷 बदलें';
      };
      box.appendChild(th); box.appendChild(el('div', 'font-size:12.5px;font-weight:700;color:#444;text-align:center', d[1])); box.appendChild(bt); box.appendChild(fi); prow.appendChild(box);
      if (!firstPick) firstPick = fi;
    });
    /* sections */
    (SECT[type] || []).forEach(function (s) {
      var keys = s[1].filter(function (k) { return FL[k]; }); if (!keys.length) return;
      var c = card(s[0]);
      keys.forEach(function (k) {
        var f = FL[k], req = REQ[type][k], lab = el('label', 'display:block;font-size:13.5px;font-weight:700;color:#333;margin:10px 0 4px');
        if (req) lab.appendChild(el('span', 'color:#d4141c', '⭐ '));
        lab.appendChild(el('span', '', String(f[1]).replace(/\s*\((मिनी वेबसाइट|पोर्टफोलियो)\)\s*$/, '')));
        var inp = f[2] === 'area' ? el('textarea') : el('input');
        if (f[2] !== 'area') inp.type = f[2] === 'tel' ? 'tel' : f[2] === 'email' ? 'email' : f[2] === 'url' ? 'url' : f[2] === 'date' ? 'date' : f[2] === 'time' ? 'time' : 'text';
        else inp.rows = 3;
        if (f[3]) inp.maxLength = f[3];
        inp.value = C.fields[k] || '';
        inp.style.cssText = 'display:block;width:100%;box-sizing:border-box;margin:0;padding:11px 12px;border:1.5px solid ' + (req ? '#e8a3a6' : '#d9d4d4') + ';border-radius:12px;font:16px inherit;background:#fff';
        if (f[2] === 'url') inp.placeholder = 'https://';
        inp.oninput = function () { dirty = true; inp.style.borderColor = req ? '#e8a3a6' : '#d9d4d4'; };
        inputs[k] = inp; c.appendChild(lab); c.appendChild(inp);
      });
    });
    var more = el('a', 'display:block;text-align:center;margin:6px 0 0;font-weight:700;color:#7a0a10;font-size:14px', '🎨 डिज़ाइन, थीम और बाकी विकल्प →'); more.href = '/studio/editor/?id=' + D.id; wrap.appendChild(more);
    /* save bar */
    var bar = el('div', 'position:fixed;left:0;right:0;bottom:0;z-index:3;background:#fff;border-top:1px solid #eee;padding:10px 12px calc(10px + env(safe-area-inset-bottom))');
    var msg = el('div', 'max-width:560px;margin:0 auto 6px;font-size:13.5px;font-weight:700;color:#b00020;text-align:center');
    var sv = el('button', 'display:block;width:100%;max-width:560px;margin:0 auto;border:0;border-radius:14px;padding:15px;font-weight:800;font-size:17px;color:#fff;background:linear-gradient(135deg,#16a34a,#0f7a37)', '✅ सेव करें'); sv.type = 'button';
    bar.appendChild(msg); bar.appendChild(sv); ov.appendChild(bar);
    function close() { ov.remove(); document.documentElement.style.overflow = ''; }
    bk.onclick = function () { if (dirty && !confirm(T('बदलाव सेव नहीं हुए। फिर भी बंद करें?'))) return; close(); };
    sv.onclick = async function () {
      msg.textContent = ''; var bad = null;
      Object.keys(inputs).forEach(function (k) {
        var v = inputs[k].value.trim(), f = FL[k];
        if (f[2] === 'tel' && v) { v = v.replace(/\D/g, ''); if (v.length > 10 && /^91/.test(v)) v = v.slice(-10); if (k !== 'pin' && v.length !== 10 && !bad) bad = [k, 'मोबाइल नंबर 10 अंकों का होना चाहिए।']; }
        if (REQ[type][k] && !v && !bad) bad = [k, 'यह जानकारी ज़रूरी है।'];
        if (v) C.fields[k] = v; else delete C.fields[k];
      });
      if (bad) { msg.textContent = bad[1]; inputs[bad[0]].style.borderColor = '#d4141c'; inputs[bad[0]].scrollIntoView({ block: 'center', behavior: 'smooth' }); try { inputs[bad[0]].focus(); } catch (e) { } return; }
      if (type === 'visiting' && C.fields.mobile && !C.fields.whatsapp) C.fields.whatsapp = C.fields.mobile;
      sv.disabled = true; sv.textContent = '⏳ सेव हो रहा है…';
      var upd = { content_json: C }; try { if (R().title) upd.title = R().title(D.product_type, C); } catch (e) { }
      var r = await sb.from('studio_designs').update(upd).eq('id', D.id).select('id').single();
      sv.disabled = false; sv.textContent = '✅ सेव करें';
      if (r.error || !r.data) { msg.textContent = 'सेव नहीं हुआ। इंटरनेट जाँचकर दोबारा दबाएँ।'; return; }
      dirty = false; close(); if (o.done) try { o.done(D.id); } catch (e) { }
    };
    document.documentElement.style.overflow = 'hidden'; document.body.appendChild(ov);
    if (o.photo && firstPick) setTimeout(function () { try { firstPick.click(); } catch (e) { } }, 150);
  }
  window.LCQuickEdit = { open: open };
})();
