# Software Test Plan (STP) v1.3
**Proyecto:** Mural Maz Lince
**Estado:** Implementado en backend (unitarias + integración + auditoría de seguridad autenticada) y frontend (Vitest + React Testing Library + lint + build)
**Referencia:** PMP v1.5 · SRS v1.5 · SAD v1.4 · DDC v1.4

## 1. Introducción
Este documento describe la estrategia real de pruebas implementada en Mural Maz Lince para validar el backend (Node.js/Express + PostgreSQL), el frontend (React 18 + Vite 7), la seguridad de privacidad del número de WhatsApp y las reglas de negocio críticas.

- **Alcance implementado:** Pruebas unitarias de backend (Jest), pruebas de integración de API (Jest + Supertest contra PostgreSQL dedicado `mural_maz_lince_test`), auditoría automatizada de privacidad de WhatsApp (`npm run test:security` autenticando sesiones reales `ROL02`, `ROL03` y `ROL04`), pruebas automatizadas de componentes, contextos y páginas en frontend (Vitest + React Testing Library sobre `jsdom`), y validaciones estáticas (`eslint` Airbnb + `vite build`).
- **Pendiente / fuera de alcance actual:** Pruebas E2E en navegador real (Playwright).

## 2. Estrategia y suites reales

### Nivel 1 — Pruebas Unitarias (`backend/tests/unit/`)
- **Herramienta y comando:** `npm test` en `backend/` (`jest tests/unit --runInBand --passWithNoTests --coverage`).
- **Objetivo:** Verificar lógica pura y servicios críticos sin depender de base de datos ni red.
- **Suites existentes (9 archivos):**

| Archivo | Módulo cubierto |
| --- | --- |
| `adminBootstrap.test.js` | `scripts/bootstrap_admin.js` (`getAdminCredentials`, `provisionAdmin` con pool mockeado) |
| `checksum.test.js` | `src/utils/checksum.js` (`isValidMatricula`: `/^2\d{7}$/`) |
| `cloudinaryCleanup.test.js` | `src/services/storageService.js` (`deleteManyFromCloudinary`), `projectController.js` y `authController.js` (limpieza de logos, avatares e imágenes en cascada/rollback) |
| `dhash.test.js` | `src/utils/dhash.js` y `src/utils/hammingDistance.js` (con buffers generados por `sharp`) |
| `interactionService.test.js` | `src/services/interactionService.js` (`isAccidental`, umbral de 5000 ms) |
| `metricsService.test.js` | `src/services/metricsService.js` (`normalizeAnalyticsWindow`, `getProjectMetrics`, `getEntrepreneurAnalytics` con series temporales, comparativa y distribución 1★–3★) |
| `testDatabaseGuard.test.js` | `tests/helpers/testDatabase.js` (`assertTestDatabase`, `isTestDatabaseUrl`) |
| `whatsappAudit.test.js` | `tests/security/whatsapp_audit.js` (extracción de cookies `HttpOnly`, inspección recursiva `whatsapp_number` vs. `wa.me` y ejecución completa sobre 15 verificaciones) |
| `whatsappLink.test.js` | `src/services/whatsappLinkService.js` (`generateWaLink`) |

- **Meta de cobertura:** 100% en módulos críticos (`checksum.js`, `dhash.js`, `whatsappLinkService.js`, `interactionService.js`) y ≥ 70% global en `backend/src/`.

### Nivel 2 — Pruebas de Integración de API (`backend/tests/integration/`)
- **Herramienta y comando:** `npm run test:integration` en `backend/` (ejecuta `scripts/bootstrap_integration.js`, que crea/verifica `mural_maz_lince_test`, corre `npm run migrate:test` y lanza Jest + Supertest guardando salida en `results/integration_sprint12.txt`).
- **Protección de base de datos:** `backend/tests/helpers/testDatabase.js` fija `DATABASE_URL` a `mural_maz_lince_test` y aborta la ejecución si apunta a una base no dedicada a pruebas.
- **Suites existentes (4 archivos):**

| Archivo | Flujos verificados |
| --- | --- |
| `auth.test.js` | Registro estudiante/emprendedor, rollback ante fallos de BD, login, `POST /auth/login/check` (anti-enumeración y rate limiter), logout, `POST /auth/claim-matricula`, `GET /auth/privacy`. |
| `auth_flow.test.js` | Flujo secuencial de registro, login y reclamo de matrícula. |
| `feed.test.js` | Paginación por cursor, límite de 5 proyectos activos, likes accidentales vs. válidos, reporte duplicado (409), métricas de proyecto excluyendo interacciones accidentales, moderación con `bad-words` y timeout de Vision, aprobación/rechazo admin, privacidad de WhatsApp, resolución y filtrado de categorías por nombre/ID. |
| `moderation.test.js` | Cola de moderación admin, shadowban tras 5 reportes + 12 h de inacción y restauración automática a las 48 h. |

### Nivel 3 — Pruebas Automatizadas de Frontend (`frontend/src/tests/`) y Seguridad
- **Herramienta y comandos en `frontend/`:** `npm test` (`vitest run`), `npm run test:coverage` (`vitest run --coverage`), `npm run lint` (ESLint 8 + Airbnb) y `npm run build` (Vite 7).
- **Suites de Frontend existentes (9 archivos, 30 casos de prueba):**

| Archivo | Componentes / Módulos cubiertos |
| --- | --- |
| `AnalyticsPanel.test.jsx` | `AnalyticsPanel.jsx` (estado vacío, gráfica SVG de tendencia 7/14/30 días, barras comparativas por proyecto y distribución porcentual 1★–3★). |
| `api.test.js` | `src/services/api.js` (`credentials: 'include'`, manejo de `FormData`, paginación por cursor, propagación `409`, rate limit `429` y saneamiento HTML `502`). |
| `contexts.test.jsx` | `AuthContext` (`/auth/me`, `login`, `logout`, roles) y `NotificationContext` (carga y persistencia `markAsRead` / `markAllAsRead`). |
| `PrivateRoute.test.jsx` | `PrivateRoute.jsx` (estado de carga, redirección de visitantes a `/login` y control de acceso por rol). |
| `Interactions.test.jsx` | `StarRating.jsx` (modo `readonly`, clic y navegación WAI-ARIA por teclado) y `LikeButton.jsx` (`aria-pressed` y cooldown de 400 ms). |
| `ReportModal.test.jsx` | `ReportModal.jsx` (estado `alreadyReported`, envío de `false_info` compatible con SQL, manejo accesible de errores y cierre con `Escape`). |
| `AnnouncementCard.test.jsx` | `AnnouncementCard.jsx` (fallback `Sin imagen`, ocultamiento de reporte sin sesión y actualización optimista de likes con rollback ante error). |
| `Login.test.jsx` | `pages/Login.jsx` (validación de matrícula `2XXXXXXX`, login directo de estudiante y chequeo proactivo `/auth/login/check` para emprendedor). |
| `AnnouncementDetail.test.jsx` | `pages/AnnouncementDetail.jsx` (privacidad de canales de contacto ante visitantes vs. enlaces protegidos `wa.me`/Instagram, likes y rating autenticado). |

- **Auditoría de WhatsApp (`MET-07` / `RNF-04`):** `backend/tests/security/whatsapp_audit.js` (`npm run test:security`) autentica sesiones reales con cookies `HttpOnly` para `ROL02` (estudiante registrado), `ROL03` (emprendedor con proyecto y anuncio sembrados) y `ROL04` (administrador), y audita **15 escenarios** (`public`, `ROL02`, `ROL03`, `ROL04`, incluyendo `/projects/public/:id`, `/auth/profile/:id`, `/projects/metrics` y `/admin/announcements`), verificando códigos HTTP esperados y cero fugas de `whatsapp_number` o teléfonos en texto plano fuera de enlaces legítimos `https://wa.me/`.

## 3. Entorno de pruebas
- `NODE_ENV=test` (activa mocks automáticos de Cloudinary y Google Cloud Vision, desactiva rate limiter y jobs cron).
- PostgreSQL en puerto `5433` (`docker compose up -d db`).
- `DATABASE_URL=postgresql://postgres:password@localhost:5433/mural_maz_lince_test`.
- Comandos reales desde `backend/` (ejecutados también de forma automática en GitHub Actions mediante `.github/workflows/ci.yml`):
  - `npm test` — pruebas unitarias (`tests/unit`) con cobertura.
  - `npm run migrate:test` — inicializa el esquema en la base de pruebas.
  - `npm run test:integration` — aprovisiona la base de pruebas, migra y ejecuta las 4 suites de integración.
  - `npm run test:security` — levanta la API efímera contra `mural_maz_lince_test`, autentica los 3 roles y ejecuta las 15 verificaciones de privacidad de WhatsApp (`MET-07`).
  - `npm run lint` — ESLint (`airbnb-base`).
- Comandos reales desde `frontend/` (integrados también en `.github/workflows/ci.yml`):
  - `npm test` — ejecuta las 9 suites con Vitest + React Testing Library (`jsdom`).
  - `npm run test:coverage` — reporte de cobertura V8.
  - `npm run lint` — ESLint (`airbnb` + `react-hooks`).
  - `npm run build` — empaquetado de producción con Vite 7.

## 4. Criterios de entrada y salida por fase
### FASE A — Pruebas Unitarias
- **Entrada:** Dependencias instaladas en `backend/`.
- **Salida:** Cobertura ≥ 70% global, 100% en módulos críticos. Cero tests fallidos.
- **Bloqueo:** Cobertura de módulo crítico menor a 100% o fallo en el guard de base de datos.

### FASE B — Pruebas de Integración de API
- **Entrada:** Fase A completa y servicio PostgreSQL levantado en puerto `5433`.
- **Salida:** 100% de los casos de integración en verde (`auth`, `auth_flow`, `feed`, `moderation`).
- **Bloqueo:** Defectos de gravedad Crítica (`SEV-1`).

### FASE C — Seguridad y Validación de Frontend
- **Entrada:** Fases A y B en verde.
- **Salida:** 0 exposiciones de `whatsapp_number` en respuestas públicas/ajenas, `frontend` con `npm run lint`, `npm test` (100% de suites Vitest en verde) y `npm run build` sin errores.
- **Bloqueo:** Violación de privacidad de WhatsApp (`SEV-1`) o build roto.

## 5. Definición de severidades de defectos
- **SEV-1 (Crítico):** Bloquea liberación. Pérdida de integridad de datos, exposición en texto plano de `whatsapp_number`, brechas de JWT/cookies o validación de matrícula rota.
- **SEV-2 (Mayor):** Error notorio en funcionalidad principal (límite de proyectos/anuncios ignorado, umbral de reversión roto, moderación/shadowban inconsistente).
- **SEV-3 (Menor):** Falla cosmética o secundaria que no bloquea el flujo principal.
- **SEV-4 (Observación):** Mejora de rendimiento, ergonomía o deuda técnica no bloqueante.
