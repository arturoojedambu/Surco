{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),arr=x=>Array.isArray(x)?x:[];
const url=u=>{try{const x=new URL(u);return x.protocol==='https:'?x.href:''}catch{return''}};
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const sinRem=t=>String(t).replace(/\s+[-(\[][^-(\[]*\b(remaster(ed|izad[oa])?|\d{4} mix)\b.*$/i,'');
const sinEd=t=>sinRem(t).replace(/\s+[([][^)\]]*\b(edition|edici[oó]n|anniversary|aniversario|deluxe|expanded|version|versi[oó]n)\b[^)\]]*[)\]]\s*$/i,'');
/* La interrogación final cuenta: «In the Flesh?» e «In the Flesh» son canciones distintas. */
const clave=c=>{let h=5381,g=52711;for(const x of norm(sinRem(c.titulo))+(/\?\s*$/.test(sinRem(c.titulo))?'?':'')+'|'+norm(c.artista)){h=(h*33^x.codePointAt(0))>>>0;g=(g*31^x.codePointAt(0))>>>0}return 'c'+h.toString(36)+g.toString(36)};
const quieto=matchMedia('(prefers-reduced-motion:reduce)');
let suena=null,vista=null,biblio=new Map(),libLista=false,vinilos=new Map(),prensado='',timer,leyendo=false,espia,brTimer,siguiendo=true,caps=[];

/* Transición continua entre canciones; sin soporte, el cambio es directo. */
function suave(fn,origen){
  if(!document.startViewTransition||quieto.matches||document.hidden)return fn();
  if(origen){$('disco').style.viewTransitionName='none';origen.style.viewTransitionName='disco'}
  const t=document.startViewTransition(()=>{if(origen)origen.style.viewTransitionName='';$('disco').style.viewTransitionName='';fn()});
  t.ready.catch(()=>{});t.finished.catch(()=>{})}

/* El plato arranca y se detiene con inercia. */
let vel=0,meta=0,ang=0,antesT=0,rueda=0;
function paso(t){const dt=Math.min(50,t-antesT);antesT=t;vel+=(meta-vel)*(1-Math.exp(-dt/650));ang=(ang+vel*dt/1000)%360;
  if(scrollY<innerHeight)$('gira').style.transform=`rotate(${ang.toFixed(2)}deg)`;
  if(meta||vel>.5)rueda=requestAnimationFrame(paso);else{rueda=0;vel=0}}
/* Gira la canción elegida a mano; la que venía de Spotify se para cuando Spotify para. */
let ultima='';const gira=()=>plato(!!vista&&(suena&&clave(suena)===clave(vista)?suena.sonando:clave(vista)!==ultima));
function plato(on){$('hero').classList.toggle('suena',on);meta=on&&!quieto.matches?110:0;if(!rueda&&meta){antesT=performance.now();rueda=requestAnimationFrame(paso)}}

function error(t,d){$('error').classList.toggle('on',!!t);if(!t)return;$('errorT').textContent=t;$('errorD').textContent=d||''}
function brindis(t){clearTimeout(brTimer);$('brT').textContent=t;$('brindis').classList.add('on');brTimer=setTimeout(()=>$('brindis').classList.remove('on'),2600)}

/* ---------- Spotify: acceso con PKCE, sin servidor ni clave secreta ---------- */
const CID=APP.clientId,VUELTA=/github\.io$/.test(location.hostname)?APP.direccion:location.origin+location.pathname.replace(/index\.html$/,''),mem={lee:k=>{try{return JSON.parse(localStorage.getItem('cm-'+k))}catch{return null}},pon:(k,v)=>{try{v===null?localStorage.removeItem('cm-'+k):localStorage.setItem('cm-'+k,JSON.stringify(v))}catch{}}};
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),azar=n=>b64(crypto.getRandomValues(new Uint8Array(n)));
let ficha=mem.lee('spotify'),renueva=null;
async function entra(){const v=azar(64),state=azar(16);mem.pon('paso',{v,state});
  const reto=b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)));
  location.href='https://accounts.spotify.com/authorize?'+new URLSearchParams({client_id:CID,response_type:'code',redirect_uri:VUELTA,scope:'user-read-currently-playing',state,code_challenge_method:'S256',code_challenge:reto})}
async function pideFicha(datos){const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:CID,...datos})});
  if(!r.ok){if(r.status===400||r.status===401){ficha=null;mem.pon('spotify',null);throw{code:'caducada'}}throw{code:'red'}}
  const d=await r.json();ficha={a:d.access_token,r:d.refresh_token||ficha?.r,x:Date.now()+d.expires_in*1000};mem.pon('spotify',ficha)}
async function vuelve(){const q=new URLSearchParams(location.search);if(!q.has('code')&&!q.has('error'))return;const p=mem.lee('paso');mem.pon('paso',null);history.replaceState(null,'',VUELTA);
  if(q.has('error')){error('No se ha conectado Spotify','Has cancelado el permiso. Puedes volver a intentarlo cuando quieras.');return}
  if(!p||p.state!==q.get('state')){error('No se ha podido completar la conexión','Vuelve a pulsar «Conectar Spotify».');return}
  try{await pideFicha({grant_type:'authorization_code',code:q.get('code'),redirect_uri:VUELTA,code_verifier:p.v})}catch{error('No se ha podido completar la conexión','Vuelve a pulsar «Conectar Spotify».')}}
const alDia=()=>ficha.x-Date.now()>60000?null:renueva||(renueva=pideFicha({grant_type:'refresh_token',refresh_token:ficha.r}).finally(()=>{renueva=null}));
async function pregunta(otra){await alDia();const r=await fetch('https://api.spotify.com/v1/me/player/currently-playing',{headers:{Authorization:'Bearer '+ficha.a}});
  if(r.status===204)return null;if(r.status===401&&!otra){ficha.x=0;return pregunta(true)}
  if(!r.ok)throw{code:r.status===403?'sinAcceso':r.status===429?'cuota':'red',espera:+r.headers.get('Retry-After')||0};return r.json()}
function sale(){clearTimeout(timer);ficha=null;mem.pon('spotify',null);ultima='';sinPista();acceso();abreCx(false)}
function pista(e){if(!e?.name)return null;return{titulo:sinRem(e.name),artista:arr(e.artists).map(x=>x?.name).filter(Boolean).join(', '),album:sinEd(e.album?.name||''),portada:url((arr(e.album?.images).find(x=>x.width<=300)||arr(e.album?.images)[0])?.url),url:url(e.external_urls?.spotify)}}

const REPOSO=30*60000;let toque=Date.now(),dormida=false,situ={t:'',d:''},reloj=null,vistoA=0,ansia=0,fallos=0,vacias=0;
const estado=t=>{$('estado').textContent=t},mmss=x=>{const s=Math.max(0,Math.floor(x/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
function situa(t,d){situ={t,d};estado(t);panel()}
function panel(){$('cxT').textContent=situ.t||'Conexión con Spotify';$('cxD').textContent=situ.d||'';$('cxH').textContent=ficha&&vistoA?'Última comprobación: '+new Date(vistoA).toLocaleTimeString('es-ES'):'';$('cxS').hidden=!ficha;$('cxM').hidden=!ficha}
const abreCx=on=>{$('conex').classList.toggle('on',on);$('estado').setAttribute('aria-expanded',on);panel()};
function acceso(){$('entrar').hidden=$('legal').hidden=!!ficha||!CID;if(!ficha)situa(CID?'Spotify sin conectar':'Fichas para escuchar con atención',CID?'Conéctalo para que la página reconozca sola lo que estás escuchando. Solo pide permiso para ver la canción que suena. Al conectarlo aceptas las condiciones de uso y privacidad.':'La conexión con Spotify todavía no está activada en esta página.')}
function sinPista(){suena=null;reloj=null;$('hero').style.removeProperty('--aguja');gira();avisar()}
const donde=()=>Math.min(reloj.dur,reloj.pos+(suena?.sonando?Date.now()-reloj.t:0));
/* La aguja recorre el disco según avanza la canción. */
function tic(){if(!reloj||!suena||!vista||clave(suena)!==clave(vista))return;const x=donde();$('hero').style.setProperty('--aguja',(15+10*x/reloj.dur).toFixed(2)+'deg');estado((suena.sonando?'Suena':'En pausa')+' en Spotify, '+mmss(x)+' de '+mmss(reloj.dur))}
setInterval(()=>{if(!document.hidden)tic()},1000);
async function mirar(aMano){
  clearTimeout(timer);if(leyendo||!ficha||document.hidden)return;
  if(!aMano&&Date.now()-toque>REPOSO){dormida=true;situa('En reposo','He dejado de consultar Spotify porque llevas un rato sin usar la página. En cuanto la toques, sigo.');return}
  if(aMano){ansia=Date.now()+45000;fallos=0}
  leyendo=true;$('cxM').disabled=true;let espera=10000;const antes=Date.now();
  try{
    const d=await pregunta();vistoA=Date.now();fallos=0;if(!ficha)return;
    const p=d?.currently_playing_type==='track'?pista(d.item):null;
    if(p){vacias=0;ansia=0;p.sonando=d.is_playing!==false;const cambia=!suena||clave(p)!==clave(suena);suena=p;ultima=clave(p);
      reloj=d.item.duration_ms&&d.progress_ms!=null?{pos:d.progress_ms,dur:d.item.duration_ms,t:(antes+vistoA)/2}:null;
      situa(p.sonando?'Suena en Spotify':'En pausa en Spotify','«'+p.titulo+'», de '+p.artista+'. '+(siguiendo?'Cuando cambies de canción, esta página cambiará contigo.':'Estás viendo otra canción que has elegido tú.'));
      if(cambia&&siguiendo&&(!vista||scrollY<180||$('ficha').hidden)&&(!vista||clave(vista)!==ultima))suave(()=>ver(p));
      avisar();gira();tic();if(vista&&clave(vista)===ultima)siguiendo=true;
      if(reloj&&p.sonando)espera=Math.min(espera,Math.max(1500,reloj.dur-donde()+900))
    }else{sinPista();vacias++;
      if(d?.currently_playing_type==='episode')situa('Suena un pódcast','Aquí solo hay fichas de canciones.');
      else if(d?.currently_playing_type==='ad')situa('Suena un anuncio','Sigo en cuanto vuelva la música.');
      else situa('No suena nada en Spotify','Dale al play y la canción aparecerá aquí sola. Si ya está sonando, comprueba que no tienes activada la sesión privada.');
      if(aMano)abreCx(true);if(vacias>40)espera=20000}
  }catch(e){vistoA=Date.now();
    if(e?.code==='caducada'){sinPista();acceso();situa('Tu sesión de Spotify ha caducado','Vuelve a conectarla con el botón de arriba.')}
    else if(e?.code==='sinAcceso'){sale();situa('Esta cuenta no tiene acceso','Spotify limita esta página a unas pocas cuentas autorizadas. La biblioteca funciona igual sin conectarla.');abreCx(true)}
    else{fallos++;espera=Math.max((e?.espera||0)*1000,Math.min(120000,10000*2**fallos));situa(e?.code==='cuota'?'Spotify pide una pausa':'Spotify no responde','Lo intento de nuevo en '+Math.round(espera/1000)+' segundos.')}
  }finally{leyendo=false;$('cxM').disabled=false;if(ficha&&!document.hidden){if(Date.now()<ansia)espera=Math.min(espera,4000);timer=setTimeout(mirar,espera)}}}

function avisar(){const otra=suena&&vista&&clave(suena)!==clave(vista);$('aviso').classList.toggle('on',!!otra);if(otra)$('avisoT').textContent='Ahora suena «'+suena.titulo+'», de '+suena.artista}

/* Vinilo propio: etiqueta con los colores del álbum y los títulos. */
const HEX=/^#[0-9a-f]{6}$/i,luz=h=>{const v=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2]},contra=(a,b)=>{const[x,y]=[luz(a),luz(b)].sort((m,n)=>n-m);return(x+.05)/(y+.05)};
const BASE=[['#8c3b2e','#c9705a','#3d1712','#e9dcc0'],['#c79a4b','#e9cf94','#7a531b','#1f3a2e'],['#44604f','#87a08c','#1c2f25','#e9dcc0'],['#d9c9a5','#8c3b2e','#b59d6c','#8c3b2e'],['#24343f','#56707f','#0e171d','#d9b26f'],['#b4694a','#dda07f','#5e2e1c','#f5f0e6']];
const albumDe=c=>sinEd(c.album||biblio.get(clave(c))?.ficha?.album||''),claveV=c=>clave({titulo:albumDe(c)||c.titulo,artista:c.artista});
/* Los colores se templan (menos saturación, sin extremos) para que cualquier álbum quede sobrio sobre negro. */
const templa=h=>{let[R,G,B]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255),M=Math.max(R,G,B),m=Math.min(R,G,B),l=(M+m)/2,d=M-m,S=d?d/(1-Math.abs(2*l-1)):0,H=!d?0:M===R?((G-B)/d+6)%6:M===G?(B-R)/d+2:(R-G)/d+4;S=Math.min(S,.52);l=Math.min(.86,Math.max(.2,l));
  const q=S*Math.min(l,1-l),f=n=>{const k=(n+H*2)%12;return Math.round(255*(l-q*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')};return'#'+f(0)+f(8)+f(4)};
const coloresDe=c=>{const v=arr(vinilos.get(claveV(c))).filter(x=>HEX.test(x));return(v.length>2?v:BASE[parseInt(claveV(c).slice(1,7),36)%6]).map(templa)};
const tinta=(f,l)=>[...l,'#f5f0e6','#141a17','#ffffff','#000000'].find(x=>contra(x,f)>=4.5);
function galleta(c){
  const col=coloresDe(c),f=col[0],g=[...col.slice(1)].sort((x,y)=>contra(y,f)-contra(x,f))[0]||f,m=parseInt(claveV(c).slice(2,8),36)%3,al=albumDe(c),corta=(x,n)=>x.length>n?x.slice(0,n-1).trimEnd()+'…':x;
  const t=tinta(f,[g]),ta=m===1?tinta(g,[f]):t,tb=m?tinta(g,[f]):t;
  const arco=(id,x,may,q)=>{const y=corta(x,40);return y?`<text fill="${q}" font-size="${Math.min(may,212/(y.length*.5)).toFixed(1)}" letter-spacing=".3"><textPath href="#${id}" startOffset="50%">${esc(y)}</textPath></text>`:''};
  const pal=corta(sinRem(c.titulo),48).split(/\s+/);let L=[pal.join(' ')];if(L[0].length>13&&pal.length>1){let mj=1,df=1e9;for(let i=1;i<pal.length;i++){const q=Math.abs(pal.slice(0,i).join(' ').length-pal.slice(i).join(' ').length);if(q<df){df=q;mj=i}}L=[pal.slice(0,mj).join(' '),pal.slice(mj).join(' ')]}
  const tam=Math.min(21,(m===1?112:124)/(Math.max(...L.map(x=>x.length))*.48)),y0=L.length>1?188-tam*1.05:183;
  const fondo=m===1?`<circle cx="200" cy="200" r="98" fill="${g}"/><circle cx="200" cy="200" r="70" fill="${f}"/>`:m===2?`<circle cx="200" cy="200" r="98" fill="${f}"/><path d="M106.1 228A98 98 0 0 0 293.9 228Z" fill="${g}"/>`:`<circle cx="200" cy="200" r="98" fill="${f}"/><circle cx="200" cy="200" r="70" fill="none" stroke="${t}" stroke-opacity=".35"/>`;
  return`${fondo}<circle cx="200" cy="200" r="94.5" fill="none" stroke="${ta}" stroke-opacity=".4" stroke-width=".8"/>${vista?arco('arcoA',al,13,ta)+arco('arcoB',c.artista||'',12.5,tb):''}<g fill="${t}">${L.map((x,i)=>`<text x="200" y="${(y0+i*tam*1.05).toFixed(1)}" font-size="${tam.toFixed(1)}" font-weight="500">${esc(x)}</text>`).join('')}${m===2?'':'<text x="200" y="227" font-size="10.5">33⅓ rpm</text>'}</g>`}
function prensa(){const c=vista||{titulo:'',artista:'',album:''},k=claveV(c)+c.titulo+coloresDe(c).join();if(k===prensado)return;prensado=k;$('giro').innerHTML=galleta(c);$('giro').classList.remove('nueva');void $('giro').getBoundingClientRect();$('giro').classList.add('nueva')}
/* Colores principales de la portada; si el navegador no deja leerla, se usa la paleta propia. */
async function tonos(c){const k=claveV(c);if(!c.portada||vinilos.has(k))return;vinilos.set(k,[]);
  try{const im=new Image();im.crossOrigin='anonymous';im.src=c.portada;await im.decode();const n=40,cv=document.createElement('canvas');cv.width=cv.height=n;const x=cv.getContext('2d');x.drawImage(im,0,0,n,n);const d=x.getImageData(0,0,n,n).data,m=new Map();
    for(let i=0;i<d.length;i+=4){const q=(d[i]>>5)*64+(d[i+1]>>5)*8+(d[i+2]>>5),v=m.get(q)||[0,0,0,0];v[0]++;v[1]+=d[i];v[2]+=d[i+1];v[3]+=d[i+2];m.set(q,v)}
    const o=[...m.values()].sort((a,b)=>b[0]-a[0]).map(v=>[v[1]/v[0],v[2]/v[0],v[3]/v[0]]),el=[];for(const v of o)if(el.length<4&&el.every(e=>Math.hypot(e[0]-v[0],e[1]-v[1],e[2]-v[2])>55))el.push(v);for(const v of o)if(el.length<3)el.push(v);
    vinilos.set(k,el.map(v=>'#'+v.map(z=>Math.round(z).toString(16).padStart(2,'0')).join('')));if(vista)prensa()}catch{}}

/* Buscador de fichas. */
let ops=[],act=-1;
function cierra(){$('ops').hidden=true;$('pide').setAttribute('aria-expanded','false');$('pide').removeAttribute('aria-activedescendant');ops=[];act=-1}
function mueve(i){act=i;[...$('ops').querySelectorAll('[role=option]')].forEach((o,j)=>{o.setAttribute('aria-selected',j===i);if(j===i)o.scrollIntoView({block:'nearest'})});$('pide').setAttribute('aria-activedescendant','op'+i)}
function sugiere(){const q=norm($('pide').value);if(!q){cierra();return}
  ops=[...biblio.values()].filter(g=>norm(g.titulo+' '+g.artista+' '+albumDe(g)).includes(q)).slice(0,10);act=-1;
  $('ops').innerHTML=ops.length?ops.map((p,i)=>`<li role="option" id="op${i}" data-i="${i}" aria-selected="false">${esc(p.titulo)}<small>${esc([p.artista,albumDe(p)].filter(Boolean).join(', '))}</small></li>`).join(''):'<li role="presentation">No hay ninguna ficha con ese nombre</li>';$('ops').hidden=false;$('pide').setAttribute('aria-expanded','true')}
function elige(c){if(!c)return;cierra();$('pide').value='';$('pide').blur();siguiendo=false;suave(()=>{ver(c);scrollTo(0,0)})}
function ver(c){
  const k=clave(c),g=biblio.get(k);vista=c;$('hero').classList.add('con');$('titulo').textContent=c.titulo;$('artista').textContent=[c.artista,albumDe(c)].filter(Boolean).join(', ');
  const u=url(c.url),im=url(c.portada);$('abrir').hidden=!u;if(u)$('abrir').href=u;$('cubierta').hidden=!im;if(im){$('portada').src=im;$('portada').alt='Portada de '+(albumDe(c)||c.titulo);if(u)$('cubierta').href=u}
  $('falta').hidden=!!g;$('ficha').hidden=!g;if(g)pintar(g);history.replaceState(null,'',g&&!siguiendo?'#'+k:location.pathname);avisar();prensa();tonos(c);gira()}

const CAPS=[['significa','Significado','Qué significa'],['letra','Letra','La letra, parte por parte'],['guia','Escucha','Para escuchar con atención'],['creditos','Créditos','Quién hace qué'],['creacion','Grabación','Cómo se hizo'],['banda','La banda','La banda en ese momento'],['conexiones','Conexiones','Sigue el hilo']];
const bloque=(id,h)=>`<section class="band ${id==='guia'?'guia':''}" id="${id}"><div class="in cap"><h2>${CAPS.find(x=>x[0]===id)[2]}</h2><div>${h}</div></div></section>`;
function pintar(g){
  const f=g.ficha||{},fu=arr(f.fuentes);
  const marca=(x,callar)=>{const d=x.nivel==='probable'?'probable':x.nivel==='interpretacion'?(callar?'':'interpretación'):x.nivel==='confirmado'?'':'sin confirmar';return d?` <span class="duda">(${d})</span>`:''};
  const pts=(l,c)=>`<ul class="pt">${arr(l).map(x=>`<li>${esc(x.texto)}${marca(x,c)}</li>`).join('')}</ul>`;
  const filas=l=>arr(l).map(x=>`<div class="row"><b>${esc(x.nombre)}</b><p>${esc(x.texto)}${marca(x)}</p></div>`).join('');
  const con=arr(f.conexiones).filter(x=>x?.titulo&&x?.artista);caps=[];const cap=(id,hay,h)=>hay?(caps.push(CAPS.find(x=>x[0]===id)),bloque(id,h())):'';
  const s=f.significado||{},q=encodeURIComponent(g.titulo+' '+g.artista);
  const cuerpo=`<section class="band"><div class="in"><p class="lead">${esc(f.resumen)}</p><p class="meta">${esc([f.album,f.anio,f.genero].filter(Boolean).join(', '))}</p></div></section>`
  +cap('significa',arr(s.autores).length+arr(s.interpretaciones).length,()=>(arr(s.autores).length?`<h3 class="sub">Lo que han contado sus autores</h3>${pts(s.autores)}`:'')+(arr(s.interpretaciones).length?`<h3 class="sub">Cómo la han leído otros</h3>${pts(s.interpretaciones,1)}`:''))
  +cap('letra',arr(f.secciones).length,()=>`<p class="vacio" style="margin-bottom:1.8em;max-width:60ch">Ten la letra abierta en Spotify y síguela con estas notas, o <a href="https://genius.com/search?q=${q}" target="_blank" rel="noopener">búscala en Genius</a>.</p>${filas(f.secciones)}`)
  +cap('guia',arr(f.guia).length,()=>filas(f.guia))
  +cap('creditos',arr(f.creditos).length,()=>filas(f.creditos))
  +cap('creacion',arr(f.creacion).length,()=>pts(f.creacion))
  +cap('banda',arr(f.banda).length,()=>pts(f.banda))
  +cap('conexiones',con.length,()=>con.map(x=>{const d=`<b>${esc(x.titulo)}</b><span>${esc(x.artista)}</span><small>${esc(x.texto)}</small>`,k=clave(x);return biblio.has(k)?`<button class="hilo" data-k="${k}">${d}</button>`:`<a class="hilo" href="https://open.spotify.com/search/${encodeURIComponent(x.titulo+' '+x.artista)}" target="_blank" rel="noopener">${d}</a>`}).join(''))
  +`<div class="pie band"><div class="in"><button id="copiar">Copiar la ficha</button><button id="enlace">Copiar enlace</button><details><summary>Fuentes</summary>${fu.length?`<ol>${fu.map(x=>`<li>${url(x.url)?`<a href="${esc(url(x.url))}" target="_blank" rel="noopener">${esc(x.titulo||x.url)}</a>`:esc(x.titulo)}</li>`).join('')}</ol>`:'<p>Esta ficha se hizo sin fuentes. Tómala como orientativa.</p>'}</details></div></div>`;
  $('ficha').innerHTML=`<nav class="barra" aria-label="Partes de la ficha"><div class="in"><div class="caps">${caps.map(c=>`<a href="#${c[0]}">${c[1]}</a>`).join('')}<span id="raya"></span></div><div class="letra"><button id="menos" aria-label="Letra más pequeña" style="font-size:16px">A</button><button id="mas" aria-label="Letra más grande" style="font-size:23px">A</button></div></div></nav>`
  +cuerpo;
  $('ficha').classList.remove('entra');void $('ficha').offsetWidth;$('ficha').classList.add('entra');
  $('ficha').querySelectorAll('button.hilo').forEach(b=>b.onclick=()=>elige(biblio.get(b.dataset.k)));$('enlace').onclick=async()=>{try{await navigator.clipboard.writeText(VUELTA+'#'+clave(g));brindis('Enlace copiado')}catch{brindis('El navegador no ha dejado copiar')}};$('copiar').onclick=()=>copiar(g);$('menos').onclick=()=>talla(-1);$('mas').onclick=()=>talla(1);
  const nav=document.querySelector('.caps');nav.querySelectorAll('a').forEach(a=>a.onclick=e=>{e.preventDefault();const id=a.hash.slice(1);scrollTo({top:scrollY+$(id).getBoundingClientRect().top-hueca(id),behavior:quieto.matches?'auto':'smooth'})});
  espia?.disconnect();espia=new ResizeObserver(sincro);espia.observe($('ficha'));sincro()}
/* El índice se mide contra el mismo punto en el que aterriza cada apartado, y la raya avanza con el desplazamiento. */
const hueca=id=>(document.querySelector('.barra')?.offsetHeight||0)+(id==='guia'||$(id).previousElementSibling?.id==='guia'?0:34);
let cuadro=0;function sincro(){if(!cuadro)cuadro=requestAnimationFrame(()=>{cuadro=0;
  const nav=document.querySelector('.caps');if(!nav||!caps.length||$('ficha').hidden)return;const as=[...nav.querySelectorAll('a')],d=caps.map(c=>$(c[0]).getBoundingClientRect().top-hueca(c[0])-2);
  let i=-1;while(i+1<d.length&&d[i+1]<=0)i++;
  const tramo=i<0?160:Math.min(160,((d[i+1]??0)-d[i])*.5),t=i+1<d.length?Math.max(0,1-d[i+1]/tramo):0,m=t*t*(3-2*t);
  const A=as[i],B=as[i+1],mez=(x,y)=>x+(y-x)*m,x=!A?B.offsetLeft:B?mez(A.offsetLeft,B.offsetLeft):A.offsetLeft,w=!A?B.offsetWidth*m:B?mez(A.offsetWidth,B.offsetWidth):A.offsetWidth;
  $('raya').style.transform=`translateX(${x}px) scaleX(${w})`;const on=as[m>.5?i+1:i];as.forEach(a=>{a.classList.toggle('on',a===on);if(a===on)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')});
  nav.scrollLeft=x+w/2-nav.clientWidth/2})}
addEventListener('scroll',sincro,{passive:true});addEventListener('resize',sincro);

let fs=17;try{fs=+localStorage.getItem('cm-letra')||17}catch{}
function talla(d){fs=Math.min(22,Math.max(15,fs+d));document.documentElement.style.setProperty('--fs',fs+'px');try{localStorage.setItem('cm-letra',fs)}catch{}}
talla(0);
async function copiar(g){const f=g.ficha||{},s=f.significado||{},P=l=>arr(l).map(x=>'- '+(x.nombre?x.nombre+': ':'')+x.texto+(x.nivel==='confirmado'?'':` (${x.nivel||'sin confirmar'})`)).join('\n');
  const t=[g.titulo+', '+g.artista,f.resumen,'Lo que han contado sus autores\n'+P(s.autores),'Cómo la han leído otros\n'+P(s.interpretaciones),'La letra, parte por parte\n'+P(f.secciones),'Para escuchar con atención\n'+P(f.guia),'Quién hace qué\n'+P(f.creditos),'Cómo se hizo\n'+P(f.creacion),'La banda en ese momento\n'+P(f.banda),'Sigue el hilo\n'+arr(f.conexiones).map(x=>`- ${x.titulo}, ${x.artista}: ${x.texto}`).join('\n')].filter(x=>x&&!x.endsWith('\n')).join('\n\n');
  try{await navigator.clipboard.writeText(t);brindis('Ficha copiada')}catch{brindis('El navegador no ha dejado copiar')}}

/* Funda dibujada para cada álbum: el motivo sale de su nombre y los colores, de su portada. */
function funda(g){const n=parseInt(claveV(g).slice(1,7),36),co=coloresDe(g),a=co[0],b=[...co.slice(1),'#f5f0e6'].reduce((x,y)=>contra(y,a)>contra(x,a)?y:x),m=Math.floor(n/6)%4;
  const d=[`<circle cx="50" cy="50" r="30" fill="${b}"/><path d="M50 20a30 30 0 0 1 0 60Z" fill="${a}" opacity=".35"/>`,`<g fill="none" stroke="${b}" stroke-width="5"><circle cx="0" cy="100" r="30"/><circle cx="0" cy="100" r="48"/><circle cx="0" cy="100" r="66"/><circle cx="0" cy="100" r="84"/></g>`,`<path d="M0 62Q25 40 50 62T100 62V100H0Z" fill="${b}"/><circle cx="72" cy="28" r="9" fill="${b}"/>`,`<path d="M18 0h12v100H18zM38 0h7v100h-7zM53 0h4v100h-4z" fill="${b}"/>`][m];
  return`<span class="funda"><svg class="vin" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="#0d1511"/><g fill="none" stroke="#2b3a32" stroke-width=".6"><circle cx="50" cy="50" r="42"/><circle cx="50" cy="50" r="35"/><circle cx="50" cy="50" r="28"/></g><circle cx="50" cy="50" r="22" fill="${co[3]||a}"/><circle cx="50" cy="50" r="1.5" fill="#f5f0e6"/></svg>${`<svg class="port" viewBox="0 0 100 100"><path d="M0 0h100v100H0z" fill="${a}"/>${d}</svg>`}</span>`}
/* La biblioteca muestra álbumes; al abrir uno salen sus canciones. */
let abierto='';
const grupoDe=g=>norm(albumDe(g)||g.titulo)+'|'+norm(String(g.artista).split(', ')[0]);
function albumes(){const m=new Map();for(const[k,g]of biblio){const a=grupoDe(g);if(!m.has(a))m.set(a,[]);m.get(a).push([k,g])}
  return[...m].map(([a,l])=>[a,l.sort((x,y)=>y[1].creado-x[1].creado)]).sort((x,y)=>y[1][0][1].creado-x[1][0][1].creado)}
const cuenta=n=>n===1?'1 canción':n+' canciones';
function lista(){
  const todo=albumes(),a=todo.find(x=>x[0]===abierto);if(!a)abierto='';
  $('volver').hidden=!a;$('libT').hidden=!!a;$('lista').classList.toggle('uno',!!a);
  if(a){const g=a[1][0][1];$('lista').innerHTML=`<li class="caja">${funda(g)}</li><li><h2>${esc(albumDe(g)||g.titulo)}</h2><p class="vacio">${esc(g.artista)}</p><ul class="temas">${a[1].map(([k,g])=>`<li><button class="tema" data-k="${esc(k)}">${esc(g.titulo)}</button></li>`).join('')}</ul></li>`;$('libVacia').hidden=true;return}
  const l=todo;
  $('lista').innerHTML=l.map(([a,t])=>`<li><button class="ver" data-a="${esc(a)}">${funda(t[0][1])}<strong>${esc(albumDe(t[0][1])||t[0][1].titulo)}</strong><small>${esc(t[0][1].artista)}, ${cuenta(t.length)}</small></button></li>`).join('');
  $('libVacia').hidden=l.length>0;if(!l.length)$('libVacia').textContent=libLista?'La biblioteca está vacía.':'Abriendo la biblioteca…'}
const pasa=a=>suave(()=>{abierto=a;lista();const y=$('biblio').getBoundingClientRect().top;if(y<0)scrollTo(0,scrollY+y)});
$('volver').onclick=()=>pasa('');
$('lista').onclick=async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.a)pasa(b.dataset.a);
  else if(b.dataset.k){const g=biblio.get(b.dataset.k);if(g)siguiendo=false,suave(()=>{ver(g);scrollTo(0,0)},$('lista').querySelector('.vin'))}
};
$('cxM').onclick=()=>mirar(true);$('estado').onclick=()=>abreCx(!$('conex').classList.contains('on'));$('cxX').onclick=()=>abreCx(false);$('avisoB').onclick=()=>suave(()=>{siguiendo=true;ver(suena);scrollTo(0,0)});$('errorX').onclick=()=>error();
$('entrar').onclick=entra;$('cxS').onclick=sale;$('pide').oninput=sugiere;$('pide').onfocus=()=>{if($('pide').value.trim())sugiere()};$('pide').onblur=()=>setTimeout(cierra,150);
$('pide').onkeydown=e=>{const n=$('ops').querySelectorAll('[role=option]').length;if(e.key==='ArrowDown'&&n){e.preventDefault();mueve((act+1)%n)}else if(e.key==='ArrowUp'&&n){e.preventDefault();mueve((act-1+n)%n)}else if(e.key==='Enter'){e.preventDefault();elige(ops[Math.max(0,act)])}else if(e.key==='Escape')cierra()};
$('ops').onpointerdown=e=>e.preventDefault();$('ops').onclick=e=>{const o=e.target.closest('[data-i]');if(o)elige(ops[o.dataset.i])};
addEventListener('keydown',e=>{if(e.key==='/'&&!/INPUT|TEXTAREA/.test(document.activeElement?.tagName)){e.preventDefault();$('pide').focus();scrollTo({top:0,behavior:quieto.matches?'auto':'smooth'})}});
/* Con la pestaña oculta no se consulta nada; con ella a la vista, tampoco tras media hora sin tocarla. */
const despierta=()=>mirar();
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(timer);else{toque=Date.now();dormida=false;despierta()}});addEventListener('focus',()=>{toque=Date.now();dormida=false;if(Date.now()-vistoA>2500)despierta()});
for(const t of['pointermove','pointerdown','keydown','scroll'])addEventListener(t,()=>{toque=Date.now();if(dormida){dormida=false;mirar()}},{passive:true});

document.title=$('nombre').textContent=APP.nombre;
(async()=>{prensa();
  try{const d=await(await fetch('fichas.json',{cache:'no-cache'})).json();for(const g of arr(d.canciones))biblio.set(clave(g),g);for(const[k,v]of Object.entries(d.colores||{}))vinilos.set(k,v)}catch{error('No se ha podido abrir la biblioteca','Comprueba la conexión y recarga la página.')}
  libLista=true;lista();const g=biblio.get(location.hash.slice(1));if(g){siguiendo=false;ver(g)}
  await vuelve();acceso();mirar()})();
addEventListener('hashchange',()=>{const g=biblio.get(location.hash.slice(1));if(g&&g!==vista)elige(g)});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{});
}
