{ // las llaves evitan el choque con el APP de config.js
// Tarjeta «instalar esta app». Cambia solo este bloque:
const APP = {
  nombre: 'Surco',                        // nombre que verá la gente
  icono: 'icono-192.png',                 // el mismo icono del manifest
  frase: 'Se abre como una app y las fichas se leen sin conexión.', // una frase corta
  color: '#7a531b', colorOscuro: '#d9b26f',
  espera: 6000,                           // milisegundos hasta que aparece
  diasSinMolestar: 14,                    // si la cierran
  abajo: 10,                              // súbelo (p. ej. 68) si tienes una barra fija abajo
};
(() => {
  const ua = navigator.userAgent, K = 'instalar:' + location.pathname;
  const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  // navegadores dentro de otras apps: ahí no se puede instalar
  const dentro = /FBAN|FBAV|Instagram|LinkedInApp|Line\/|Twitter|TikTok|Snapchat|; wv\)/i.test(ua) || (ios && !/Safari\//.test(ua));
  let aviso = null, hecho = false;

  document.head.insertAdjacentHTML('beforeend', `<style>
#inst{--f:#F7F4EE;--t:#1A1A1A;--s:#5C574F;--l:#D6D0C4;--k:#EDE6D8;--c:${APP.color};position:fixed;left:10px;right:10px;bottom:calc(${APP.abajo}px + env(safe-area-inset-bottom));max-width:440px;margin:0 auto;z-index:9999;box-sizing:border-box;padding:14px;display:flex;flex-direction:column;gap:12px;background:var(--f);color:var(--t);border:1px solid var(--l);border-radius:18px;box-shadow:0 12px 40px rgba(0,0,0,.24);font:14px/1.4 system-ui,-apple-system,sans-serif;transition:transform .6s cubic-bezier(.32,.72,0,1),opacity .4s,visibility 0s}
@media (prefers-color-scheme:dark){#inst{--f:#151412;--t:#EEE9E0;--s:#A9A297;--l:#35322D;--k:#211F1B;--c:${APP.colorOscuro}}}
#inst.off{transform:translateY(calc(100% + 40px));opacity:0;visibility:hidden;transition:transform .45s,opacity .3s,visibility 0s .45s}
@media (prefers-reduced-motion:reduce){#inst,#inst.off{transition:none}}
#inst .tp{display:flex;align-items:center;gap:12px}#inst img{flex:none;width:48px;height:48px;border-radius:11px}
#inst .tx{flex:1;min-width:0}#inst .tx b{display:block;font-size:17px;line-height:1.2}#inst .tx small{display:block;font-size:13px;color:var(--s)}
#inst button{font:inherit;border:0;background:none;color:inherit;cursor:pointer}
#inst .x{flex:none;width:44px;height:44px;margin:-8px -8px 0 0;align-self:flex-start;display:grid;place-items:center;color:var(--s)}
#inst .go{min-height:46px;border-radius:23px;background:var(--c);color:var(--f);font-weight:600;font-size:15px}
#inst ol{list-style:none;margin:0;padding:12px 0 2px;border-top:1px solid var(--l);display:flex;flex-direction:column;gap:10px}
#inst li{display:grid;grid-template-columns:32px minmax(0,1fr);gap:10px;align-items:center}
#inst li svg{box-sizing:border-box;width:32px;height:32px;padding:6px;border-radius:9px;background:var(--k);color:var(--c)}
#inst [hidden]{display:none}</style>`);
  document.body.insertAdjacentHTML('beforeend', `<section id="inst" class="off" role="dialog" aria-hidden="true"><div class="tp"><img alt=""><div class="tx"><b></b><small></small></div><button class="x" type="button" aria-label="Ahora no"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><button class="go" type="button" hidden>Instalar</button><ol hidden></ol></section>`);
  const caja = document.getElementById('inst'), q = (s) => caja.querySelector(s);
  caja.setAttribute('aria-label', 'Instalar ' + APP.nombre); q('img').src = APP.icono; q('b').textContent = `Ten ${APP.nombre} a mano`;

  const I = { compartir: '<path d="M12 3v12M8 6.5L12 3l4 3.5M6 10.5H5v10h14v-10h-1"/>', mas: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', brujula: '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>', puntos: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>' };
  const paso = (i, t) => `<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[i]}</svg><span>${t}</span></li>`;
  const puede = () => !instalada() && !hecho && !!(aviso || ios || android);
  const enlace = () => document.querySelectorAll('[data-instalar]').forEach((b) => { b.hidden = !puede(); });

  function abre() {
    if (!puede()) return;
    const ol = q('ol'), tx = q('small'); q('.go').hidden = !aviso; ol.hidden = !!aviso;
    if (aviso) tx.textContent = APP.frase;
    else if (dentro) { tx.textContent = 'Desde aquí no se puede instalar.'; ol.innerHTML = paso('brujula', `Abre esta página en <b>${ios ? 'Safari' : 'Chrome'}</b> desde el menú de esta ventana y te ayudamos a instalarla.`); }
    else if (ios) { tx.textContent = 'Se hace en unos segundos.'; ol.innerHTML = paso('compartir', 'Pulsa <b>Compartir</b>. Si no lo ves, está dentro de <b>···</b>') + paso('mas', 'Elige <b>Añadir a pantalla de inicio</b>') + paso('ok', 'Pulsa <b>Añadir</b>, sin cambiar nada'); }
    else { tx.textContent = 'Se hace en unos segundos.'; ol.innerHTML = paso('puntos', 'Abre el menú <b>⋮</b> del navegador') + paso('mas', 'Elige <b>Instalar app</b> o <b>Añadir a pantalla de inicio</b>'); }
    caja.classList.remove('off'); caja.setAttribute('aria-hidden', 'false');
  }
  function cierra(dias) { caja.classList.add('off'); caja.setAttribute('aria-hidden', 'true'); try { localStorage.setItem(K, String(Date.now() + dias * 864e5)); } catch (e) {} }
  const libre = () => { try { return Date.now() > Number(localStorage.getItem(K) || 0); } catch (e) { return true; } };

  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); aviso = e; enlace(); });
  addEventListener('appinstalled', () => { hecho = true; cierra(3650); enlace(); });
  q('.x').addEventListener('click', () => cierra(APP.diasSinMolestar));
  q('.go').addEventListener('click', async () => { const p = aviso; aviso = null; cierra(APP.diasSinMolestar); try { await p.prompt(); } catch (e) {} enlace(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !caja.classList.contains('off')) cierra(APP.diasSinMolestar); });
  document.addEventListener('click', (e) => { if (e.target.closest?.('[data-instalar]')) abre(); });
  enlace();
  setTimeout(() => { if (libre()) abre(); }, APP.espera);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
}
