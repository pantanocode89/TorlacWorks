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
  await db.runTransaction(async tx=>{const snap=await tx.get(ref);if(!snap.exists)fail('not-found','Licencni ključ nije pronađen.');const license=snap.data();if(license.revoked)fail('permission-denied','Licenca je opozvana.');if(license.deviceId&&license.deviceId!==deviceId)fail('permission-denied','Ovaj ključ je već vezan za drugi uređaj. Za novi uređaj zatražite novi ključ od administratora.');tx.set(ref,{uid,deviceId,activatedAt:license.activatedAt||FieldValue.serverTimestamp(),lastVerifiedAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()},{merge:true});});
  return {ok:true,licenseId:ref.id};
});
exports.verifyEntitlement=onCall({region:REGION},async request=>{
  const uid=caller(request),{deviceId,licenseId}=request.data||{};if(!validDevice(deviceId)||typeof licenseId!=='string'||!/^[a-f0-9]{64}$/.test(licenseId))fail('invalid-argument','Neispravna licenca ili uređaj.');
  const ref=db.collection('licenses').doc(licenseId),snap=await ref.get(),license=snap.data();if(!license||license.revoked||license.uid!==uid||license.deviceId!==deviceId)fail('permission-denied','Nema aktivne licence za ovaj uređaj.');await ref.update({lastVerifiedAt:FieldValue.serverTimestamp()});return {ok:true,licensedTo:license.customer};
});
exports.adminCreateLicense=onCall({region:REGION},async request=>{
  administrator(request);const key=String(request.data?.key||'').trim();if(key.length<12)fail('invalid-argument','Licencni ključ je prekratak.');
  await db.collection('licenses').doc(hash(key)).create({customer:'Vecko Sokolović',revoked:false,createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});return {ok:true};
});
exports.adminSetRevocation=onCall({region:REGION},async request=>{
  administrator(request);const key=String(request.data?.key||'').trim();if(!key)fail('invalid-argument','Nedostaje licencni ključ.');
  await db.collection('licenses').doc(hash(key)).update({revoked:request.data?.revoked===true,updatedAt:FieldValue.serverTimestamp()});return {ok:true};
});
exports.adminResetDevice=onCall({region:REGION},async request=>{
  administrator(request);const key=String(request.data?.key||'').trim(),deviceId=request.data?.deviceId;if(!key||!validDevice(deviceId))fail('invalid-argument','Nedostaju podaci o licenci ili uređaju.');
  const ref=db.collection('licenses').doc(hash(key)),snap=await ref.get();if(!snap.exists)fail('not-found','Licencni ključ nije pronađen.');if(snap.data().deviceId!==deviceId)fail('not-found','Ovaj uređaj nije vezan za taj ključ.');await ref.update({deviceId:FieldValue.delete(),uid:FieldValue.delete(),activatedAt:FieldValue.delete(),lastVerifiedAt:FieldValue.delete(),updatedAt:FieldValue.serverTimestamp()});return {ok:true};
});
// Grant the owner custom claim {admin:true} once with the Admin SDK. All license data remains inaccessible from clients.
