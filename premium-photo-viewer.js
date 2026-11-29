/* Full-screen local album browsing and recoverable photo deletion. */
(() => {
  'use strict';
  const app=()=>window.TorlacApp;
  const urls=new Map();
  async function photoSource(photo){
    if(typeof photo==='string')return photo;
    if(photo.src)return photo.src;
    if(urls.has(photo.id))return urls.get(photo.id);
    const items=await TorlacStore.photosForJob(photo.jobId||'');
    items.forEach(item=>urls.set(item.id,item.url));
    return urls.get(photo.id)||'';
  }
  window.premiumPhotoView=async (jobId,index)=>{
    const job=app().db.jobs.find(item=>item.id===jobId);if(!job)return;
    const photos=job.photos||[],photo=photos[index];if(!photo)return;
    const src=typeof photo==='string'?photo:(photo.src||(()=>'')());
    let url=src;
    if(!url&&photo.id){const list=await TorlacStore.photosForJob(jobId);list.forEach(item=>urls.set(item.id,item.url));url=urls.get(photo.id)||''}
    const modal=document.getElementById('modal'),previous=(index-1+photos.length)%photos.length,next=(index+1)%photos.length;
    modal.innerHTML=`<section class="photo-view" tabindex="-1"><img src="${app().esc(url)}" alt="Fotografija posla"><div class="dialog-actions"><button type="button" onclick="premiumPhotoView('${jobId}',${previous})" ${photos.length<2?'disabled':''}>← Prethodna</button><button type="button" onclick="premiumPhotoView('${jobId}',${next})" ${photos.length<2?'disabled':''}>Sledeća →</button><button type="button" onclick="premiumPhotoRemove('${jobId}',${index})">Obriši</button><button type="button" onclick="album('${jobId}')">Nazad u album</button></div></section>`;
    modal.showModal();
    const view=modal.querySelector('.photo-view');let startX=0;
    view.addEventListener('touchstart',event=>{startX=event.changedTouches[0].clientX},{passive:true});
    view.addEventListener('touchend',event=>{const delta=event.changedTouches[0].clientX-startX;if(Math.abs(delta)>50)window.premiumPhotoView(jobId,delta>0?previous:next)},{passive:true});
  };
  window.premiumPhotoRemove=async (jobId,index)=>{
    if(!await TorlacUI.confirm({title:'Obrisati fotografiju?',message:'Fotografija će biti uklonjena iz ovog posla.',confirmText:'Obriši',danger:true}))return;
    const job=app().db.jobs.find(item=>item.id===jobId),photo=job.photos[index];
    if(photo&&typeof photo==='object'&&photo.id)await TorlacStore.removePhoto(photo.id);
    job.photos.splice(index,1);app().save();window.album(jobId);
  };
})();
