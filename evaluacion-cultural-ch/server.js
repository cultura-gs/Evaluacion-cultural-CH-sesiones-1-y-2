// Evaluación post-sesión — Formación cultural de capital humano (Sesiones 1 y 2)
// Servidor Express: sirve el formulario, guarda respuestas en data/respuestas.json
// y calcula los puntajes con la clave (data/clave.json), que nunca se envía al navegador.

const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const DATA_DIR = path.join(__dirname, 'data');
const RESP_FILE = path.join(DATA_DIR, 'respuestas.json');
const BACKUP_DIR = path.join(DATA_DIR, 'respaldos');

const PREGUNTAS = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'preguntas.json'), 'utf8'));
const CLAVE = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'clave.json'), 'utf8'));

if (!ADMIN_PASSWORD) {
  console.warn('\n⚠  ADMIN_PASSWORD no está definida: la vista /admin estará bloqueada.\n');
}

// ---------- Almacenamiento (archivo JSON con escritura atómica y en serie)
function leerRespuestas() {
  try { return JSON.parse(fs.readFileSync(RESP_FILE, 'utf8')); } catch { return []; }
}
let cola = Promise.resolve();
function guardar(mutar) {
  cola = cola.then(() => {
    const filas = leerRespuestas();
    const resultado = mutar(filas);
    const tmp = RESP_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(filas, null, 1));
    fs.renameSync(tmp, RESP_FILE);
    return resultado;
  });
  return cola;
}
function respaldo() {
  if (!fs.existsSync(RESP_FILE)) return;
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const sello = new Date().toISOString().slice(0, 10);
  fs.copyFileSync(RESP_FILE, path.join(BACKUP_DIR, `respuestas-${sello}.json`));
}
respaldo();
setInterval(respaldo, 6 * 60 * 60 * 1000).unref();

// ---------- Calificación
function calificar(answers) {
  const pts = {};
  let s1 = 0, n1 = 0, s2 = 0, n2 = 0;
  for (const q of PREGUNTAS) {
    const p = CLAVE['q' + q.n]?.[answers?.['q' + q.n]];
    pts[q.n] = p ?? null;
    if (p != null) { if (q.s === 1) { s1 += p; n1++; } else { s2 += p; n2++; } }
  }
  const pc = (s, n) => (n ? Math.round((s / (n * 4)) * 1000) / 10 : null);
  return { pts, s1: pc(s1, n1), s2: pc(s2, n2), global: pc(s1 + s2, n1 + n2) };
}

// ---------- App
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'no-referrer');
  next();
});
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

// Preguntas sin la clave
app.get('/api/preguntas', (req, res) => res.json(PREGUNTAS));

// Límite sencillo de envíos por IP (evita abusos accidentales)
const intentos = new Map();
function limitar(req, res, next) {
  const ip = req.ip || 'x';
  const ahora = Date.now();
  const lista = (intentos.get(ip) || []).filter(t => ahora - t < 60_000);
  if (lista.length >= 20) return res.status(429).json({ error: 'Demasiados intentos. Espera un minuto.' });
  lista.push(ahora); intentos.set(ip, lista); next();
}

const limpiar = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

app.post('/api/respuestas', limitar, async (req, res) => {
  const b = req.body || {};
  const nombre = limpiar(b.nombre, 120);
  const empleado = limpiar(b.empleado, 20).toUpperCase();
  const area = limpiar(b.area, 160);
  if (!nombre || !area || !/^[0-9A-Z-]{3,20}$/.test(empleado)) {
    return res.status(400).json({ error: 'Revisa tu nombre, número de empleado y área.' });
  }
  const answers = {};
  for (const q of PREGUNTAS) {
    const v = b.answers?.['q' + q.n];
    if (!q.opts.some(o => o.id === v)) return res.status(400).json({ error: `Falta responder el reactivo ${q.n}.` });
    answers['q' + q.n] = v;
  }
  const ahora = new Date();
  const inicio = new Date(b.startedAt);
  const startedAt = isNaN(inicio) || inicio > ahora ? ahora.toISOString() : inicio.toISOString();
  const fila = {
    id: crypto.randomUUID(),
    nombre, empleado, unidad: 'Capital humano', area, answers,
    startedAt, submittedAt: ahora.toISOString(),
    durationSec: Math.max(0, Math.round((ahora - new Date(startedAt)) / 1000)),
  };
  try {
    const r = await guardar(filas => {
      if (filas.some(f => f.empleado === empleado)) return 'duplicado';
      filas.push(fila); return 'ok';
    });
    if (r === 'duplicado') return res.status(409).json({ error: 'Ya registramos una respuesta con este número de empleado.' });
    res.status(201).json({ ok: true, submittedAt: fila.submittedAt });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'No se pudo guardar la respuesta. Intenta de nuevo.' });
  }
});

// ---------- Administración (protegida con contraseña)
function admin(req, res, next) {
  const token = (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const a = Buffer.from(token), b = Buffer.from(ADMIN_PASSWORD);
  if (!ADMIN_PASSWORD || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: 'Contraseña incorrecta.' });
  }
  next();
}

app.get('/api/admin/respuestas', admin, (req, res) => {
  const filas = leerRespuestas().map(f => ({ ...f, puntaje: calificar(f.answers) }));
  res.json({ preguntas: PREGUNTAS.map(({ n, s, topic }) => ({ n, s, topic })), filas });
});

app.delete('/api/admin/respuestas/:id', admin, async (req, res) => {
  const id = String(req.params.id);
  const borrada = await guardar(filas => {
    const i = filas.findIndex(f => f.id === id);
    if (i < 0) return false;
    filas.splice(i, 1); return true;
  });
  res.status(borrada ? 204 : 404).end();
});

app.get('/api/admin/export.csv', admin, (req, res) => {
  const celda = v => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const fecha = iso => new Date(iso).toLocaleDateString('es-MX', { timeZone: 'America/Mexico_City' });
  const hora = iso => new Date(iso).toLocaleTimeString('es-MX', { timeZone: 'America/Mexico_City', hour: '2-digit', minute: '2-digit' });
  const enc = ['Nombre', 'No. de empleado', 'Unidad', 'Área', 'Fecha de envío', 'Hora de envío', 'Hora de inicio', 'Duración (min)',
    'Sesión 1 (%)', 'Sesión 2 (%)', 'Global (%)', ...PREGUNTAS.map(q => `P${q.n} ${q.topic} (pts)`)];
  const lineas = [enc.map(celda).join(',')];
  for (const f of leerRespuestas()) {
    const p = calificar(f.answers);
    lineas.push([f.nombre, f.empleado, f.unidad, f.area, fecha(f.submittedAt), hora(f.submittedAt), hora(f.startedAt),
      Math.round(f.durationSec / 6) / 10, p.s1, p.s2, p.global, ...PREGUNTAS.map(q => p.pts[q.n])].map(celda).join(','));
  }
  const sello = new Date().toISOString().slice(0, 10);
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="evaluacion-cultural-ch-respuestas-${sello}.csv"`);
  res.send('﻿' + lineas.join('\r\n'));
});

app.listen(PORT, () => {
  console.log(`\n✔ Evaluación disponible en http://localhost:${PORT}`);
  console.log(`  Administración:        http://localhost:${PORT}/admin\n`);
});
