/* Lógica sin pantalla: fechas, corrección, lectura de dictados, estado, cifrado. */
const L = {};
L.iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
L.plus = (n, base = new Date()) => { const d = new Date(base); d.setDate(d.getDate() + n); return L.iso(d); };
L.norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const DIAS = ['domingo','lunes','martes','miercoles','jueves','viernes','sabado'];
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
L.fecha = (texto, hoy = new Date()) => {
  const t = L.norm(texto);
  if (/\bpasado manana\b/.test(t)) return L.plus(2, hoy);
  if (/\bmanana\b/.test(t) && !/\bla manana\b/.test(t)) return L.plus(1, hoy);
  if (/\b(proxima semana|semana que viene)\b/.test(t)) return L.plus(7, hoy);
  if (/\bfin de mes\b/.test(t)) return L.iso(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0));
  const valida = (y, m, d) => { const f = new Date(y, m, d); return f.getMonth() === m && f.getDate() === d ? f : null; };
  let m = t.match(new RegExp(`\\b(\\d{1,2}) de (${MESES.join('|')})(?: (?:de |del )?(\\d{4}))?`));
  let n = m ? null : t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/);
  if (m || n) {
    const dia = +(m || n)[1], mes = m ? MESES.indexOf(m[2]) : +n[2] - 1, anio = (m || n)[3];
    let f = valida(anio ? +anio : hoy.getFullYear(), mes, dia);
    if (f && !anio && L.iso(f) < L.iso(hoy)) f = valida(hoy.getFullYear() + 1, mes, dia);
    return f ? L.iso(f) : '';
  }
  m = t.match(new RegExp(`\\b(${DIAS.join('|')})\\b`));
  if (m) return L.plus((DIAS.indexOf(m[1]) - hoy.getDay() + 7) % 7 || 7, hoy);
  if (/\bhoy\b/.test(t)) return L.iso(hoy);
  return '';
};
L.corregir = (texto, dic) => {
  const cambios = [];
  const nuevo = String(texto).replace(/[\p{L}\p{N}]+/gu, (p, i, todo) => {
    const k = p.toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(dic, k) || /[\/.]/.test(todo[i - 1] || '')) return p;
    cambios.push(`${p} → ${dic[k]}`);
    return p[0] !== p[0].toLowerCase() ? dic[k][0].toUpperCase() + dic[k].slice(1) : dic[k];
  });
  return { texto: nuevo, cambios };
};
const palabra = (t, w) => new RegExp(`(^|[^a-z0-9])${L.norm(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9])`).test(t);
const TIPOS = [['Bloqueo', /(trabad|bloquead|detenid|paralizad|no podemos avanzar)/],['Riesgo', /(riesgo|puede atrasar|podria|preocupa|retras|demora)/],
  ['Decisión', /(decidi|acord|aprobad|se aprobo|definimos)/],['Pendiente', /(pendiente|falta|hay que|tenemos que|debo|por hacer)/],['Avance', /(envi|recib|realiz|hicimos|reuni|complet|entreg|firm|termin|avanz|taller)/]];
const PASO = /(?:siguiente paso(?: es)?|sigue|luego hay que|hay que|tenemos que|tengo que|debo|falta)\s*:?\s+(.+)$/i;
L.limpiar = (paso, datos) => {
  let s = paso.replace(/[.;]$/, '').replace(/[,]?\s*(para )?(el )?(hoy|pasado mañana|(?<!la )mañana|próxima semana|semana que viene|fin de mes|lunes|martes|miércoles|jueves|viernes|sábado|domingo|\d{1,2} de [a-z]+( (de |del )?\d{4})?|\d{1,2}\/\d{1,2}(\/\d{4})?)(?![\p{L}\d])/giu, '');
  datos.people.forEach(p => { s = s.replace(new RegExp(`[,]?\\s*${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i'), ''); });
  s = s.trim();
  return s ? s[0].toUpperCase() + s.slice(1) : '';
};
L.leer = (texto, datos, hoy = new Date()) => String(texto)
  .replace(/^WEBVTT.*$/gm, '').replace(/^\d+$/gm, '').replace(/^.*-->.*$/gm, '')
  .split(/(?<=[.!?;])\s+|\n+/).map(s => s.trim()).filter(s => s.length > 3)
  .reduce((out, frase) => {
    const t = L.norm(frase);
    const hits = datos.projects.filter(p => [p.name, ...p.aliases].some(a => palabra(t, a)));
    const tipo = (TIPOS.find(x => x[1].test(t)) || [''])[0];
    const paso = (frase.match(PASO) || [])[1];
    const prev = out[out.length - 1];
    // "Hay que ..." sin proyecto propio completa el aviso anterior
    if (prev && !hits.length && paso && !prev.paso && /^(y |luego |despues |ahora )?(el siguiente|sigue|hay que|tenemos que|tengo que|debo|luego|falta)/.test(t)) {
      prev.paso = L.limpiar(paso, datos); prev.para = L.fecha(paso, hoy); prev.quien = L.quien(t, datos) || prev.quien; return out;
    }
    out.push({ texto: frase, proj: hits.length === 1 ? hits[0].id : '', dudas: hits.length > 1 ? hits.map(p => p.name) : [], tipo,
      paso: paso ? L.limpiar(paso, datos) : '', para: paso ? L.fecha(paso, hoy) : '', quien: L.quien(t, datos) });
    return out;
  }, []);
L.quien = (t, datos) => datos.people.find(p => palabra(t, p)) || (/\b(yo|debo|tengo que|envie|hice)\b/.test(t) ? datos.people[0] : '');
L.faltan = a => [!a.proj && 'proyecto', !a.tipo && 'tipo', !a.texto.trim() && 'qué pasó', a.paso && !a.para && 'para cuándo', a.paso && !a.quien && 'quién'].filter(Boolean);
L.estado = (p, datos, hoy = L.iso(new Date())) => {
  const logs = datos.logs.filter(l => l.proj === p.id);
  const ultimoBloqueo = logs.map(l => l.tipo).lastIndexOf('Bloqueo');
  if (ultimoBloqueo >= 0 && !logs.slice(ultimoBloqueo + 1).some(l => l.tipo === 'Avance')) return 'Trabado';
  if (datos.tasks.some(t => t.proj === p.id && !t.done && t.due && t.due < hoy)) return 'En riesgo';
  const ultima = logs.map(l => l.fecha).sort().pop();
  return ultima && ultima >= L.plus(-30, new Date(hoy + 'T12:00')) ? 'Al día' : 'Sin datos';
};
/* Cifrado: una clave de datos, envuelta una vez con cada contraseña. */
const b64 = u => { let s = ''; new Uint8Array(u).forEach(c => s += String.fromCharCode(c)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const deClave = async (clave, salt) => crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' },
  await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['wrapKey', 'unwrapKey']);
L.envolver = async (dk, clave) => { const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  return { salt: b64(salt), iv: b64(iv), k: b64(await crypto.subtle.wrapKey('raw', dk, await deClave(clave, salt), { name: 'AES-GCM', iv })) }; };
L.cerrar = async (datos, dk, keys) => { const iv = crypto.getRandomValues(new Uint8Array(12));
  return { v: 1, keys, iv: b64(iv), data: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, dk, new TextEncoder().encode(JSON.stringify(datos)))) }; };
L.abrir = async (paquete, usuario, clave) => {
  const w = paquete.keys[usuario]; if (!w) throw new Error('usuario');
  const dk = await crypto.subtle.unwrapKey('raw', unb64(w.k), await deClave(clave, unb64(w.salt)), { name: 'AES-GCM', iv: unb64(w.iv) }, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
  const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(paquete.iv) }, dk, unb64(paquete.data));
  return { dk, datos: JSON.parse(new TextDecoder().decode(claro)) };
};
if (typeof module !== 'undefined') module.exports = L;
