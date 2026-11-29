/* Explicit drafts never replace a newly requested job. */
(() => {
  const app=()=>window.TorlacApp,esc=value=>app().esc(value);
  const baseRender=window.render;
  window.render=function(){
    baseRender();
    if(app().page!=='Poslovi'||app().selected)return;
    const drafts=app().db.drafts||[];
    if(!drafts.length)return;
    const root=document.getElementById('app');
    root.insertAdjacentHTML('afterbegin',`<section class="card draft-section"><h2>Nacrti</h2><p class="muted">Nacrti se otvaraju samo kada ih sami izaberete.</p>${drafts.map(draft=>`<button class="moreitem" onclick="openDraft('${draft.id}')">${esc((draft.works||[]).join(', ')||'Novi posao')} · sačuvano ${new Date(draft.savedAt).toLocaleString('sr-Latn')}</button>`).join('')}</section>`);
  };
  window.render();
})();
