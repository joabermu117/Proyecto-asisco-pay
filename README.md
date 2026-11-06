# Asisco Pay

Monorepositorio del proyecto **Asisco Pay**, compuesto por el frontend y el microservicio de donaciones.

## Estructura

```
client-app/     Frontend con React + Vite
ms-donations/   Microservicio de donaciones (Node.js + TypeScript + Prisma 7 + PostgreSQL)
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
