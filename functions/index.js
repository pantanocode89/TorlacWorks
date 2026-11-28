const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {initializeApp}=require('firebase-admin/app');
const {getFirestore,FieldValue}=require('firebase-admin/firestore');
const crypto=require('crypto');
initializeApp(); const db=getFirestore(); const REGION='europe-west1';
const fail=(code,message)=>{throw new HttpsError(code,message)};
const hash=key=>crypto.createHash('sha256').update(String(key).trim().toUpperCase()).digest('hex');
const caller=request=>{if(!request.auth)fail('unauthenticated','Prijavite se ponovo.');return request.auth.uid};
const administrator=request=>{caller(request);if(request.auth.token.admin!==true)fail('permission-denied','Samo administrator može upravljati licencama.')};
const validDevice=id=>typeof id==='string'&&/^[a-zA-Z0-9-]{16,80}$/.test(id);
exports.activateLicense=onCall({region:REGION},async request=>{
  const uid=caller(request),{key,deviceId}=request.data||{}; if(!validDevice(deviceId)||typeof key!=='string')fail('invalid-argument','Neispravni podaci za aktivaciju.');
  const ref=db.collection('licenses').doc(hash(key));
  await db.runTransaction(async tx=>{const snap=await tx.get(ref);if(!snap.exists)fail('not-found','Licencni ključ nije pronađen.');if(snap.data().revoked)fail('permission-denied','Licenca je opozvana.');const devices=ref.collection('devices'),device=devices.doc(hash(deviceId)),existing=await tx.get(device);if(!existing.exists){const all=await tx.get(devices);if(all.size>=2)fail('resource-exhausted','Licenca već koristi dva uređaja. Administrator može resetovati uređaj.');}tx.set(device,{uid,deviceId,activatedAt:existing.exists?existing.data().activatedAt:FieldValue.serverTimestamp(),lastVerifiedAt:FieldValue.serverTimestamp()},{merge:true});tx.update(ref,{updatedAt:FieldValue.serverTimestamp()});});
  return {ok:true};
});
exports.verifyEntitlement=onCall({region:REGION},async request=>{
  const uid=caller(request),{deviceId}=request.data||{};if(!validDevice(deviceId))fail('invalid-argument','Neispravan uređaj.');
  const query=await db.collectionGroup('devices').where('uid','==',uid).where('deviceId','==',deviceId).limit(1).get();if(query.empty)fail('permission-denied','Nema aktivne licence za ovaj uređaj.');
  const device=query.docs[0].ref,ref=device.parent.parent,license=(await ref.get()).data();if(!license||license.revoked)fail('permission-denied','Licenca je opozvana.');await device.update({lastVerifiedAt:FieldValue.serverTimestamp()});return {ok:true};
});
exports.adminCreateLicense=onCall({region:REGION},async request=>{
  administrator(request);const key=String(request.data?.key||'').trim();if(key.length<12)fail('invalid-argument','Licencni ključ je prekratak.');
  await db.collection('licenses').doc(hash(key)).create({revoked:false,createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});return {ok:true};
});
exports.adminSetRevocation=onCall({region:REGION},async request=>{
  administrator(request);const key=String(request.data?.key||'').trim();if(!key)fail('invalid-argument','Nedostaje licencni ključ.');
  await db.collection('licenses').doc(hash(key)).update({revoked:request.data?.revoked===true,updatedAt:FieldValue.serverTimestamp()});return {ok:true};
});
exports.adminResetDevice=onCall({region:REGION},async request=>{
  administrator(request);const key=String(request.data?.key||'').trim(),deviceId=request.data?.deviceId;if(!key||!validDevice(deviceId))fail('invalid-argument','Nedostaju podaci o licenci ili uređaju.');
  await db.collection('licenses').doc(hash(key)).collection('devices').doc(hash(deviceId)).delete();return {ok:true};
});
// Grant the owner custom claim {admin:true} once with the Admin SDK. All license data remains inaccessible from clients.
