/* A new application shell never interrupts an active form. */
(() => {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  navigator.serviceWorker.ready.then(registration => {
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state !== 'installed' || !navigator.serviceWorker.controller) return;
        const banner = document.createElement('button');
        banner.type = 'button';
        banner.className = 'update-banner';
        banner.textContent = 'Nova verzija je spremna — osveži kada završiš unos';
        banner.onclick = () => location.reload();
        document.body.append(banner);
      });
    });
  }).catch(() => undefined);
})();
