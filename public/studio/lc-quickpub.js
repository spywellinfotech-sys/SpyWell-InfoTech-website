/* LiveCard – one-tap publish.
   LCQuickPub.publish(sb, id) picks a free link name by itself (mobile number first) and publishes the card.
   Returns {ok:true, slug, type} | {pay:true} (a paid step is needed: use the editor) | {err:'...'}.
   LCQuickPub.sheet({slug,type,id}) shows a simple "your card is live" screen with share buttons. */
(function () {
  function slugify(t) { return String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40); }
  function rnd(n) { var s = ''; while (s.length < n) s += Math.random().toString(36).slice(2); return s.slice(0, n); }
  async function publish(sb, id) {
    try {
      var q = await sb.from('studio_designs').select('id,product_type,status,slug,lc_code,content_json').eq('id', id).single();
      if (q.error || !q.data) return { err: 'load' };
      var d = q.data, f = (d.content_json && d.content_json.fields) || {};
      if (d.status === 'published' && d.slug) return { ok: true, slug: d.slug, code: d.lc_code, type: d.product_type, id: d.id };
      try { var pr = await sb.rpc('studio_prem_info', { p_id: id }); if (pr.data && pr.data.due > 0) return { pay: true }; } catch (e) { }
      try { var pi = await sb.rpc('studio_pub_info', { p_id: id }); if (pi.data && !pi.data.paid && pi.data.price > 0) return { pay: true }; } catch (e) { }
      var inv = d.product_type === 'invitation';
      var mob = String((inv ? (f.c1_phone || f.c2_phone) : (f.mobile || f.whatsapp)) || '').replace(/\D/g, '').slice(-10);
      var nm = slugify(inv ? [f.bride, f.groom].filter(Boolean).join('-') : (f.business || f.name));
      var c = [];
      if (d.slug) c.push(d.slug);
      if (!inv && mob.length === 10) c.push(mob);
      if (mob.length === 10 && nm) c.push((mob + '-' + nm).slice(0, 60).replace(/-+$/, ''));
      if (nm && nm.length >= 3) c.push(nm, (nm + '-' + rnd(3)).slice(0, 60));
      if (mob.length === 10) c.push(mob + '-' + rnd(3));
      c.push((inv ? 'invite-' : 'card-') + rnd(6));
      var SL = /^[a-z0-9]+(-[a-z0-9]+)*$/;
      for (var i = 0; i < c.length; i++) {
        var s = c[i]; if (!s || s.length < 3 || s.length > 60 || !SL.test(s)) continue;
        var fr = await sb.rpc('studio_slug_free', { p_slug: s, p_id: id }); if (fr.error || fr.data !== true) continue;
        var u = await sb.from('studio_designs').update({ slug: s, status: 'published' }).eq('id', id).select('slug,status,lc_code').single();
        if (!u.error && u.data) return { ok: true, slug: u.data.slug, code: u.data.lc_code, type: d.product_type, id: id };
        var m = (u.error && u.error.message) || '';
        if (/premium_required|payment_required/.test(m)) return { pay: true };
      }
      return { err: 'slug' };
    } catch (e) { return { err: 'net' }; }
  }
  function sheet(r) {
    var url = location.origin + '/' + (r.type === 'invitation' ? 'inv' : 'v') + '/' + (r.type !== 'invitation' && r.code ? r.code : r.slug);
    var ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(20,8,10,.55);display:flex;align-items:flex-end;justify-content:center;font-family:Baloo 2,system-ui,sans-serif';
    var b = document.createElement('div');
    b.style.cssText = 'width:100%;max-width:520px;background:#fff;border-radius:26px 26px 0 0;padding:24px 18px 28px;text-align:center;box-shadow:0 -10px 40px rgba(0,0,0,.25)';
    b.innerHTML = '<div style="font-size:46px">🎉</div><div style="font-size:23px;font-weight:800;color:#7a0a10">आपका कार्ड लाइव हो गया!</div>' +
      '<div style="font-size:15px;color:#555;margin:4px 0 12px">अब इसे WhatsApp पर सबको भेजें</div>' +
      '<div id="qp-u" style="background:#fff4f4;border:1.5px dashed #e6a0a4;border-radius:12px;padding:10px;font-weight:700;color:#7a0a10;word-break:break-all;font-size:15px"></div>';
    function btn(t, bg, fn) { var x = document.createElement('button'); x.type = 'button'; x.textContent = t; x.style.cssText = 'display:block;width:100%;margin:10px 0 0;border:0;border-radius:14px;padding:15px;font-weight:800;font-size:17px;color:#fff;background:' + bg; x.onclick = fn; b.appendChild(x); return x; }
    b.querySelector('#qp-u').textContent = url;
    var hi = false; try { hi = (localStorage.getItem('sp_lang') || 'en') === 'hi'; } catch (e) { }
    var msg = (r.type === 'invitation' ? (hi ? 'आपको सादर आमंत्रण 🙏\n' : 'You are warmly invited 🙏\n') : (hi ? 'यह मेरा डिजिटल विज़िटिंग कार्ड है 👇\n' : 'Here is my digital visiting card 👇\n')) + url;
    function T(m) { try { window.lcTrack && lcTrack('share_card', { method: m, content_type: r.type || 'visiting', context: 'post_publish' }, 'qp_' + m, 3000); } catch (e) { } }
    btn('💬 WhatsApp पर भेजें', '#25d366', function () { T('whatsapp'); var w = 'https://wa.me/?text=' + encodeURIComponent(msg); if (window.ViNative && ViNative.openWeb) { try { ViNative.openWeb(w); return; } catch (e) { } } location.href = w; });
    var cp = btn('🔗 लिंक कॉपी करें', '#1d4ed8', async function () { try { await navigator.clipboard.writeText(url); cp.textContent = '✓ कॉपी हो गया'; T('copy_link'); } catch (e) { cp.textContent = url; } });
    if (navigator.share) btn('📤 दूसरे ऐप पर भेजें (Facebook, Instagram, SMS…)', '#7c3aed', function () { navigator.share({ title: r.type === 'invitation' ? 'Invitation' : 'My LiveCard', text: msg.replace(url, '').trim(), url: url }).catch(function () { }); });
    btn('👀 अपना कार्ड देखें', 'linear-gradient(135deg,#d4141c,#8b1a2b)', function () { location.href = url; });
    var ed = document.createElement('button'); ed.type = 'button'; ed.textContent = '✏️ फ़ोटो और जानकारी जोड़ें'; ed.style.cssText = 'display:block;width:100%;margin:12px 0 0;border:1.5px solid #ddd;border-radius:14px;padding:13px;font-weight:700;font-size:15px;background:#fff;color:#333';
    ed.onclick = function () { if (window.LCQuickEdit && window.__sb) { ov.remove(); LCQuickEdit.open(window.__sb, r.id, { photo: true }); } else location.href = '/studio/editor/?id=' + r.id; }; b.appendChild(ed);
    var cl = document.createElement('button'); cl.type = 'button'; cl.textContent = 'बंद करें'; cl.style.cssText = 'display:block;width:100%;margin:6px 0 0;border:0;background:none;color:#777;font-size:15px;padding:10px';
    cl.onclick = function () { ov.remove(); }; b.appendChild(cl);
    ov.appendChild(b); document.body.appendChild(ov);
  }
  window.LCQuickPub = { publish: publish, sheet: sheet };
})();
