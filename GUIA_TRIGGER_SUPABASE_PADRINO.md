# Guía Paso a Paso: Configurar el Trigger Automático de Cobros (Plan Padrino) en Supabase

Esta guía está pensada para el administrador del proyecto en **Supabase**, con el fin de dejar programado el disparador diario (`pg_cron` + `pg_net`) que despierta el backend `ms-donations` en **Render** y ejecuta automáticamente los cobros periódicos (**Mensuales** y **Anuales**) del **Plan Padrino**.

---

## 1. ¿Por qué se hace desde Supabase?

- El microservicio `ms-donations` está desplegado en **Render**, el cual apaga el contenedor tras 15 minutos de inactividad en el plan gratuito.
- La base de datos PostgreSQL en **Supabase nunca se apaga** (corre 24/7) e incluye de forma gratuita las extensiones oficiales **`pg_cron`** (programador de tareas) y **`pg_net`** (cliente HTTP asíncrono desde PostgreSQL).
- Con esta configuración, **todos los días a las 7:58 a.m. (hora Colombia)** Supabase envía un ping a `/api/health` para despertar el servidor de Render, y **a las 8:00 a.m. (hora Colombia)** llama a `POST /api/sponsorships/process-due` para ejecutar los cobros del día.

---

## 2. ¿Cómo funciona la lógica de cobros y reintentos?

1. **Cobro en el día programado (`dia_cobro`)**:
   - Si el padrino eligió plan **Mensual (`MENSUAL`)**, se cobra cada mes a partir de su `dia_cobro`.
   - Si el padrino eligió plan **Anual (`ANUAL`)**, se cobra una vez al año en el mes aniversario de su suscripción a partir de su `dia_cobro`.
2. **Idempotencia (cero cobros dobles)**:
   - Si el padrino ya tiene un pago `APROBADA` o `PENDIENTE` en el mes actual (para mensual) o en el año actual (para anual), el sistema lo omite automáticamente.
3. **Reintentos automáticos cuando no hay saldo en la cuenta (`RECHAZADA`)**:
   - Si Wompi rechaza el cobro por fondos insuficientes, el intento queda registrado como `RECHAZADA` y **no se vuelve a intentar ese mismo día**.
   - Al día siguiente (y cada día sucesivo a las 8:00 a.m.), el sistema detecta que el último intento fue `RECHAZADA` y **vuelve a intentar el cobro 1 vez por día** hasta que:
     - La persona tenga saldo y el cobro pase a `APROBADA`, **o**
     - La persona cancele (`CANCELADA`) o pause (`PAUSADA`) su suscripción desde el Portal del Donante.

---

## 3. Paso a Paso en el Panel de Supabase

### Paso 1: Entrar al SQL Editor
1. Ingresa a [https://supabase.com/dashboard](https://supabase.com/dashboard) y abre el proyecto de **ASISCO Pay**.
2. En el menú lateral izquierdo, haz clic en **SQL Editor**.
3. Haz clic en el botón **+ New query**.

### Paso 2: Pegar y personalizar el Script SQL
Copia el siguiente bloque SQL (también disponible en el repositorio en `ms-donations/prisma/supabase_sponsorship_cron.sql`) y **reemplaza `https://TU-BACKEND-MS-DONATIONS.onrender.com`** por la URL pública real del servicio `ms-donations` en Render (sin `/` al final):

```sql
-- 1. Habilitar las extensiones nativas de Supabase para Cron y peticiones HTTP
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- 2. Limpiar jobs previos si ya existían (permite volver a correr el script sin duplicados)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'asisco-wake-render-daily') THEN
    PERFORM cron.unschedule('asisco-wake-render-daily');
  END IF;

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'asisco-process-due-sponsorships-daily') THEN
    PERFORM cron.unschedule('asisco-process-due-sponsorships-daily');
  END IF;
END
$$;

-- 3. Job 1 (7:58 AM hora Colombia / 12:58 UTC): Despertar el servidor en Render
SELECT cron.schedule(
  'asisco-wake-render-daily',
  '58 12 * * *',
  $$
  SELECT net.http_get(
    url := 'https://TU-BACKEND-MS-DONATIONS.onrender.com/api/health',
    timeout_milliseconds := 60000
  );
  $$
);

-- 4. Job 2 (8:00 AM hora Colombia / 13:00 UTC): Ejecutar cobros y reintentos de Plan Padrino
SELECT cron.schedule(
  'asisco-process-due-sponsorships-daily',
  '0 13 * * *',
  $$
  SELECT net.http_post(
    url := 'https://TU-BACKEND-MS-DONATIONS.onrender.com/api/sponsorships/process-due',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);

-- 5. Verificar que los 2 jobs hayan quedado creados y activos
SELECT jobid, jobname, schedule, active FROM cron.job;
```

### Paso 3: Ejecutar el Script
1. Haz clic en el botón **Run** (o presiona `Ctrl + Enter`).
2. En la tabla de resultados inferior verás las 2 filas creadas con `active = true`:
   - `asisco-wake-render-daily` (`58 12 * * *`)
   - `asisco-process-due-sponsorships-daily` (`0 13 * * *`)

---

## 4. ¿Cómo probar manualmente que funciona o ver el historial de ejecuciones?

Si quieres verificar en cualquier momento el historial de ejecuciones del Cron dentro del **SQL Editor** de Supabase, ejecuta:

```sql
-- Ver las últimas 20 ejecuciones del cron en Supabase
SELECT
  jobid,
  runid,
  job_pid,
  status,
  return_message,
  start_time,
  end_time
FROM cron.job_run_details
ORDER BY start_time DESC
LIMIT 20;
```

Y para ver las respuestas HTTP recibidas desde Render (`pg_net`):

```sql
SELECT
  id,
  status_code,
  content::text AS response_body,
  error_msg,
  created
FROM net._http_response
ORDER BY created DESC
LIMIT 20;
```
