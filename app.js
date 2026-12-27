const AREAS = ['Igualdad de género','Transformación rural','Emergencias','Sistemas resilientes','Mano de la Mano','Inversiones','Bioeconomía'];
const ETAPAS = ['Formulación','Ejecución','Cierre'], TIPOS_A = ['Avance','Decisión','Riesgo','Bloqueo','Pendiente'];
const HECHOS = { Avance:['Reunión realizada','Documento enviado','Comentarios recibidos','Taller realizado','Informe entregado'],
  'Decisión':['Documento aprobado','Se acordó nueva fecha','Se acordó cambiar el alcance'], Riesgo:['Puede atrasarse la entrega','Falta presupuesto confirmado','Contraparte sin respuesta'],
  Bloqueo:['Detenido por falta de firma','Detenido por falta de respuesta'], Pendiente:['Falta revisión','Falta aprobación'] };
const PASOS = ['Enviar documento','Hacer seguimiento','Agendar reunión','Incorporar comentarios','Pedir aprobación','Preparar informe'];
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fd = s => s ? new Date(s + 'T12:00').toLocaleDateString('es-PE', { day:'numeric', month:'short', year:'numeric' }) : 'sin fecha';
const BORRADOR = 'vm-borrador', TOKEN = 'vm-token', REPO = 'vm-repo';
const store = { get:k => { try { return localStorage.getItem(k); } catch { return null; } }, set:(k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } }, del:k => { try { localStorage.removeItem(k); } catch {} } };
let S = null; // sesión
const editor = () => S.user === 'editora';
const proj = id => S.d.projects.find(p => p.id === id);
const opciones = (lista, sel, vacio) => (vacio ? `<option value="">${vacio}</option>` : '') + lista.map(x => { const [v, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`; }).join('');
const chips = (campo, lista, sel) => `<div class="chips">${lista.map(x => { const [v, t] = Array.isArray(x) ? x : [x, x]; return `<button type="button" class="chip" data-a="chip" data-c="${campo}" data-v="${esc(v)}" aria-pressed="${v === sel}">${esc(t)}</button>`; }).join('')}</div>`;
const fechas = () => { const h = new Date(); return [[L.iso(h),'Hoy'],[L.plus(1),'Mañana'],[L.fecha('viernes'),'Viernes'],[L.plus(7),'En 1 semana'],[L.fecha('fin de mes'),'Fin de mes']].filter((x, i, a) => a.findIndex(y => y[0] === x[0]) === i); };

/* ---- carga y guardado ---- */
function repo() {
  const g = JSON.parse(store.get(REPO) || 'null'); if (g) return g;
  const m = location.hostname.match(/^([^.]+)\.github\.io$/i); if (!m) return null;
  return { owner: m[1], name: location.pathname.split('/').filter(Boolean)[0] || `${m[1]}.github.io`, branch: 'main' };
}
async function api(metodo, cuerpo) {
  const r = repo(), url = `https://api.github.com/repos/${encodeURIComponent(r.owner)}/${encodeURIComponent(r.name)}/contents/datos.json`;
  return fetch(url + (metodo === 'GET' ? `?ref=${encodeURIComponent(r.branch)}&t=${Date.now()}` : ''), { method: metodo, cache:'no-store',
    headers: { Accept:'application/vnd.github+json', Authorization:`Bearer ${store.get(TOKEN)}` }, body: cuerpo && JSON.stringify({ ...cuerpo, branch: r.branch }) });
}
async function traer(user) {
  if (user === 'editora' && store.get(TOKEN) && repo()) {
    const r = await api('GET').catch(() => null);
    if (r && r.ok) { const j = await r.json(); return { paquete: JSON.parse(atob(j.content.replace(/\n/g, ''))), sha: j.sha }; }
  }
  try { const r = await fetch('datos.json?t=' + Date.now(), { cache:'no-store' }); if (r.ok) return { paquete: await r.json(), sha: null }; } catch {}
  if (location.protocol !== 'file:') throw new Error('sin-datos');
  return { paquete: SEMILLA, sha: null };
}
async function entrar(user, clave) {
  const b = user === 'editora' && JSON.parse(store.get(BORRADOR) || 'null');
  let abierto, paquete, sha, sucio = false, aviso = '';
  if (b) try { abierto = await L.abrir(b.paquete, user, clave); paquete = b.paquete; sha = b.sha; sucio = true; aviso = 'Recuperé tus cambios sin publicar.'; }
    catch { aviso = 'Hay un borrador guardado con otra contraseña y no lo pude abrir.'; }
  if (!abierto) { const remoto = await traer(user); paquete = remoto.paquete; sha = remoto.sha; abierto = await L.abrir(paquete, user, clave); }
  S = { user, d: abierto.datos, dk: abierto.dk, keys: paquete.keys, sha, sucio, msg: aviso, v:'cartera', p: abierto.datos.projects[0]?.id, form:{ tipo:'Avance' }, props: [], sigue: null };
  pintar();
}
async function cambiar(msg) {
  S.sucio = true; S.msg = msg || '';
  const paquete = await L.cerrar(S.d, S.dk, S.keys);
  if (!store.set(BORRADOR, JSON.stringify({ paquete, sha: S.sha }))) S.msg = 'Este navegador no guarda borradores. Descarga una copia en Ajustes.';
  pintar();
}
async function publicar() {
  if (!store.get(TOKEN) || !repo()) { S.v = 'ajustes'; S.msg = 'Para publicar falta conectar GitHub (una sola vez).'; return pintar(); }
  S.msg = 'Publicando…'; pintar();
  try {
    const actual = await api('GET');
    if (!actual.ok && actual.status !== 404) throw new Error(actual.status === 401 ? 'El token no sirve o venció.' : 'GitHub respondió ' + actual.status);
    const shaRemoto = actual.ok ? (await actual.json()).sha : null;
    if (S.sha && shaRemoto && S.sha !== shaRemoto && !confirm('Alguien publicó cambios desde otro equipo. ¿Reemplazarlos con los tuyos?')) { S.msg = 'No publiqué. Descarga una copia y vuelve a entrar.'; return pintar(); }
    const texto = JSON.stringify(await L.cerrar(S.d, S.dk, S.keys));
    const r = await api('PUT', { message:'Actualiza el tablero', content: btoa(texto), ...(shaRemoto && { sha: shaRemoto }) });
    if (!r.ok) throw new Error(r.status === 403 || r.status === 404 ? 'El token no tiene permiso de escritura en este repositorio.' : 'GitHub respondió ' + r.status);
    S.sha = (await r.json()).content.sha; S.sucio = false; store.del(BORRADOR); S.msg = 'Publicado. Los demás lo verán en 1 o 2 minutos, al recargar.';
  } catch (e) { S.msg = 'No se publicó: ' + e.message + ' Tus cambios siguen en este equipo.'; }
  pintar();
}

/* ---- piezas ---- */
const resumen = p => ({ e: L.estado(p, S.d), claves: S.d.items.filter(i => i.proj === p.id && i.clave) });
const marca = { pendiente:'○', 'en curso':'◐', hecho:'✓' };
function actividad(a) {
  return `<div class="act"><span>${editor() ? `<button class="ico" data-a="avanza" data-id="${a.id}" aria-label="Cambiar estado: ${esc(a.title)}, ${a.estado}">${marca[a.estado]}</button>` : marca[a.estado]} ${esc(a.title)} <span class="sub">${a.estado}</span></span>
  ${editor() ? `<button class="ico" data-a="clave" data-id="${a.id}" aria-pressed="${a.clave}" aria-label="Marcar como clave: ${esc(a.title)}">${a.clave ? '★' : '☆'}</button>` : a.clave ? '★' : ''}</div>`;
}
function etapas(p, conFormulario) {
  return `<div class="cols">${ETAPAS.map(et => {
    const procs = S.d.items.filter(i => i.proj === p.id && i.kind === 'proc' && i.stage === et);
    return `<div class="etapa${p.etapa === et ? ' actual' : ''}"><h3>${et}${p.etapa === et ? ' · etapa actual' : ''}</h3>${procs.map(c => {
      const acts = S.d.items.filter(i => i.parent === c.id), claves = acts.filter(a => a.clave);
      return `<div class="proc"><strong>${esc(c.title)}</strong>${claves.length ? `<div class="sub">★ Clave: ${claves.map(a => esc(a.title) + ' ' + marca[a.estado]).join(', ')}</div>` : ''}${acts.map(actividad).join('')}
      ${conFormulario && editor() ? `<form data-f="act" data-parent="${c.id}" class="fila"><input name="t" placeholder="+ actividad" aria-label="Nueva actividad en ${esc(c.title)}" spellcheck="true" style="flex:1;width:auto"><button>Agregar</button></form>` : ''}</div>`; }).join('') || '<div class="sub">Sin registros</div>'}
      ${conFormulario && editor() ? `<form data-f="proc" data-etapa="${et}" class="fila"><input name="t" placeholder="+ consultoría o proceso" aria-label="Nueva consultoría o proceso en ${et}" spellcheck="true" style="flex:1;width:auto"><button>Agregar</button></form>` : ''}</div>`; }).join('')}</div>`;
}
function banda(p, boton) {
  const r = resumen(p);
  return `<div class="banda"><div><h3 style="font-size:20px;margin:0">${esc(p.name)}</h3><div>${esc(p.tipo)} · ${p.etapa} · <span class="est">${r.e}</span> · ${esc(p.resp || 'sin responsable')}</div>
  ${r.claves.length ? `<div>★ ${r.claves.map(a => esc(a.title) + ' ' + marca[a.estado]).join(' · ')}</div>` : ''}</div>${boton ? `<button data-a="abrir" data-id="${p.id}">Abrir ficha</button>` : ''}</div>`;
}
function vistaCartera() {
  const hoy = L.iso(new Date()), pronto = L.plus(7);
  const vence = S.d.tasks.filter(t => !t.done && t.due && t.due <= pronto).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 4);
  const mal = S.d.projects.map(p => [p, L.estado(p, S.d)]).filter(x => x[1] === 'Trabado' || x[1] === 'En riesgo').slice(0, 4);
  const decidir = S.d.logs.filter(l => (l.tipo === 'Riesgo' || l.tipo === 'Bloqueo') && !l.visto).slice(-3);
  const col = (t, c, items) => `<div style="border-top:3px solid ${c};padding-top:6px"><h3>${t}</h3>${items.join('') || '<div class="sub">Nada</div>'}</div>`;
  return `<section class="caja"><div class="fila" style="justify-content:space-between"><h2>Revisión del viernes</h2><button data-a="pdf">Guardar en PDF</button></div><div class="cols">
  ${col('Vence en 7 días', '#A81E27', vence.map(t => `<div>${t.due < hoy ? '<strong>Vencido</strong> · ' : ''}${fd(t.due)} · ${esc(t.title)}</div>`))}
  ${col('Trabado o en riesgo', '#F58320', mal.map(([p, e]) => `<div>${esc(p.name)}: ${e.toLowerCase()}</div>`))}
  ${col('Decidir', '#22659B', decidir.map(l => `<div>${esc(proj(l.proj)?.name)}: ${esc(l.texto)} ${editor() ? `<button class="ico" data-a="visto" data-id="${l.id}">Listo</button>` : ''}</div>`))}</div></section>
  <section class="caja"><h2>Por área y etapa</h2><div class="scroll"><div class="matriz"><strong>Área</strong>${ETAPAS.map(e => `<strong>${e}</strong>`).join('')}
  ${AREAS.filter(a => S.d.projects.some(p => p.area === a)).map(a => `<strong>${a}</strong>${ETAPAS.map(e => `<div class="celda">${S.d.projects.filter(p => p.area === a && p.etapa === e).map(p => {
    const r = resumen(p); return `<button class="tcp" style="--c:${p.color}" data-a="abrir" data-id="${p.id}">${esc(p.name)}<small>${r.e}${r.claves.length ? ' · ★ ' + r.claves.filter(k => k.estado !== 'hecho').length + ' clave por hacer' : ''}</small></button>`; }).join('')}</div>`).join('')}`).join('')}</div></div></section>
  <h2>Cada proyecto por dentro</h2>${S.d.projects.map(p => `<section class="carril" style="--c:${p.color}">${banda(p, true)}${etapas(p)}</section>`).join('')}`;
}
function cadena(p) {
  const ts = S.d.tasks.filter(t => t.proj === p.id), hijos = id => ts.filter(t => t.prev === id);
  const una = (t, n) => `<div class="paso" style="--c:${p.color};--n:${Math.min(n, 6) * 18}px">${t.done ? '✓' : '○'} <strong>${esc(t.title)}</strong> <span class="sub">${t.done ? 'hecho ' + fd(t.doneDate) : 'para ' + fd(t.due)} · ${esc(t.who || 'sin responsable')}</span>
    ${!t.done && editor() ? `<button class="ico" data-a="hecho" data-id="${t.id}">Marcar hecho</button>` : ''}
    ${S.sigue === t.id ? `<form data-f="sigue" data-id="${t.id}" style="margin-top:8px"><strong>¿Qué sigue?</strong>${chips('sPaso', PASOS, S.form.sPaso)}<label>Otro<input name="t" spellcheck="true" value="${esc(S.form.sOtro || '')}"></label><div class="sub">Para cuándo</div>${chips('sPara', fechas(), S.form.sPara)}<div class="sub">Quién</div>${chips('sQuien', S.d.people, S.form.sQuien)}<div class="fila"><button class="p">Crear siguiente paso</button><button type="button" data-a="nosigue">No sigue nada</button></div></form>` : ''}</div>${hijos(t.id).map(h => una(h, n + 1)).join('')}`;
  return ts.filter(t => !t.prev || !ts.some(x => x.id === t.prev)).map(t => una(t, 0)).join('') || '<div class="sub">Sin pasos todavía.</div>';
}
function vistaFicha() {
  const p = proj(S.p) || S.d.projects[0]; if (!p) return '<p>No hay proyectos.</p>';
  const campo = (k, t) => `<label>${t}<input data-p="${k}" value="${esc(p[k])}" spellcheck="true"${editor() ? '' : ' readonly'}></label>`;
  return `<label>Proyecto<select data-s="p">${opciones(S.d.projects.map(x => [x.id, x.name]), p.id)}</select></label>
  <section class="carril" style="--c:${p.color}">${banda(p)}<div class="cols">
  <label>Etapa<select data-p="etapa"${editor() ? '' : ' disabled'}>${opciones(ETAPAS, p.etapa)}</select></label>
  <label>Área<select data-p="area"${editor() ? '' : ' disabled'}>${opciones(AREAS, p.area)}</select></label>
  ${campo('name','Nombre')}${campo('resp','Responsable')}${campo('resultado','Resultado esperado')}${campo('supuesto','Supuesto o riesgo principal')}</div></section>
  <section class="caja" style="--c:${p.color}"><h2>Pasos encadenados</h2>${cadena(p)}</section>
  <section class="carril" style="--c:${p.color}"><div class="cols"><h2 style="margin:0">Consultorías y actividades</h2></div>${etapas(p, true)}</section>
  <section class="caja"><h2>Historial</h2>${S.d.logs.filter(l => l.proj === p.id).slice().reverse().map(l => `<div style="border-top:1px solid var(--linea);padding:6px 0">${fd(l.fecha)} · <strong>${l.tipo}</strong> · ${esc(l.texto)}</div>`).join('') || '<div class="sub">Sin avisos.</div>'}</section>`;
}
function vistaRegistrar() {
  const f = S.form, voz = window.SpeechRecognition || window.webkitSpeechRecognition;
  const ps = S.d.projects.map(p => [p.id, p.name]);
  const vacios = S.props.filter(a => L.faltan(a).length).length;
  return `<div class="aviso">Solo datos inventados mientras el sitio sea público. Nunca datos personales, montos reservados ni adjuntos confidenciales.</div>
  <section class="caja"><h2>1 · Con toques</h2><form data-f="rapido">
  <div class="sub">Proyecto</div>${chips('proj', ps, f.proj)}<div class="sub">Tipo</div>${chips('tipo', TIPOS_A, f.tipo)}
  <div class="sub">Qué pasó</div>${chips('hecho', HECHOS[f.tipo] || [], f.hecho)}<label>Detalle (opcional)<input name="detalle" spellcheck="true" value="${esc(f.detalle || '')}"></label>
  <div class="sub" style="margin-top:10px">Siguiente paso</div>${chips('paso', PASOS, f.paso)}<div class="sub">Para cuándo</div>${chips('para', fechas(), f.para)}<div class="sub">Quién</div>${chips('quien', S.d.people, f.quien)}
  <button class="p">Revisar antes de guardar</button></form></section>
  <section class="caja"><h2>2 · Dictar o pegar una transcripción</h2>
  <div class="fila">${voz ? `<button data-a="voz">${S.oyendo ? '■ Detener dictado' : '🎤 Dictar'}</button>` : '<span class="sub">Este navegador no permite dictar aquí. Usa el micrófono del teclado.</span>'}
  <label>Transcripción (.txt, .vtt, .srt)<input type="file" data-file="txt" accept=".txt,.vtt,.srt,text/plain"></label><label>Audio (solo para escucharlo)<input type="file" data-file="audio" accept="audio/*"></label></div>
  <p class="sub">El dictado puede enviar tu voz a los servidores del navegador. El audio subido no se transcribe solo: escúchalo y dicta, o pega el texto.</p>
  <audio id="player" controls ${S.audio ? `src="${S.audio}"` : 'hidden'}></audio>
  <label>Texto (una idea por oración)<textarea id="texto" spellcheck="true" placeholder="Ejemplo: En cacao enviamos el documento. Hay que pedir aprobación el viernes, Persona A.">${esc(S.texto || '')}</textarea></label>
  <div class="fila" style="margin-top:8px"><button class="p" data-a="leer">Proponer llenado</button><span class="sub">${esc(S.correccion || '')}</span></div></section>
  ${S.props.length ? `<section class="caja" id="propuestas"><h2>Revisa y decide: Go o KO</h2>
  <div class="${vacios ? 'falta' : 'sub'}">${vacios ? `${vacios} de ${S.props.length} tienen vacíos. Complétalos o descártalos.` : 'Todo completo.'}</div>
  <div class="fila" style="margin:8px 0"><button class="p" data-a="gotodos"${vacios ? ' disabled' : ''}>Go a todo</button></div>
  ${S.props.map((a, i) => { const falta = L.faltan(a); const k = (n, t, html) => `<label>${t}${html.replace('<F', `<`).replace('@', `data-i="${i}" data-k="${n}"${falta.includes(t === 'Proyecto' ? 'proyecto' : t === 'Tipo' ? 'tipo' : t === 'Qué pasó' ? 'qué pasó' : t === 'Para cuándo' ? 'para cuándo' : t === 'Quién' ? 'quién' : '-') ? ' class="vacio"' : ''}`)}</label>`;
    return `<div class="caja" style="margin-bottom:8px"><div class="cols">${k('proj','Proyecto',`<select @>${opciones(ps, a.proj, 'Elegir…')}</select>`)}${k('tipo','Tipo',`<select @>${opciones(TIPOS_A, a.tipo, 'Elegir…')}</select>`)}${k('texto','Qué pasó',`<input @ spellcheck="true" value="${esc(a.texto)}">`)}${k('paso','Siguiente paso',`<input @ spellcheck="true" value="${esc(a.paso)}">`)}${k('para','Para cuándo',`<input type="date" @ value="${esc(a.para)}">`)}${k('quien','Quién',`<select @>${opciones(S.d.people, a.quien, 'Elegir…')}</select>`)}</div>
    ${a.dudas.length > 1 && !a.proj ? `<div class="falta">Menciona varios proyectos: ${a.dudas.map(esc).join(', ')}. Elige uno.</div>` : ''}${falta.length ? `<div class="falta">Falta: ${falta.join(', ')}</div>` : ''}
    <div class="fila" style="margin-top:8px"><button class="p" data-a="go" data-i="${i}"${falta.length ? ' disabled' : ''}>Go</button><button data-a="ko" data-i="${i}">KO</button></div></div>`; }).join('')}</section>` : ''}`;
}
function vistaAjustes() {
  const r = repo() || { owner:'', name:'', branch:'main' };
  return `<section class="caja"><h2>Conectar con GitHub</h2><p class="sub">Una sola vez en tu equipo. El token queda solo en este navegador. No lo uses en una computadora compartida.</p>
  <form data-f="github"><div class="cols"><label>Tu usuario de GitHub<input name="owner" value="${esc(r.owner)}" required></label><label>Nombre del repositorio<input name="name" value="${esc(r.name)}" required></label><label>Rama<input name="branch" value="${esc(r.branch)}" required></label><label>Token<input name="token" type="password" autocomplete="off" placeholder="${store.get(TOKEN) ? 'Ya guardado' : 'github_pat_…'}"></label></div>
  <div class="fila" style="margin-top:8px"><button class="p">Guardar conexión</button><button type="button" data-a="olvidar">Olvidar token</button></div></form></section>
  <section class="caja"><h2>Proyecto nuevo</h2><form data-f="proyecto" class="cols"><label>Nombre<input name="name" required></label><label>Cómo lo nombras al hablar (separado por comas)<input name="alias"></label><label>Tipo<select name="tipo">${opciones(['TCP','Proyecto','Propuesta','Alianza'])}</select></label><label>Área<select name="area">${opciones(AREAS)}</select></label><button class="p">Crear</button></form></section>
  <section class="caja"><h2>Personas y atajos de escritura</h2><form data-f="listas"><label>Responsables (el primero eres tú)<input name="people" value="${esc(S.d.people.join(', '))}"></label><label>Atajos, uno por línea: q=que<textarea name="dic">${esc(Object.entries(S.d.dic).map(x => x.join('=')).join('\n'))}</textarea></label><button class="p">Guardar listas</button></form></section>
  <section class="caja"><h2>Contraseñas</h2><form data-f="claves" class="cols"><label>Nueva de editora<input name="editora" type="password" autocomplete="new-password"></label><label>Nueva de lectura<input name="lectura" type="password" autocomplete="new-password"></label><button class="p">Cambiar</button></form></section>
  <section class="caja"><h2>Copia de seguridad</h2><div class="fila"><button data-a="copia">Descargar copia</button><label>Restaurar copia<input type="file" data-file="copia" accept=".json"></label></div><p class="sub">La copia no está cifrada: guárdala en un lugar seguro.</p></section>`;
}
function pintar() {
  const app = $('#app');
  if (!S) { app.innerHTML = `<form class="login caja" data-f="login"><h1>Una Vida Mejor</h1><div class="sub">Seguimiento · borrador con datos inventados</div><label>Usuario<select name="u"><option value="editora">editora (llena)</option><option value="lectura">lectura (solo mira)</option></select></label><label>Contraseña<input name="c" type="password" required></label><button class="p">Entrar</button><div role="status" id="lmsg"></div></form>`; return; }
  const tabs = [['cartera','Cartera'],['ficha','Ficha de proyecto'], ...(editor() ? [['registrar','Registrar'],['ajustes','Ajustes']] : [])];
  const y = scrollY;
  app.innerHTML = `<header><div class="top"><h1>Una Vida Mejor</h1>${editor() ? `<button data-a="publicar">${S.sucio ? '● Publicar cambios' : 'Publicar'}</button>` : '<span class="est">Solo lectura</span>'}<button data-a="salir">Salir</button></div>
  <nav>${tabs.map(([v, t]) => `<button data-a="ir" data-v="${v}" aria-pressed="${S.v === v}">${t}</button>`).join('')}</nav></header>
  <main>${S.d.ejemplo ? '<div class="aviso"><strong>Datos inventados de ejemplo.</strong> No son proyectos reales.</div>' : ''}<div role="status">${esc(S.msg)}</div>
  ${{ cartera: vistaCartera, ficha: vistaFicha, registrar: vistaRegistrar, ajustes: vistaAjustes }[S.v]()}</main>`;
  scrollTo(0, y);
}

/* ---- acciones ---- */
function guardarAviso(a) {
  const log = { id: uid(), fecha: L.iso(new Date()), proj: a.proj, tipo: a.tipo, texto: a.texto.trim() };
  S.d.logs.push(log);
  if (a.paso) { // se encadena con el último paso del mismo proyecto
    const prev = S.d.tasks.filter(t => t.proj === a.proj).pop();
    S.d.tasks.push({ id: uid(), proj: a.proj, title: a.paso, due: a.para, who: a.quien, done: false, prev: prev?.id || null, log: log.id });
  }
}
function proponer(lista) { S.props = lista; S.msg = lista.length ? '' : 'No encontré oraciones para proponer.'; pintar(); $('#propuestas')?.scrollIntoView(); }
let rec = null;
function parar() { if (rec) { rec.onend = null; rec.stop(); rec = null; } if (S) S.oyendo = false; }
function dictar() {
  if (rec) { parar(); return pintar(); }
  const R = window.SpeechRecognition || window.webkitSpeechRecognition; rec = new R(); rec.lang = 'es-PE'; rec.continuous = true;
  rec.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) { S.texto = ((S.texto || '') + ' ' + e.results[i][0].transcript.trim() + '.').trim(); const t = $('#texto'); if (t) t.value = S.texto; } };
  rec.onerror = e => { S.msg = 'El dictado falló (' + e.error + '). Puedes usar el micrófono del teclado.'; };
  rec.onend = () => { rec = null; S.oyendo = false; pintar(); };
  rec.start(); S.oyendo = true; pintar();
}
const item = id => S.d.items.find(i => i.id === id);
const acciones = {
  ir: d => { parar(); S.v = d.v; S.msg = ''; pintar(); scrollTo(0, 0); }, abrir: d => { S.p = d.id; S.v = 'ficha'; S.sigue = null; pintar(); scrollTo(0, 0); },
  salir: () => { parar(); S = null; pintar(); }, pdf: () => window.print(), publicar,
  chip: d => { S.form[d.c] = S.form[d.c] === d.v ? '' : d.v; if (d.c === 'tipo') { S.form.tipo = d.v; S.form.hecho = ''; } pintar(); },
  clave: d => { const a = item(d.id); a.clave = !a.clave; cambiar(); },
  avanza: d => { const a = item(d.id); a.estado = { pendiente:'en curso', 'en curso':'hecho', hecho:'pendiente' }[a.estado]; cambiar(); },
  visto: d => { S.d.logs.find(l => l.id === d.id).visto = true; cambiar(); },
  hecho: d => { const t = S.d.tasks.find(x => x.id === d.id); t.done = true; t.doneDate = L.iso(new Date()); S.sigue = t.id; S.form.sPaso = S.form.sPara = S.form.sOtro = ''; S.form.sQuien = t.who; cambiar('Hecho. Anota qué sigue para mantener la cadena.'); },
  nosigue: () => { S.sigue = null; pintar(); }, voz: dictar,
  leer: () => { parar(); const c = L.corregir($('#texto').value, S.d.dic); S.texto = c.texto; S.correccion = c.cambios.length ? 'Corregí: ' + [...new Set(c.cambios)].join(', ') : ''; proponer(L.leer(c.texto, S.d)); },
  go: d => { const a = S.props[+d.i]; if (L.faltan(a).length) return; S.props.splice(+d.i, 1); guardarAviso(a); cambiar('Guardado en este equipo. Falta publicar.'); },
  ko: d => { S.props.splice(+d.i, 1); pintar(); },
  gotodos: () => { if (S.props.some(a => L.faltan(a).length)) return; S.props.splice(0).forEach(guardarAviso); S.texto = ''; cambiar('Guardado en este equipo. Falta publicar.'); },
  olvidar: () => { store.del(TOKEN); S.msg = 'Token borrado de este navegador.'; pintar(); },
  copia: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S.d, null, 1)], { type:'application/json' })); a.download = `copia-tablero-${L.iso(new Date())}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
};
const formularios = {
  login: async (f, v) => { const m = $('#lmsg'); m.textContent = 'Abriendo…'; try { await entrar(v.u, v.c); } catch (err) { m.textContent = err.message === 'sin-datos' ? 'No pude cargar datos.json. Revisa que esté subido y recarga.' : 'Usuario o contraseña incorrectos.'; } },
  rapido: (f, v) => { const x = S.form; const c = L.corregir(v.detalle, S.d.dic); const texto = [x.hecho, c.texto.trim()].filter(Boolean).join('. ');
    proponer([{ proj: x.proj || '', tipo: x.tipo || '', texto, paso: x.paso || '', para: x.para || '', quien: x.quien || '', dudas: [] }]); },
  act: (f, v) => { const c = item(f.dataset.parent), t = L.corregir(v.t, S.d.dic).texto.trim(); if (t) { S.d.items.push({ id: uid(), proj: c.proj, parent: c.id, kind:'act', title: t, stage: c.stage, estado:'pendiente', clave: false }); cambiar(); } },
  proc: (f, v) => { const t = L.corregir(v.t, S.d.dic).texto.trim(); if (t) { S.d.items.push({ id: uid(), proj: S.p, parent: null, kind:'proc', title: t, stage: f.dataset.etapa, estado:'pendiente', clave: false }); cambiar(); } },
  sigue: (f, v) => { const prev = S.d.tasks.find(t => t.id === f.dataset.id); const title = L.corregir(v.t, S.d.dic).texto.trim() || S.form.sPaso;
    if (!title || !S.form.sPara || !S.form.sQuien) { S.msg = 'Falta: ' + [!title && 'qué sigue', !S.form.sPara && 'para cuándo', !S.form.sQuien && 'quién'].filter(Boolean).join(', '); return pintar(); }
    S.d.tasks.push({ id: uid(), proj: prev.proj, title, due: S.form.sPara, who: S.form.sQuien, done: false, prev: prev.id }); S.sigue = null; cambiar('Siguiente paso encadenado.'); },
  github: (f, v) => { store.set(REPO, JSON.stringify({ owner: v.owner.trim(), name: v.name.trim(), branch: v.branch.trim() })); if (v.token.trim()) store.set(TOKEN, v.token.trim()); S.msg = 'Conexión guardada. Ya puedes usar Publicar.'; pintar(); },
  proyecto: (f, v) => { const colores = ['#A81E27','#22659B','#8A4B00','#4C7D24','#7A1F5C','#6B3FA0','#0B6E6E']; const id = uid();
    S.d.projects.push({ id, name: v.name.trim(), aliases: v.alias.split(',').map(s => s.trim()).filter(Boolean), tipo: v.tipo, area: v.area, etapa:'Formulación', resp:'', color: colores[S.d.projects.length % 7], resultado:'', supuesto:'' }); S.p = id; S.v = 'ficha'; cambiar('Proyecto creado.'); },
  listas: (f, v) => { const people = v.people.split(',').map(s => s.trim()).filter(Boolean); if (people.length) S.d.people = people;
    S.d.dic = Object.fromEntries(v.dic.split('\n').map(l => l.split('=').map(s => s.trim())).filter(x => x[0] && x[1]).map(x => [x[0].toLowerCase(), x[1]])); cambiar('Listas guardadas.'); },
  claves: async (f, v) => { if (!v.editora && !v.lectura) return; const keys = { ...S.keys }; for (const u of ['editora','lectura']) if (v[u]) keys[u] = await L.envolver(S.dk, v[u]); S.keys = keys; cambiar('Contraseñas cambiadas. Pulsa Publicar para que valgan.'); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) acciones[b.dataset.a](b.dataset); });
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target; formularios[f.dataset.f](f, Object.fromEntries(new FormData(f))); });
document.addEventListener('input', e => { const t = e.target;
  if (t.id === 'texto') S.texto = t.value;
  if (t.name === 'detalle') S.form.detalle = t.value;
  if (t.closest('[data-f=sigue]') && t.name === 't') S.form.sOtro = t.value; });
document.addEventListener('change', async e => { const t = e.target, d = t.dataset;
  if (d.s === 'p') { S.p = t.value; S.sigue = null; pintar(); }
  else if (d.p && editor()) { proj(S.p)[d.p] = t.value; cambiar(); }
  else if (d.k) { S.props[+d.i][d.k] = d.k === 'texto' || d.k === 'paso' ? L.corregir(t.value, S.d.dic).texto : t.value; pintar(); }
  else if (d.file && t.files[0]) { const file = t.files[0];
    if (d.file === 'audio') { if (S.audio) URL.revokeObjectURL(S.audio); S.audio = URL.createObjectURL(file); pintar(); }
    else if (d.file === 'txt') { S.texto = await file.text(); pintar(); }
    else try { const j = JSON.parse(await file.text()); if (!['projects','items','logs','tasks','people'].every(k => Array.isArray(j[k]))) throw 0; j.dic = j.dic || {}; if (confirm('¿Reemplazar todo con la copia?')) { S.d = j; S.p = j.projects[0]?.id; cambiar('Copia restaurada.'); } } catch { S.msg = 'Ese archivo no es una copia de este tablero.'; pintar(); } } });
pintar();
