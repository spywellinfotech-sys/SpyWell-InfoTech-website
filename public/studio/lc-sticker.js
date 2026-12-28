/* LiveCard office QR sticker (Dec 19 2026, John): a self-adhesive sticker sent with every PVC/NFC card.
   The business sticks it in its office; visitors scan it, so the owner never has to take the card out of the pocket.
   Sizes from John's design: 4 x 6 in (default) and 3 x 4 in, portrait, 300 dpi, PDF with 2 mm bleed. Each sticker carries the
   customer's own card QR (same link as their PVC card). Needs /studio/qr.js (loaded on demand). Admin pages only. */
(function(){
var BL=24; // 2 mm bleed at 300 dpi
var SB=null,IMG={};
var FF='"Poppins","Hind","Noto Sans Devanagari",system-ui,Arial,sans-serif';
function mk(w,h){if(LCSticker.mk)return LCSticker.mk(w,h);var c=document.createElement('canvas');c.width=w;c.height=h;return c}
function img(src){if(!src)return Promise.resolve(null);if(LCSticker.loadImg)return LCSticker.loadImg(src);if(IMG[src])return IMG[src];
  IMG[src]=new Promise(function(res){var i=new Image();i.crossOrigin='anonymous';i.onload=function(){res(i)};i.onerror=function(){delete IMG[src];res(null)};i.src=src});return IMG[src]}
function rr(x,X,Y,w,h,r){x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+w,Y,X+w,Y+h,r);x.arcTo(X+w,Y+h,X,Y+h,r);x.arcTo(X,Y+h,X,Y,r);x.arcTo(X,Y,X+w,Y,r);x.closePath()}
function font(x,w,px){x.font=w+' '+Math.round(px)+'px '+FF}
/* load the design; card = {id|design_id, slug, url?, title?} */
async function data(card){var id=card.design_id||card.id,q=null;
  try{if(SB&&id)q=await SB.from('studio_designs').select('id,slug,title,fields:content_json->fields').eq('id',id).maybeSingle();
    else if(SB&&card.slug)q=await SB.from('studio_designs').select('id,slug,title,fields:content_json->fields').eq('slug',card.slug).maybeSingle()}catch(e){}
  var r=(q&&q.data)||{};var slug=r.slug||card.slug,qo='';try{if(SB&&(r.id||id)){var qr=await SB.rpc('lc_qr_code',{p_id:r.id||id,p_src:'s'});if(qr&&typeof qr.data==='string'&&/^s[0-9a-f]{8}$/.test(qr.data))qo=qr.data}}catch(e){}
  return {id:r.id||id,slug:slug,title:r.title||card.title||'',fields:r.fields||(card.content_json&&card.content_json.fields)||{},url:card.url||('https://livecard.in/v/'+String(slug||'').replace(/^lc(?=\d{7})/,'LC')),o:qo}}
function deps(){if(window.StudioQR)return Promise.resolve();function ld(u){return new Promise(function(res,rej){var s=document.createElement('script');s.src=u;s.onload=res;s.onerror=rej;document.head.appendChild(s)})}
  return window.StudioQR?Promise.resolve():ld('/studio/qr.js')}
var FONTS=null;function fonts(){if(LCSticker.noFonts)return Promise.resolve();if(FONTS)return FONTS;
  FONTS=new Promise(function(res){try{if(!document.getElementById('lc-stk-f')){var l=document.createElement('link');l.id='lc-stk-f';l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Poppins:wght@700;800&family=Hind:wght@600;700&display=swap';document.head.appendChild(l)}
    var t=setTimeout(res,4000);Promise.all(['700','800'].map(function(w){return document.fonts.load(w+' 40px Poppins')}).concat([document.fonts.load('700 40px Hind','अ')])).then(function(){clearTimeout(t);res()},function(){clearTimeout(t);res()})}catch(e){res()}});return FONTS}
/* Draw one sticker in John's design (Dec 19 2026, 07:18Z): LiveCard logo + "Your Identity. Your Digital Card.", red band
   "अब Visiting Card नहीं, Smart Business Card!", SCAN ME pill, the customer's own QR in a red frame, "Scan to View Your Digital Card",
   Call/WhatsApp/Email/Maps/QR Code/Share icons, red wave footer. Sizes: '4x6' (1200 x 1800, default) and '3x4' (900 x 1200), 300 dpi.
   Everything is drawn here (no sample picture is pasted); only the LiveCard cards-logo is cut from /studio/livecard-logo.png. */
var LOGO='/studio/livecard-mark.png'; /* new LiveCard cards mark (22 Dec 2026), transparent */
var SIZES={
 '4x6':{W:1200,H:1800,lg:{x:62,y:58,h:196},wm:{x:420,y:205,px:150},tg:{y:270,px:40},band:[296,512],b1:{y:392,px:78},b2:{y:480,px:84},
   scan:{y:562,h:100,w:520,px:76},fr:{x:205,y:570,w:790,h:740,lw:12,r:48},qr:{y:640,s:600},pl:{y:1268,h:144,w:780,px1:54,px2:60},
   ic:{y:1478,r:48,lp:32,ly:1568},ft:{y:1600},mini:22},
 '3x4':{W:900,H:1200,lg:{x:44,y:40,h:140},wm:{x:300,y:146,px:110},tg:{y:192,px:29},band:[212,350],b1:{y:276,px:56},b2:{y:333,px:58},
   scan:{y:392,h:74,w:380,px:56},fr:{x:190,y:396,w:520,h:470,lw:9,r:36},qr:{y:442,s:376},pl:{y:836,h:100,w:560,px1:38,px2:42},
   ic:{y:990,r:32,lp:23,ly:1050},ft:{y:1072},mini:17}};
var IC={call:'M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z',
 mail:'M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z',
 pin:'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z',
 qr:'M3 11h8V3H3v8zm2-6h4v4H5V5zM3 21h8v-8H3v8zm2-6h4v4H5v-4zM13 3v8h8V3h-8zm6 6h-4V5h4v4zM19 19h2v2h-2zM13 13h2v2h-2zM15 15h2v2h-2zM13 17h2v2h-2zM15 19h2v2h-2zM17 17h2v2h-2zM17 13h2v2h-2zM19 15h2v2h-2z',
 share:'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92 1.61 0 2.92-1.31 2.92-2.92s-1.31-2.92-2.92-2.92z',
 globe:'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm6.93 6h-2.95c-.32-1.25-.78-2.45-1.38-3.56 1.84.63 3.37 1.91 4.33 3.56zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2 0 .68.06 1.34.14 2H4.26zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56-1.84-.63-3.37-1.9-4.33-3.56zm2.95-8H5.08c.96-1.66 2.49-2.93 4.33-3.56C8.81 5.55 8.35 6.75 8.03 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2 0-.68.07-1.35.16-2h4.68c.09.65.16 1.32.16 2 0 .68-.07 1.34-.16 2zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95c-.96 1.65-2.49 2.93-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2 0-.68-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z'};
var P2={};function path(k){if(!P2[k])P2[k]=new (LCSticker.Path2D||Path2D)(IC[k]);return P2[k]}
/* draw a 24x24 icon path centred at cx,cy with size sz */
function icon(x,k,cx,cy,sz,col){x.save();x.translate(cx-sz/2,cy-sz/2);x.scale(sz/24,sz/24);x.fillStyle=col;x.fill(path(k));x.restore()}
function fnt(x,w,px,it){x.font=(it?'italic ':'')+w+' '+Math.round(px)+'px '+FF}
/* text runs of different colours, centred on cx */
function runs(x,R,cx,y,w,px,it,max){var sz=px,tot;do{fnt(x,w,sz,it);tot=R.reduce(function(a,r){return a+x.measureText(r[0]).width},0);if(!max||tot<=max)break;sz-=2}while(sz>12);
  var X=cx-tot/2;x.textAlign='left';R.forEach(function(r){x.fillStyle=r[1];x.fillText(r[0],X,y);X+=x.measureText(r[0]).width});return sz}
function redG(x,x0,y0,x1,y1,a,b){var g=x.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,a||'#a50d14');g.addColorStop(1,b||'#e3241c');return g}
/* the logo file has a white background: make white see-through so it sits cleanly on the sticker */
var CLR=null;function clear(im,sx,sy,sw,sh){if(CLR)return CLR;var c=mk(sw,sh),g=c.getContext('2d');g.drawImage(im,sx,sy,sw,sh,0,0,sw,sh);try{var D=g.getImageData(0,0,sw,sh),a=D.data;
  for(var i=0;i<a.length;i+=4){var m=Math.min(a[i],a[i+1],a[i+2]);if(m>232){a[i+3]=Math.round(Math.max(0,255-m)*255/23)}}g.putImageData(D,0,0)}catch(e){}CLR=c;return c}
var RED='#d4141c',YEL='#ffe11a';
async function draw(card,opt){opt=opt||{};var Z=SIZES[opt.size]||SIZES['4x6'];await deps();await fonts();var d=await data(card);var logo=await img(LOGO);
  var W=Z.W,H=Z.H,k=W/1200,cv=mk(W,H),x=cv.getContext('2d');x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.textBaseline='alphabetic';
  x.fillStyle='#fff';x.fillRect(0,0,W,H);
  /* top swooshes */
  x.fillStyle=redG(x,0,0,W*0.6,180*k,'#8f0a10','#e3241c');x.beginPath();x.moveTo(0,0);x.lineTo(W*0.62,0);x.bezierCurveTo(W*0.4,16*k,W*0.14,30*k,0,64*k);x.closePath();x.fill();
  x.fillStyle=redG(x,W*0.5,0,W,150*k,'#e3241c','#a50d14');x.beginPath();x.moveTo(W*0.5,0);x.lineTo(W,0);x.lineTo(W,70*k);x.bezierCurveTo(W*0.9,30*k,W*0.72,8*k,W*0.5,0);x.closePath();x.fill();
  x.strokeStyle='rgba(212,20,28,.35)';x.lineWidth=5*k;x.beginPath();x.moveTo(0,84*k);x.bezierCurveTo(W*0.2,44*k,W*0.5,26*k,W*0.8,24*k);x.stroke();
  /* logo: LiveCard cards icon (from the real logo) + wordmark + tagline */
  if(logo){var sx=0,sy=0,sw=logo.naturalWidth||logo.width,sh=logo.naturalHeight||logo.height,lh=Z.lg.h,lw=sw*lh/sh;x.drawImage(clear(logo,sx,sy,sw,sh),0,0,sw,sh,Z.lg.x,Z.lg.y,lw,lh)}
  fnt(x,'800',Z.wm.px,1);var wl=x.measureText('Live').width,wc=x.measureText('Card').width,wx=Z.wm.x;x.textAlign='left';
  x.fillStyle='#111';x.fillText('Live',wx,Z.wm.y);x.fillStyle=RED;x.fillText('Card',wx+wl,Z.wm.y);
  x.strokeStyle=RED;x.lineWidth=7*k;x.lineCap='round';x.beginPath();x.moveTo(wx+wl+wc*0.05,Z.wm.y-Z.wm.px*0.8);x.quadraticCurveTo(wx+wl+wc*0.55,Z.wm.y-Z.wm.px*1.12,wx+wl+wc*1.02,Z.wm.y-Z.wm.px*0.78);x.stroke();
  fnt(x,'700',Z.wm.px*0.17);x.fillStyle='#111';x.fillText('TM',Math.min(wx+wl+wc+4*k,W-40*k-x.measureText('TM').width),Z.wm.y-Z.wm.px*0.66);
  x.fillStyle='#111';fnt(x,'600',Z.tg.px,1);var tgt='Your Identity. Your Digital Card.',tgw=x.measureText(tgt).width;x.fillText(tgt,Math.min(wx+12*k,W-36*k-tgw),Z.tg.y);
  /* red band */
  var y1=Z.band[0],y2=Z.band[1];x.fillStyle=redG(x,0,y1,W,y2,'#b30e15','#e3241c');x.beginPath();x.moveTo(0,y1+26*k);x.quadraticCurveTo(W*0.5,y1-22*k,W,y1+6*k);x.lineTo(W,y2-8*k);x.quadraticCurveTo(W*0.5,y2+18*k,0,y2);x.closePath();x.fill();
  runs(x,[['अब ','#fff'],['Visiting Card',YEL],[' नहीं,','#fff']],W/2,Z.b1.y,'800',Z.b1.px,1,W-90*k);
  runs(x,[['Smart Business Card!','#fff']],W/2,Z.b2.y,'800',Z.b2.px,1,W-90*k);
  /* QR frame */
  var F=Z.fr;x.fillStyle='#fff';rr(x,F.x,F.y,F.w,F.h,F.r);x.fill();x.strokeStyle=RED;x.lineWidth=F.lw;rr(x,F.x,F.y,F.w,F.h,F.r);x.stroke();
  var q=mk(10,10);window.StudioQR.draw(q,(d.o&&!/[?&]o=/.test(d.url)?d.url+(d.url.indexOf('?')>=0?'&':'?')+'o='+d.o:d.url),1400);/* 28 Dec 2026: QR carries the original LiveCard code */var qx=q.getContext('2d'),qd=qx.getImageData(0,0,q.width,q.height).data,qz=0,row=Math.round(q.height*0.12);for(var i=0;i<q.width;i++){var p=(row*q.width+i)*4;if(qd[p]<128){qz=i;break}}
  x.imageSmoothingEnabled=false;var inner=q.width-2*qz,QS=Z.qr.s;x.drawImage(q,qz,qz,inner,inner,(W-QS)/2,Z.qr.y,QS,QS);x.imageSmoothingEnabled=true;
  /* SCAN ME pill + burst lines */
  var S=Z.scan,pt=S.y-S.h/2;x.fillStyle=redG(x,W/2-S.w/2,0,W/2+S.w/2,0);rr(x,W/2-S.w/2,pt,S.w,S.h,S.h/2);x.fill();x.strokeStyle='#fff';x.lineWidth=5*k;rr(x,W/2-S.w/2,pt,S.w,S.h,S.h/2);x.stroke();
  x.fillStyle='#fff';x.textAlign='center';fnt(x,'800',S.px);x.fillText('SCAN ME',W/2,S.y+S.px*0.36);
  x.strokeStyle=RED;x.lineCap='round';x.lineWidth=11*k;[[-1],[1]].forEach(function(sd){var s=sd[0],ox=W/2+s*(S.w/2+16*k),oy=S.y+4*k;[[-158,58],[-132,50],[-182,46]].forEach(function(a){var ang=(s<0?a[0]:-180-a[0])*Math.PI/180,L=a[1]*k,r0=14*k;x.beginPath();x.moveTo(ox+Math.cos(ang)*r0,oy+Math.sin(ang)*r0);x.lineTo(ox+Math.cos(ang)*(r0+L),oy+Math.sin(ang)*(r0+L));x.stroke()})});
  /* Scan to View pill */
  var L=Z.pl,lt=L.y;x.fillStyle=redG(x,W/2-L.w/2,0,W/2+L.w/2,0,'#c40f17','#a50d14');rr(x,W/2-L.w/2,lt,L.w,L.h,L.h/2);x.fill();
  x.textAlign='center';x.fillStyle='#fff';fnt(x,'700',L.px1);x.fillText('Scan to View',W/2,lt+L.h*0.44);x.fillStyle=YEL;fnt(x,'800',L.px2);x.fillText('Your Digital Card',W/2,lt+L.h*0.86);
  /* icons */
  var I=Z.ic,items=[['Call','#1ea952','call'],['WhatsApp','#25d366','wa'],['Email','#1e88e5','mail'],['Maps','','pin'],['QR Code','#7e3fd1','qr'],['Share','#f39a1f','share']],cw=(W-60*k)/6;
  items.forEach(function(it,n){var cx=30*k+cw*(n+0.5),cy=I.y,r=I.r;
    if(n){x.strokeStyle='#c9c9c9';x.lineWidth=2*k;x.beginPath();x.moveTo(30*k+cw*n,cy-r*0.9);x.lineTo(30*k+cw*n,I.ly+4*k);x.stroke()}
    if(it[2]==='pin'){icon(x,'pin',cx,cy,r*2.3,'#e3241c')}
    else{x.fillStyle=it[1];x.beginPath();x.arc(cx,cy,r,0,Math.PI*2);x.fill();
      if(it[2]==='wa'){x.strokeStyle='#fff';x.lineWidth=r*0.11;x.beginPath();x.arc(cx,cy,r*0.6,Math.PI*0.75,Math.PI*0.66+Math.PI*2);x.stroke();x.fillStyle='#fff';x.beginPath();x.moveTo(cx-r*0.48,cy+r*0.36);x.lineTo(cx-r*0.66,cy+r*0.72);x.lineTo(cx-r*0.22,cy+r*0.56);x.closePath();x.fill();icon(x,'call',cx,cy,r*0.72,'#fff')}
      else icon(x,it[2],cx,cy,r*1.1,'#fff')}
    x.fillStyle='#1a1a1a';x.textAlign='center';fnt(x,'700',I.lp);var lb=it[0];while(x.measureText(lb).width>cw-6*k&&I.lp>10){fnt(x,'700',--I.lp)}x.fillText(lb,cx,I.ly)});
  /* footer wave */
  var fy=Z.ft.y;x.fillStyle=redG(x,0,fy,W,H,'#e3241c','#8f0a10');x.beginPath();x.moveTo(0,fy+70*k);x.bezierCurveTo(W*0.3,fy-10*k,W*0.62,fy+52*k,W,fy-14*k);x.lineTo(W,H);x.lineTo(0,H);x.closePath();x.fill();
  x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=4*k;x.beginPath();x.moveTo(0,fy+92*k);x.bezierCurveTo(W*0.3,fy+14*k,W*0.62,fy+74*k,W,fy+8*k);x.stroke();
  var fb=opt.size==='3x4'?H-34:H-40*k; /* last baseline inside the safe zone */
  if(opt.size==='3x4'){
    var gw=46;x.textAlign='left';icon(x,'globe',36+gw/2,fb-14,gw,'#fff');x.fillStyle='#fff';fnt(x,'700',40);x.fillText('livecard.in',36+gw+10,fb+1);
    x.textAlign='right';fnt(x,'700',27,1);x.fillStyle='#fff';x.fillText('Connect',W-48,fb-36);x.fillText('Grow... Go Digital!',W-34,fb)}
  else{
    var bw=W*0.6,bh=150*k,bx=24*k,by=fb-bh+22*k;x.fillStyle='rgba(120,6,10,.55)';rr(x,bx,by,bw,bh,bh/2);x.fill();
    var cxl=bx+bw/2;runs(x,[['Create Your ','#fff'],['FREE',YEL]],cxl,by+64*k,'800',46*k,1,bw-40*k);runs(x,[['Digital Business Card',YEL],[' Today!','#fff']],cxl,by+122*k,'800',42*k,1,bw-40*k);
    var gx=bx+bw+26*k,gs=50*k;icon(x,'globe',gx+gs/2,by+bh/2-4*k,gs,'#fff');x.textAlign='left';x.fillStyle='#fff';fnt(x,'700',46*k);x.fillText('livecard.in',gx+gs+10*k,by+bh/2+12*k)}
  /* tiny mark to match sticker to card when packing */
  x.globalAlpha=.7;x.fillStyle='#fff';x.textAlign='right';fnt(x,'600',Z.mini);x.fillText(String(d.slug||''),W-30*k,H-12*k);x.globalAlpha=1;
  cv.__name=String(d.slug||'card');
  return opt.bleed?bleedify(cv,BL):cv}
function bleedify(src,b){var cw=src.width,ch=src.height,cv=mk(cw+2*b,ch+2*b),x=cv.getContext('2d');x.imageSmoothingEnabled=false;
  x.drawImage(src,b,b);x.drawImage(src,0,0,cw,1,b,0,cw,b);x.drawImage(src,0,ch-1,cw,1,b,ch+b,cw,b);x.drawImage(src,0,0,1,ch,0,b,b,ch);x.drawImage(src,cw-1,0,1,ch,cw+b,b,b,ch);
  x.drawImage(src,0,0,1,1,0,0,b,b);x.drawImage(src,cw-1,0,1,1,cw+b,0,b,b);x.drawImage(src,0,ch-1,1,1,0,ch+b,b,b);x.drawImage(src,cw-1,ch-1,1,1,cw+b,ch+b,b,b);return cv}
function loadPdf(){return new Promise(function(res,rej){if(window.jspdf)return res(window.jspdf);var s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';s.onload=function(){res(window.jspdf)};s.onerror=rej;document.head.appendChild(s)})}
var MMB=BL/300*25.4; // bleed 2.03 mm
/* One PDF, one sticker per page, exact size + bleed */
async function pdf(cards,onStep,size){var Z=SIZES[size]||SIZES['4x6'],J=await loadPdf(),PW=Z.W/300*25.4+2*MMB,PH=Z.H/300*25.4+2*MMB,doc=new J.jsPDF({unit:'mm',format:[PW,PH],orientation:'portrait',compress:true}),n=0;
  for(var i=0;i<cards.length;i++){if(onStep)onStep(i+1,cards.length);var cv;try{cv=await draw(cards[i],{bleed:true,size:size})}catch(e){continue}if(n)doc.addPage([PW,PH],'portrait');doc.addImage(cv.toDataURL('image/jpeg',0.96),'JPEG',0,0,PW,PH,undefined,'NONE');n++}
  if(!n)throw new Error('none');return doc.output('blob')}
function b64(blob){return new Promise(function(res){var fr=new FileReader();fr.onload=function(){res(String(fr.result).split(',')[1])};fr.readAsDataURL(blob)})}
async function keep(blob,fn,mime){if(window.ViNative&&ViNative.saveFile){try{return ViNative.saveFile(await b64(blob),fn,mime)||''}catch(e){return ''}}
  if(window.ViNative&&ViNative.save&&mime==='image/png'){try{return ViNative.save(await b64(blob),fn.replace(/\.png$/,''))?'app':''}catch(e){return ''}}
  if(!window.ViNative){try{var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fn;document.body.appendChild(a);a.click();a.remove();return 'web'}catch(e){}}return ''}
function el(t,css,tx){var e=document.createElement(t);if(css)e.style.cssText=css;if(tx!=null)e.textContent=tx;return e}
function btn(t,bg,fn){var b=el('button','margin:6px 6px 0 0;padding:9px 12px;border:0;border-radius:10px;font-weight:700;font-size:14px;min-height:40px;width:auto;color:#fff;background:'+bg,t);b.type='button';b.onclick=fn;return b}
function shareBtn(box,blob,fn,mime,uri){box.appendChild(btn('📤 शेयर करें','#7a0a10',async function(){if(uri&&uri!=='web'&&uri!=='app'&&window.ViNative&&ViNative.shareFile){ViNative.shareFile(uri,mime);return}
  var f=new File([blob],fn,{type:mime});if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:fn})}catch(e){}}}))}
/* UI: make the PDF (and a PNG when it is one card), save to phone, offer Share. box = element for messages. */
async function save(cards,box,name,size){size=SIZES[size]?size:'4x6';box.textContent='';cards=(cards||[]).filter(function(c){return c&&(c.design_id||c.id||c.slug)});if(!cards.length){box.textContent='कोई कार्ड नहीं';return}
  var lab=size==='3x4'?'3 × 4 इंच':'4 × 6 इंच',st=el('div','font-size:14px;margin-top:6px','⏳ QR स्टिकर PDF बन रहा है ('+lab+')…');box.appendChild(st);var blob;
  try{blob=await pdf(cards,function(i,n){if(n>1)st.textContent='⏳ QR स्टिकर PDF बन रहा है ('+lab+')… '+i+'/'+n},size)}catch(e){st.textContent='❌ स्टिकर नहीं बन पाया';return}
  var fn=String((name||'livecard-qr-sticker')+'-'+size).replace(/[^a-zA-Z0-9-_]+/g,'-').slice(0,64)+'.pdf',uri=await keep(blob,fn,'application/pdf');
  st.textContent=uri?'✅ स्टिकर PDF सेव हुआ ('+cards.length+' · '+lab+', 300 dpi, 2 mm bleed) · '+fn:(window.ViNative?'❗ PDF सेव करने के लिए नया LiveCard ऐप चाहिए':'❌ सेव नहीं हुआ');
  shareBtn(box,blob,fn,'application/pdf',uri);
  if(cards.length===1)box.appendChild(btn('🖼️ PNG भी','#1d4ed8',async function(){var b=this,c=await draw(cards[0],{size:size});var pb=await new Promise(function(r){c.toBlob(r,'image/png')});var u=await keep(pb,fn.replace(/\.pdf$/,'.png'),'image/png');b.textContent=u?'✅ PNG सेव हुआ':'❌ नहीं हुआ'}))}
/* Size picker + make button. Calls save() with the chosen size (4x6 default, remembered). */
function picker(box,getCards,name){var cur=(function(){try{return localStorage.getItem('lc_stk_size')||'4x6'}catch(e){return '4x6'}})();box.textContent='';
  var row=el('div','display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px'),out=el('div','');
  [['4x6','4 × 6 इंच (बड़ा)'],['3x4','3 × 4 इंच (छोटा)']].forEach(function(z){var b=btn((cur===z[0]?'● ':'○ ')+z[1],cur===z[0]?'#a50d14':'#9ca3af',async function(){try{localStorage.setItem('lc_stk_size',z[0])}catch(e){}cur=z[0];row.querySelectorAll('button').forEach(function(x){x.disabled=true});await save(await getCards(),out,name,z[0]);row.querySelectorAll('button').forEach(function(x){x.disabled=false})});row.appendChild(b)});
  box.appendChild(el('div','font-size:13px;font-weight:700;margin-top:6px','🏷️ स्टिकर का साइज़ चुनें (PDF बनेगी):'));box.appendChild(row);box.appendChild(out)}
var LCSticker={init:function(sb){SB=sb;return LCSticker},draw:draw,pdf:pdf,save:save,picker:picker,SIZES:SIZES,Path2D:null,mk:null,loadImg:null,noFonts:false};
window.LCSticker=LCSticker;
})();
