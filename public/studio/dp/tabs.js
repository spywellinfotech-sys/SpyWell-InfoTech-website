/* Dec 28 2026 (John): "Ye dono Items Aaj ka post me hi Ho jane chahiye" — one tab bar on
   आज का पोस्ट, ऑफ़र / शुभकामना पोस्ट and दुकान का वीडियो pages. */
(function(){
  var P=location.pathname, cur=/\/studio\/greeting\/?$/.test(P)?'gr':/\/studio\/video\/?$/.test(P)?'vd':'dp';
  var T=[
   ['dp','/studio/today/','आज का पोस्ट','<rect x="4" y="6" width="24" height="22" rx="4"/><path d="M4 12h24M11 3v6M21 3v6"/><path d="M16 17.5c-1.4-2-4.6-.7-3.4 1.9.7 1.4 3.4 3.3 3.4 3.3s2.7-1.9 3.4-3.3c1.2-2.6-2-3.9-3.4-1.9z" fill="currentColor" stroke="none"/>'],
   ['gr','/studio/greeting/','ऑफ़र / शुभकामना','<path d="M5 15l14-8v18L5 18z"/><path d="M19 10c3 0 5 2 5 5s-2 5-5 5"/><path d="M8 18l2 7h3l-1.5-6.5"/>'],
   ['vd','/studio/video/','दुकान का वीडियो','<rect x="3" y="8" width="18" height="16" rx="3"/><path d="M21 13l7-4v14l-7-4z"/><path d="M10 13l5 3-5 3z" fill="currentColor" stroke="none"/>']];
  var css='.dptabs{display:flex;gap:6px;max-width:980px;margin:10px auto 0;padding:0 12px;box-sizing:border-box}'+
   '.dptabs a{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:3px;padding:9px 4px 8px;border-radius:14px;text-decoration:none;'+
   'background:#fff;color:#5b2330;border:1.5px solid #f0dfe3;font:700 12.5px/1.25 system-ui,"Noto Sans Devanagari",sans-serif;text-align:center;box-shadow:0 2px 8px rgba(139,26,43,.06);transition:transform .15s}'+
   '.dptabs a:active{transform:scale(.97)}.dptabs svg{width:24px;height:24px;flex:none}'+
   '.dptabs a.on{color:#fff;border-color:transparent;background:linear-gradient(135deg,#d4141c,#8b1a2b);box-shadow:0 6px 16px rgba(139,26,43,.28)}'+
   '.dptabs span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}';
  function mk(){
    if(document.getElementById('dptabs'))return;
    var top=document.querySelector('.top');if(!top)return;
    var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
    var n=document.createElement('nav');n.id='dptabs';n.className='dptabs notranslate';
    T.forEach(function(t){var a=document.createElement('a');a.href=t[1];if(t[0]===cur){a.className='on';a.setAttribute('aria-current','page')}
      a.innerHTML='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'+t[3]+'</svg><span>'+t[2]+'</span>';
      a.onclick=function(e){if(t[0]===cur){e.preventDefault();return}e.preventDefault();location.replace(t[1])};n.appendChild(a)});
    top.parentNode.insertBefore(n,top.nextSibling);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mk);else mk();
})();
