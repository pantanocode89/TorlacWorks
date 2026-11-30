// v21: uvod pri SVAKOM pokretanju, pre nego što se aplikacija vidi.
// Redosled: neonski znak se iscrtava → "Torlac Solutions" → "Founded by Milos Pantic" → aplikacija.
// Dodir preskače. Automatski testovi (webdriver) ga preskaču odmah.
(() => {
  // v22: tamna tema je podrazumevana; svetla samo ako je izabrana u Podešavanjima.
  try { if (localStorage.twtheme !== 'light') document.body.classList.add('dark'); } catch (e) { document.body.classList.add('dark'); }
  const intro = document.getElementById('intro');
  const done = () => { window.torlacIntroDone = true; window.dispatchEvent(new Event('torlac-intro-done')); };
  if (!intro) { done(); return; }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (navigator.webdriver) { intro.remove(); done(); return; }
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    intro.classList.add('v21i-out');
    setTimeout(() => { intro.remove(); done(); }, reduced ? 0 : 520);
  };
  intro.classList.add('v21i-play');
  intro.addEventListener('click', close);
  setTimeout(close, reduced ? 1200 : 3300);
})();
