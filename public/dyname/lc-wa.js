/* LiveCard: floating WhatsApp help button on the livecard.in info pages */
(function(){try{
  if(window.__lcWa)return;window.__lcWa=1;
  var N='919837900303';
  function msg(){var l=(document.documentElement.lang||'en').slice(0,2);
    return l==='hi'?'नमस्ते, मुझे LiveCard पर अपना डिजिटल कार्ड बनवाना है।':'Hi, I want to make my digital card on LiveCard.'}
  function add(){
    if(document.getElementById('lcwa'))return;
    var a=document.createElement('a');a.id='lcwa';a.target='_blank';a.rel='noopener';
    a.setAttribute('aria-label','Chat with LiveCard on WhatsApp');
    a.innerHTML='<svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><path fill="#fff" d="M16 3C9 3 3.3 8.6 3.3 15.6c0 2.4.7 4.7 1.9 6.7L3 29l6.9-2.2c1.9 1 4 1.6 6.1 1.6 7 0 12.7-5.7 12.7-12.7S23 3 16 3zm0 23.1c-1.9 0-3.8-.5-5.4-1.5l-.4-.2-4.1 1.3 1.3-4-.3-.4c-1.1-1.7-1.7-3.7-1.7-5.7C5.4 9.8 10.2 5.1 16 5.1s10.6 4.7 10.6 10.5S21.8 26.1 16 26.1zm5.8-7.9c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.3-.5-2.5-1.6-.9-.8-1.6-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.5-.6c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.2-1.2 2.9s1.2 3.4 1.4 3.6c.2.2 2.4 3.7 5.9 5.2 2.9 1.1 3.5.9 4.1.9.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.2-.3-.3-.6-.4z"/></svg>';
    var s=a.style;s.cssText='position:fixed;right:16px;bottom:18px;z-index:60;width:56px;height:56px;border-radius:50%;background:#25D366;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,0,0,.25);text-decoration:none';
    function place(){var st=document.querySelector('.sticky');var h=st&&getComputedStyle(st).position==='fixed'?st.offsetHeight:0;s.bottom=(h?h+12:18)+'px'}
    function href(){a.href='https://wa.me/'+N+'?text='+encodeURIComponent(msg())}
    href();place();
    a.addEventListener('click',function(){href();try{if(window.lcTrack)lcTrack('whatsapp_help',{page:location.pathname})}catch(e){}});
    addEventListener('resize',place);
    document.body.appendChild(a);
  }
  function soc(){
    if(document.getElementById('lcsoc')||document.querySelector('a[href*="instagram.com/livecard_in"]'))return;
    var L=[['Facebook','https://www.facebook.com/livecard.in','#1877f2'],['Instagram','https://www.instagram.com/livecard_in/','#e1306c'],['YouTube','https://www.youtube.com/@livecard_in','#ff0000']];
    var d=document.createElement('div');d.id='lcsoc';d.style.cssText='display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center;padding:14px 12px;font:600 14px system-ui,sans-serif';
    var t=document.createElement('span');t.textContent='Follow LiveCard:';t.style.color='#555';d.appendChild(t);
    L.forEach(function(x){var a=document.createElement('a');a.href=x[1];a.target='_blank';a.rel='noopener me';a.textContent=x[0];a.style.cssText='background:'+x[2]+';color:#fff;text-decoration:none;border-radius:999px;padding:6px 14px';d.appendChild(a)});
    var f=document.querySelector('footer');if(f&&f.parentNode)f.parentNode.insertBefore(d,f);else document.body.appendChild(d);
  }
  function go(){add();soc()}
  if(document.body)go();else document.addEventListener('DOMContentLoaded',go);
}catch(e){}})();
