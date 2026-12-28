/* LiveCard free vs paid QR (2026-12-17).
   Free card: plain QR with a "LiveCard" mark in the middle, shown on the phone screen only (no download, no print).
   Paid (live plan, bought PVC/NFC card, or admin): same QR, plus PNG download and print file.
   Every QR: LiveCard logo in the middle + the owner's user number (from lc_qr_tier 'uno').
   The QR always points to the same card link, so cards already shared or printed keep opening. Needs /studio/qr.js. */
(function(){
var CACHE={},IMG={};
function img(src){if(!src)return Promise.resolve(null);if(IMG[src])return IMG[src];
  IMG[src]=new Promise(function(res){var i=new Image();i.crossOrigin='anonymous';i.onload=function(){res(i)};i.onerror=function(){res(null)};i.src=src});return IMG[src]}
function rr(x,X,Y,w,h,r){x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+w,Y,X+w,Y+h,r);x.arcTo(X+w,Y+h,X,Y+h,r);x.arcTo(X,Y+h,X,Y,r);x.arcTo(X,Y,X+w,Y,r);x.closePath()}
/* Ask the server whether this card gets the paid QR. Any error = free (safe default). */
function tier(sb,id){if(!sb||!id)return Promise.resolve({paid:false});if(CACHE[id])return CACHE[id];
  /* Dec 18 2026 (John): the card owner's own QR is only for physical PVC/NFC card buyers, admins, or users an admin turned on.
     lc_qr_own decides. paid=true -> show QR + download; paid=false -> no QR, show the order-card button. */
  CACHE[id]=sb.rpc('lc_qr_own',{p_id:id}).then(function(r){var d=r&&r.data;if(d&&d.store)STORE=d.store;if(d&&d.qk){if(d.qs)QK[String(d.qs).toUpperCase()]=d.qk;if(d.sl)QK[String(d.sl).toUpperCase()]=d.qk}return {paid:!!(d&&d.ok),why:d&&d.why,uno:d&&d.uno}},function(){delete CACHE[id];return {paid:false}});return CACHE[id]}
var STORE='/store/';
/* 28 Dec 2026 (John: "ORIGINAL KA code ... url me", "Trail me"): the paid QR that LiveCard draws carries the card's original code (?o=...)
   at the end, so the card owner's insights count scans of real LiveCard QRs. lc_qr_own hands the code (qk) for the card (qs). The text shown
   under a QR stays the plain link: callers pass the plain url, only the QR pattern gets the code. */
var QK={};
function addO(url,opt){try{if(/[?&]o=/.test(url))return url;var m=/^https:\/\/(?:www\.)?livecard\.in\/v\/([A-Za-z0-9-]+)\/?(\?.*)?$/.exec(String(url||''));if(!m)return url;
  var k=(opt&&opt.qk)||QK[m[1].toUpperCase()];if(!k||!/^[a-z][0-9a-f]{8}$/.test(k))return url;return url+(m[2]?'&':'?')+'o='+k}catch(e){return url}}
/* Button that opens the LiveCard online store (PVC / NFC card) */
function orderBtn(dark){var w=document.createElement('div');w.style.cssText='max-width:380px;margin:8px auto 0;text-align:center;font:600 13.5px/1.45 system-ui,sans-serif;'+(dark?'color:#fff':'color:#5a3b00');
  var a=document.createElement('a');a.href=STORE;a.className='lc-order-card';a.textContent='💳 असली QR/NFC कार्ड मँगाएँ';
  a.style.cssText='display:block;padding:13px 10px;border-radius:14px;text-decoration:none;font-weight:800;font-size:16px;color:#fff;background:linear-gradient(135deg,#0f172a,#1d4ed8);box-shadow:0 6px 16px rgba(29,78,216,.3)';
  var n=document.createElement('div');n.style.cssText='margin-top:7px';n.innerHTML='कार्ड लेने पर आपका <b>QR कोड</b> और <b>✔ Verified</b> टैग भी मिलेगा।';
  w.appendChild(a);w.appendChild(n);return w}
function storeUrl(){return STORE}
/* Logo or photo of the card (content_json.images), fetched if the row we have doesn't carry it */
function logo(sb,x){var im=(x&&x.content_json&&x.content_json.images)||null;
  function pick(i){i=i||{};return (i.logo&&i.logo.url)||(i.photo&&i.photo.url)||''}
  if(im)return Promise.resolve(pick(im));if(!sb||!x||!x.id)return Promise.resolve('');
  return sb.from('studio_designs').select('im:content_json->images').eq('id',x.id).maybeSingle().then(function(g){return pick(g&&g.data&&g.data.im)},function(){return ''})}
function initial(x){var f=(x&&x.content_json&&x.content_json.fields)||{};return String(f.business||f.name||(x&&x.title)||'L').trim().charAt(0).toUpperCase()||'L'}
/* Draw onto canvas (Dec 17 2026: John asked that every QR carry the LiveCard logo, never the user's photo/logo,
   plus the user's LiveCard number). Both modes now draw the LiveCard app icon in the middle and "LC9999995" (7 digits) under it
   when opt.uno is given. mode/logo/initial are kept so old callers still work. Returns a Promise when done. */
var ICON='/studio/vicard-icon.png';
function mark(x,S,b,X){x.textAlign='center';x.textBaseline='middle';var fs=Math.round(b*0.22);
  x.font='900 '+fs+'px system-ui,Arial,sans-serif';var w1=x.measureText('Live').width,w2=x.measureText('Card').width,st=S/2-(w1+w2)/2;
  x.textAlign='left';x.fillStyle='#14203d';x.fillText('Live',st,S/2);x.fillStyle='#d4141c';x.fillText('Card',st+w1,S/2);
  x.textAlign='center';x.font='700 '+Math.round(b*0.11)+'px system-ui,Arial,sans-serif';x.fillStyle='#7a0a10';x.fillText('livecard.in',S/2,S/2+fs*0.9)}
function draw(cv,url,px,mode,opt){opt=opt||{};if(mode==='paid')url=addO(url,opt);var S=window.StudioQR.draw(cv,url,px||900,'H');var x=cv.getContext('2d');
  var tok=(cv.__lcqTok||0)+1;cv.__lcqTok=tok;
  /* 26 Dec 2026 (John: "QR CODE ME SIRF LIVECARD KA LOGO LC ID NHI"): only the LiveCard logo in the middle, no LC ID text inside the QR. */
  var b=Math.round(S*0.24),X=Math.round((S-b)/2),r=Math.round(b*0.18),uno='';
  function box(){x.fillStyle='#ffffff';rr(x,X-4,X-4,b+8,b+8,r);x.fill()}
  box();
  return img(ICON).then(function(im){if(cv.__lcqTok!==tok)return cv;
    var S2=window.StudioQR.draw(cv,url,px||900,'H');box();
    if(!im){mark(x,S,b,X);if(uno){x.textAlign='center';x.textBaseline='alphabetic';x.fillStyle='#14203d';x.font='800 '+Math.round(b*0.13)+'px system-ui,Arial,sans-serif';x.fillText(uno,S/2,X+b-b*0.05)}return cv}
    var ib=uno?Math.round(b*0.76):Math.round(b*0.94),iy=uno?X+Math.round(b*0.01):X+Math.round((b-ib)/2),ix=Math.round((S-ib)/2);
    x.save();rr(x,ix,iy,ib,ib,Math.round(ib*0.2));x.clip();x.imageSmoothingEnabled=true;x.drawImage(im,ix,iy,ib,ib);x.restore();
    if(uno){var fs=Math.round(b*0.17);x.font='900 '+fs+'px system-ui,Arial,sans-serif';while(fs>8&&x.measureText(uno).width>b*0.98){fs--;x.font='900 '+fs+'px system-ui,Arial,sans-serif'}
      x.textAlign='center';x.textBaseline='alphabetic';x.fillStyle='#14203d';x.fillText(uno,S/2,X+b+2)}
    return cv})}
/* Free QR: stop long-press save / right-click save on the canvas */
function guard(cv){cv.style.webkitTouchCallout='none';cv.style.userSelect='none';cv.style.webkitUserSelect='none';cv.setAttribute('draggable','false');
  cv.addEventListener('contextmenu',function(e){e.preventDefault()});cv.addEventListener('dragstart',function(e){e.preventDefault()})}
/* Print-ready PNG for paid users: big QR with logo, name and link, white margin */
function printPng(url,o){o=o||{};var W=2400,H=2900,c=document.createElement('canvas');c.width=W;c.height=H;var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);
  var q=document.createElement('canvas');return draw(q,url,2000,'paid',o).then(function(){x.imageSmoothingEnabled=false;var qs=2000;x.drawImage(q,(W-qs)/2,160,qs,qs);x.imageSmoothingEnabled=true;
    x.textAlign='center';x.textBaseline='alphabetic';x.fillStyle='#14203d';x.font='800 120px system-ui,Arial,sans-serif';if(o.name)x.fillText(String(o.name).slice(0,30),W/2,2390);
    x.fillStyle='#5a6a8c';x.font='600 76px system-ui,Arial,sans-serif';x.fillText(url.replace(/^https?:\/\//,''),W/2,2540);if(o.uno){x.fillStyle='#b30e15';x.font='800 64px system-ui,Arial,sans-serif';x.fillText('User No. LC'+('0000000'+String(o.uno).replace(/\D/g,'')).slice(-7),W/2,2800)}
    x.fillStyle='#9ca3af';x.font='600 56px system-ui,Arial,sans-serif';x.fillText('Scan to open my card',W/2,2680);return c})}
function save(c,name){var du=c.toDataURL('image/png');if(window.ViNative&&ViNative.save){var r='';try{r=ViNative.save(du.split(',')[1],name)}catch(e){}return r?'saved':'fail'}
  var a=document.createElement('a');a.href=du;a.download=name+'.png';document.body.appendChild(a);a.click();a.remove();return 'saved'}
/* Small note under a free QR: what the paid QR gives and where to get it */
/* Old upsell now shows the order-card button (kept so old callers still work) */
function upsell(id,dark){return orderBtn(dark)}
window.LCQR={addO:addO,tier:tier,logo:logo,initial:initial,draw:draw,guard:guard,printPng:printPng,save:save,upsell:upsell,orderBtn:orderBtn,storeUrl:storeUrl};
})();
