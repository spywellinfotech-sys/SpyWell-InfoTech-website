/* LiveCard 23 Dec 2026: login / sign-up codes and links go out only by Brevo (edge function lc-otp) from LiveCard <admin@livecard.in>.
   John: "Agar Zoho Se jate the to vo Brevo se bhijwa do", "Aage ke liye". Supabase Auth's own mail (old Zoho info@) is not used at all:
   if lc-otp fails, the person sees a clear message and the admin gets an alert (lc-otp logs it, hourly check turns red). */
(function(){var F='https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-otp',K='sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
async function call(body){var ac=window.AbortController?new AbortController():null,t=ac?setTimeout(function(){ac.abort()},25000):0;
  try{var r=await fetch(F,{method:'POST',headers:{'content-type':'application/json',apikey:K},body:JSON.stringify(body),signal:ac?ac.signal:undefined});var j={};try{j=await r.json()}catch(e){}return {st:r.status,j:j||{}}}
  catch(e){return {st:0,j:{}}}finally{if(t)clearTimeout(t)}}
async function call2(body){var r=await call(body);if(r.st===0||(r.st>=500&&!r.j.code)){await new Promise(function(z){setTimeout(z,1500)});r=await call(body);if(r.j.code==='wait')r={st:200,j:{ok:true}}}return r} /* a retry that hits the 45 s rule means the first try did go out */
var RATE={message:'rate limit: too many requests, try again after some seconds'};
var FAIL={message:'ईमेल अभी नहीं जा सकी। 2 मिनट बाद दोबारा कोशिश करें, या "Google से लॉगिन" दबाएँ।'};
function bad(r){if(r.j.code==='wait'||r.j.code==='rate'||r.j.code==='daily')return {error:RATE};if(r.j.code==='bad_email')return {error:{message:'ईमेल पता सही लिखें'}};return {error:FAIL}}
window.lcOtpSend=async function(sb,email,data,redirect){var r=await call2({action:'send',email:email,data:data||{},redirect:redirect||''});return r.j.ok?{error:null,via:'brevo'}:bad(r)};
window.lcRecover=async function(sb,email,redirect){var r=await call2({action:'recover',email:email,redirect:redirect||''});return r.j.ok?{error:null}:bad(r)};
window.lcSignup=async function(sb,email,password,data,redirect){var r=await call2({action:'signup',email:email,password:password,data:data||{},redirect:redirect||''});
  if(r.j.ok)return {ok:true};if(r.j.code==='exists')return {exists:true};if(r.j.code==='weak')return {error:{message:'Password should be at least 6 characters'}};return bad(r)};
})();
