// Fasa 0: halaman Hello + semak /api/health + daftar service worker.
const el = document.getElementById('status');
fetch('/api/health').then((r) => r.json()).then((d) => {
  el.textContent = d.ok ? `OK (${d.jadual} jadual dalam D1)` : 'Ralat pangkalan data';
}).catch(() => { el.textContent = 'Tiada sambungan'; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
