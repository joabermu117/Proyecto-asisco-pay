# Asisco Pay

**Asisco Pay** es la plataforma web de recaudación digital, gestión de benefactores, certificación tributaria y rendición de cuentas de la **Fundación ASISCO UP** (parte del ecosistema **Asisco Up**).

Su propósito es eliminar la dependencia del efectivo y los procesos contables manuales, habilitando un canal digital continuo (24/7) para financiar talleres de formación, acompañamiento a jóvenes y sus familias, y operación institucional.

---

## ¿Qué hace la aplicación?

La plataforma cubre el ciclo completo de donación, fidelización y transparencia para cuatro actores principales (**Donante ocasional**, **Padrino recurrente**, **Administrador de la Fundación** y **Revisor Fiscal**):

- **Donaciones monetarias únicas:** Integración con la pasarela **Wompi Colombia** (PSE, Nequi, tarjetas de crédito/débito) con captura de datos legales en la pasarela y registro exclusivo de transacciones aprobadas.
- **Plan Padrino (donaciones recurrentes):** Suscripciones periódicas (**mensuales o anuales**) con tokenización de medios de pago (tarjeta o Nequi) en Wompi, cobro automático programado o recordatorios de pago, y autogestión (pausar, reactivar, cambiar cuota/día de cobro o cancelar) desde el portal del donante.
- **Donaciones en especie y voluntariado:** Registro de aportes de bienes/insumos con seguimiento logístico de estados (`PENDIENTE_ENTREGA` → `PENDIENTE_RECEPCION` → `RECIBIDO` → `VERIFICADO` → `ENTREGADO_COMUNIDAD`), además de postulaciones de voluntariado.
- **Automatización fiscal y firma digital (Art. 125-1 E.T. / Ley 1819 de 2016):** Emisión automática de comprobantes de pago inmediatos (`COMPROBANTE_PAGO`) y certificados tributarios (`CERTIFICADO_TRIBUTARIO`) con consecutivo único. Incluye un flujo dedicado para que el **Revisor Fiscal** revise y firme digitalmente los certificados estampando su firma e información de tarjeta profesional.
- **Portal del Donante (`/mi-cuenta`):** Registro rápido post-donación, vinculación automática del historial histórico por documento/correo, consulta de métricas personales, gestión del Plan Padrino y descarga de comprobantes y certificados firmados en PDF.
- **Transparencia e impacto social:** Gestión de campañas/iniciativas de recaudación con avance en tiempo real sobre la meta pública, informes periódicos de impacto y galería de evidencias fotográficas almacenadas en la nube.
- **Panel Administrativo y Contable (`/admin/*`):** Dashboard con estadísticas agregadas, tablas paginadas con filtros, gestión de donaciones, donantes, padrinos, iniciativas, evidencias, certificados, bitácora de mensajes y configuración institucional (WhatsApp de atención, datos de contacto y firmantes legales).
- **Notificaciones multicanal:** Envío asíncrono de correos electrónicos transaccionales con plantillas React Email (agradecimientos, recibos, certificados tributarios, recordatorios de Plan Padrino e informes de impacto) y eventos en tiempo real vía WebSockets para el ecosistema pedagógico de Asisco Up.

---

## Arquitectura del sistema

El proyecto sigue una **arquitectura orientada a microservicios** organizada en este monorepositorio junto con el cliente web SPA, integrándose con servicios externos de seguridad, pagos y mensajería:

```mermaid
flowchart LR
    User["Donante / Padrino / Admin / Revisor Fiscal"] --> SPA["client-app\n(React 19 + Vite 8)"]

    SPA -->|REST + JWT Bearer| Donations["ms-donations\n(Express 5 + TypeScript + Prisma 7)"]
    SPA -->|Web Checkout| Wompi["Wompi Colombia\n(Pasarela de Pagos)"]

    Donations <-->|Validación JWT / Roles\nCaché 5 min| Security["ms-security\n(Servicio Externo de Identidad)"]
    Donations <-->|SQL / Pool pg| DB[("Supabase PostgreSQL")]
    Donations -->|Fotos de Evidencias| Storage[("Supabase Storage\nbucket: evidence-photos")]
    Donations -->|API REST + Tokenización| Wompi
    Wompi -->|Webhook SHA-256\nPOST /api/webhooks/wompi| Donations

    Cron["Supabase pg_cron + pg_net\n(Ejecución diaria)"] -->|x-cron-secret\nPOST /api/sponsorships/process-due| Donations

    Donations -->|HTTP M2M\nx-api-key| Notif["ms-notifications\n(Express 5 + Resend + Socket.IO)"]
    Notif -->|Emails React Email| Resend["Resend API"]
    Notif <-->|Eventos en tiempo real| WS["Clientes WebSocket\n(Ecosistema Asisco Up)"]
```

### Estructura del monorepositorio

```text
Proyecto-asisco-pay/
├── client-app/         # Frontend SPA (React 19, Vite 8, React Router 7, React Hook Form, Zod)
├── ms-donations/       # Microservicio núcleo de donaciones, Plan Padrino, certificados e impacto
├── ms-notifications/   # Microservicio de notificaciones asíncronas (Resend + React Email + Socket.IO)
└── docs/               # Documentación técnica y diagramas del proyecto
```

---

## Componentes y responsabilidades

### 1. Frontend (`client-app`)

Aplicación de página única (SPA) diseñada bajo enfoque *Mobile First* y estructurada por módulos funcionales en `client-app/src/features/`:

| Módulo | Responsabilidad |
| :--- | :--- |
| `donations` | Flujo de donación monetaria única y Plan Padrino, redirección a Wompi y página de confirmación `/donar/gracias`. |
| `especie` | Registro de donaciones en especie con coordinación logística. |
| `voluntariado` | Postulación y registro de voluntarios. |
| `impacto` | Visualización pública de campañas activas, barra de avance de meta global, informes de impacto y evidencias fotográficas. |
| `auth` | Inicio de sesión, registro completo, registro rápido post-donación y gestión de sesión JWT (`AuthContext`). |
| `donor-portal` | Portal `/mi-cuenta` para historial de aportes, autogestión de Plan Padrino y descarga de soportes. |
| `certificates` | Generación, previsualización y flujo de firma digital de comprobantes y certificados tributarios en PDF. |
| `admin` | Panel `/admin/*` protegido por `<RoleGuard>` según el rol (`ADMINISTRADOR` y `REVISOR_FISCAL`). |

### 2. Microservicio de Donaciones (`ms-donations`)

API REST en **Node.js 22 + Express 5 + TypeScript** que centraliza la lógica de negocio y la persistencia relacional mediante **Prisma 7** (`@prisma/adapter-pg`):

- **Arquitectura en capas:** `routes` → `middlewares` (autenticación, RBAC, validación, manejo global de errores) → `controllers` → `dtos` → `services` → `repositories` → PostgreSQL.
- **Patrón Strategy para donaciones:** Desacopla las reglas de negocio, validaciones y flujos según `tipo` (`MONETARIA`, `EN_ESPECIE`, `RECURRENTE_PADRINO`).
- **Paginación opt-in y estadísticas:** Los listados administrativos admiten filtros y paginación opcional (`?page=&limit=`), devolviendo `meta.pagination` junto con endpoints dedicados `/stats` para métricas agregadas.
- **Documentación OpenAPI 3.0 (Swagger):** Disponible interactivamente en `/api-docs` y en formato JSON en `/api-docs.json`, definida en [ms-donations/src/docs/swagger.ts](ms-donations/src/docs/swagger.ts).
- **Scheduler interno de respaldo:** Ejecuta ciclos idempotentes de evaluación de suscripciones vencidas al iniciar el servidor (15 s tras el arranque) y cada 6 horas, complementando el disparo diario externo de Supabase `pg_cron`.

### 3. Microservicio de Notificaciones (`ms-notifications`)

Servicio independiente en **Express 5 + TypeScript** encargado del despacho desacoplado de comunicaciones:

- **Correo transaccional:** Renderiza plantillas con **React Email** (`DonationThankYouEmail`, `PaymentReceiptEmail`, `TaxCertificateEmail`, `SponsorshipReminderEmail`, `ImpactReportEmail`, `PedagogicalAssessmentEmail`, `StudentAchievementEmail`, `SupportAlertEmail`) y las envía a través de **Resend**.
- **Cola asíncrona y monitoreo:** Gestiona encolamiento y reintentos en memoria para no bloquear las respuestas HTTP de `ms-donations`, exponiendo métricas operativas en `GET /admin/queues`.
- **Comunicación en tiempo real:** Integra **Socket.IO** sobre el mismo servidor HTTP para emitir notificaciones y alertas pedagógicas instantáneas al ecosistema Asisco Up.
- **Seguridad M2M:** Protege sus endpoints mediante cabecera compartida (`x-api-key` / `NOTIFICATION_API_KEY`).

---

## Infraestructura y persistencia

| Capa | Tecnología / Servicio | Rol en la plataforma |
| :--- | :--- | :--- |
| **Base de datos** | **Supabase (PostgreSQL)** + **Prisma 7** | Persistencia relacional transaccional con índices optimizados para paginación, búsqueda y trazabilidad. |
| **Almacenamiento de archivos** | **Supabase Storage** (`evidence-photos`) | Almacenamiento de fotografías de evidencias de impacto (carga vía Base64/Data URI hasta 10 MB o URL). |
| **Automatización programada** | **Supabase `pg_cron` + `pg_net`** | Dos jobs diarios (7:58 AM y 8:00 AM hora Colombia): despiertan el backend en Render (`/api/health`) y ejecutan el lote de cobros del Plan Padrino (`/api/sponsorships/process-due`). |
| **Pasarela de pagos** | **Wompi Colombia** | Procesamiento PCI-DSS delegado (PSE, Nequi, tarjetas), firma SHA-256 de integridad, tokenización y webhooks firmados. |
| **Identidad y RBAC** | **`ms-security` (externo)** | Emisión y validación de JWT y roles (`ADMINISTRADOR`, `REVISOR_FISCAL`, `DONANTE`), con caché de perfil de 5 minutos en `ms-donations`. |
| **Correo electrónico** | **Resend** | Entrega de correos transaccionales HTML renderizados con React Email. |
| **Despliegue** | **Render** (backends) / **Hosting SPA** (frontend) | `ms-donations` incluye manejo de *cold start* y *graceful shutdown* (`SIGINT`/`SIGTERM`) drenando el pool de conexiones de PostgreSQL. |

### Modelo de datos principal (`ms-donations/prisma/schema.prisma`)

El esquema relacional consta de **11 modelos**:

- `Donor`: Perfil del benefactor (persona natural o jurídica), único por `(tipo_documento, numero_documento)` y vinculable a `usuario_id` de `ms-security`.
- `Donation`: Registro de donación única, en especie o cuota de apadrinamiento, con referencia única, estado de transacción, estado logístico de entrega y marca de autorización de Habeas Data (Ley 1581 de 2012).
- `Sponsorship`: Suscripción recurrente del Plan Padrino (cuota, día de cobro, estado `ACTIVA`/`PAUSADA`/`CANCELADA` y token de medio de pago).
- `FundraisingInitiative`: Campañas de recaudación con `meta_monto` y `monto_recaudado`; la suma de iniciativas en estado `ACTIVA` define la meta pública global (`/api/initiatives/summary`).
- `ImpactReport`, `Evidence` y `EvidencePhoto`: Jerarquía de rendición de cuentas que enlaza informes de impacto con hitos cualitativos y sus fotografías en Supabase Storage.
- `DonationCertificate`: Comprobantes de pago y certificados tributarios con consecutivo único, estado de firma del contador/revisor fiscal y datos de validación.
- `CertificateSignersConfig`: Configuración persistente del Revisor Fiscal y Representante Legal junto con sus imágenes de firma digital.
- `SystemConfig`: Parámetros institucionales globales (WhatsApp de atención, teléfono, correo y dirección), sincronizados en vivo con la interfaz pública.
- `ContributorMessage`: Bitácora auditable de comunicaciones enviadas a donantes por `EMAIL`, `SMS` o `WHATSAPP`.

---

## Cómo interactúan los componentes (flujos principales)

### 1. Flujo de donación monetaria y Plan Padrino (Wompi)

1. **Inicio limpio sin registros fantasma:** El donante elige tipo de aporte, monto y si requiere certificado tributario. `client-app` llama a `POST /api/donations/checkout-session`, que genera una referencia única firmada con SHA-256 (`WOMPI_INTEGRITY_SECRET`) **sin insertar filas en base de datos**, evitando registros de intentos abandonados o rechazados.
2. **Checkout en Wompi:** El navegador redirige a Wompi con `collect-customer-legal-id=true`, capturando correo, nombre/razón social, tipo/número de documento y celular directamente en la pasarela.
3. **Doble confirmación idempotente:**
   - **Retorno del usuario:** Al volver a `/donar/gracias?id=<tx_id>`, `client-app` invoca `POST /api/donations/wompi/sync`, consultando el API REST de Wompi desde `ms-donations`.
   - **Webhook servidor a servidor:** Wompi notifica a `POST /api/webhooks/wompi`; `ms-donations` valida el `checksum` SHA-256 con `WOMPI_EVENTS_SECRET` de manera segura e idempotente.
4. **Persistencia atómica y efectos secundarios:** Solo si el estado es `APPROVED`, `ms-donations` hace *upsert* del `Donor`, registra la `Donation` (y el `Sponsorship` si aplica), actualiza el recaudo de la iniciativa, genera automáticamente el `COMPROBANTE_PAGO` y (si se solicitó) el `CERTIFICADO_TRIBUTARIO` pendiente de firma, y despacha el correo de confirmación a través de `ms-notifications`.

### 2. Flujo de cobro recurrente del Plan Padrino

1. El padrino autenticado tokeniza su tarjeta o cuenta Nequi en Wompi mediante `POST /api/auth/me/sponsorships/:id/tokenize` (o `POST /api/sponsorships/:id/tokenize`).
2. Diariamente, el job de **Supabase `pg_cron`** envía primero un ping a `GET /api/health` para despertar el servidor y dos minutos después dispara `POST /api/sponsorships/process-due` autenticado con `x-cron-secret`.
3. `ms-donations` evalúa las suscripciones activas vencidas del día, ejecuta los cobros automáticos tokenizados en Wompi (o envía recordatorios de pago vía `ms-notifications` cuando el padrino no tiene débito automático) y registra el resultado de forma idempotente por período.

### 3. Flujo de autenticación y control de acceso (RBAC)

1. El usuario inicia sesión (`POST /api/auth/login`) o se registra (`POST /api/auth/register-donor` / `POST /api/auth/quick-register`) en `ms-donations`, que delega la autenticación en `ms-security` y retorna el JWT junto al perfil del donante.
2. En cada solicitud protegida (`Authorization: Bearer <token>`), los middlewares de `ms-donations` (`authMiddleware`, `requireAdmin`, `requireRevisorFiscal`, `requireAdminOrRevisorFiscal`) consultan el perfil y rol en `ms-security` utilizando una **caché en memoria de 5 minutos** (`ROLE_CACHE_TTL_MS=300000`) para reducir latencia y carga entre microservicios.
3. Si el rol no coincide con las variables configuradas (`ROLE_ADMIN`, `ROLE_REVISOR_FISCAL`), el backend responde `HTTP 403 Forbidden`. En paralelo, `client-app` restringe la navegación del portal `/admin/*` mediante `<RoleGuard>`.

### 4. Flujo de firma digital de certificados tributarios

1. Desde `/admin/configuracion`, el Administrador o el Revisor Fiscal configura los nombres, cédulas, tarjeta profesional e imágenes de firma digital (`PUT /api/certificates/signers-config`).
2. Al aprobarse una donación con certificado, se crea un `CERTIFICADO_TRIBUTARIO` con `firmado_por_contador = false`.
3. El **Revisor Fiscal** revisa los certificados pendientes en `/admin/certificados` y ejecuta la firma (`PATCH /api/certificates/:id/sign`, protegido exclusivamente por `requireRevisorFiscal`), registrando fecha, datos profesionales e imagen de firma.
4. El donante visualiza el estado actualizado en `/mi-cuenta` y descarga el PDF oficial firmado.

---

## Puesta en marcha local

### Requisitos

- [Node.js](https://nodejs.org/) 22 LTS o superior
- npm (incluido con Node.js)
- Instancia de PostgreSQL (local o Supabase)

### 1. Microservicio de Donaciones (`ms-donations`)

```bash
cd ms-donations
npm install
cp .env.example .env   # En PowerShell: Copy-Item .env.example .env
```

Completa las variables en `ms-donations/.env` (`DATABASE_URL`, credenciales de Supabase, `MS_SECURITY_URL`, llaves de Wompi y `CRON_SECRET`), genera el cliente de Prisma y ejecuta el servidor:

```bash
npx prisma generate
npx prisma migrate dev
npm run dev
```

- API disponible en: `http://localhost:3000/api`
- Healthcheck: `http://localhost:3000/api/health`
- Documentación Swagger UI: `http://localhost:3000/api-docs` (JSON en `/api-docs.json`)

### 2. Microservicio de Notificaciones (`ms-notifications`)

```bash
cd ms-notifications
npm install
cp .env.example .env   # En PowerShell: Copy-Item .env.example .env
npm run dev
```

- API + WebSocket disponibles en: `http://localhost:3001`
- Monitor de colas y WebSockets: `http://localhost:3001/admin/queues`

### 3. Frontend (`client-app`)

```bash
cd client-app
npm install
npm run dev
```

- Aplicación web disponible en: `http://localhost:5173`

---

## Pruebas y verificación

```bash
# Verificación de tipos y pruebas E2E en ms-donations
cd ms-donations
npm run typecheck
npm test

# Pruebas del microservicio de notificaciones
cd ms-notifications
npm run typecheck
npm test
```

---

## Notas de despliegue y configuración

- **Webhook de Wompi en producción:** Registrar en el Panel de Comercios de Wompi la URL de eventos `https://<dominio-ms-donations>/api/webhooks/wompi`, actualizar `WOMPI_API_URL` a `https://production.wompi.co/v1` y reemplazar las llaves `*_test_*` por `*_prod_*`.
- **Automatización en Supabase:** Ejecutar el script [ms-donations/prisma/supabase_sponsorship_cron.sql](ms-donations/prisma/supabase_sponsorship_cron.sql) en el SQL Editor de Supabase con la URL desplegada de `ms-donations` y el mismo `CRON_SECRET` configurado en el entorno.
- **Variables de entorno y archivos ignorados:** Los archivos `.env` y el cliente generado `**/generated/prisma/` no se versionan; usa los archivos `.env.example` como plantilla.
