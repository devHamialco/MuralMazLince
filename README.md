# Mural Maz Lince

Mural Maz Lince es una aplicación web mobile-first (PWA) que digitaliza el tablero de anuncios de la comunidad estudiantil de la **Universidad Autónoma de Occidente, Unidad Regional Mazatlán**. Conecta a estudiantes emprendedores con la comunidad universitaria mediante un catálogo organizado de proyectos y anuncios, protegiendo la privacidad de los datos de contacto y aplicando moderación híbrida asistida por IA.

![Vista principal de Mural Maz Lince](docs/portada.jpeg)

---

## 1. Descripción general

### 1.1. Propósito
El tablero físico tradicional del campus presenta limitaciones de espacio, vigencia desactualizada, falta de métricas para los emprendedores y exposición pública de números telefónicos personales. Mural Maz Lince resuelve estas problemáticas centralizando los anuncios estudiantiles en una plataforma accesible desde cualquier dispositivo, con control de vigencia, canales de contacto protegidos y supervisión administrativa.

### 1.2. Funcionalidades principales
- **Feed público y exploración:** Catálogo de anuncios activos con distribución equitativa (barajado Fisher-Yates), vista de detalle y filtrado por 14 categorías normalizadas para usuarios autenticados.
- **Autenticación por roles con cookies HttpOnly:** Visitantes sin cuenta, estudiantes registrados (matrícula de 8 dígitos), emprendedores (matrícula + contraseña + perfil multicontacto) y administradores, con verificación proactiva de credenciales (`POST /auth/login/check`) y flujo de reclamo de matrícula.
- **Privacidad y contacto multicanal:** Generación dinámica de enlaces `wa.me` en el servidor (el número nunca se expone en texto plano), más soporte opcional de Instagram y ubicación física en campus. Todos los canales de contacto y vistas de detalle de proyecto/emprendedor requieren sesión activa.
- **Panel del emprendedor:** Gestión de hasta 5 proyectos activos y 3 anuncios activos/en revisión por proyecto, compresión client-side (`≤ 500 KB / 1200 px`), recorte interactivo de imágenes (4:3 para anuncios, circular 1:1 para avatares/logos), métricas y gráficas interactivas SVG de evolución temporal (7/14/30 días), comparativa por proyecto y distribución de calificaciones con umbral de intención (5 s), notificaciones internas con persistencia de lectura y edición de perfil.
- **Moderación híbrida y panel administrativo:** Pipeline opcional de análisis de imágenes (Google Cloud Vision), filtro de lenguaje (`bad-words`) y detección de duplicados perceptuales (dHash con comparativa visual lado a lado), reportes comunitarios con alerta de urgencia y shadowban temporal automático, retiro de anuncios publicados y resolución de reclamos de matrícula.

---

## 2. Stack tecnológico

| Tecnología | Versión | Propósito |
| --- | --- | --- |
| React | `18.2.0` | Interfaz de usuario SPA / PWA mobile-first (tema oscuro OLED). |
| Vite | `7.0.0` | Bundler y servidor de desarrollo del frontend. |
| Bootstrap + `react-icons` | `5.3.3` / `5.0.1` | Utilidades de layout, grid e iconografía. |
| `browser-image-compression` + `react-easy-crop` | `2.0.2` / `6.2.5` | Compresión en cliente y recorte interactivo de imágenes. |
| Node.js + Express | `22` (Docker) / `4.18` | API REST, servicio estático de la SPA y tareas programadas (`node-cron`). |
| PostgreSQL (`pg`) | `15` / `8.11` | Base de datos relacional (12 tablas, 8 ENUMs, SQL parametrizado sin ORM). |
| Cloudinary | `2.9.0` | Almacenamiento persistente y CDN para imágenes de anuncios, logos y avatares. |
| Google Cloud Vision + `sharp` + `bad-words` | `5.3` / `0.34` / `3.0` | Moderación híbrida (SafeSearch, dHash perceptual 64-bit y filtro de texto). |
| Jest + Supertest + Vitest + ESLint (Airbnb) | `29.6` / `6.3` / `5.1` / `8.57` | Pruebas unitarias e integración de API, pruebas de componentes/flujos en React (Testing Library) y control de estilo de código. |
| GitHub Actions + Docker + Railway | Multi-stage | Integración continua (lint, unit, integración con PostgreSQL 15 y build Docker) y despliegue continuo en producción. |

---

## 3. Arquitectura del sistema

### 3.1. Diseño arquitectónico
El sistema sigue una arquitectura monolítica modular en tres capas (SPA/PWA → API REST Express → PostgreSQL 15). En producción (`Railway`), un contenedor Docker multi-stage compila `frontend/dist` y lo sirve desde Express bajo el mismo origen que la API, eliminando problemas de CORS y bloqueo de cookies `HttpOnly` en navegadores móviles. El detalle completo (diagramas C4, ER, secuencias y ADRs) se encuentra en [`docs/SAD.md`](docs/SAD.md).

### 3.2. Estructura del repositorio

| Ruta | Responsabilidad |
| --- | --- |
| `backend/` | API REST (Express 4, `pg`, autenticación JWT HttpOnly, moderación híbrida, Cloudinary, jobs `node-cron` y `Dockerfile` multi-stage). |
| `backend/tests/` | Pruebas unitarias (`unit/`), pruebas de integración (`integration/`), guard de base de datos (`helpers/testDatabase.js`) y auditoría (`security/`). |
| `frontend/` | Aplicación React 18 + Vite 7 (25 componentes reutilizables incluyendo gráficas SVG `AnalyticsPanel`, 8 páginas, contextos de sesión/notificaciones, suites Vitest + Testing Library en `src/tests/`, tema oscuro OLED y Service Worker v4). |
| `docs/` | Especificaciones de ingeniería (`SRS`, `SAD`, `DDC`, `PMP`, `STP`), contrato OpenAPI (`swagger.json`) e imagen de portada. |
| `tests/fixtures/` | Recursos compartidos para pruebas. |
| `.github/workflows/ci.yml` | Pipeline de integración continua en GitHub Actions (lint, pruebas unitarias, integración contra PostgreSQL 15, build de frontend e imagen Docker). |
| `docker-compose.yml` / `railway.json` | Orquestación local (PostgreSQL 15 + API) y configuración de despliegue en Railway. |

---

## 4. Instalación y ejecución

### 4.1. Requisitos previos
- Docker y Docker Compose (para levantar PostgreSQL y la API en local).
- Node.js `20.19+` o `22.12+` para desarrollo del frontend (Vite 7) y Node.js `18+` para el backend.
- `npm`.

### 4.2. Instalación y configuración
1. Crea tu archivo `.env` local a partir de la plantilla:

   ```powershell
   if (-not (Test-Path .env)) { Copy-Item .env.example .env }
   ```

2. Completa en `.env` los secretos y credenciales (Cloudinary, `JWT_SECRET`, etc.). Mantén `.env` fuera de Git.
3. Inicia PostgreSQL y la API con Docker Compose:

   ```powershell
   docker compose up --build -d
   ```

4. Inicializa el esquema y el catálogo de categorías en desarrollo:

   ```powershell
   docker compose exec -e NODE_ENV=development api npm run migrate
   ```

   > **Advertencia:** `migrate.js` ejecuta `DROP SCHEMA public CASCADE` y está bloqueado cuando `NODE_ENV=production`. Para cambios sobre una base existente sin reiniciarla, aplica [`backend/src/db/migrate_incremental.sql`](backend/src/db/migrate_incremental.sql).

5. *(Opcional)* Da de alta una cuenta de administrador configurando `ADMIN_MATRICULA` y `ADMIN_DEFAULT_PASSWORD` (mínimo 8 caracteres) en `.env`:

   ```powershell
   docker compose up -d --force-recreate api
   docker compose exec api npm run admin:bootstrap
   ```

### 4.3. Ejecución y pruebas
Inicia el servidor de desarrollo del frontend en otra terminal:

```powershell
Set-Location frontend
'VITE_API_URL=http://localhost:3000' | Set-Content .env.local
npm ci
npm run dev
```

- Frontend local: `http://localhost:5173`
- API local: `http://localhost:3000` (healthcheck en `/health`, OpenAPI en `/api-docs`)

> **Moderación automática:** Fuera de `NODE_ENV=test`, el pipeline de moderación automática en `POST /announcements` se activa únicamente con `ENABLE_AUTO_MODERATION=true` en `.env`.

**Validaciones y pruebas:**

```powershell
# Backend (unitarias + lint)
Set-Location backend
npm ci
npm test
npm run lint

# Backend (integración + auditoría de seguridad WhatsApp contra PostgreSQL en puerto 5433)
docker compose up -d db
npm run test:integration
npm run test:security

# Frontend (lint + pruebas Vitest + build de producción)
Set-Location frontend
npm ci
npm run lint
npm test
npm run build
```

**Seguridad y secretos:**
- Versiona únicamente `.env.example` con valores ficticios. Nunca subas `.env`, claves privadas ni `backend/google-credentials.json`.
- Las variables `VITE_*` se incrustan en el bundle del navegador: úsalas solo para configuración pública.

---

## 5. Demostración

### 5.1. Interfaces del sistema
La vista principal del mural se muestra en la portada superior ([`docs/portada.jpeg`](docs/portada.jpeg)). La plataforma incluye:
- Feed principal con tarjetas 4:3, filtros de categoría y acciones rápidas.
- Detalle de anuncio con enlaces protegidos de contacto, calificación (1–3 estrellas), likes y reportes confidenciales.
- Vistas de proyecto y perfil de emprendedor (`/proyecto/:id`, `/emprendedor/:id`).
- Panel de emprendedor de 5 pestañas (Proyectos, Anuncios, Analíticas con gráficas SVG, Notificaciones, Mi Perfil) y consola administrativa de 3 pestañas (Anuncios Publicados, Moderación con comparativa dHash, Reclamos de Matrícula).

### 5.2. Acceso al producto
- **Aplicación en producción (Railway):** https://muralmazlince.up.railway.app
- **Estado del servicio (`/health`):** https://muralmazlince.up.railway.app/health
- **Contrato OpenAPI en vivo (`/api-docs`):** https://muralmazlince.up.railway.app/api-docs

---

## 6. Estado del proyecto

### 6.1. Estado actual
- **Versión:** `v1.0.0` (En producción en Railway).
- **Alcance completado:** Flujos completos de autenticación por roles, feed y detalle, perfiles multicontacto con privacidad garantizada, CRUD de proyectos/anuncios con compresión y recorte de imágenes, valoraciones y likes con umbral de intención, persistencia de notificaciones, reportes comunitarios, moderación híbrida con comparativa visual dHash, panel administrativo, pruebas automatizadas de backend (Jest + Supertest) y frontend (Vitest + React Testing Library), y pipeline CI/CD con GitHub Actions y Railway.

### 6.2. Limitaciones y mejoras futuras
- **Pruebas E2E en navegador real:** Complementar las suites de componentes con flujos E2E automatizados (Playwright).
- **Caché en memoria:** Adopción futura de caché en memoria (`ADR-08`) si crece significativamente la concurrencia de lectura del feed público.

---

## 7. Documentación complementaria

- **Documentación Integral de Ingeniería (`v1.0.0`):** [`docs/DOCUMENTACION_INTEGRAL.md`](docs/DOCUMENTACION_INTEGRAL.md)
- **Contrato OpenAPI 3.0:** [`docs/swagger.json`](docs/swagger.json)
- **Especificación de Requisitos (SRS v1.5):** [`docs/SRS.md`](docs/SRS.md)
- **Arquitectura de Software (SAD v1.4):** [`docs/SAD.md`](docs/SAD.md)
- **Diseño Detallado (DDC v1.4):** [`docs/DDC.md`](docs/DDC.md)
- **Plan de Gestión del Proyecto (PMP v1.5):** [`docs/PMP.md`](docs/PMP.md)
- **Plan de Pruebas (STP v1.3):** [`docs/STP.md`](docs/STP.md)

---

## 8. Contexto académico

| Información | Detalles |
| --- | --- |
| Institución | Universidad Autónoma de Occidente, Unidad Regional Mazatlán |
| Programa educativo | Ingeniería de Software |
| Asignaturas | Ingeniería de Software III · Gestión Integral de Servicios Corporativos de Software |
| Asesoras académicas | Dra. Ana Laura Herrera Prado · MC Mónica Sánchez García |
| Periodo | 2026 (2 semestres) |

---

## 9. Autoría y contribuciones

| Integrante | Rol | Contribuciones |
| --- | --- | --- |
| Hadasa Miriam Alanis Contreras | Directora de proyecto y desarrolladora Full-Stack | Análisis de requisitos (SRS), diseño arquitectónico (SAD/DDC), desarrollo completo de backend y frontend (PWA), pruebas (STP), despliegue en Railway y gestión integral del proyecto (PMP). |

---

## 10. Licencia

**Todos los derechos reservados.** © 2026 Hadasa Miriam Alanis Contreras.

Este código fuente y su documentación asociada son propiedad intelectual de su autora y se publican con fines de evaluación académica y portafolio. No se permite su copia, redistribución, modificación ni uso comercial sin autorización previa y por escrito.
