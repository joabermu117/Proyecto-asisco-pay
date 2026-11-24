-- =============================================================================
-- TRIGGER AUTOMÁTICO DE COBROS RECURRENTES (PLAN PADRINO MENSUAL Y ANUAL)
-- DESDE SUPABASE (pg_cron + pg_net) HACIA RENDER (ms-donations)
-- =============================================================================
-- Instrucciones:
-- 1. Abre tu proyecto en Supabase -> SQL Editor -> New Query.
-- 2. Reemplaza 'https://TU-BACKEND-MS-DONATIONS.onrender.com' por la URL real
--    de tu servicio ms-donations en Render.
-- 3. Asegúrate de que el header "x-cron-secret" coincida con la variable CRON_SECRET
--    configurada en el archivo .env de ms-donations (por defecto: 'asisco_cron_secret_2026').
-- 4. Ejecuta este script.
--
-- ¿Por qué funciona aunque Render apague el contenedor por inactividad y aunque RBAC esté activo?
-- - La base de datos de Supabase NUNCA se duerme.
-- - Primero envía un ping de "despertar" (/api/health) a las 12:58 UTC (7:58 AM Colombia)
--   para que Render levante el contenedor (cold start).
-- - Dos minutos después, a las 13:00 UTC (8:00 AM Colombia), dispara
--   POST /api/sponsorships/process-due incluyendo el header `x-cron-secret` autorizado
--   por el middleware `requireAdminOrCronSecret`.
-- - Además, cuando el contenedor en Render despierta, el scheduler interno de
--   src/index.ts también ejecuta automáticamente una revisión de cobros pendientes en memoria.
-- =============================================================================

-- 1. Habilitar las extensiones nativas de Supabase para Cron y peticiones HTTP
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- 2. Eliminar jobs previos si ya existían (para poder re-ejecutar este script sin duplicar)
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
    headers := '{"Content-Type": "application/json", "x-cron-secret": "asisco_cron_secret_2026"}'::jsonb,
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);

-- 5. Consultar que los jobs hayan quedado activos
SELECT jobid, jobname, schedule, active FROM cron.job;
