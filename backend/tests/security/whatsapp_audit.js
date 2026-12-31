/* eslint-disable no-console */
const http = require('http');
const path = require('path');
const fetch = require('node-fetch');
const { Pool } = require('pg');
const { provisionAdmin } = require('../../scripts/bootstrap_admin');

require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '..', '.env') });

const DEFAULT_TEST_WHATSAPP = '+526692345678';
const TINY_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR42mP8/5+hHgAHggJ/PX3yvQAAAABJRU5ErkJggg==';

function randomMatricula() {
  return `2${Math.floor(1000000 + Math.random() * 8999999)}`;
}

function extractTokenCookie(response) {
  const rawSetCookie = response.headers.raw?.()['set-cookie']
    || (response.headers.get('set-cookie') ? [response.headers.get('set-cookie')] : []);

  for (let i = 0; i < rawSetCookie.length; i += 1) {
    const header = rawSetCookie[i];
    const match = String(header).match(/(?:^|,\s*)(token=[^;]+)/);
    if (match) {
      return match[1];
    }
  }
  return '';
}

function normalizeDigits(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10) return `52${digits}`;
  return digits;
}

/**
 * Busca recursivamente la clave `whatsapp_number` con valor no nulo
 * en cualquier objeto/arreglo JSON devuelto por un endpoint público o ajeno.
 */
function hasWhatsappNumberProperty(node) {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) {
    return node.some((item) => hasWhatsappNumberProperty(item));
  }
  return Object.entries(node).some(([key, value]) => {
    if (key.toLowerCase() === 'whatsapp_number' && value !== null && value !== undefined && value !== '') {
      return true;
    }
    return hasWhatsappNumberProperty(value);
  });
}

/**
 * Analiza el cuerpo de respuesta en busca de exposición en texto plano del
 * número de WhatsApp (MET-07, RNF-04, RN-09).
 *
 * Los enlaces `https://wa.me/<digits>` generados dinámicamente en `wa_link`
 * para usuarios autenticados son el único canal permitido y se excluyen del
 * escaneo de texto plano antes de buscar dígitos o patrones `+52XXXXXXXXXX`.
 */
function inspectBodyForLeak(rawBody, targetWhatsapp = DEFAULT_TEST_WHATSAPP) {
  const body = String(rawBody || '');
  const digits = normalizeDigits(targetWhatsapp);
  const local10 = digits.length === 12 && digits.startsWith('52') ? digits.slice(2) : digits;

  let parsedJson = null;
  try {
    parsedJson = JSON.parse(body);
  } catch (_err) {
    parsedJson = null;
  }

  const fieldExposed = hasWhatsappNumberProperty(parsedJson);

  // Neutralizar enlaces legítimos https://wa.me/<digits> antes de buscar texto plano
  const sanitized = body.replace(/https:\/\/wa\.me\/\d+/g, 'https://wa.me/[PROTECTED]');

  const whatsappExposed = (digits.length >= 10 && sanitized.includes(digits))
    || (local10.length === 10 && sanitized.includes(local10));
  const patternFound = /\+52\s*\d{10}/.test(sanitized);

  return {
    fieldExposed,
    whatsappExposed: fieldExposed || whatsappExposed,
    patternFound,
  };
}

/**
 * Construye la matriz completa de endpoints a auditar (basada en DDC §4 y OpenAPI v1.1.0),
 * interpolando los IDs reales sembrados durante el setup.
 */
function buildAuditEndpoints({ announcementId = 1, projectId = 1, entrepreneurId = 1 } = {}) {
  const get = (endpointPath, auth, expectedStatuses) => ({
    method: 'GET',
    path: endpointPath,
    auth,
    expectedStatuses,
  });

  return [
    // Visitante sin sesión (públicos o que deben rechazar acceso sin filtrar datos)
    get('/announcements', null, [200]),
    get(`/announcements/${announcementId}`, null, [200]),
    get(`/projects/public/${projectId}`, null, [401]),
    get(`/auth/profile/${entrepreneurId}`, null, [401]),

    // ROL-02 — Estudiante registrado autenticado (consume contacto de emprendedores)
    get('/announcements', 'ROL02', [200]),
    get(`/announcements/${announcementId}`, 'ROL02', [200]),
    get(`/projects/public/${projectId}`, 'ROL02', [200]),
    get(`/auth/profile/${entrepreneurId}`, 'ROL02', [200]),

    // ROL-03 — Emprendedor autenticado (gestión propia y vista de terceros)
    get('/projects', 'ROL03', [200]),
    get('/projects/metrics', 'ROL03', [200]),
    get(`/projects/${projectId}`, 'ROL03', [200]),
    get('/notifications', 'ROL03', [200]),

    // ROL-04 — Administrador autenticado (consola administrativa)
    get('/admin/announcements', 'ROL04', [200]),
    get('/admin/moderation-queue', 'ROL04', [200]),
    get('/admin/claim-tickets', 'ROL04', [200]),
  ];
}

async function loginAndGetCookie(baseUrl, matricula, password = null, fetchImpl = fetch) {
  const payload = password ? { matricula, password } : { matricula };
  const res = await fetchImpl(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Fallo en login para ${matricula} (HTTP ${res.status}): ${errText}`);
  }
  const cookie = extractTokenCookie(res);
  if (!cookie) {
    throw new Error(`El login de ${matricula} no devolvió cookie HttpOnly 'token'`);
  }
  return cookie;
}

/**
 * Registra/autentica sesiones reales para ROL02 (estudiante), ROL03 (emprendedor
 * con proyecto y anuncio sembrados con TEST_WHATSAPP) y ROL04 (admin).
 */
async function setupAuthCookies({
  baseUrl,
  targetWhatsapp = DEFAULT_TEST_WHATSAPP,
  databaseUrl = process.env.DATABASE_URL,
  fetchImpl = fetch,
} = {}) {
  console.log('-> Preparando sesiones reales (ROL02, ROL03, ROL04) y datos semilla...');

  // 1. ROL02: Estudiante registrado
  const studentMatricula = randomMatricula();
  const studentReg = await fetchImpl(`${baseUrl}/auth/register/student`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ matricula: studentMatricula }),
  });
  if (studentReg.status !== 201) {
    throw new Error(`No se pudo registrar ROL02 (${studentReg.status})`);
  }
  const rol02Cookie = await loginAndGetCookie(baseUrl, studentMatricula, null, fetchImpl);

  // 2. ROL03: Emprendedor con número de WhatsApp objetivo + proyecto + anuncio activo
  const entrepreneurMatricula = randomMatricula();
  const entrepreneurPassword = 'AuditPassword123';
  const entReg = await fetchImpl(`${baseUrl}/auth/register/entrepreneur`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      matricula: entrepreneurMatricula,
      password: entrepreneurPassword,
      whatsapp_number: targetWhatsapp,
      display_name: `Audit Lince ${entrepreneurMatricula.slice(-4)}`,
      instagram_handle: '@auditlince',
      privacy_accepted: true,
    }),
  });
  if (entReg.status !== 201) {
    const text = await entReg.text();
    throw new Error(`No se pudo registrar ROL03 (${entReg.status}): ${text}`);
  }
  const entData = await entReg.json();
  const entrepreneurId = entData.userId || entData.user?.id;
  const rol03Cookie = extractTokenCookie(entReg)
    || await loginAndGetCookie(baseUrl, entrepreneurMatricula, entrepreneurPassword, fetchImpl);

  // Crear proyecto activo para ROL03
  const projRes = await fetchImpl(`${baseUrl}/projects`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: rol03Cookie,
    },
    body: JSON.stringify({
      name: 'Proyecto Auditoría WhatsApp',
      description: 'Proyecto temporal de verificación MET-07',
      category: 'Alimentos y bebidas',
    }),
  });
  if (projRes.status !== 201) {
    const text = await projRes.text();
    throw new Error(`No se pudo crear proyecto semilla (${projRes.status}): ${text}`);
  }
  const projData = await projRes.json();
  const projectId = projData.project.id;

  // Crear anuncio para el proyecto
  const annRes = await fetchImpl(`${baseUrl}/announcements`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: rol03Cookie,
    },
    body: JSON.stringify({
      project_id: projectId,
      title: 'Anuncio Auditoría Privacidad',
      description: 'Verificación automatizada de privacidad de número telefónico',
      custom_category: 'Alimentos y bebidas',
      image_base64: TINY_PNG_BASE64,
    }),
  });
  if (![201, 202].includes(annRes.status)) {
    const text = await annRes.text();
    throw new Error(`No se pudo crear anuncio semilla (${annRes.status}): ${text}`);
  }
  const annData = await annRes.json();
  const announcementId = annData.announcement.id;

  // 3. ROL04: Administrador (usa credenciales de entorno o aprovisiona en BD si hay DATABASE_URL)
  let adminMatricula = process.env.ADMIN_MATRICULA;
  let adminPassword = process.env.ADMIN_DEFAULT_PASSWORD;

  if ((!adminMatricula || !adminPassword) && databaseUrl) {
    adminMatricula = randomMatricula();
    adminPassword = 'AdminAuditPassword123';
    const pool = new Pool({ connectionString: databaseUrl });
    try {
      await provisionAdmin(pool, { matricula: adminMatricula, password: adminPassword });
    } finally {
      await pool.end();
    }
  } else if (adminMatricula && adminPassword && databaseUrl) {
    const pool = new Pool({ connectionString: databaseUrl });
    try {
      await provisionAdmin(pool, { matricula: adminMatricula, password: adminPassword });
    } finally {
      await pool.end();
    }
  }

  if (!adminMatricula || !adminPassword) {
    throw new Error(
      'Se requiere DATABASE_URL o ADMIN_MATRICULA + ADMIN_DEFAULT_PASSWORD para autenticar ROL04',
    );
  }

  // Si el anuncio quedó en pending_review (p. ej. moderación activa), garantizar que esté active
  // para que GET /announcements/:id devuelva 200 con datos completos de contacto.
  const rol04Cookie = await loginAndGetCookie(baseUrl, adminMatricula, adminPassword, fetchImpl);
  if (annRes.status === 202) {
    await fetchImpl(`${baseUrl}/admin/announcements/${announcementId}/approve`, {
      method: 'PATCH',
      headers: { Cookie: rol04Cookie },
    });
  }

  return {
    cookies: {
      ROL02: rol02Cookie,
      ROL03: rol03Cookie,
      ROL04: rol04Cookie,
    },
    fixtures: {
      entrepreneurId,
      projectId,
      announcementId,
    },
  };
}

async function auditEndpoint(
  endpoint,
  cookies,
  {
    baseUrl,
    targetWhatsapp = DEFAULT_TEST_WHATSAPP,
    fetchImpl = fetch,
  } = {},
) {
  const headers = {};
  if (endpoint.auth && cookies[endpoint.auth]) {
    headers.Cookie = cookies[endpoint.auth];
  }

  const response = await fetchImpl(`${baseUrl}${endpoint.path}`, {
    method: endpoint.method,
    headers,
  });

  const body = await response.text();
  const leak = inspectBodyForLeak(body, targetWhatsapp);
  const unexpectedStatus = Array.isArray(endpoint.expectedStatuses)
    && !endpoint.expectedStatuses.includes(response.status);

  return {
    endpoint: `${endpoint.method} ${endpoint.path}`,
    auth: endpoint.auth,
    status: response.status,
    expectedStatuses: endpoint.expectedStatuses || null,
    unexpectedStatus,
    ...leak,
  };
}

/**
 * Levanta el servidor Express en un puerto local efímero contra la BD de pruebas
 * cuando no se especifica `API_URL` externa (`--self-hosted` o modo test).
 */
async function startEphemeralServer() {
  // Asegurar guard de base de datos de prueba antes de cargar app/db
  // eslint-disable-next-line global-require
  const { runTestMigrations, TEST_DATABASE_URL } = require('../helpers/testDatabase');
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'whatsapp_audit_secret_min_32_characters';
  process.env.CLOUDINARY_MOCK = 'true';
  process.env.VISION_MOCK = 'true';
  process.env.VISION_MOCK_RESULT = 'safe';
  process.env.HASH_DISTANCE_THRESHOLD = '-1';

  runTestMigrations();

  // eslint-disable-next-line global-require
  const app = require('../../src/app');
  // eslint-disable-next-line global-require
  const db = require('../../src/db');

  const server = http.createServer(app);
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    databaseUrl: TEST_DATABASE_URL,
    close: async () => {
      await new Promise((resolve) => {
        server.close(resolve);
      });
      await db.getPool().end();
    },
  };
}

async function runAudit(options = {}) {
  const selfHosted = options.selfHosted
    || process.argv.includes('--self-hosted')
    || !process.env.API_URL;
  const targetWhatsapp = options.targetWhatsapp
    || process.env.TEST_ENTREPRENEUR_WHATSAPP
    || DEFAULT_TEST_WHATSAPP;

  let ephemeral = null;
  let baseUrl = options.baseUrl || process.env.API_URL || 'http://localhost:3000';
  let databaseUrl = options.databaseUrl || process.env.DATABASE_URL;

  console.log('=== AUDITORÍA DE SEGURIDAD WHATSAPP (MET-07 / RNF-04) ===\n');

  try {
    if (selfHosted && !options.baseUrl) {
      console.log('-> Modo self-hosted activo: levantando API efímera contra mural_maz_lince_test...');
      ephemeral = await startEphemeralServer();
      baseUrl = ephemeral.baseUrl;
      databaseUrl = ephemeral.databaseUrl;
    }

    const { cookies, fixtures } = await setupAuthCookies({
      baseUrl,
      targetWhatsapp,
      databaseUrl,
      fetchImpl: options.fetchImpl || fetch,
    });

    const endpoints = buildAuditEndpoints(fixtures);
    let violations = 0;
    const results = [];

    for (let i = 0; i < endpoints.length; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const result = await auditEndpoint(endpoints[i], cookies, {
        baseUrl,
        targetWhatsapp,
        fetchImpl: options.fetchImpl || fetch,
      });
      results.push(result);

      const hasLeak = result.whatsappExposed || result.patternFound;
      const failedCheck = hasLeak || result.unexpectedStatus;
      const badge = failedCheck ? '❌ VIOLACIÓN' : '✅ OK';
      console.log(`${badge} | ${result.endpoint} (auth: ${result.auth || 'public'}) | HTTP ${result.status}`);

      if (hasLeak) {
        violations += 1;
        console.error('   → Número de WhatsApp detectado en texto plano o propiedad whatsapp_number. MET-07 FALLIDO.');
      } else if (result.unexpectedStatus) {
        violations += 1;
        console.error(
          `   → Código HTTP inesperado (${result.status}); se esperaba ${JSON.stringify(result.expectedStatuses)}.`,
        );
      }
    }

    console.log(`\n=== RESULTADO: ${violations} violaciones encontradas en ${results.length} verificaciones ===`);
    return { violations, results };
  } finally {
    if (ephemeral) {
      await ephemeral.close();
    }
  }
}

if (require.main === module) {
  runAudit()
    .then(({ violations }) => {
      process.exit(violations > 0 ? 1 : 0);
    })
    .catch((err) => {
      console.error('Error fatal ejecutando auditoría de WhatsApp:', err.message);
      process.exit(1);
    });
}

module.exports = {
  DEFAULT_TEST_WHATSAPP,
  extractTokenCookie,
  normalizeDigits,
  hasWhatsappNumberProperty,
  inspectBodyForLeak,
  buildAuditEndpoints,
  setupAuthCookies,
  auditEndpoint,
  runAudit,
};
