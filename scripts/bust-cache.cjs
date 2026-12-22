// Runs on the finished site (dist) just before publishing.
// 1. Automatic cache-busting: every local .js / .css reference ("/studio/x.js", "/lc-t.js?v=3", ...) in HTML and JS
//    gets ?v=<content hash>. A changed file gets a new URL, so browsers and the CDN can never serve the old copy.
//    Hand-written ?v= stamps are replaced; nobody has to bump them any more.
// 2. Fresh pages: writes /version.json and puts a tiny check in every page. If a page was opened from an old cached
//    copy, it reloads once from a fresh URL (only right after opening and only before the first tap, so a screen the
//    user just opened, like the chat, is not closed under them); a page that is
//    already in use just shows a small "new version" bar instead.
// Vite's own /assets/ files already carry hashes and are left alone. Generated link-preview pages are left alone.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const DIST = process.argv[2] || 'dist';
const BUILD = String(process.env.BUILD_ID || Date.now().toString(36)).replace(/[^A-Za-z0-9._-]/g, '').slice(0, 40);
const walk = (d, out = []) => { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); const s = fs.statSync(p); if (s.isDirectory()) walk(p, out); else out.push(p); } return out; };
const rel = (p) => path.relative(DIST, p).split(path.sep).join('/');
const files = walk(DIST).filter((f) => !rel(f).startsWith('assets/'));
const isGen = (r) => /^(v|web|inv|i|og|c)\//.test(r);
const hashOf = (p) => crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex').slice(0, 10);
// a quoted absolute local path ending in .js or .css, with or without an old ?v=
const REF = /(["'])(\/(?!\/)(?!assets\/)[A-Za-z0-9_\-./]+\.(?:js|css))(?:\?v=[A-Za-z0-9_.\-]*)?(\1)/g;
// LiveCard brand pictures (logo, icon, stamp, print card) get the same stamp, so a new logo shows at once everywhere
const BRAND = /(["'])(\/(?!\/)(?:dyname\/|studio\/)?(?:logo|stamp|vicard-icon|livecard-logo|livecard-logo-full|livecard-mark|livecard-stamp|livecard-stamp-t|lc-push-icon|lc-push-badge|banner|livecard-card-front|livecard-card-front-2x|livecard-card-back|livecard-card-back-2x|livecard-card-back-v-2x)\.(?:png|jpg|webp))(?:\?v=[A-Za-z0-9_.\-]*)?(\1)/g;

function rewrite(text) {
  let n = 0;
  const out = text.replace(REF, (all, q, p, q2) => {
    const f = path.join(DIST, p);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return all;
    n++; return q + p + '?v=' + hashOf(f) + q2;
  }).replace(BRAND, (all, q, p, q2) => {
    const f = path.join(DIST, p);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return all;
    n++; return q + p + '?v=' + hashOf(f) + q2;
  });
  return [out, n];
}

let changed = 0, refs = 0;
// JS files first (they load other scripts), a few passes so nested references settle, then HTML.
const jsFiles = files.filter((f) => f.endsWith('.js'));
for (let pass = 0; pass < 3; pass++) {
  let any = false;
  for (const f of jsFiles) { const t = fs.readFileSync(f, 'utf8'); const [o, n] = rewrite(t); if (o !== t) { fs.writeFileSync(f, o); any = true; } if (pass === 0) refs += n; }
  if (!any) break;
}

// User and admin are separate (22 Dec 2026, John: "User and admin features ki vajah se app complicated ho gaya hai", "Web app bhi alag alag kar do").
// The user app (Android) and the user web app never show admin tools: the page is told "not admin", so every admin button, menu and panel stays hidden.
// Admin tools show only in the LiveCard Admin app (Android) and in the admin web app: livecard.in/admin/ and the admin pages, which mark the browser tab as admin
// (sessionStorage, so a normal livecard.in tab stays the user app). Admin data stays protected on the server either way.
// Runs first on every page (before the page's own scripts), so even the first admin check gets the answer.
const USERAPP = '(function(){try{var N=window.ViNative,A=false;if(N){A=!!(N.isAdminApp&&N.isAdminApp())}else{var AP=/^\\/(admin|studio\\/(admin|mailremind|printers|pushkey|razorpay|siteins|smartorders|waremind))(\\/|$)/.test(location.pathname);' +
  'try{if(AP)sessionStorage.setItem("lc_ctx","admin");A=sessionStorage.getItem("lc_ctx")==="admin"}catch(e){A=AP}}if(A)return;window.__LCUSERAPP=1;try{localStorage.removeItem("lc_dock_adm")}catch(e){}var F=window.fetch;if(!F)return;' +
  'window.fetch=function(u){try{var s=typeof u==="string"?u:(u&&u.url)||"";if(/\\/rest\\/v1\\/rpc\\/(studio_is_admin|lc_admin_dock)(\\?|$)/.test(s))return Promise.resolve(new Response("false",{status:200,headers:{"Content-Type":"application/json"}}))}catch(e){}return F.apply(this,arguments)}}catch(e){}})();';
const CHECK = '<script>'+USERAPP+'(function(){var V=' + JSON.stringify(BUILD) + ',K="lc_bv_";window.__LCV=V;' +
  'try{if(location.search.indexOf("_lcv=")>=0){var c=new URL(location.href);c.searchParams.delete("_lcv");history.replaceState(history.state,"",c.toString())}}catch(e){}' +
  'var t0=Date.now(),tp=0;try{addEventListener("pointerdown",function(){tp=1},true);addEventListener("keydown",function(){tp=1},true)}catch(e){}function bar(){if(document.getElementById("lc-newver")||!document.body)return;var b=document.createElement("div");b.id="lc-newver";' +
  'b.style.cssText="position:fixed;left:12px;right:12px;bottom:14px;z-index:2147483647;background:#111;color:#fff;border-radius:14px;padding:11px 14px;font:600 14px system-ui,sans-serif;display:flex;gap:10px;align-items:center;box-shadow:0 8px 24px rgba(0,0,0,.3)";' +
  'b.innerHTML="<span style=\\"flex:1\\">\\u0928\\u092f\\u093e \\u0935\\u0930\\u094d\\u091c\\u093c\\u0928 \\u0906\\u092f\\u093e \\u0939\\u0948</span><button style=\\"border:0;border-radius:10px;padding:8px 14px;font-weight:800;background:#ED1C24;color:#fff\\">\\u0930\\u093f\\u092b\\u093c\\u094d\\u0930\\u0947\\u0936</button>";' +
  'b.querySelector("button").onclick=go;document.body.appendChild(b)}' +
  'var NV=null;function go(){try{var u=new URL(location.href);u.searchParams.set("_lcv",NV||Date.now());location.replace(u.toString())}catch(e){location.reload()}}' +
  'function chk(){try{fetch("/version.json?t="+Date.now(),{cache:"no-store"}).then(function(r){return r.ok?r.json():null}).then(function(j){if(!j||!j.v||j.v===V)return;NV=j.v;' +
  'if(Date.now()-t0<6000&&!tp){var k=K+j.v;try{if(sessionStorage.getItem(k))return;sessionStorage.setItem(k,"1")}catch(e){return}go()}else bar()}).catch(function(){})}catch(e){}}' +
  'setTimeout(chk,800);document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible")chk()})})()</script>';

let pages = 0;
for (const f of files.filter((x) => x.endsWith('.html'))) {
  const r = rel(f);
  let t = fs.readFileSync(f, 'utf8'); const t0 = t;
  if (!isGen(r)) { const [o, n] = rewrite(t); t = o; refs += n; }
  // the version check: not on generated preview pages, the 404 page or embedded templates
  // placed after <meta charset> when there is one, so the charset stays inside the first 1024 bytes
  if (!isGen(r) && r !== '404.html' && t.indexOf('window.__LCV=') < 0 && /<head[^>]*>/i.test(t)) {
    const mc = /<meta\s+charset\s*=\s*["']?[\w-]+["']?\s*\/?>/i.exec(t);
    t = mc ? t.slice(0, mc.index + mc[0].length) + CHECK + t.slice(mc.index + mc[0].length) : t.replace(/<head([^>]*)>/i, '<head$1>' + CHECK);
    pages++;
  }
  if (t !== t0) { fs.writeFileSync(f, t); changed++; }
}
fs.writeFileSync(path.join(DIST, 'version.json'), JSON.stringify({ v: BUILD, at: new Date().toISOString() }));
console.log(`bust-cache: build ${BUILD} · ${refs} references stamped · version check in ${pages} pages · ${changed} files changed`);
