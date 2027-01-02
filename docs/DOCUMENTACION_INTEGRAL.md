# Documentación Integral de Ingeniería — Mural Maz Lince

| Campo | Detalle |
| --- | --- |
| **Proyecto** | Mural Maz Lince (`MML-2026`) |
| **Versión del producto** | `v1.0.0` (Desplegada en producción) |
| **Autora** | Hadasa Miriam Alanis Contreras |
| **Institución** | Universidad Autónoma de Occidente, Unidad Regional Mazatlán |
| **Programa educativo** | Ingeniería de Software |
| **Asignaturas** | Ingeniería de Software III · Gestión Integral de Servicios Corporativos de Software |
| **Asesoras académicas** | Dra. Ana Laura Herrera Prado · MC Mónica Sánchez García |
| **Periodo** | 2026 (2 semestres) |
| **URL de producción** | https://muralmazlince.up.railway.app |
| **Repositorio** | https://github.com/devHamialco/MuralMazLince |

![Vista principal de Mural Maz Lince](portada.jpeg)

---

## Índice

1. [Introducción y contextualización](#1-introducción-y-contextualización)
2. [Planteamiento del problema](#2-planteamiento-del-problema)
3. [Objetivos y alcance](#3-objetivos-y-alcance)
4. [Especificación de requisitos](#4-especificación-de-requisitos)
5. [Metodología de desarrollo](#5-metodología-de-desarrollo)
6. [Arquitectura y diseño del sistema](#6-arquitectura-y-diseño-del-sistema)
7. [Implementación y decisiones de ingeniería](#7-implementación-y-decisiones-de-ingeniería)
8. [Pruebas y validación](#8-pruebas-y-validación)
9. [Resultados, evidencias y limitaciones](#9-resultados-evidencias-y-limitaciones)
10. [Conclusiones y aprendizajes](#10-conclusiones-y-aprendizajes)
11. [Referencias](#referencias)
12. [Anexos](#anexos)

---

## 1. Introducción y contextualización

### 1.1. Descripción general del proyecto
**Mural Maz Lince** es una aplicación web *mobile-first* instalable como Progressive Web App (PWA) que digitaliza el tablero físico de anuncios estudiantiles de la **Universidad Autónoma de Occidente (UAdeO), Unidad Regional Mazatlán**. Permite a la comunidad consultar anuncios de productos, servicios y actividades estudiantiles, a los emprendedores administrar proyectos, anuncios y métricas de impacto, y a los administradores supervisar y moderar publicaciones mediante un flujo híbrido asistido por inteligencia artificial.

### 1.2. Contexto de desarrollo
El proyecto nace como iniciativa estudiantil individual dentro del programa de Ingeniería de Software de la UAdeO Mazatlán, desarrollado a lo largo de dos semestres durante 2026 en el marco de las asignaturas *Ingeniería de Software III* y *Gestión Integral de Servicios Corporativos de Software*. Todo el diseño, construcción, pruebas y despliegue se ejecutó bajo una restricción presupuestaria de **$0 MXN** aprovechando niveles gratuitos de servicios en la nube (Railway, Cloudinary y Google Cloud Vision).

### 1.3. Motivación y relevancia
Dentro del campus existe una comunidad activa de estudiantes emprendedores que promocionan alimentos, postres, asesorías, diseño y otros servicios. Sin embargo, los medios informales (tableros físicos saturados y grupos dispersos de mensajería) carecen de orden, vigencia automática, privacidad de contacto y métricas. Mural Maz Lince aporta un canal centralizado, accesible mediante código QR o navegador móvil, que protege los datos personales del alumnado conforme a la LFPDPPP.

---

## 2. Planteamiento del problema

### 2.1. Identificación de la problemática
El tablero físico y los grupos informales presentan cinco deficiencias principales:
1. **Exposición de datos personales:** los anuncios en papel o redes obligan a publicar números telefónicos personales en texto plano.
2. **Desactualización constante:** anuncios vencidos o de servicios inactivos permanecen visibles indefinidamente.
3. **Falta de visibilidad y búsqueda:** no existe clasificación por categorías ni un portafolio consolidado por proyecto o emprendedor.
4. **Ausencia de métricas de impacto:** los emprendedores no pueden medir interés real (likes, valoraciones) ni distinguir interacciones genuinas de toques accidentales.
5. **Riesgo de contenido inapropiado o duplicado:** sin control previo ni reportes comunitarios, resulta difícil moderar publicaciones a escala universitaria.

### 2.2. Usuarios y partes interesadas

| Rol | Identificador | Credenciales / Acceso | Necesidades principales |
| --- | --- | --- | --- |
| Visitante | `ROL-01` | Sin cuenta (público) | Explorar el mural y detalles básicos; redirección a inicio de sesión al intentar contactar o interactuar. |
| Estudiante registrado | `ROL-02` (`visitor_registered`) | Matrícula (8 dígitos iniciando con `2`) | Filtrar por categoría, dar likes, valorar (1–3 estrellas), acceder a perfiles y canales de contacto, reportar anuncios. |
| Emprendedor | `ROL-03` (`entrepreneur`) | Matrícula + contraseña (≥ 8 chars) + perfil multicontacto | Gestionar proyectos (máx. 5 activos) y anuncios (máx. 3 por proyecto), consultar métricas con umbral de intención, recibir notificaciones y administrar su perfil público. |
| Administrador | `ROL-04` (`admin`) | Alta manual (`admin:bootstrap`) + contraseña | Supervisar anuncios publicados, resolver cola de moderación (incluyendo comparativa visual dHash), suspender cuentas y atender reclamos de matrícula. |

### 2.3. Justificación de la solución
Frente a una aplicación móvil nativa (que exigiría cuentas de desarrollador, tiendas y mantenimiento doble en iOS/Android) o un grupo de mensajería (sin estructura ni privacidad), una **PWA en React + API REST en Node.js/Express + PostgreSQL** permite adopción inmediata desde el navegador móvil sin fricción, instalación en pantalla de inicio, persistencia externa de imágenes en Cloudinary y control estricto de privacidad desde el servidor.

---

## 3. Objetivos y alcance

### 3.1. Objetivo general
Diseñar, construir, validar y desplegar una aplicación web *mobile-first* (PWA) que digitalice el tablero de anuncios estudiantil de la UAdeO Unidad Regional Mazatlán, garantizando privacidad en los canales de contacto, moderación híbrida de contenido y trazabilidad completa de ingeniería de software.

### 3.2. Objetivos específicos
- **OBJ-01:** Proveer un feed accesible, responsivo y en tema oscuro OLED con filtrado por categorías normalizadas.
- **OBJ-02:** Implementar separación entre autenticación (`users`) e identidad pública multicontacto (`entrepreneur_profiles`) con enlaces `wa.me` generados dinámicamente sin exponer números en texto plano.
- **OBJ-03:** Desarrollar el modelo Proyecto/Anuncio con límites controlados (5 proyectos activos, 3 anuncios activos/pendientes por proyecto), vigencia programada y expiración automática.
- **OBJ-04:** Incorporar métricas de impacto filtradas mediante un umbral de intención de 5 segundos para descartar interacciones accidentales.
- **OBJ-05:** Implementar moderación híbrida (Google Cloud Vision, `bad-words`, dHash perceptual 64-bit) y sistema comunitario de reportes con shadowban temporal acotado.
- **OBJ-06:** Garantizar almacenamiento persistente de imágenes en Cloudinary con compresión client-side (`≤ 500 KB / 1200 px`) y recorte interactivo.
- **OBJ-07:** Validar el backend mediante pruebas unitarias e integración automatizadas y documentar el ciclo completo bajo estándares IEEE/PMBOK/C4.

### 3.3. Alcance y restricciones

| Incluido en `v1.0.0` | Fuera de alcance en `v1.0.0` |
| --- | --- |
| Feed con barajado Fisher-Yates, filtros por categoría y vistas de detalle. | Integración con bases de datos institucionales oficiales de la universidad. |
| Autenticación por roles con cookies `HttpOnly`, login proactivo y reclamo de matrícula. | Pasarelas de pago o transacciones económicas dentro de la plataforma. |
| Perfiles de emprendedor y proyecto (`/proyecto/:id`, `/emprendedor/:id`) con acceso autenticado, avatar circular, biografía y multicontacto. | Aplicaciones móviles nativas (iOS/Android) y mensajería directa interna. |
| Panel del emprendedor (4 pestañas), panel administrativo (3 pestañas), notificaciones persistentes y jobs horarios (`node-cron`). | Sistema de favoritos, publicidad pagada y notificaciones push/correo. |
| Despliegue productivo unificado en Railway con PostgreSQL 15 y Cloudinary. | Borradores persistidos en servidor (se gestionan localmente vía `localStorage`). |

**Restricciones operativas:** presupuesto directo de **$0 MXN** (capas gratuitas de Railway, Cloudinary y Vision API), máximo 2 cuentas administrativas dadas de alta manualmente, y cumplimiento de aviso de privacidad simplificado conforme a la LFPDPPP.

---

## 4. Especificación de requisitos

El catálogo completo se encuentra en [`docs/SRS.md`](SRS.md) (`v1.5`). A continuación se sintetizan los bloques implementados.

### 4.1. Requisitos funcionales

| Módulo | Rango | Capacidades implementadas |
| --- | --- | --- |
| 1. Autenticación y usuarios | `RF-01`–`RF-07`, `RF-34` | Registro estudiante y emprendedor multicontacto, validación checksum (`/^2\d{7}$/`), login proactivo (`POST /auth/login/check`), cookies HttpOnly, logout y tickets de reclamo de matrícula. |
| 2. Feed y visualización | `RF-08`–`RF-11` | Feed de anuncios activos (`limit=500` + cursor en API + Fisher-Yates en UI), filtrado por 14 categorías normalizadas, detalle de anuncio, vistas `/proyecto/:id` y `/emprendedor/:id` autenticadas y enlaces `wa.me` dinámicos. |
| 3. Interacciones | `RF-12`–`RF-14` | Likes (toggle), valoraciones 1–3 estrellas (upsert y retiro) con evaluación automática de umbral de intención (5,000 ms). |
| 4–5. Proyectos, anuncios y métricas | `RF-15`–`RF-25` | CRUD completo de proyectos y anuncios, alternancia `active`/`suspended`, vigencia programada y job horario de expiración, métricas agregadas y por proyecto, notificaciones internas con persistencia de lectura. |
| 6. Moderación y reportes | `RF-26`–`RF-30`, `RF-35`–`RF-37` | SafeSearch (Vision API), filtro `bad-words`, dHash 64-bit (Hamming ≤ 10), cola priorizada por urgencia (≥ 3 reportes), shadowban automático temporal (≥ 5 reportes + 12 h, restauración a 48 h), retiro de anuncios publicados y comparativa visual dHash. |
| 7–8. Imágenes y perfil público | `RF-31`–`RF-33`, `RF-38`–`RF-39` | Compresión cliente (`browser-image-compression`) + recorte (`react-easy-crop`), almacenamiento y borrado en Cloudinary (`url` + `id`), identidad pública (`display_name`, `bio_short`, avatar, Instagram, salón). |

### 4.2. Requisitos no funcionales

| Área | Requisitos clave (`RNF-01`–`RNF-17`) |
| --- | --- |
| Rendimiento y escalabilidad | Carga móvil optimizada, paginación por cursor en API, compresión ≤ 500 KB / 1200 px, soporte objetivo hasta 3,000 usuarios. |
| Seguridad y privacidad | Cero exposición de `whatsapp_number` en texto plano a terceros, JWT en cookies `HttpOnly`, `bcrypt` (cost 10), rate limiting (10 intentos/15 min en `/auth`), consultas SQL parametrizadas, Helmet CSP, aviso LFPDPPP (`/auth/privacy`). |
| Usabilidad y accesibilidad | Diseño *mobile-first* (`375px` base), tema oscuro OLED (`#000000` / `#D92528`), contraste WCAG 2.1 AA (≥ 4.5:1), ARIA en modales/tabs/radiogroups y targets táctiles ≥ 44 px. |
| Mantenibilidad y calidad | Contenedorización Docker, estilo Airbnb con ESLint, contrato OpenAPI 3.0 (`docs/swagger.json`), cobertura backend ≥ 70% global y 100% en módulos críticos. |

### 4.3. Reglas de negocio y criterios de aceptación

| Regla | Definición aplicada en código |
| --- | --- |
| `RN-01` / `RN-02` | Matrícula de 8 dígitos iniciando con `2` (`/ ^2\d{7}$ /`), única en el sistema (con flujo de upgrade de estudiante a emprendedor). |
| `RN-03` / `RN-04` | Máximo **5** proyectos activos por emprendedor (`MAX_ACTIVE_PROJECTS=5`); máximo **3** anuncios activos/en revisión por proyecto (`MAX_ACTIVE_ANNOUNCEMENTS=3`). |
| `RN-05` / `RN-06` | Estados de anuncio: `active`, `pending_review`, `rejected`, `shadowban`, `expired`. Estados de proyecto: `active`, `suspended`. |
| `RN-07` / `RN-08` | Umbral perceptual dHash: distancia Hamming ≤ `10` (`HASH_DISTANCE_THRESHOLD`). Umbral de intención: `5000 ms` (`INTENTION_THRESHOLD_MS`). |
| `RN-09`–`RN-13` | Privacidad absoluta de WhatsApp; máximo 2 admins manuales; IA solo como filtro (excepción acotada de shadowban: 3 reportes alerta / 5 reportes + 12 h shadowban / 48 h restauración); texto libre de "Otro" sujeto a `bad-words`. |

---

## 5. Metodología de desarrollo

### 5.1. Enfoque metodológico
Se aplicó una **metodología híbrida** documentada en [`docs/PMP.md`](PMP.md) (`v1.5`): planificación secuencial por las 7 fases del ciclo de vida del software (SDLC) combinada con ejecución iterativa en sprints semanales (Scrum adaptado a desarrollo individual). Esto permitió mantener línea base documental formal mientras se iteraba rápidamente sobre hallazgos de usabilidad y pruebas.

### 5.2. Planificación y etapas de desarrollo

| Etapa SDLC | Entregables principales | Estado |
| --- | --- | --- |
| 1. Inicio y planificación | `PMP.md`, estructura del repositorio, `.env.example`, ESLint Airbnb. | Completado |
| 2. Análisis de requisitos | `SRS.md` (`RF-01..39`, `RNF-01..17`, `RN-01..13`, casos de uso `UC-01..07`). | Completado |
| 3. Diseño arquitectónico y detallado | `SAD.md` (C4, ER, secuencias, ADRs) y `DDC.md` (sistema de diseño, pantallas, API). | Completado |
| 4. Construcción (Backend + Frontend) | API REST (33 rutas OpenAPI), SPA/PWA (24 componentes, 8 páginas), jobs `node-cron`. | Completado |
| 5. Pruebas y auditoría | `STP.md`, 6 suites unitarias, 4 suites de integración, auditoría UX/a11y y corrección de incidencias. | Completado |
| 6. Despliegue en producción | Build unificado multi-stage en Docker, `railway.json`, PostgreSQL inicializado y app en vivo. | Completado |
| 7. Cierre y mantenimiento | Sincronización documental `v1.0.0`, `README.md` y Documentación Integral. | Completado |

### 5.3. Organización y gestión de recursos
- **Gestión y control de versiones:** Git + GitHub (`https://github.com/devHamialco/MuralMazLince`) con flujo de ramas (`release/beta-v1`, `fix/ratings-and-contact-privacy`), Pull Requests revisables y Conventional Commits.
- **Recursos humanos y técnicos:** desarrollo individual bajo asesoría académica, utilizando VS Code, Docker Desktop, PostgreSQL 15, Node.js, Railway, Cloudinary y Google Cloud Platform.

---

## 6. Arquitectura y diseño del sistema

### 6.1. Arquitectura y componentes
El sistema implementa una arquitectura cliente-servidor en tres capas servida en producción como unidad desplegable única en Railway (detallada en [`docs/SAD.md`](SAD.md) `v1.4`):

```mermaid
graph TB
  Users["Usuarios (Navegador / PWA)"]
  subgraph Railway ["Railway — Servicio Unificado (Docker node:22-alpine)"]
    FE["Frontend estático (React 18 + Vite 7 en /app/public)"]
    BE["Backend API (Express 4 + Middleware + Cron Jobs)"]
  end
  DB[("PostgreSQL 15 (Railway)")]
  CLD["Cloudinary (CDN de imágenes)"]
  GCV["Google Cloud Vision API (SafeSearch)"]

  Users -- "HTTPS (Mismo origen + Cookie HttpOnly)" --> BE
  BE -- "Sirve SPA / Estáticos" --> FE
  BE -- "SQL parametrizado (pg)" --> DB
  BE -- "Upload / Delete" --> CLD
  BE -- "Análisis SafeSearch" --> GCV
```

El backend se organiza en capas claras (`routes/` → `controllers/` → `services/` → `db/` + `middleware/` + `jobs/` + `utils/`), cubriendo autenticación (`COMP-02`), feed (`COMP-03`), anuncios (`COMP-04`), interacciones (`COMP-05`), reportes (`COMP-06`), moderación (`COMP-07`), almacenamiento (`COMP-08`), enlaces WhatsApp (`COMP-09`), notificaciones (`COMP-10`), administración/proyectos (`COMP-11`) y métricas (`COMP-12`).

### 6.2. Diseño y gestión de datos
El esquema relacional en [`backend/src/db/schema.sql`](../backend/src/db/schema.sql) consta de **12 tablas** y **8 tipos ENUM** en PostgreSQL 15:
- **Identidad y acceso:** `users` (autenticación y `whatsapp_number` privado) separada 1:1 de `entrepreneur_profiles` (`display_name`, `bio_short`, `profile_photo_url/id`, `instagram_handle`, `classroom_location`).
- **Catálogo y publicaciones:** `categories` (20 categorías canónicas sembradas en `seed.sql`), `projects` (con `logo_url/id` y estado `active`/`suspended`), `announcements` (con `cloudinary_url/id`, `status` y `expires_at`) e `image_hashes` (dHash de 64 bits).
- **Interacciones y gobierno:** `likes`, `ratings` (`CHECK stars BETWEEN 1 AND 3`), `reports`, `moderation_queue`, `notifications` y `claim_tickets`.

Todas las consultas usan *prepared statements* parametrizados (`$1`, `$2`, ...) mediante `pg.Pool`. Las imágenes nunca se guardan en disco local del contenedor.

### 6.3. Diseño de interfaces e interacción
El sistema de diseño ([`docs/DDC.md`](DDC.md) `v1.4` y [`frontend/src/styles/tokens.css`](../frontend/src/styles/tokens.css)) adopta una estética **OLED oscuro** (`#000000` fondo base, `#0F0F11` tarjetas, `#18181B` superficies) con acento primario rojo (`#D92528`, contraste WCAG AA ≈ 4.9:1 con texto blanco), secundario azul (`#2e5bff`) y tipografía `Inter`.
- **24 componentes reutilizables** (incluyendo `AnnouncementCard`, `CategoryChipPanel`, `ChipNav`, `ImageUploader`, `ImageCropper`, `ProjectCard`, `ProjectEditModal`, `AnnouncementEditModal`, `NotificationsPanel`, `ReportModal`, `ConfirmModal` y `StarRating`).
- **Accesibilidad móvil:** navegación por teclado (`Escape`, focus trap en modales, WAI-ARIA `tablist`/`radiogroup`), bloqueo de scroll en modales *bottom-sheet*, `prefers-reduced-motion` y áreas táctiles mínimas de 44 px.
- **PWA:** `public/manifest.json` y `public/sw.js` (`mml-v4`) con exclusión explícita de rutas de API para evitar respuestas cacheadas de sesión.

---

## 7. Implementación y decisiones de ingeniería

### 7.1. Stack tecnológico y entorno de desarrollo
- **Frontend:** React `18.2.0`, Vite `7.0.0`, React Router `6.22.0`, Bootstrap `5.3.3`, `react-icons` `5.0.1`, `browser-image-compression` `2.0.2`, `react-easy-crop` `6.2.5`.
- **Backend:** Node.js `22` (Docker producción) / `18+`, Express `4.18.2`, `pg` `8.11.0`, `jsonwebtoken` `9.0.0`, `bcrypt` `5.1.0`, `multer` `2.1.1`, `cloudinary` `2.9.0`, `sharp` `0.34.5`, `@google-cloud/vision` `5.3.5`, `bad-words` `3.0.4`, `node-cron` `4.2.1`, `helmet` `7.0.0`, `express-rate-limit` `6.7.0`.
- **Entorno local y despliegue:** `docker-compose.yml` (PostgreSQL 15 en puerto `5433` + API en `3000`) y `railway.json` apuntando al `backend/Dockerfile` multi-stage.

### 7.2. Soluciones técnicas y lógica del sistema
- **Autenticación sin enumeración:** `POST /auth/login/check` indica únicamente `{ requiresPassword: boolean }` (devolviendo `false` tanto para cuentas inexistentes como suspendidas) y está protegido con el mismo `authLimiter` que `/login`.
- **Privacidad en múltiples capas:** `GET /announcements/:id` devuelve únicamente los booleanos seguros `has_whatsapp` y `has_instagram` a visitantes sin sesión (anulando `wa_link`, `instagram_handle` y `classroom_location`), de modo que la UI muestra los botones de acción y redirige a `/login` sin filtrar ningún dato personal. Las vistas `/proyecto/:id` y `/emprendedor/:id` están protegidas tanto con `<PrivateRoute>` en React como con `requireAuth` en Express.
- **Perceptual hashing (dHash):** `backend/src/utils/dhash.js` redimensiona cada imagen a `9×8` en escala de grises con `sharp`, calcula un hash hexadecimal de 64 bits y lo compara por distancia de Hamming (`≤ 10`).
- **Umbral de intención:** al revertir un like o valoración en menos de `5000 ms`, se registra `is_accidental = TRUE` y las consultas de métricas excluyen esos registros.
- **Protección contra pérdida de datos:** `migrate.js` aborta en `NODE_ENV=production` y las pruebas de integración incorporan un guard (`testDatabase.js`) que impide ejecutarse fuera de `mural_maz_lince_test`.

### 7.3. Decisiones de ingeniería y compromisos técnicos (ADRs)

| ADR | Decisión | Estado real en `v1.0.0` | Compromiso / Justificación |
| --- | --- | --- | --- |
| `ADR-01` | Cloudinary para imágenes | Implementada | Resuelve el filesystem efímero de contenedores y añade CDN sin costo. |
| `ADR-02` | dHash 64-bit local con `sharp` | Implementada | Detecta copias modificadas sin costos externos de embeddings; escaneo en memoria suficiente para escala universitaria. |
| `ADR-03` | Paginación por cursor | Implementada (API) | Estable ante inserciones; el frontend carga hasta 500 anuncios y aplica Fisher-Yates para equidad de visibilidad. |
| `ADR-04` | Cookies `HttpOnly` + despliegue mismo origen | Implementada | Inmune a robo por XSS; servir frontend desde Express en Railway evita bloqueos de cookies cross-site en Safari/iOS. |
| `ADR-05` | Shadowban temporal acotado | Implementada | Excepción controlada ante inacción administrativa (5 reportes + 12 h) con restauración automática a las 48 h. |
| `ADR-06` | PostgreSQL 15 sobre MySQL | Implementada | ENUMs nativos, integridad referencial robusta y soporte directo en Railway. |
| `ADR-07` | PWA con Service Worker v4 | Implementada | Instalación móvil sin tiendas; bypass explícito de rutas API. |
| `ADR-08` | Caché en memoria (`node-cache`) | Diferida | No requerida para el tráfico inicial; las categorías se normalizan en cliente (`constants/categories.js`). |
| `ADR-09` | Tabla `entrepreneur_profiles` separada | Implementada y extendida | Aísla credenciales (`users`) de identidad pública y multicontacto (avatar, bio, Instagram, salón). |

---

## 8. Pruebas y validación

### 8.1. Estrategia y entorno de pruebas
Definida en [`docs/STP.md`](STP.md) (`v1.3`), se divide en tres niveles automatizados en local y en GitHub Actions (`.github/workflows/ci.yml`):
1. **Pruebas unitarias de backend (`npm test`):** 9 suites en `backend/tests/unit/` cubriendo `adminBootstrap`, `checksum`, `cloudinaryCleanup`, `dhash`/`hammingDistance`, `interactionService`, `metricsService`, `testDatabaseGuard`, `whatsappAudit` y `whatsappLink`.
2. **Pruebas de integración y auditoría de seguridad de API (`npm run test:integration` y `npm run test:security`):** 4 suites con Supertest en `backend/tests/integration/` (`auth.test.js`, `auth_flow.test.js`, `feed.test.js`, `moderation.test.js`) más auditoría autenticada de privacidad `whatsapp_audit.js` (15 escenarios entre visitante, `ROL02`, `ROL03` y `ROL04`) contra `mural_maz_lince_test` en puerto `5433`.
3. **Pruebas automatizadas y build de frontend (`npm test`, `npm run lint`, `npm run build`):** 9 suites con Vitest + React Testing Library (`jsdom`) en `frontend/src/tests/` (30 tests), ESLint (Airbnb) y compilación de producción (`vite build`).

### 8.2. Casos de prueba y resultados
- **Backend unitario e integración:** verifican registro transaccional y rollback ante fallos de BD, anti-enumeración en `/auth/login/check`, límites de 5 proyectos activos, umbral de intención en likes/métricas y series analíticas por ventana temporal, reportes duplicados (`409`), resolución de categorías por nombre/ID, moderación con `bad-words` y timeout de Vision API, shadowban + restauración 48 h y ausencia de `whatsapp_number` en respuestas públicas.
- **Frontend (`Vitest + Testing Library`):** 9 suites / 30 pruebas en verde verificando `ApiClient`, `AuthContext`, `NotificationContext`, `PrivateRoute`, `StarRating`, `LikeButton`, `ReportModal`, `AnnouncementCard`, `AnalyticsPanel`, `Login` y `AnnouncementDetail`, además de `eslint` sin errores y `vite build` exitoso (91 módulos compilados).
- **Verificación en producción (Railway):** `GET https://muralmazlince.up.railway.app/health` respondió `HTTP 200` con `status: "ok"` y `dbConnected: true`; esquema y semillas inicializados y administrador aprovisionado mediante `admin:bootstrap`.

### 8.3. Incidencias y acciones correctivas
Durante la puesta en marcha de la beta y la auditoría previa a `v1.0.0` se identificaron y corrigieron incidencias reales:

| Incidencia detectada | Causa raíz | Acción correctiva aplicada | Verificación |
| --- | --- | --- | --- |
| `Cannot GET /` al desplegar en Railway | Express servía solo la API y `backend/Dockerfile` no compilaba `frontend/dist` ni copiaba `swagger.json`/`scripts/`. | Dockerfile multi-stage (`node:22-alpine`), servido estático + fallback SPA en `app.js`, `trust proxy`, Helmet CSP y `railway.json`. | App viva en `muralmazlince.up.railway.app` y `/health` 200 OK. |
| Valoraciones no persistían ni se mostraban | `GET /announcements/:id` no devolvía `user_rating`; backend devolvía `avg_rating` pero UI leía `average_rating`; `admin` recibía `403`. | `feedController.js` retorna estado del visor y `avg_rating`/`average_rating` numéricos; `announcements.js` habilita `admin`; UI alineada. | Lint y build en verde; flujo verificado extremo a extremo. |
| Instagram y `EntrepreneurDetails` expuestos a visitantes | `feedController.js` y `AnnouncementDetail.jsx` exponían Instagram/ubicación sin sesión y `/proyecto/:id` era público. | `requireAuth` en backend, `<PrivateRoute>` en React, booleanos seguros `has_whatsapp`/`has_instagram` y redirección a `/login`. | Cero fuga de datos en API sin sesión. |
| Lectura de notificaciones solo local | `NotificationContext` actualizaba `read: true` en memoria sin llamar a la API. | `markAsRead` y `markAllAsRead` conectados a `PATCH /notifications/:id/read` y `/read-all` actualizando `is_read`. | Lint y build en verde. |
| Motivo de reporte `'false'` incompatible con SQL | `ReportModal.jsx` enviaba `'false'` mientras `report_reason_enum` exige `'false_info'`. | Corregido a `'false_info'` en `REPORT_REASONS`. | Alineado con `schema.sql`. |
| Enlace roto `/privacy` y comparativa dHash sin vista | `Register.jsx` apuntaba a `/privacy` (sin ruta SPA) y `AdminPanel.jsx` esperaba `hash_match` sin renderizar comparativa. | Enlace corregido a `${api.baseURL}/auth/privacy` y vista lado a lado implementada usando `matched_cloudinary_url`. | Lint y build en verde. |

---

## 9. Resultados, evidencias y limitaciones

### 9.1. Producto final y cumplimiento de objetivos
Se liberó **Mural Maz Lince `v1.0.0`**, cumpliendo todos los objetivos específicos (`OBJ-01` a `OBJ-07`): plataforma accesible en línea, código limpio (sin archivos temporales ni código muerto), documentación sincronizada con la implementación real y contrato OpenAPI completo de 33 rutas.

### 9.2. Evidencias y distribución del producto
- **Aplicación desplegada:** https://muralmazlince.up.railway.app
- **Healthcheck productivo:** https://muralmazlince.up.railway.app/health
- **Documentación OpenAPI en vivo:** https://muralmazlince.up.railway.app/api-docs
- **Repositorio GitHub:** https://github.com/devHamialco/MuralMazLince
- **Evidencia visual:** portada de la aplicación en [`docs/portada.jpeg`](portada.jpeg).

### 9.3. Limitaciones y oportunidades de mejora
1. **Pruebas E2E en navegador real:** incorporar flujos extremo a extremo con Playwright para complementar las suites de Jest, Supertest y Vitest ya integradas en `.github/workflows/ci.yml`.
2. **Escalabilidad:** implementar caché en memoria (`ADR-08`) si crece significativamente la concurrencia de lectura del feed público.

---

## 10. Conclusiones y aprendizajes

### 10.1. Evaluación del proceso de desarrollo
La combinación de documentación de ingeniería formal (SRS, SAD, DDC, PMP, STP) con iteraciones cortas y auditorías basadas en el código demostró ser altamente efectiva. Auditar sistemáticamente la documentación contra el código real antes de la liberación evitó entregar especificaciones obsoletas y permitió detectar defectos reales que no eran evidentes en pruebas superficiales.

### 10.2. Conocimientos y competencias adquiridas
- Arquitectura web full-stack, seguridad basada en cookies `HttpOnly`, políticas CSP con Helmet, rate limiting detrás de proxy reverso y diseño de esquemas relacionales con integridad referencial.
- Diseño *mobile-first*, accesibilidad WAI-ARIA, PWA con Service Workers y optimización multimedia en cliente.
- Contenedorización multi-stage con Docker, despliegue productivo en PaaS (Railway), control de versiones profesional con Conventional Commits y gestión integral de proyectos de software.

### 10.3. Reflexión y conclusiones finales
Mural Maz Lince `v1.0.0` demuestra que es viable construir un producto de software completo, seguro, mantenible y desplegado en producción con presupuesto cero, siempre que las decisiones arquitectónicas respondan a necesidades reales del usuario y se sostengan con disciplina de pruebas y documentación veraz.

---

## Referencias

1. IEEE Std 29148-2018. *Systems and software engineering — Life cycle processes — Requirements engineering*.
2. ISO/IEC/IEEE 42010:2011. *Systems and software engineering — Architecture description*.
3. Project Management Institute (2021). *A Guide to the Project Management Body of Knowledge (PMBOK Guide)*, 7th Edition.
4. Brown, S. *The C4 Model for visualising software architecture*. https://c4model.com
5. W3C. *Web Content Accessibility Guidelines (WCAG) 2.1*. https://www.w3.org/TR/WCAG21/
6. Cámara de Diputados del H. Congreso de la Unión. *Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP)*.
7. Documentación oficial de React (`https://react.dev`), Vite (`https://vite.dev`), Express (`https://expressjs.com`), PostgreSQL (`https://www.postgresql.org/docs`), Cloudinary (`https://cloudinary.com/documentation`), Google Cloud Vision (`https://cloud.google.com/vision/docs`) y Railway (`https://docs.railway.com`).

---

## Anexos

Todos los artefactos técnicos detallados que respaldan esta documentación integral se encuentran versionados en el repositorio:

- **Anexo A — Especificación de Requisitos de Software (`SRS v1.5`):** [`docs/SRS.md`](SRS.md) (incluye Apéndice A de categorías y Apéndice B de matriz de trazabilidad `RF ↔ UC ↔ RN`).
- **Anexo B — Documento de Arquitectura de Software (`SAD v1.4`):** [`docs/SAD.md`](SAD.md) (diagramas C4 L1–L3, esquema SQL completo, ER, diagramas de secuencia, ADRs y matriz `SAD ↔ SRS`).
- **Anexo C — Documento de Diseño Detallado (`DDC v1.4`):** [`docs/DDC.md`](DDC.md) (tokens OLED, inventario de 24 componentes, pantallas, catálogo de API REST y trazabilidad `DDC ↔ SRS`).
- **Anexo D — Plan de Gestión del Proyecto (`PMP v1.5`):** [`docs/PMP.md`](PMP.md) (cronograma, backlog por sprint, WBS, matriz de riesgos y control de cambios).
- **Anexo E — Plan de Pruebas de Software (`STP v1.3`):** [`docs/STP.md`](STP.md) (estrategia, suites unitarias/integración/seguridad/frontend y criterios de severidad).
- **Anexo F — Contrato OpenAPI 3.0 (`v1.1.0`, 33 rutas):** [`docs/swagger.json`](swagger.json).
