# Asisco Pay

Monorepositorio del proyecto **Asisco Pay**, compuesto por el frontend y el microservicio de donaciones.

## Estructura

```
client-app/     Frontend con React + Vite
ms-donations/      Microservicio de donaciones (Node.js + TypeScript + Prisma 7 + PostgreSQL)
ms-notifications/  Microservicio de notificaciones multicanal (Express 5 + TypeScript + Resend + Firebase FCM)
```

## Requisitos

- [Node.js](https://nodejs.org/) 22 LTS o superior
- npm (incluido con Node.js)
- PostgreSQL local o una base de datos en la nube

## Frontend (`client-app`)

```bash
cd client-app
npm install
npm run dev
```

La aplicación queda disponible en <http://localhost:5173>.

## Microservicio (`ms-donations`)

1. Instala las dependencias:

   ```bash
   cd ms-donations
   npm install
   ```

2. Crea tu archivo de variables de entorno a partir del ejemplo:

   ```bash
   # Windows (PowerShell)
   Copy-Item .env.example .env

   # macOS / Linux
   cp .env.example .env
   ```

3. Completa `DATABASE_URL` en `.env`, por ejemplo:

   ```env
   DATABASE_URL="postgresql://usuario:contraseña@localhost:5432/asisco_pay?schema=public"
   ```

4. Genera el cliente de Prisma y aplica las migraciones:

   ```bash
   npx prisma generate
   npx prisma migrate dev --name init
   ```

   El cliente generado queda en `ms-donations/generated/prisma` y no se versiona.

### Comandos útiles de Prisma

```bash
npx prisma migrate dev --name nombre_migracion   # crear y aplicar una migración
npx prisma studio                                # explorar la base de datos
npx prisma generate                              # regenerar el cliente
```

El esquema de la base de datos está en `ms-donations/prisma/schema.prisma`.

Para ejecutar archivos TypeScript del microservicio:

```bash
npx tsx archivo.ts
```

## Microservicio de Notificaciones (`ms-notifications`)

Microservicio ligero independiente para envío asíncrono de correos (Resend + React Email) para Asisco Pay y notificaciones push (Firebase Cloud Messaging) para la app móvil pedagógica:

1. Instala las dependencias:
   ```bash
   cd ms-notifications
   npm install
   ```

2. Configura las variables de entorno:
   ```bash
   Copy-Item .env.example .env
   ```

3. Inicia el microservicio en desarrollo:
   ```bash
   npm run dev
   ```
   Queda escuchando en <http://localhost:3001> (monitor de colas en `/admin/queues`).

4. Ejecuta las pruebas del servicio:
   ```bash
   npm test
```

---

## Seguridad Basada en Roles (RBAC) y Caché de `ms-security`

> **Estado actual (Seguridad Activa):** Toda la lógica de validación de roles, caché de 5 minutos y guardianes de vistas se encuentra **activa** tanto en el Backend (`ms-donations`) como en el Frontend (`client-app`), protegiendo el portal `/admin/*` tras inicio de sesión obligatorio y validación de roles contra `ms-security`.

### 1. Cómo funciona el flujo de seguridad y el caché de 5 minutos

1. **Autenticación e inyección de Token (`Authorization: Bearer <token>`)**:
   - Cuando un usuario inicia sesión (`POST /api/auth/login`), `ms-donations` autentica las credenciales contra el microservicio externo `ms-security` y devuelve el token JWT junto con el perfil y el rol del usuario (`ADMINISTRADOR`, `REVISOR_FISCAL` o `DONANTE`).
   - En el frontend, `AuthContext.jsx` almacena el token en `localStorage` (`asisco_auth_token`) y el servicio `adminApi.js` lo adjunta automáticamente en la cabecera `Authorization: Bearer <token>` en cada petición hacia `ms-donations`.

2. **Verificación del Rol contra la Base de Datos de `ms-security` + Caché de 5 minutos**:
   - Cuando una petición llega a un endpoint protegido por un middleware de rol (`requireAdmin`, `requireRevisorFiscal` o `requireAdminOrRevisorFiscal` en `ms-donations/src/middlewares/auth.middleware.ts`):
     1. Extrae el token Bearer de la cabecera `Authorization`.
     2. Invoca `securityService.getUserProfile(token)` (`ms-donations/src/services/security.service.ts`).
     3. **Revisión en Caché (`profileCache`)**:
        - Si el token ya fue verificado en los últimos **5 minutos** (`ROLE_CACHE_TTL_MS=300000`), devuelve de inmediato el perfil y el rol almacenados en memoria **sin hacer llamadas adicionales a la base de datos de `ms-security`**.
        - Si el token no está en caché o ya expiraron los 5 minutos, realiza la petición `GET /api/auth/perfil` a `ms-security`, extrae el rol real de la base de datos de seguridad (`roles[].nombre_rol` / `rol`), lo guarda en caché por 5 minutos y lo asigna a `req.user`.
     4. **Validación del Rol**:
        - Compara el rol del usuario contra el rol configurado en las variables de entorno (`ROLE_ADMIN` o `ROLE_REVISOR_FISCAL`).
        - Si coincide, permite el paso (`next()`).
        - Si no tiene el rol requerido, responde con **`HTTP 403 Forbidden`** indicando qué rol se requiere y qué rol posee actualmente el usuario.

---

### 2. Variables de Entorno de Roles

#### En `ms-donations/.env` (Backend)

```env
# Nombre de los roles tal como existen en la base de datos de ms-security
# (Soporta múltiples alias separados por coma, ej: ROLE_REVISOR_FISCAL="REVISOR_FISCAL,CONTADOR")
ROLE_ADMIN="ADMIN,ADMINISTRADOR"
ROLE_REVISOR_FISCAL="REVISOR FISCAL,REVISOR_FISCAL"
ROLE_DONANTE="DONANTE"

# Tiempo en caché del rol/perfil en milisegundos (300000 ms = 5 minutos)
ROLE_CACHE_TTL_MS=300000
```

#### En `client-app/.env` (Frontend)

```env
VITE_ROLE_ADMIN="ADMIN,ADMINISTRADOR"
VITE_ROLE_REVISOR_FISCAL="REVISOR FISCAL,REVISOR_FISCAL"
VITE_ROLE_DONANTE="DONANTE"
```

---

### 3. Guía Paso a Paso: Qué está comentado y qué descomentar para activar la seguridad

#### A. En el Frontend (`client-app`) — Vistas protegidas (Actualmente comentadas y públicas)

1. **Protección global del portal `/admin/*` en `client-app/src/App.jsx` (líneas 70–81)**:
   - **Estado actual (público):**
     ```jsx
     {/*
       [SEGURIDAD RBAC - DESCOMENTAR PARA ACTIVAR PROTECCIÓN DEL PORTAL ADMIN Y FIRMAS]
       <Route
         path="/admin/*"
         element={
           <RoleGuard allowedRoles={[ROLES.ADMIN, ROLES.REVISOR_FISCAL]}>
             <AdminDashboardApp />
           </RoleGuard>
         }
       />
     */}
     <Route path="/admin/*" element={<AdminDashboardApp />} />
     ```
   - **Para activar:** Descomenta el bloque `<Route path="/admin/*" ...>` con `<RoleGuard>` y elimina o comenta la línea `<Route path="/admin/*" element={<AdminDashboardApp />} />`.

2. **Protección específica por vista dentro de `client-app/src/features/admin/pages/AdminDashboardApp.jsx` (líneas 83–250)**:
   - Cada sub-ruta tiene las etiquetas `/* <RoleGuard ...> */` y `/* </RoleGuard> */` comentadas:
     - **Vistas exclusivas del Administrador (`allowedRoles={[ROLES.ADMIN]}`)**:
       - `/admin/inicio` (Dashboard general y total de donaciones)
       - `/admin/donaciones` (Gestión de donaciones monetarias y en especie)
       - `/admin/donantes` (Directorio de donantes)
       - `/admin/padrinos` (Gestión del Plan Padrino)
       - `/admin/evidencias` (Banco de evidencias)
       - `/admin/mensajes` (Bitácora de comunicaciones)
       - `/admin/configuracion` (Configuración institucional y subida de firma digital)
     - **Vista compartida Administrador + Revisor Fiscal (`allowedRoles={[ROLES.ADMIN, ROLES.REVISOR_FISCAL]}`)**:
       - `/admin/certificados` (Listado de certificados y comprobantes pendientes de firma)
     - **Vista exclusiva del Revisor Fiscal (`allowedRoles={[ROLES.REVISOR_FISCAL]}`)**:
       - `/admin/certificados/emitir` (Vista de emisión y firma del certificado tributario)
   - **Para activar:** Quita los comentarios `/*` y `*/` alrededor de `<RoleGuard ...>` y `</RoleGuard>` en cada `<Route>`.

3. **Visibilidad y bloqueo de los botones de firma del Revisor Fiscal en `CertificatesTable.jsx` y `CertificateForm.jsx`**:
   - En `client-app/src/features/certificates/components/CertificatesTable.jsx` (líneas 19–20) y `client-app/src/features/certificates/components/CertificateForm.jsx` (líneas 44–45):
     ```jsx
     const { isRevisorFiscal } = useAuth();
     const canSignCertificate = true; /* isRevisorFiscal; */
     ```
   - **Para activar:** Cambia a `const canSignCertificate = isRevisorFiscal;` en ambos componentes.

---

#### B. En el Backend (`ms-donations`) — Separación entre Endpoints con Autenticación Activa vs. Endpoints con Rol Comentados

En los archivos de rutas dentro de `ms-donations/src/routes/`:
- Los endpoints que **solo requieren que el usuario esté autenticado (`authMiddleware`, sin exigir rol de Administrador)** ya están **DESCOMENTADOS (activos)**.
- Los endpoints que **requieren un Rol específico (`requireAdmin`, `requireRevisorFiscal`, `requireAdminOrRevisorFiscal`, `requireAdminOrCronSecret`)** están **COMENTADOS (`/* ... */`)** para que puedas activarlos en cualquier momento sin bloquear ahora las vistas administrativas.

1. **Firma de Comprobantes / Certificados (`ms-donations/src/routes/certificate.routes.ts`)**:
   - **Activos con `authMiddleware` (solo requieren estar autenticado, sin rol Admin)**:
     - `GET /api/certificates/:id` y `GET /api/certificates/consecutivo/:numero_consecutivo` (consulta/descarga individual de comprobante o certificado por cualquier usuario autenticado).
   - **Comentados por Rol (Descomentar para activar)**:
     - `PATCH /api/certificates/:id/sign` y `POST /api/certificates/:id/sign` → Descomentar `/* requireRevisorFiscal, */` (exclusivo Revisor Fiscal / Contador).
     - `GET /api/certificates` y `POST /api/certificates` (listado global y emisión administrativa) → Descomentar `/* requireAdminOrRevisorFiscal, */`.
     - `PUT /:id`, `PATCH /:id`, `DELETE /:id` → Descomentar `/* requireAdmin, */`.

2. **Total de Donaciones y Gestión de Donaciones (`ms-donations/src/routes/donation.routes.ts`)**:
   - **Activo con `authMiddleware` (solo requiere estar autenticado, sin rol Admin)**:
     - `GET /api/donations/:id` (consulta de una donación individual).
   - **Comentados por Rol (Descomentar para activar)**:
     - `GET /api/donations` (consulta global de todas las donaciones y cálculo del total recaudado en el panel Admin) → Descomentar `/* requireAdmin, */`.
     - `PATCH /:id/delivery-status`, `PUT /:id`, `PATCH /:id`, `DELETE /:id`, `POST /ref/:reference/simulate-wompi` → Descomentar `/* requireAdmin, */`.
   - *(Los endpoints públicos `POST /`, `POST /checkout-session`, `POST /wompi/sync` y `GET /ref/:reference` se mantienen públicos para que cualquier donante pueda realizar su aporte).*

3. **Directorio de Donantes (`ms-donations/src/routes/donor.routes.ts`)**:
   - **Activos con `authMiddleware` (solo requieren estar autenticado, sin rol Admin)**:
     - `GET /api/donors/:id`, `PUT /api/donors/:id`, `PATCH /api/donors/:id` (consulta y actualización de datos de un donante individual).
   - **Comentados por Rol (Descomentar para activar)**:
     - `GET /api/donors` (directorio global de donantes del panel Admin) y `DELETE /api/donors/:id` → Descomentar `/* requireAdmin, */`.

4. **Suscripciones Plan Padrino, Tokenización y Cobro Recurrente (`ms-donations/src/routes/sponsorship.routes.ts` y `auth.routes.ts`)**:
   - **Activos con `authMiddleware` (YA DESCOMENTADOS — solo requieren estar autenticado, sin exigir rol Admin)**:
     - `GET /api/sponsorships/:id`, `POST /api/sponsorships/:id/tokenize`, `PATCH /api/sponsorships/:id/status`, `PUT /api/sponsorships/:id`, `PATCH /api/sponsorships/:id`, `DELETE /api/sponsorships/:id`, `POST /api/sponsorships/:id/cancel` (así como `PATCH /api/auth/me/sponsorships/:id` y `POST /api/auth/me/sponsorships/:id/tokenize`).
     - **¿Por qué es seguro y no rompe el apadrinamiento?** La tokenización inicial en el checkout de Wompi ocurre internamente en BD dentro de `DonationService.processWompiWebhook`. Y para actualizar o tokenizar posteriormente (`POST /:id/tokenize`), ya está activo `authMiddleware`, validando internamente que el usuario autenticado sea el titular de su suscripción (o Admin).
   - **Comentados por Rol (Exclusivos de Administración o Cron Automático — Descomentar para activar)**:
     - `GET /api/sponsorships` (listado global de todos los padrinos del panel Admin) → Descomentar `/* requireAdmin, */`.
     - `POST /api/sponsorships/process-due` y `POST /api/sponsorships/:id/charge` → Descomentar `/* requireAdminOrCronSecret, */` (permite el cobro automático diario de Supabase `pg_cron` vía header `x-cron-secret` o a un `ADMINISTRADOR`, bloqueando terceros).

5. **Evidencias, Mensajes, Iniciativas y Reportes de Impacto (Exclusivos de Administración — Comentados por Rol)**:
   - `ms-donations/src/routes/evidence.routes.ts` (`GET /`, `POST /`, `PUT /:id`, `PATCH /:id`, `DELETE /:id`, subida y borrado de fotos) → Descomentar `/* requireAdmin, */`.
   - `ms-donations/src/routes/contributor-message.routes.ts` (`GET /`, `GET /:id`, `PUT /:id`, `PATCH /:id`, `PATCH /:id/status`, `DELETE /:id`) → Descomentar `/* requireAdmin, */`.
   - `ms-donations/src/routes/initiative.routes.ts` y `ms-donations/src/routes/impact-report.routes.ts` (`POST /`, `PUT /:id`, `PATCH /:id`, `DELETE /:id`) → Descomentar `/* requireAdmin, */`.

6. **Configuración de Parámetros de la Página y Metas Anuales (`ms-donations/src/routes/config.routes.ts`)**:
   - `PUT /api/config/system` (cambio del WhatsApp de atención y datos de contacto) → Descomentar `/* requireAdmin, */`.
   - `POST /api/initiatives`, `PUT /:id`, `PATCH /:id`, `DELETE /:id` (gestión de iniciativas de recaudo desde la pestaña admin **Iniciativas**) — Descomentar `/* requireAdmin, */`.
   - *(Las consultas `GET /api/config/system`, `GET /api/initiatives` y `GET /api/initiatives/summary` permanecen públicas para alimentar la página de inicio, la barra de meta y el botón flotante de WhatsApp).*

---

## Flujo de Firma Digital de Certificados Tributarios (Revisor Fiscal)

1. **Generación al momento de la donación**:
   - Cuando se aprueba una donación, el backend genera de inmediato:
     - Un **`COMPROBANTE_PAGO`** (`REC-...`): disponible para descarga inmediata por el donante.
     - Un **`CERTIFICADO_TRIBUTARIO`** (`CERT-...`): creado con `firmado_por_contador = false` (en estado **"Pendiente de firma del Revisor Fiscal"**).
2. **Configuración de datos y foto de la firma digital (`/admin/configuracion`)**:
   - En la vista `SignersConfigPage.jsx`, se configuran los datos del **Revisor Fiscal** (Nombre completo, Cédula, Tarjeta Profesional) y del **Representante Legal**, y se puede **subir una imagen/foto de la firma** (`.png`, `.jpg`, `.webp`, `.svg`), la cual se optimiza automáticamente y se estampa sobre la línea de firma de cada certificado.
3. **Firma por parte del Revisor Fiscal (`/admin/certificados` y `/admin/certificados/emitir`)**:
   - El Revisor Fiscal revisa los certificados en estado **"Pendiente firma RF"** y los firma desde la tabla (`"Firmar RF"`) o desde la vista de previsualización (`"Firmar como Revisor Fiscal y expedir"`).
   - Al firmar (`PATCH /api/certificates/:id/sign`), el certificado pasa a `firmado_por_contador = true`, registra `nombre_contador`, `tarjeta_profesional_contador`, `fecha_firma` y persiste la foto de la firma digital en `url_archivo`.
4. **Descarga por el Donante (`/mi-cuenta?tab=certificados`)**:
   - Mientras `firmado_por_contador` es `false`, el portal del donante muestra el certificado como **"Pendiente de firma del Revisor Fiscal"**.
   - Una vez firmado, cambia a **"Firmado por Revisor Fiscal"** y habilita el botón **"Descargar Certificado Firmado (PDF)"**, generando el documento oficial Ley 1819 de 2016 con la foto de la firma del Revisor Fiscal pegada en el certificado.

---

## Configuración Institucional Persistente y Metas Anuales (PostgreSQL)

El sistema cuenta con persistencia directa en base de datos para los parámetros clave de la plataforma:

1. **Tabla `SystemConfig` (`/api/config/system`)**:
   - Almacena el número oficial de **WhatsApp de atención y contacto** (`whatsapp_number`), teléfonos, correos y dirección institucional.
   - Cualquier actualización realizada por el administrador en `/admin/configuracion` se guarda en PostgreSQL y se sincroniza en vivo con el botón flotante de WhatsApp, el header y el footer para todos los usuarios.

2. **Iniciativas de recaudo (tabla `FundraisingInitiative`, `/api/initiatives`)**:
   - Reemplaza a la antigua tabla `AnnualGoal` (eliminada con la migración `20261108020000_drop_annual_goal`). La meta pública es la suma de `meta_monto` de las iniciativas en estado `ACTIVA` y el avance es la suma de su `monto_recaudado`, agregados en PostgreSQL por `GET /api/initiatives/summary`.
   - Se administran en la pestaña **Iniciativas** del panel admin (`/admin/iniciativas`); ya no existe campo de meta en `/admin/configuracion`.

---

## Pasarela de Pagos (Wompi Colombia)

### 1. Cómo funciona el flujo de donación con Wompi

1. **Inicio limpio sin registros falsos en BD (`POST /api/donations/checkout-session`)**:
   - Cuando el donante selecciona el tipo de aporte (`Donación única` o `Padrino mensual`), el monto y si desea certificado tributario, el backend **únicamente genera la referencia única firmada con SHA-256** (`WOMPI_INTEGRITY_SECRET`) y redirige al Web Checkout de Wompi (`https://checkout.wompi.co/p/`).
   - **No se crea ningún registro en la base de datos antes del pago**, evitando que intentos abandonados o rechazados generen donaciones falsas.
   - El prefijo de la referencia codifica el tipo de aporte y si solicitó certificado tributario:
     - `ASISCO-MONC-...`: Donación monetaria única **con** certificado tributario.
     - `ASISCO-MON-...`: Donación monetaria única **sin** certificado tributario.
     - `ASISCO-PADC-...`: Plan Padrino mensual **con** certificado tributario.
     - `ASISCO-PAD-...`: Plan Padrino mensual **sin** certificado tributario.

2. **Recolección de datos del donante directamente en Wompi (`collect-customer-legal-id=true`)**:
   - La URL de redirección a Wompi activa obligatoriamente la captura del documento de identidad junto con los datos de contacto en la propia pasarela:
     - Correo electrónico (`customer_email`)
     - Nombre completo o Razón social (`customer_data.full_name`)
     - Tipo de documento (`customer_data.legal_id_type`: `CC`, `NIT`, `CE`, `PP`, `TI`)
     - Número de documento (`customer_data.legal_id`)
     - Celular (`customer_data.phone_number`)

3. **Persistencia exclusiva de pagos aprobados (`APPROVED`)**:
   - Únicamente cuando Wompi confirma la transacción como `APPROVED`:
     - Se crea o actualiza el perfil del **Donante** (`Donor`).
     - Si es Plan Padrino (`PAD` / `PADC`), se registra la **Suscripción** (`Sponsorship`).
     - Se registra la **Donación** (`Donation`) en estado `APROBADA`.
     - Se emite automáticamente el **`COMPROBANTE_PAGO`** (descargable en PDF inmediatamente) y, si fue solicitado, el **`CERTIFICADO_TRIBUTARIO`** pendiente de firma del revisor fiscal.

4. **Doble mecanismo de confirmación (Sincronización en retorno + Webhook)**:
   - **Al regresar del Checkout (`/donar/gracias?id=<wompi_tx_id>`)**: El frontend invoca `POST /api/donations/wompi/sync`, el cual consulta directamente el API REST de Wompi (`GET /v1/transactions/:id`) desde el backend para verificar la transacción y registrar la donación incluso cuando el backend corre en `localhost` sin URL pública de eventos.
   - **Mediante Webhook (`POST /api/webhooks/wompi`)**: Cuando el backend está desplegado, Wompi notifica servidor a servidor cualquier cambio de estado, verificando la firma criptográfica con `WOMPI_EVENTS_SECRET` de forma idempotente (sin duplicar donaciones ni certificados si el usuario ya había retornado al navegador).

---

### 2. Variables de entorno requeridas para Wompi

#### En `ms-donations/.env` (Backend)

```env
WOMPI_PUBLIC_KEY="pub_test_..."
WOMPI_PRIVATE_KEY="prv_test_..."
WOMPI_EVENTS_SECRET="test_events_..."
WOMPI_INTEGRITY_SECRET="test_integrity_..."
WOMPI_REDIRECT_URL="http://localhost:5173/donar/gracias"
WOMPI_API_URL="https://sandbox.wompi.co/v1"
```

#### En `client-app/.env` (Frontend)

```env
VITE_API_URL="/api"
VITE_WOMPI_PUBLIC_KEY="pub_test_..."
VITE_WOMPI_CHECKOUT_URL="https://checkout.wompi.co/p/"
VITE_WOMPI_REDIRECT_URL="http://localhost:5173/donar/gracias"
```

---

### 3. Cómo probar pagos en modo Sandbox (Pruebas locales)

1. Inicia el backend en una terminal:
   ```bash
   cd ms-donations
   npm run dev
   ```
2. Inicia el frontend en otra terminal:
   ```bash
   cd client-app
   npm run dev
   ```
3. Abre <http://localhost:5173>, selecciona el monto de la donación y haz clic en **"Donar $..."**.
4. En la pasarela de pruebas de Wompi ingresa tus datos de contacto y documento, y utiliza cualquiera de los medios de prueba de Wompi Sandbox:
   - **Nequi:**
     - Celular **`3991111111`** → Transacción **APROBADA (`APPROVED`)**.
     - Celular **`3992222222`** → Transacción **DECLINADA (`DECLINED`)**.
   - **PSE / Transferencia Bancolombia:**
     - Selecciona en el simulador de pruebas de Wompi el estado `Aprobada (APPROVED)` o `Declinada (DECLINED)`.
5. Al finalizar el pago en Wompi y volver al comercio, serás redirigido a `http://localhost:5173/donar/gracias?id=...`, donde se verificará la transacción, se guardará en la base de datos (si fue aprobada) y podrás descargar el comprobante en PDF.

---

### 4. Checklist para el despliegue a la nube y paso a Producción

1. **Configurar la URL de Eventos (Webhook) en Wompi**:
   - Una vez desplegado el microservicio `ms-donations`, ingresa al [Panel de Comercios de Wompi](https://comercios.wompi.co/) → **Desarrolladores** → **Seguimiento de transacciones (URL de Eventos)** y registra:
     ```
     https://<dominio-backend-desplegado>/api/webhooks/wompi
     ```
2. **Actualizar las URLs de redirección**:
   - En las variables de entorno del servidor (backend y frontend), cambia `WOMPI_REDIRECT_URL` y `VITE_WOMPI_REDIRECT_URL` por la URL pública del frontend:
     ```
     https://<dominio-frontend-desplegado>/donar/gracias
     ```
3. **Paso de Sandbox a Producción (dinero real)**:
   - Reemplaza las 4 llaves de prueba (`pub_test_`, `prv_test_`, `test_events_`, `test_integrity_`) por las llaves de producción (`pub_prod_`, `prv_prod_`, `prod_events_`, `prod_integrity_`).
   - Cambia `WOMPI_API_URL` en el backend a:
     ```env
     WOMPI_API_URL="https://production.wompi.co/v1"
     ```

---

## Variables de entorno

- Los archivos `.env` **no** se versionan.
- `.env.example` **sí** se versiona y sirve como plantilla; no debe contener credenciales reales.

## Archivos que no se versionan

El `.gitignore` de la raíz excluye, entre otros:

- `node_modules/`
- `.env`
- `**/generated/prisma/` (cliente generado por Prisma)
- Carpetas de skills de asistentes de IA creadas por Prisma: `.agents/skills/`, `.claude/skills/`, `.windsurf/skills/` y `skills-lock.json`. Cada desarrollador las genera localmente, por lo que no deben subirse al repositorio.

Los archivos `package-lock.json` **sí** se versionan para garantizar que todos instalen las mismas versiones de las dependencias.
