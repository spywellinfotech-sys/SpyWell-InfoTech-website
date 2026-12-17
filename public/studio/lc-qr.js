/* LiveCard free vs paid QR (2026-12-17).
   Free card: plain QR with a "LiveCard" mark in the middle, shown on the phone screen only (no download, no print).
   Paid (live plan, bought PVC/NFC card, or admin): QR with the owner's own logo, PNG download and print file.
   The QR always points to the same card link, so cards already shared or printed keep opening. Needs /studio/qr.js. */
(function(){
var CACHE={},IMG={};
function img(src){if(!src)return Promise.resolve(null);if(IMG[src])return IMG[src];
  IMG[src]=new Promise(function(res){var i=new Image();i.crossOrigin='anonymous';i.onload=function(){res(i)};i.onerror=function(){res(null)};i.src=src});return IMG[src]}
function rr(x,X,Y,w,h,r){x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+w,Y,X+w,Y+h,r);x.arcTo(X+w,Y+h,X,Y+h,r);x.arcTo(X,Y+h,X,Y,r);x.arcTo(X,Y,X+w,Y,r);x.closePath()}
/* Ask the server whether this card gets the paid QR. Any error = free (safe default). */
function tier(sb,id){if(!sb||!id)return Promise.resolve({paid:false});if(CACHE[id])return CACHE[id];
  CACHE[id]=sb.rpc('lc_qr_tier',{p_id:id}).then(function(r){var d=r&&r.data;return {paid:!!(d&&d.paid),why:d&&d.why}},function(){delete CACHE[id];return {paid:false}});return CACHE[id]}
/* Logo or photo of the card (content_json.images), fetched if the row we have doesn't carry it */
function logo(sb,x){var im=(x&&x.content_json&&x.content_json.images)||null;
  function pick(i){i=i||{};return (i.logo&&i.logo.url)||(i.photo&&i.photo.url)||''}
  if(im)return Promise.resolve(pick(im));if(!sb||!x||!x.id)return Promise.resolve('');
  return sb.from('studio_designs').select('im:content_json->images').eq('id',x.id).maybeSingle().then(function(g){return pick(g&&g.data&&g.data.im)},function(){return ''})}
function initial(x){var f=(x&&x.content_json&&x.content_json.fields)||{};return String(f.business||f.name||(x&&x.title)||'L').trim().charAt(0).toUpperCase()||'L'}
/* Draw onto canvas. mode 'free' -> LiveCard mark, 'paid' -> logo (or initial). Returns a Promise when done. */
function draw(cv,url,px,mode,opt){opt=opt||{};var S=window.StudioQR.draw(cv,url,px||900,'H');var x=cv.getContext('2d');
  var b=Math.round(S*0.24),X=Math.round((S-b)/2),r=Math.round(b*0.18);
  function box(){x.fillStyle='#ffffff';rr(x,X-4,X-4,b+8,b+8,r);x.fill()}
  if(mode!=='paid'){box();x.textAlign='center';x.textBaseline='middle';var fs=Math.round(b*0.22);
    x.font='900 '+fs+'px system-ui,Arial,sans-serif';var w1=x.measureText('Live').width,w2=x.measureText('Card').width,st=S/2-(w1+w2)/2;
    x.textAlign='left';x.fillStyle='#14203d';x.fillText('Live',st,S/2);x.fillStyle='#d4141c';x.fillText('Card',st+w1,S/2);
    x.textAlign='center';x.font='700 '+Math.round(b*0.11)+'px system-ui,Arial,sans-serif';x.fillStyle='#7a0a10';x.fillText('livecard.in',S/2,S/2+fs*0.9);
    return Promise.resolve(cv)}
  return Promise.resolve(opt.logo?img(opt.logo):null).then(function(im){box();
    if(im){x.save();rr(x,X,X,b,b,r);x.clip();var k=Math.min(b/im.width,b/im.height),dw=im.width*k,dh=im.height*k;x.fillStyle='#fff';x.fillRect(X,X,b,b);x.drawImage(im,X+(b-dw)/2,X+(b-dh)/2,dw,dh);x.restore()}
    else{x.fillStyle='#d4141c';rr(x,X+b*0.08,X+b*0.08,b*0.84,b*0.84,r);x.fill();x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font='900 '+Math.round(b*0.5)+'px system-ui,Arial,sans-serif';x.fillText(opt.initial||'L',S/2,S/2+b*0.03)}
    return cv})}
/* Free QR: stop long-press save / right-click save on the canvas */
function guard(cv){cv.style.webkitTouchCallout='none';cv.style.userSelect='none';cv.style.webkitUserSelect='none';cv.setAttribute('draggable','false');
  cv.addEventListener('contextmenu',function(e){e.preventDefault()});cv.addEventListener('dragstart',function(e){e.preventDefault()})}
/* Print-ready PNG for paid users: big QR with logo, name and link, white margin */
function printPng(url,o){o=o||{};var W=2400,H=2900,c=document.createElement('canvas');c.width=W;c.height=H;var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);
  var q=document.createElement('canvas');return draw(q,url,2000,'paid',o).then(function(){x.imageSmoothingEnabled=false;var qs=2000;x.drawImage(q,(W-qs)/2,160,qs,qs);x.imageSmoothingEnabled=true;
    x.textAlign='center';x.textBaseline='alphabetic';x.fillStyle='#14203d';x.font='800 120px system-ui,Arial,sans-serif';if(o.name)x.fillText(String(o.name).slice(0,30),W/2,2390);
    x.fillStyle='#5a6a8c';x.font='600 76px system-ui,Arial,sans-serif';x.fillText(url.replace(/^https?:\/\//,''),W/2,2540);
    x.fillStyle='#9ca3af';x.font='600 56px system-ui,Arial,sans-serif';x.fillText('Scan to open my card',W/2,2680);return c})}
function save(c,name){var du=c.toDataURL('image/png');if(window.ViNative&&ViNative.save){var r='';try{r=ViNative.save(du.split(',')[1],name)}catch(e){}return r?'saved':'fail'}
  var a=document.createElement('a');a.href=du;a.download=name+'.png';document.body.appendChild(a);a.click();a.remove();return 'saved'}
/* Small note under a free QR: what the paid QR gives and where to get it */
function upsell(id,dark){var w=document.createElement('div');w.style.cssText='max-width:380px;margin:8px auto 0;padding:10px 12px;border-radius:14px;text-align:center;font:600 14px/1.45 system-ui,sans-serif;'+(dark?'background:rgba(255,255,255,.14);color:#fff':'background:#fff7e0;border:1.5px solid #f0c24b;color:#5a3b00');
  w.innerHTML='🔒 यह फ़्री QR सिर्फ़ फ़ोन में दिखाने के लिए है।<br><b>अपने लोगो वाला QR, डाउनलोड और प्रिंट फ़ाइल</b> प्लान या PVC/NFC कार्ड लेने पर मिलेगी।';
  var r=document.createElement('div');r.style.cssText='display:flex;gap:8px;margin-top:8px';
  function a(t,h,bg){var e=document.createElement('a');e.href=h;e.textContent=t;e.style.cssText='flex:1;display:block;padding:9px 6px;border-radius:10px;text-decoration:none;font-weight:800;font-size:13.5px;color:#fff;background:'+bg;return e}
  if(id)r.appendChild(a('⭐ प्लान लें','/studio/editor/?v=20261129&id='+encodeURIComponent(id)+'&upg=1','#d4141c'));r.appendChild(a('💳 PVC/NFC कार्ड','/studio/smartcard/','#0a7a5a'));w.appendChild(r);return w}
window.LCQR={tier:tier,logo:logo,initial:initial,draw:draw,guard:guard,printPng:printPng,save:save,upsell:upsell};
})();
