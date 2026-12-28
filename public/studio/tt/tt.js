/* LiveCard "आज के ट्रेंडिंग टॉपिक": shared bits (category icons, colours, post entry for the post maker). 28 Dec 2026 */
(function () {
  var TT = window.TT = {};
  var S = 'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"';
  TT.CAT = {
    sport: ['खेल', 'linear-gradient(135deg,#16a34a,#065f46)', '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a2.5 2.5 0 0 0 3 4M16 6h3a2.5 2.5 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4"/>', 'sport'],
    film: ['मनोरंजन', 'linear-gradient(135deg,#db2777,#7e1d6e)', '<rect x="3.5" y="9" width="17" height="11" rx="2"/><path d="M3.5 9l2-4.5 15 1-1 3.5M8 5l1.5 3.8M13 5.4l1.5 3.6"/>', 'film'],
    tech: ['टेक', 'linear-gradient(135deg,#2563eb,#1e3a8a)', '<rect x="7" y="2.8" width="10" height="18.4" rx="2.4"/><path d="M11 18h2"/>', 'gear'],
    biz: ['कारोबार', 'linear-gradient(135deg,#0d9488,#134e4a)', '<path d="M4 19h16M6 16l4-5 3 3 5-7"/><path d="M15 7h3v3"/>', 'biz'],
    edu: ['पढ़ाई-नौकरी', 'linear-gradient(135deg,#7c3aed,#3b1a7a)', '<path d="M2.5 9.5L12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5V16c3 2.4 8 2.4 11 0v-4.5M21.5 9.5V15"/>', 'book'],
    weather: ['मौसम', 'linear-gradient(135deg,#0ea5e9,#1e40af)', '<path d="M7.5 18.5h9a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 7.3 12a3.3 3.3 0 0 0 .2 6.5z"/><path d="M15 4.5V3M19.5 6.5l1-1M21 11h1.5"/>', 'sun'],
    fest: ['त्योहार', 'linear-gradient(135deg,#f59e0b,#b45309)', '<path d="M12 3c1.8 2.2 2.8 3.9 2.8 5.4a2.8 2.8 0 0 1-5.6 0C9.2 6.9 10.2 5.2 12 3z"/><path d="M4 14h16l-2.2 4.2a3 3 0 0 1-2.7 1.8H8.9a3 3 0 0 1-2.7-1.8z"/>', 'diya'],
    science: ['विज्ञान', 'linear-gradient(135deg,#4f46e5,#111a55)', '<path d="M12 3c3 2.4 4.4 5.6 4 9.6L14 15h-4l-2-2.4C7.6 8.6 9 5.4 12 3z"/><circle cx="12" cy="9" r="1.6"/><path d="M10 15l-1 4 3-1.5 3 1.5-1-4"/>', 'space'],
    auto: ['गाड़ियाँ', 'linear-gradient(135deg,#ea580c,#7c2d12)', '<path d="M4 15.5V12l2-4.5h12l2 4.5v3.5H4z"/><circle cx="7.5" cy="16.5" r="1.8"/><circle cx="16.5" cy="16.5" r="1.8"/><path d="M4 12h16"/>', 'trend'],
    other: ['चर्चा में', 'linear-gradient(135deg,#e11d48,#7f1d1d)', '<path d="M12 3c.6 3 3.6 4.6 3.6 8.4A3.6 3.6 0 0 1 12 15a3.6 3.6 0 0 1-3.6-3.6c0-1.4.6-2.4 1.4-3.2.2 1 .8 1.7 1.6 2 0-2.6.6-4.9.6-7.2z"/><path d="M5 19h14"/>', 'trend']
  };
  TT.cat = function (k) { return TT.CAT[k] || TT.CAT.other; };
  TT.icon = function (k, sz) { return '<svg width="' + (sz || 18) + '" height="' + (sz || 18) + '" viewBox="0 0 24 24" ' + S + '>' + TT.cat(k)[2] + '</svg>'; };
  TT.num = function (n) { n = +n || 0; if (n >= 1e7) return Math.round(n / 1e7) + ' करोड़+'; if (n >= 1e5) return Math.round(n / 1e5) + ' लाख+'; if (n >= 1e3) return Math.round(n / 1e3) + ' हज़ार+'; return n ? n + '+' : ''; };
  TT.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  TT.srcText = function (it) { var n = (it.srcs || []).map(function (s) { return s.n; }).filter(Boolean); return (it.via === 'news' ? 'Google News' : 'Google Trends') + (n.length ? ' · ' + n.join(', ') : ''); };
  // entry for the post maker (/studio/today/?tt=YYYY-MM-DD.N); shape like dp/days.js entries
  TT.entry = function (d, it) {
    return { d: d, id: 'tt' + it.i, th: TT.cat(it.cat)[3], t: it.title, h: it.title, m: [it.text, it.msg || it.text], kick: 'आज का ट्रेंड · ' + TT.cat(it.cat)[0],
      src: TT.srcText(it), tag: '#Trending #आज_का_ट्रेंड', tt: 1 };
  };
  var SB = 'https://rxhanrtoaplwphmwpgqg.supabase.co', KEY = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
  TT.load = function () {
    return fetch(SB + '/rest/v1/rpc/lc_tt_list', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: '{}' })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  };
  TT.hit = function (k) { try { fetch(SB + '/rest/v1/rpc/lc_tt_hit', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_kind: k }), keepalive: true }).catch(function () {}); } catch (e) {} };
})();
