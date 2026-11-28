// A simple local PIN gate for Vecko's private PWA. This is a sharing deterrent, not server-side licensing.
const PIN_HASH='d4054ba24788897995d527a8667332317f68dad24fc0748621d4d953dc18b07e';
const pinForm=document.querySelector('#unlockApp'),pinMessage=document.querySelector('#licenseMessage');
const digest=async value=>{const bytes=new TextEncoder().encode(value);const hash=await crypto.subtle.digest('SHA-256',bytes);return [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('')};
const unlock=()=>{document.body.classList.remove('license-locked');document.querySelector('#licenseGate').remove();window.dispatchEvent(new Event('torlac-license-ready'))};
pinForm.addEventListener('submit',async event=>{event.preventDefault();pinMessage.textContent='Provjera PIN-a…';const pin=new FormData(pinForm).get('pin');if(await digest(pin)===PIN_HASH){unlock()}else{pinMessage.textContent='PIN nije ispravan. Pokušajte ponovo.';pinForm.elements.pin.value='';pinForm.elements.pin.focus()}});
