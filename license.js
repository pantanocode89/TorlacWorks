// Firebase Hosting supplies this file after setup. No license decision is made in browser code.
const message=document.querySelector('#licenseMessage'), form=document.querySelector('#activateLicense');
const say=(text,canActivate=false)=>{message.textContent=text;form.hidden=!canActivate};
const deviceId=(()=>{let id=localStorage.twDeviceId;if(!id){id=crypto.randomUUID();localStorage.twDeviceId=id}return id})();
async function boot(){
  try{
    const config=await fetch('/__/firebase/init.json',{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject());
    const [{initializeApp},{getAuth,signInAnonymously},{getFunctions,httpsCallable}]=await Promise.all([
      import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js')
    ]);
    const app=initializeApp(config),auth=getAuth(app),functions=getFunctions(app,'europe-west1');
    if(!auth.currentUser)await signInAnonymously(auth);
    const verify=httpsCallable(functions,'verifyEntitlement'),activate=httpsCallable(functions,'activateLicense');
    const unlock=()=>{document.body.classList.remove('license-locked');document.querySelector('#licenseGate').remove();window.dispatchEvent(new Event('torlac-license-ready'))};
    try{await verify({deviceId,licenseId:localStorage.twLicenseId});unlock()}catch{say('Unesite licencni ključ koji ste dobili od administratora za ovaj uređaj.',true)}
    form.onsubmit=async e=>{e.preventDefault();say('Aktivacija licence…');try{const result=await activate({key:new FormData(form).get('key'),deviceId});localStorage.twLicenseId=result.data.licenseId;unlock()}catch(err){say(err.message||'Aktivacija nije uspela.',true)}};
  }catch{say('Licencni servis još nije podešen. Obratite se administratoru.');}
}
boot();
