import path from "node:path";
import { fileURLToPath } from "node:url";
import swaggerJSDoc from "swagger-jsdoc";

// src/docs al desarrollar, dist/docs al compilar
const carpetaActual = path.dirname(fileURLToPath(import.meta.url));

// Se cambian las "\\" por "/" para que el patrón funcione en Windows
const ruta = (relativa: string) =>
  path.resolve(carpetaActual, relativa).replace(/\\/g, "/");

const options: swaggerJSDoc.Options = {
  definition: {
    openapi: "3.0.3",
    info: {
      title: "API Asisco Pay - Microservicio de Donaciones (ms-donations)",
      version: "1.0.0",
      description:
        "Documentación oficial del microservicio de gestión de donaciones (monetarias, en especie y Plan Padrino), portal del donante, autenticación integrada con el servicio de seguridad, campañas de recaudación, informes de impacto, evidencias fotográficas, certificados tributarios y webhooks de Wompi.",
    },
    servers: [
      {
        url: "/",
        description: "Servidor actual (Local / Producción)",
      },
    ],
    tags: [
      { name: "Health", description: "Estado de salud y disponibilidad del servicio" },
      { name: "Auth & Portal Donante", description: "Autenticación de donantes, consulta rápida, perfil y autogestión de apadrinamientos" },
      { name: "Donations", description: "Registro y gestión de donaciones monetarias, en especie y recurrentes (Wompi)" },
      { name: "Donors", description: "Directorio e historial de donantes (personas naturales y jurídicas)" },
      { name: "Sponsorships", description: "Suscripciones recurrentes (mensuales o anuales) del programa Plan Padrino" },
      { name: "Initiatives", description: "Campañas e iniciativas de recaudación de fondos" },
      { name: "Impact Reports", description: "Informes periódicos de rendición de cuentas e impacto" },
      { name: "Evidences", description: "Hitos cualitativos y registro fotográfico en Supabase Storage" },
      { name: "Certificates", description: "Comprobantes de pago, firmantes institucionales y certificados tributarios (Art. 125-1 E.T.)" },
      { name: "Messages", description: "Bitácora de notificaciones y comunicaciones a donantes (Email, SMS, WhatsApp)" },
      { name: "Webhooks", description: "Recepción de eventos transaccionales firmados desde la pasarela Wompi" },
      { name: "Config", description: "Configuración general del sistema (WhatsApp y datos de contacto institucional)" },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description:
            "Token JWT emitido por el servicio de seguridad (ej. `/api/auth/login`, `/api/auth/register-donor` o `/api/auth/quick-register`). Los endpoints administrativos validan RBAC (`ADMINISTRADOR`, `REVISOR_FISCAL`).",
        },
        cronSecret: {
          type: "apiKey",
          in: "header",
          name: "x-cron-secret",
          description:
            "Secreto compartido (`CRON_SECRET`) para ejecución automatizada de cobros recurrentes del Plan Padrino (ej. Supabase `pg_cron`). Alternativa a `bearerAuth` con rol `ADMINISTRADOR`.",
        },
      },
      parameters: {
        PageParam: {
          name: "page",
          in: "query",
          required: false,
          schema: { type: "integer", minimum: 1, default: 1 },
          description: "Número de página (paginación opt-in; si se envía `page` o `limit`/`pageSize`, retorna `meta.pagination`).",
        },
        LimitParam: {
          name: "limit",
          in: "query",
          required: false,
          schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
          description: "Cantidad de registros por página (máx. 100).",
        },
        PageSizeParam: {
          name: "pageSize",
          in: "query",
          required: false,
          schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
          description: "Alias opcional de `limit` para definir el tamaño de página.",
        },
      },
      schemas: {
        // ==========================================
        // ENUMS & COMMON ENVELOPES
        // ==========================================
        TipoPersona: {
          type: "string",
          enum: ["NATURAL", "JURIDICA"],
          example: "NATURAL",
        },
        TipoDocumento: {
          type: "string",
          enum: ["CC", "CE", "NIT", "PP", "PASAPORTE", "TI", "DNI"],
          example: "CC",
        },
        TipoDonacion: {
          type: "string",
          enum: ["MONETARIA", "EN_ESPECIE", "RECURRENTE_PADRINO"],
          example: "MONETARIA",
        },
        EstadoTransaccion: {
          type: "string",
          enum: ["PENDIENTE", "APROBADA", "RECHAZADA", "ENTREGADA", "ANULADA"],
          example: "APROBADA",
        },
        EstadoEntrega: {
          type: "string",
          enum: [
            "PENDIENTE_ENTREGA",
            "PENDIENTE_RECEPCION",
            "RECIBIDO",
            "VERIFICADO",
            "ENTREGADO_COMUNIDAD",
            "CANCELADO",
          ],
          example: "PENDIENTE_RECEPCION",
        },
        EstadoSuscripcion: {
          type: "string",
          enum: ["ACTIVA", "PAUSADA", "CANCELADA"],
          example: "ACTIVA",
        },
        FrecuenciaSuscripcion: {
          type: "string",
          enum: ["MENSUAL", "ANUAL"],
          example: "MENSUAL",
        },
        EstadoIniciativa: {
          type: "string",
          enum: ["BORRADOR", "ACTIVA", "FINALIZADA", "CANCELADA"],
          example: "ACTIVA",
        },
        TipoCertificado: {
          type: "string",
          enum: ["COMPROBANTE_PAGO", "COMPROBANTE_INMEDIATO", "CERTIFICADO_TRIBUTARIO"],
          example: "CERTIFICADO_TRIBUTARIO",
        },
        CanalComunicacion: {
          type: "string",
          enum: ["EMAIL", "SMS", "WHATSAPP"],
          example: "EMAIL",
        },
        EstadoEnvio: {
          type: "string",
          enum: ["PENDIENTE", "ENVIADO", "FALLIDO"],
          example: "ENVIADO",
        },
        PaginationMeta: {
          type: "object",
          properties: {
            page: { type: "integer", example: 1 },
            limit: { type: "integer", example: 20 },
            total: { type: "integer", example: 45 },
            totalPages: { type: "integer", example: 3 },
            hasNext: { type: "boolean", example: true },
            hasPrev: { type: "boolean", example: false },
          },
        },
        ValidationErrorDetail: {
          type: "object",
          properties: {
            field: { type: "string", example: "donor.correo" },
            message: { type: "string", example: "A valid email address is required" },
          },
        },
        ApiErrorResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            error: {
              type: "object",
              properties: {
                code: { type: "string", example: "VALIDATION_ERROR" },
                message: { type: "string", example: "Error de validación en los datos enviados" },
                details: {
                  type: "array",
                  items: { $ref: "#/components/schemas/ValidationErrorDetail" },
                },
              },
            },
          },
        },

        // ==========================================
        // AUTH & PORTAL DONANTE SCHEMAS
        // ==========================================
        LookupDonorInput: {
          type: "object",
          description: "Debe enviarse al menos `documento` o `email`.",
          properties: {
            tipo_documento: { $ref: "#/components/schemas/TipoDocumento" },
            documento: { type: "string", example: "1053849201" },
            email: { type: "string", format: "email", example: "donante@correo.com" },
          },
        },
        LookupDonorResult: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            tipo_persona: { $ref: "#/components/schemas/TipoPersona" },
            tipo_documento: { $ref: "#/components/schemas/TipoDocumento" },
            numero_documento: { type: "string", example: "1053849201" },
            nombre_razon_social: { type: "string", example: "María Fernanda Gómez" },
            correo: { type: "string", format: "email", example: "maria@correo.com" },
            celular: { type: "string", nullable: true, example: "3001234567" },
            ciudad: { type: "string", nullable: true, example: "Manizales" },
            hasSecurityAccount: { type: "boolean", example: true },
            isReturningDonor: { type: "boolean", example: true },
            previousDonationsCount: { type: "integer", example: 3 },
            hasActiveSponsorship: { type: "boolean", example: false },
          },
        },
        RegisterDonorInput: {
          type: "object",
          required: ["nombre", "email", "password", "tipo_documento", "numero_documento"],
          properties: {
            nombre: { type: "string", minLength: 2, maxLength: 150, example: "María Fernanda Gómez" },
            email: { type: "string", format: "email", example: "maria@correo.com" },
            password: {
              type: "string",
              format: "password",
              description: "Mínimo 8 caracteres, incluyendo mayúscula, minúscula, número y carácter especial.",
              example: "Donante2026!",
            },
            tipo_documento: { $ref: "#/components/schemas/TipoDocumento" },
            numero_documento: { type: "string", example: "1053849201" },
            tipo_persona: { $ref: "#/components/schemas/TipoPersona" },
            celular: { type: "string", nullable: true, example: "3001234567" },
            ciudad: { type: "string", nullable: true, example: "Manizales" },
          },
        },
        QuickRegisterDonorInput: {
          type: "object",
          required: ["nombre", "email", "password", "numero_documento"],
          description:
            "Registro rápido de cuenta usando los datos ya ingresados en una donación más una contraseña nueva. Si se omite `tipo_documento`, asume `CC`.",
          properties: {
            nombre: { type: "string", minLength: 2, maxLength: 150, example: "María Fernanda Gómez" },
            email: { type: "string", format: "email", example: "maria@correo.com" },
            password: {
              type: "string",
              format: "password",
              description: "Mínimo 8 caracteres, incluyendo mayúscula, minúscula, número y carácter especial.",
              example: "Donante2026!",
            },
            tipo_documento: { $ref: "#/components/schemas/TipoDocumento" },
            numero_documento: { type: "string", example: "1053849201" },
            tipo_persona: { $ref: "#/components/schemas/TipoPersona" },
            celular: { type: "string", nullable: true, example: "3001234567" },
            ciudad: { type: "string", nullable: true, example: "Manizales" },
          },
        },
        LoginInput: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: { type: "string", format: "email", example: "maria@correo.com" },
            password: { type: "string", format: "password", example: "Donante2026!" },
          },
        },
        ChangePasswordInput: {
          type: "object",
          required: ["contrasenaActual", "nuevaContrasena"],
          properties: {
            contrasenaActual: { type: "string", format: "password", example: "Donante2026!" },
            nuevaContrasena: { type: "string", format: "password", example: "NuevaClave2026#" },
          },
        },
        UpdateMySponsorshipInput: {
          type: "object",
          properties: {
            estado: { $ref: "#/components/schemas/EstadoSuscripcion" },
            monto: { type: "number", example: 60000 },
            cuota_mensual: { type: "number", example: 60000 },
            dia_cobro: { type: "integer", minimum: 1, maximum: 31, example: 15 },
            frecuencia: { $ref: "#/components/schemas/FrecuenciaSuscripcion" },
            pago_automatico: { type: "boolean", example: true },
            token_metodo_pago: { type: "string", nullable: true, example: "123456" },
          },
        },
        AuthUserPayload: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            nombre: { type: "string", example: "María Fernanda Gómez" },
            email: { type: "string", format: "email", example: "maria@correo.com" },
            rol: { type: "string", example: "DONANTE" },
            roles: {
              type: "array",
              items: { type: "string" },
              example: ["DONANTE"],
            },
          },
        },
        AuthSuccessPayload: {
          type: "object",
          properties: {
            token: { type: "string", example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." },
            user: { $ref: "#/components/schemas/AuthUserPayload" },
            donor: { $ref: "#/components/schemas/Donor" },
          },
        },
        DonorProfilePayload: {
          type: "object",
          properties: {
            user: { $ref: "#/components/schemas/AuthUserPayload" },
            donor: { $ref: "#/components/schemas/Donor" },
            metrics: {
              type: "object",
              properties: {
                totalDonado: { type: "number", example: 250000 },
                cantidadDonaciones: { type: "integer", example: 4 },
                donacionesAprobadas: { type: "integer", example: 3 },
                esPadrinoActivo: { type: "boolean", example: true },
                ultimaDonacionFecha: { type: "string", format: "date-time", nullable: true },
              },
            },
            donations: {
              type: "array",
              items: { $ref: "#/components/schemas/Donation" },
            },
            sponsorships: {
              type: "array",
              items: { $ref: "#/components/schemas/Sponsorship" },
            },
            certificates: {
              type: "array",
              items: { $ref: "#/components/schemas/Certificate" },
            },
          },
        },

        // ==========================================
        // DONOR SCHEMAS
        // ==========================================
        DonorInput: {
          type: "object",
          required: [
            "tipo_persona",
            "tipo_documento",
            "numero_documento",
            "nombre_razon_social",
            "correo",
            "celular",
            "ciudad",
          ],
          properties: {
            tipo_persona: { $ref: "#/components/schemas/TipoPersona" },
            tipo_documento: { $ref: "#/components/schemas/TipoDocumento" },
            numero_documento: { type: "string", example: "1053849201" },
            nombre_razon_social: { type: "string", example: "María Fernanda Gómez" },
            correo: { type: "string", format: "email", example: "maria@correo.com" },
            celular: { type: "string", example: "3001234567" },
            ciudad: { type: "string", example: "Manizales" },
            usuario_id: { type: "string", format: "uuid", nullable: true },
          },
        },
        UpdateDonorInput: {
          type: "object",
          properties: {
            tipo_persona: { $ref: "#/components/schemas/TipoPersona" },
            tipo_documento: { $ref: "#/components/schemas/TipoDocumento" },
            numero_documento: { type: "string", example: "1053849201" },
            nombre_razon_social: { type: "string", example: "María Fernanda Gómez" },
            correo: { type: "string", format: "email", example: "maria@correo.com" },
            celular: { type: "string", nullable: true, example: "3001234567" },
            ciudad: { type: "string", nullable: true, example: "Manizales" },
          },
        },
        Donor: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            usuario_id: { type: "string", format: "uuid", nullable: true },
            tipo_persona: { $ref: "#/components/schemas/TipoPersona" },
            tipo_documento: { $ref: "#/components/schemas/TipoDocumento" },
            numero_documento: { type: "string", example: "1053849201" },
            nombre_razon_social: { type: "string", example: "María Fernanda Gómez" },
            correo: { type: "string", format: "email", example: "maria@correo.com" },
            celular: { type: "string", nullable: true, example: "3001234567" },
            ciudad: { type: "string", nullable: true, example: "Manizales" },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },

        // ==========================================
        // DONATION SCHEMAS
        // ==========================================
        CreateDonationInput: {
          type: "object",
          required: ["donor", "tipo", "requiere_certificado", "habeas_data"],
          properties: {
            donor: { $ref: "#/components/schemas/DonorInput" },
            tipo: { $ref: "#/components/schemas/TipoDonacion" },
            monto: {
              type: "number",
              nullable: true,
              description: "Obligatorio y mayor a 0 para MONETARIA y RECURRENTE_PADRINO. No debe enviarse en EN_ESPECIE.",
              example: 100000,
            },
            cuota_mensual: {
              type: "number",
              nullable: true,
              description: "Alias opcional de monto para RECURRENTE_PADRINO.",
              example: 50000,
            },
            dia_cobro: {
              type: "integer",
              minimum: 1,
              maximum: 31,
              nullable: true,
              description: "Día del mes de cobro (1-31) para RECURRENTE_PADRINO.",
              example: 5,
            },
            frecuencia: {
              $ref: "#/components/schemas/FrecuenciaSuscripcion",
              nullable: true,
              description: "Frecuencia de recurrencia para RECURRENTE_PADRINO (MENSUAL o ANUAL).",
            },
            token_metodo_pago: {
              type: "string",
              nullable: true,
              description: "Token de medio de pago para suscripciones recurrentes.",
            },
            descripcion_especie: {
              type: "string",
              nullable: true,
              description: "Obligatorio para donaciones EN_ESPECIE (mínimo 5 caracteres).",
              example: "20 kits escolares completos con cuadernos y útiles",
            },
            estado_entrega: { $ref: "#/components/schemas/EstadoEntrega" },
            iniciativa_id: { type: "string", format: "uuid", nullable: true },
            usuario_id: { type: "string", format: "uuid", nullable: true },
            requiere_certificado: { type: "boolean", example: true },
            habeas_data: {
              type: "boolean",
              description: "Autorización expresa de tratamiento de datos personales (Ley 1581 de 2012). Debe ser true.",
              example: true,
            },
            medio_pago: { type: "string", nullable: true, example: "PSE" },
          },
        },
        UpdateDonationInput: {
          type: "object",
          properties: {
            monto: { type: "number", nullable: true, example: 120000 },
            descripcion_especie: { type: "string", nullable: true },
            estado_transaccion: { $ref: "#/components/schemas/EstadoTransaccion" },
            estado_entrega: { $ref: "#/components/schemas/EstadoEntrega" },
            requiere_certificado: { type: "boolean" },
            medio_pago: { type: "string", nullable: true, example: "CARD" },
          },
        },
        CheckoutSessionInput: {
          type: "object",
          required: ["monto"],
          properties: {
            monto: { type: "number", example: 100000 },
            tipo: {
              type: "string",
              enum: ["MONETARIA", "RECURRENTE_PADRINO"],
              default: "MONETARIA",
            },
            frecuencia: {
              $ref: "#/components/schemas/FrecuenciaSuscripcion",
              description: "Aplicable cuando `tipo` es `RECURRENTE_PADRINO`.",
            },
            pago_automatico: {
              type: "boolean",
              default: false,
              description: "Indica si el padrino autoriza cobro automático recurrente.",
            },
            requiere_certificado: { type: "boolean", default: true },
            redirectUrl: {
              type: "string",
              format: "uri",
              example: "http://localhost:5173/donar/gracias",
            },
          },
        },
        WompiCheckoutPayload: {
          type: "object",
          properties: {
            reference: { type: "string", example: "ASISCO-DON-1762450000000-ABCD12" },
            amountInCents: { type: "integer", example: 10000000 },
            currency: { type: "string", example: "COP" },
            signature: {
              type: "string",
              description: "Firma de integridad SHA-256 para el widget/checkout de Wompi.",
              example: "a8f5f167f44f4964e6c998dee827110c...",
            },
            publicKey: { type: "string", example: "pub_test_..." },
            redirectUrl: { type: "string", nullable: true },
          },
        },
        Donation: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            donante_id: { type: "string", format: "uuid" },
            usuario_id: { type: "string", format: "uuid", nullable: true },
            iniciativa_id: { type: "string", format: "uuid", nullable: true },
            suscripcion_id: { type: "string", format: "uuid", nullable: true },
            monto: { type: "number", nullable: true, example: 100000 },
            tipo: { $ref: "#/components/schemas/TipoDonacion" },
            medio_pago: { type: "string", nullable: true, example: "PSE" },
            referencia: { type: "string", example: "ASISCO-DON-1762450000000-ABCD12" },
            id_transaccion_pasarela: { type: "string", nullable: true, example: "12345-1762450000-99999" },
            estado_transaccion: { $ref: "#/components/schemas/EstadoTransaccion" },
            descripcion_especie: { type: "string", nullable: true },
            estado_entrega: { $ref: "#/components/schemas/EstadoEntrega" },
            requiere_certificado: { type: "boolean", example: true },
            fecha_autorizacion_datos: { type: "string", format: "date-time", nullable: true },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },

        // ==========================================
        // SPONSORSHIP SCHEMAS
        // ==========================================
        CreateSponsorshipInput: {
          type: "object",
          required: ["donor", "cuota_mensual", "dia_cobro", "habeas_data"],
          properties: {
            donor: { $ref: "#/components/schemas/DonorInput" },
            cuota_mensual: { type: "number", example: 50000 },
            dia_cobro: { type: "integer", minimum: 1, maximum: 31, example: 5 },
            frecuencia: { $ref: "#/components/schemas/FrecuenciaSuscripcion" },
            pago_automatico: { type: "boolean", default: false, example: false },
            token_metodo_pago: { type: "string", nullable: true, example: "tok_test_12345" },
            habeas_data: { type: "boolean", example: true },
          },
        },
        UpdateSponsorshipInput: {
          type: "object",
          properties: {
            cuota_mensual: { type: "number", example: 75000 },
            dia_cobro: { type: "integer", minimum: 1, maximum: 31, example: 10 },
            estado: { $ref: "#/components/schemas/EstadoSuscripcion" },
            frecuencia: { $ref: "#/components/schemas/FrecuenciaSuscripcion" },
            pago_automatico: { type: "boolean", example: true },
            token_metodo_pago: { type: "string", nullable: true, example: "123456" },
          },
        },
        TokenizeSponsorshipInput: {
          type: "object",
          description:
            "Asocia un `payment_source_id` existente de Wompi o tokeniza una tarjeta (`CARD`) / cuenta `NEQUI` para habilitar cobros automáticos recurrentes.",
          properties: {
            type: { type: "string", enum: ["CARD", "NEQUI"], default: "CARD" },
            token: { type: "string", description: "Token previo generado desde el cliente con Wompi." },
            payment_source_id: {
              oneOf: [{ type: "integer" }, { type: "string" }],
              description: "ID de fuente de pago ya creada en Wompi.",
            },
            customer_email: { type: "string", format: "email", example: "maria@correo.com" },
            phone_number: { type: "string", description: "Número de celular (para `NEQUI`).", example: "3001234567" },
            acceptance_token: { type: "string", description: "Token de aceptación de términos de Wompi." },
            accept_personal_data: { type: "string", description: "Token de autorización de datos personales de Wompi." },
            card: {
              type: "object",
              description: "Datos de tarjeta si se tokeniza directamente desde el backend (solo `type: CARD`).",
              properties: {
                number: { type: "string", example: "4242424242424242" },
                cvc: { type: "string", example: "123" },
                exp_month: { type: "string", example: "12" },
                exp_year: { type: "string", example: "28" },
                card_holder: { type: "string", example: "MARIA FERNANDA GOMEZ" },
              },
            },
          },
        },
        ChargeSponsorshipInput: {
          type: "object",
          properties: {
            force: {
              type: "boolean",
              default: false,
              description: "Si es `true`, omite la validación de ciclo ya cobrado para pruebas o reintentos manuales.",
            },
            installments: { type: "integer", minimum: 1, default: 1, example: 1 },
          },
        },
        ProcessDueSponsorshipsInput: {
          type: "object",
          properties: {
            force: {
              type: "boolean",
              default: false,
              description: "Procesa suscripciones activas incluso si no corresponde el día de cobro.",
            },
            forceAll: { type: "boolean", default: false, description: "Alias de `force`." },
            referenceDate: {
              type: "string",
              format: "date-time",
              description: "Fecha de referencia ISO opcional para evaluar suscripciones vencidas.",
              example: "2026-12-05T08:00:00.000Z",
            },
          },
        },
        Sponsorship: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            donante_id: { type: "string", format: "uuid" },
            usuario_id: { type: "string", format: "uuid", nullable: true },
            cuota_mensual: { type: "number", example: 50000 },
            dia_cobro: { type: "integer", example: 5 },
            frecuencia: { $ref: "#/components/schemas/FrecuenciaSuscripcion" },
            pago_automatico: { type: "boolean", example: false },
            estado: { $ref: "#/components/schemas/EstadoSuscripcion" },
            token_metodo_pago: { type: "string", nullable: true },
            fecha_inicio: { type: "string", format: "date-time" },
            fecha_fin: { type: "string", format: "date-time", nullable: true },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },

        // ==========================================
        // INITIATIVE SCHEMAS
        // ==========================================
        CreateInitiativeInput: {
          type: "object",
          required: ["titulo", "objetivo", "meta_monto", "fecha_inicio"],
          properties: {
            titulo: { type: "string", minLength: 3, example: "Comedor Comunitario San José" },
            objetivo: {
              type: "string",
              minLength: 5,
              example: "Garantizar alimentación diaria nutritiva a 120 niños en condición de vulnerabilidad.",
            },
            meta_monto: { type: "number", example: 15000000 },
            fecha_inicio: { type: "string", format: "date-time", example: "2026-01-15T00:00:00.000Z" },
            fecha_fin: { type: "string", format: "date-time", nullable: true, example: "2026-12-31T23:59:59.000Z" },
            estado: { $ref: "#/components/schemas/EstadoIniciativa" },
          },
        },
        UpdateInitiativeInput: {
          type: "object",
          properties: {
            titulo: { type: "string", minLength: 3 },
            objetivo: { type: "string", minLength: 5 },
            meta_monto: { type: "number", example: 20000000 },
            fecha_inicio: { type: "string", format: "date-time" },
            fecha_fin: { type: "string", format: "date-time", nullable: true },
            estado: { $ref: "#/components/schemas/EstadoIniciativa" },
          },
        },
        InitiativeSummary: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            titulo: { type: "string", example: "Comedor Comunitario San José" },
            objetivo: { type: "string" },
            meta_monto: { type: "number", example: 15000000 },
            monto_recaudado: { type: "number", example: 8500000 },
            porcentaje_recaudado: { type: "number", example: 56.67 },
            fecha_inicio: { type: "string", format: "date-time" },
            fecha_fin: { type: "string", format: "date-time", nullable: true },
            estado: { $ref: "#/components/schemas/EstadoIniciativa" },
            donaciones_count: { type: "integer", example: 42 },
            reportes_count: { type: "integer", example: 3 },
          },
        },
        InitiativeProgressSummary: {
          type: "object",
          description: "Resumen agregado de las iniciativas activas (meta anual y avance global).",
          properties: {
            meta_total: { type: "number", example: 50000000 },
            total_recaudado: { type: "number", example: 28500000 },
            porcentaje_avance: { type: "number", example: 57 },
            porcentaje_clamped: { type: "number", example: 57 },
            iniciativas_activas: { type: "integer", example: 3 },
            iniciativas: {
              type: "array",
              items: { $ref: "#/components/schemas/InitiativeSummary" },
            },
          },
        },

        // ==========================================
        // IMPACT REPORT & EVIDENCE SCHEMAS
        // ==========================================
        CreateImpactReportInput: {
          type: "object",
          required: ["iniciativa_id", "titulo", "resumen"],
          properties: {
            iniciativa_id: { type: "string", format: "uuid" },
            titulo: { type: "string", minLength: 3, example: "Informe Trimestral Q1 - Entrega de Kits" },
            resumen: {
              type: "string",
              minLength: 5,
              example: "Se realizó la entrega de 150 paquetes nutricionales y útiles escolares.",
            },
            fecha_publicacion: { type: "string", format: "date-time" },
          },
        },
        UpdateImpactReportInput: {
          type: "object",
          properties: {
            titulo: { type: "string", minLength: 3 },
            resumen: { type: "string", minLength: 5 },
            fecha_publicacion: { type: "string", format: "date-time" },
          },
        },
        ImpactReport: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            iniciativa_id: { type: "string", format: "uuid" },
            titulo: { type: "string" },
            resumen: { type: "string" },
            fecha_publicacion: { type: "string", format: "date-time" },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        EvidencePhotoInput: {
          type: "object",
          description: "Debe incluir `url_foto` o `file_base64` (imagen en Base64/Data URI para subir a Supabase Storage).",
          properties: {
            url_foto: { type: "string", format: "uri", example: "https://supabase.co/storage/v1/object/public/evidences/foto1.jpg" },
            file_base64: { type: "string", description: "Contenido Base64 o Data URI de la imagen (máx. 10MB)." },
            file_name: { type: "string", nullable: true, example: "jornada-entrega.jpg" },
            content_type: { type: "string", nullable: true, example: "image/jpeg" },
            caption: { type: "string", nullable: true, example: "Entrega de kits escolares en la escuela rural" },
          },
        },
        CreateEvidenceInput: {
          type: "object",
          required: ["descripcion"],
          properties: {
            reporte_impacto_id: {
              type: "string",
              format: "uuid",
              nullable: true,
              description: "UUID opcional del informe de impacto al que pertenece la evidencia.",
            },
            descripcion: { type: "string", minLength: 3, example: "Taller lúdico y entrega de refrigerios a 80 niños." },
            fecha_registro: { type: "string", format: "date-time" },
            photos: {
              type: "array",
              items: { $ref: "#/components/schemas/EvidencePhotoInput" },
            },
            url_foto: { type: "string", format: "uri", description: "Atajo opcional para adjuntar una foto única por URL." },
            file_base64: { type: "string", description: "Atajo opcional para subir una foto única en Base64/Data URI." },
            file_name: { type: "string", nullable: true },
            content_type: { type: "string", nullable: true },
            caption: { type: "string", nullable: true },
          },
        },
        UpdateEvidenceInput: {
          type: "object",
          properties: {
            reporte_impacto_id: { type: "string", format: "uuid", nullable: true },
            descripcion: { type: "string", minLength: 3 },
            fecha_registro: { type: "string", format: "date-time" },
            photos: {
              type: "array",
              items: { $ref: "#/components/schemas/EvidencePhotoInput" },
            },
          },
        },
        Evidence: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            reporte_impacto_id: { type: "string", format: "uuid" },
            descripcion: { type: "string" },
            fecha_registro: { type: "string", format: "date-time" },
            photos: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string", format: "uuid" },
                  evidencia_id: { type: "string", format: "uuid" },
                  url_foto: { type: "string" },
                  caption: { type: "string", nullable: true },
                  createdAt: { type: "string", format: "date-time" },
                },
              },
            },
          },
        },

        // ==========================================
        // CERTIFICATE SCHEMAS
        // ==========================================
        CreateCertificateInput: {
          type: "object",
          required: ["donacion_id", "donante_id", "tipo_certificado"],
          properties: {
            donacion_id: { type: "string", format: "uuid" },
            donante_id: { type: "string", format: "uuid" },
            tipo_certificado: { $ref: "#/components/schemas/TipoCertificado" },
            numero_consecutivo: { type: "string", nullable: true, example: "CERT-2026-0001" },
            url_archivo: { type: "string", nullable: true },
            firmado_por_contador: { type: "boolean", default: false },
            nombre_contador: { type: "string", nullable: true, example: "Carlos Andrés Restrepo" },
            cedula_contador: { type: "string", nullable: true, example: "1053800123" },
            tarjeta_profesional_contador: { type: "string", nullable: true, example: "TP-194820-T" },
            firma_contador_imagen: {
              type: "string",
              nullable: true,
              description: "URL o Data URI (Base64) de la imagen de firma del contador/revisor fiscal.",
            },
            fecha_emision: { type: "string", format: "date-time" },
            fecha_firma: { type: "string", format: "date-time", nullable: true },
          },
        },
        UpdateCertificateInput: {
          type: "object",
          properties: {
            tipo_certificado: { $ref: "#/components/schemas/TipoCertificado" },
            url_archivo: { type: "string", nullable: true },
            firmado_por_contador: { type: "boolean" },
            nombre_contador: { type: "string", nullable: true },
            cedula_contador: { type: "string", nullable: true },
            tarjeta_profesional_contador: { type: "string", nullable: true },
            firma_contador_imagen: { type: "string", nullable: true },
            fecha_firma: { type: "string", format: "date-time", nullable: true },
          },
        },
        SignCertificateInput: {
          type: "object",
          required: ["nombre_contador", "tarjeta_profesional_contador"],
          properties: {
            nombre_contador: { type: "string", minLength: 3, example: "Carlos Andrés Restrepo" },
            cedula_contador: { type: "string", nullable: true, example: "1053800123" },
            tarjeta_profesional_contador: { type: "string", minLength: 2, example: "TP-194820-T" },
            firma_contador_imagen: {
              type: "string",
              nullable: true,
              description: "URL o Data URI de la firma digital del Revisor Fiscal.",
            },
            url_archivo: { type: "string", nullable: true },
            fecha_firma: { type: "string", format: "date-time" },
          },
        },
        SignersConfigInput: {
          type: "object",
          description:
            "Configuración persistente de los firmantes institucionales (Revisor Fiscal y Representante Legal) y sus imágenes de firma digital.",
          properties: {
            nombre_revisor_fiscal: { type: "string", example: "Luz Elena Giraldo Ríos" },
            cargo_revisor_fiscal: { type: "string", example: "Revisor fiscal" },
            cedula_revisor_fiscal: { type: "string", nullable: true, example: "30284910" },
            tarjeta_profesional_revisor_fiscal: { type: "string", example: "T.P. 142.890-T" },
            firma_revisor_fiscal_imagen: { type: "string", nullable: true, description: "URL o Data URI Base64 de la firma." },
            nombre_representante_legal: { type: "string", example: "Patricia Eugenia Gómez Salazar" },
            cargo_representante_legal: { type: "string", example: "Representante legal" },
            cedula_representante_legal: { type: "string", nullable: true, example: "30312456" },
            firma_representante_legal_imagen: { type: "string", nullable: true, description: "URL o Data URI Base64 de la firma." },
          },
        },
        Certificate: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            donacion_id: { type: "string", format: "uuid" },
            donante_id: { type: "string", format: "uuid" },
            tipo_certificado: { $ref: "#/components/schemas/TipoCertificado" },
            numero_consecutivo: { type: "string", example: "CERT-2026-0001" },
            url_archivo: { type: "string", nullable: true },
            firmado_por_contador: { type: "boolean", example: true },
            nombre_contador: { type: "string", nullable: true },
            cedula_contador: { type: "string", nullable: true },
            tarjeta_profesional_contador: { type: "string", nullable: true },
            firma_contador_imagen: { type: "string", nullable: true },
            fecha_emision: { type: "string", format: "date-time" },
            fecha_firma: { type: "string", format: "date-time", nullable: true },
          },
        },

        // ==========================================
        // CONTRIBUTOR MESSAGE SCHEMAS
        // ==========================================
        CreateMessageInput: {
          type: "object",
          required: ["donante_id", "tipo_canal", "asunto", "cuerpo"],
          properties: {
            donante_id: { type: "string", format: "uuid" },
            donacion_id: { type: "string", format: "uuid", nullable: true },
            tipo_canal: { $ref: "#/components/schemas/CanalComunicacion" },
            asunto: { type: "string", minLength: 2, example: "¡Gracias por tu donación a Asisco!" },
            cuerpo: { type: "string", minLength: 2, example: "Hemos recibido exitosamente tu aporte." },
            estado_envio: { $ref: "#/components/schemas/EstadoEnvio" },
            fecha_envio: { type: "string", format: "date-time", nullable: true },
          },
        },
        UpdateMessageStatusInput: {
          type: "object",
          required: ["estado_envio"],
          properties: {
            estado_envio: { $ref: "#/components/schemas/EstadoEnvio" },
            fecha_envio: { type: "string", format: "date-time", nullable: true },
          },
        },
        ContributorMessage: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            donante_id: { type: "string", format: "uuid" },
            donacion_id: { type: "string", format: "uuid", nullable: true },
            tipo_canal: { $ref: "#/components/schemas/CanalComunicacion" },
            asunto: { type: "string" },
            cuerpo: { type: "string" },
            estado_envio: { $ref: "#/components/schemas/EstadoEnvio" },
            fecha_envio: { type: "string", format: "date-time", nullable: true },
            createdAt: { type: "string", format: "date-time" },
          },
        },

        // ==========================================
        // WOMPI WEBHOOK SCHEMAS
        // ==========================================
        WompiWebhookEventInput: {
          type: "object",
          required: ["event", "data", "environment", "signature", "timestamp"],
          properties: {
            event: { type: "string", example: "transaction.updated" },
            environment: { type: "string", enum: ["test", "prod"], example: "test" },
            timestamp: { type: "integer", example: 1762450000 },
            sent_at: { type: "string", format: "date-time" },
            data: {
              type: "object",
              required: ["transaction"],
              properties: {
                transaction: {
                  type: "object",
                  required: ["id", "amount_in_cents", "reference", "currency", "status"],
                  properties: {
                    id: { type: "string", example: "12345-1762450000-99999" },
                    amount_in_cents: { type: "integer", example: 10000000 },
                    reference: { type: "string", example: "ASISCO-DON-1762450000000-ABCD12" },
                    currency: { type: "string", example: "COP" },
                    payment_method_type: { type: "string", example: "PSE" },
                    status: {
                      type: "string",
                      enum: ["APPROVED", "DECLINED", "VOIDED", "ERROR", "PENDING"],
                      example: "APPROVED",
                    },
                    customer_email: { type: "string", format: "email" },
                  },
                },
              },
            },
            signature: {
              type: "object",
              required: ["properties", "checksum"],
              properties: {
                properties: {
                  type: "array",
                  items: { type: "string" },
                  example: ["transaction.id", "transaction.status", "transaction.amount_in_cents"],
                },
                checksum: { type: "string", example: "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08" },
                timestamp: { type: "integer", example: 1762450000 },
              },
            },
          },
        },

        // ==========================================
        // SYSTEM CONFIG SCHEMAS
        // ==========================================
        SystemConfig: {
          type: "object",
          properties: {
            whatsapp_number: { type: "string", example: "573001234567" },
            telefono_contacto: { type: "string", nullable: true, example: "+57 300 123 4567" },
            correo_contacto: { type: "string", format: "email", nullable: true, example: "contacto@asisco.org" },
            direccion_contacto: { type: "string", nullable: true, example: "Manizales, Caldas, Colombia" },
          },
        },
        UpdateSystemConfigInput: {
          type: "object",
          properties: {
            whatsapp_number: { type: "string", description: "Número de WhatsApp institucional (también acepta alias `whatsapp`).", example: "573001234567" },
            telefono_contacto: { type: "string", example: "+57 300 123 4567" },
            correo_contacto: { type: "string", format: "email", example: "contacto@asisco.org" },
            direccion_contacto: { type: "string", example: "Manizales, Caldas, Colombia" },
          },
        },
      },
      responses: {
        BadRequest: {
          description: "Solicitud inválida o error de validación en los parámetros enviados",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ApiErrorResponse" },
            },
          },
        },
        Unauthorized: {
          description: "No autorizado - Token JWT faltante, inválido o firma criptográfica inválida",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ApiErrorResponse" },
            },
          },
        },
        Forbidden: {
          description: "Acceso denegado - El usuario autenticado no tiene el rol requerido (ej. ADMINISTRADOR o REVISOR_FISCAL)",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ApiErrorResponse" },
            },
          },
        },
        NotFound: {
          description: "Recurso solicitado no encontrado",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ApiErrorResponse" },
            },
          },
        },
        Conflict: {
          description: "Conflicto de estado o registro duplicado",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ApiErrorResponse" },
            },
          },
        },
      },
    },
    paths: {
      // ==========================================
      // 1. HEALTH CHECKS
      // ==========================================
      "/api/health": {
        get: {
          tags: ["Health"],
          summary: "Verifica el estado de salud del microservicio",
          responses: {
            "200": {
              description: "Microservicio operativo",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      status: { type: "string", example: "ok" },
                    },
                  },
                },
              },
            },
          },
        },
      },
      "/health": {
        get: {
          tags: ["Health"],
          summary: "Alias raíz de healthcheck para orquestadores y balanceadores",
          responses: {
            "200": {
              description: "Microservicio operativo",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      status: { type: "string", example: "ok" },
                    },
                  },
                },
              },
            },
          },
        },
      },

      // ==========================================
      // 2. AUTH & PORTAL DONANTE (/api/auth)
      // ==========================================
      "/api/auth/lookup-donor": {
        post: {
          tags: ["Auth & Portal Donante"],
          summary: "Busca un donante por documento y/o correo para autocompletar formularios",
          description:
            "Verifica si el donante ya existe en la base de datos de donaciones, si cuenta con usuario en el microservicio de seguridad (`hasSecurityAccount`), cuántas donaciones previas tiene y si posee un Plan Padrino activo.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/LookupDonorInput" },
              },
            },
          },
          responses: {
            "200": {
              description: "Resultado de la búsqueda (retorna `data: null` si el donante no existe)",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: {
                        nullable: true,
                        allOf: [{ $ref: "#/components/schemas/LookupDonorResult" }],
                      },
                    },
                  },
                },
              },
            },
            "400": { $ref: "#/components/responses/BadRequest" },
          },
        },
      },
      "/api/auth/register-donor": {
        post: {
          tags: ["Auth & Portal Donante"],
          summary: "Registra una cuenta de portal para el donante y vincula su historial",
          description:
            "Crea el usuario en el microservicio de seguridad (o autentica si ya existe), realiza upsert del perfil `Donor` en `ms-donations` y vincula automáticamente todas sus donaciones y apadrinamientos históricos por documento/correo.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RegisterDonorInput" },
              },
            },
          },
          responses: {
            "201": {
              description: "Donante registrado y autenticado exitosamente",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: { $ref: "#/components/schemas/AuthSuccessPayload" },
                    },
                  },
                },
              },
            },
            "400": { $ref: "#/components/responses/BadRequest" },
            "409": { $ref: "#/components/responses/Conflict" },
          },
        },
      },
      "/api/auth/registro": {
        post: {
          tags: ["Auth & Portal Donante"],
          summary: "Alias en español para registro de donante (`/api/auth/register-donor`)",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RegisterDonorInput" },
              },
            },
          },
          responses: {
            "201": {
              description: "Donante registrado exitosamente",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: { $ref: "#/components/schemas/AuthSuccessPayload" },
                    },
                  },
                },
              },
            },
            "400": { $ref: "#/components/responses/BadRequest" },
          },
        },
      },
      "/api/auth/quick-register": {
        post: {
          tags: ["Auth & Portal Donante"],
          summary: "Registro rápido de cuenta de donante post-donación",
          description:
            "Crea rápidamente la cuenta del donante usando los datos de su donación y una contraseña nueva, vinculando automáticamente su historial.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/QuickRegisterDonorInput" },
              },
            },
          },
          responses: {
            "201": {
              description: "Cuenta de donante creada y autenticada exitosamente",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: { $ref: "#/components/schemas/AuthSuccessPayload" },
                    },
                  },
                },
              },
            },
            "400": { $ref: "#/components/responses/BadRequest" },
            "409": { $ref: "#/components/responses/Conflict" },
          },
        },
      },
      "/api/auth/ingreso-rapido": {
        post: {
          tags: ["Auth & Portal Donante"],
          summary: "Alias en español para registro rápido (`/api/auth/quick-register`)",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/QuickRegisterDonorInput" },
              },
            },
          },
          responses: {
            "201": {
              description: "Cuenta de donante creada y autenticada exitosamente",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: { $ref: "#/components/schemas/AuthSuccessPayload" },
                    },
                  },
                },
              },
            },
            "400": { $ref: "#/components/responses/BadRequest" },
            "409": { $ref: "#/components/responses/Conflict" },
          },
        },
      },
      "/api/auth/login": {
        post: {
          tags: ["Auth & Portal Donante"],
          summary: "Inicia sesión en el Portal del Donante",
          description:
            "Autentica las credenciales contra el servicio de seguridad y retorna el token JWT junto con el perfil de donante vinculado.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/LoginInput" },
              },
            },
          },
          responses: {
            "200": {
              description: "Inicio de sesión exitoso",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: { $ref: "#/components/schemas/AuthSuccessPayload" },
                    },
                  },
                },
              },
            },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },
      "/api/auth/me": {
        get: {
          tags: ["Auth & Portal Donante"],
          summary: "Obtiene el perfil consolidado del donante autenticado",
          description:
            "Retorna datos del usuario, perfil de donante, métricas consolidadas (`totalDonado`, `cantidadDonaciones`, `esPadrinoActivo`), historial de donaciones, suscripciones Plan Padrino y certificados emitidos.",
          security: [{ bearerAuth: [] }],
          responses: {
            "200": {
              description: "Perfil y dashboard del donante obtenidos exitosamente",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: { $ref: "#/components/schemas/DonorProfilePayload" },
                    },
                  },
                },
              },
            },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },
      "/api/auth/perfil": {
        get: {
          tags: ["Auth & Portal Donante"],
          summary: "Alias en español para obtener el perfil del donante autenticado (`/api/auth/me`)",
          security: [{ bearerAuth: [] }],
          responses: {
            "200": {
              description: "Perfil del donante obtenido exitosamente",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: { $ref: "#/components/schemas/DonorProfilePayload" },
                    },
                  },
                },
              },
            },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },
      "/api/auth/cambiar-contrasena": {
        patch: {
          tags: ["Auth & Portal Donante"],
          summary: "Cambia la contraseña del donante autenticado",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ChangePasswordInput" },
              },
            },
          },
          responses: {
            "200": {
              description: "Contraseña actualizada exitosamente",
            },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },
      "/api/auth/me/sponsorships/{id}": {
        patch: {
          tags: ["Auth & Portal Donante"],
          summary: "Permite al donante autenticado gestionar su propia suscripción del Plan Padrino",
          description:
            "Verifica que la suscripción pertenezca al donante autenticado y permite pausar, reactivar, cancelar o actualizar la cuota mensual y el día de cobro.",
          security: [{ bearerAuth: [] }],
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              description: "UUID de la suscripción (Sponsorship)",
              schema: { type: "string", format: "uuid" },
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateMySponsorshipInput" },
              },
            },
          },
          responses: {
            "200": {
              description: "Suscripción actualizada exitosamente",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: { $ref: "#/components/schemas/Sponsorship" },
                    },
                  },
                },
              },
            },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/auth/me/sponsorships/{id}/tokenize": {
        post: {
          tags: ["Auth & Portal Donante"],
          summary: "Tokeniza o vincula un medio de pago Wompi a la suscripción del donante autenticado",
          description:
            "Permite al padrino autenticado dueño de la suscripción asociar una tarjeta o cuenta Nequi en Wompi para habilitar cobros automáticos.",
          security: [{ bearerAuth: [] }],
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              description: "UUID de la suscripción (Sponsorship)",
              schema: { type: "string", format: "uuid" },
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/TokenizeSponsorshipInput" },
              },
            },
          },
          responses: {
            "200": {
              description: "Medio de pago tokenizado y vinculado exitosamente",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: { $ref: "#/components/schemas/Sponsorship" },
                    },
                  },
                },
              },
            },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },

      // ==========================================
      // 3. DONATIONS (/api/donations)
      // ==========================================
      "/api/donations": {
        get: {
          tags: ["Donations"],
          summary: "Lista todas las donaciones con filtros opcionales y paginación (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "donante_id", in: "query", schema: { type: "string", format: "uuid" }, description: "Filtrar por UUID del donante" },
            { name: "iniciativa_id", in: "query", schema: { type: "string", format: "uuid" }, description: "Filtrar por UUID de la iniciativa" },
            { name: "suscripcion_id", in: "query", schema: { type: "string", format: "uuid" }, description: "Filtrar por UUID de suscripción Plan Padrino" },
            {
              name: "tipo",
              in: "query",
              schema: { type: "string" },
              description: "Filtrar por tipo de donación (`MONETARIA`, `EN_ESPECIE`, `RECURRENTE_PADRINO`; admite lista separada por comas).",
            },
            { name: "estado_transaccion", in: "query", schema: { $ref: "#/components/schemas/EstadoTransaccion" }, description: "Filtrar por estado de la transacción" },
            { name: "estado_entrega", in: "query", schema: { $ref: "#/components/schemas/EstadoEntrega" }, description: "Filtrar por estado logístico de entrega (en especie)" },
            { name: "search", in: "query", schema: { type: "string" }, description: "Búsqueda libre por referencia, donante o descripción" },
            { $ref: "#/components/parameters/PageParam" },
            { $ref: "#/components/parameters/LimitParam" },
            { $ref: "#/components/parameters/PageSizeParam" },
          ],
          responses: {
            "200": {
              description: "Lista de donaciones (con `meta.pagination` si se envían parámetros de paginación)",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: {
                        type: "array",
                        items: { $ref: "#/components/schemas/Donation" },
                      },
                      meta: {
                        type: "object",
                        properties: {
                          timestamp: { type: "string", format: "date-time" },
                          pagination: { $ref: "#/components/schemas/PaginationMeta" },
                        },
                      },
                    },
                  },
                },
              },
            },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
        post: {
          tags: ["Donations"],
          summary: "Registra una nueva donación (Monetaria, En Especie o Plan Padrino)",
          description:
            "Procesa la donación aplicando el Patrón Strategy según `tipo` (`MONETARIA`, `EN_ESPECIE`, `RECURRENTE_PADRINO`). Realiza upsert del donante, valida autorización de Habeas Data y genera el payload firmado de checkout para Wompi cuando corresponde.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateDonationInput" },
              },
            },
          },
          responses: {
            "201": {
              description: "Donación registrada exitosamente",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: {
                        type: "object",
                        properties: {
                          donation: { $ref: "#/components/schemas/Donation" },
                          donor: { $ref: "#/components/schemas/Donor" },
                          checkout: { $ref: "#/components/schemas/WompiCheckoutPayload" },
                          sponsorship: { $ref: "#/components/schemas/Sponsorship" },
                        },
                      },
                    },
                  },
                },
              },
            },
            "400": { $ref: "#/components/responses/BadRequest" },
          },
        },
      },
      "/api/donations/checkout-session": {
        post: {
          tags: ["Donations"],
          summary: "Genera una sesión de checkout firmada para Wompi sin persistir en BD",
          description:
            "Calcula la referencia única, monto en centavos y firma SHA-256 de integridad de Wompi antes de abrir el widget de pago.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CheckoutSessionInput" },
              },
            },
          },
          responses: {
            "200": {
              description: "Payload de checkout firmado generado correctamente",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: { $ref: "#/components/schemas/WompiCheckoutPayload" },
                    },
                  },
                },
              },
            },
            "400": { $ref: "#/components/responses/BadRequest" },
          },
        },
      },
      "/api/donations/wompi/sync": {
        post: {
          tags: ["Donations"],
          summary: "Sincroniza el estado de una donación consultando directamente la API de Wompi",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    transactionId: { type: "string", example: "12345-1762450000-99999" },
                    reference: { type: "string", example: "ASISCO-DON-1762450000000-ABCD12" },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Donación sincronizada con Wompi",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: { $ref: "#/components/schemas/Donation" },
                    },
                  },
                },
              },
            },
            "400": { $ref: "#/components/responses/BadRequest" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/donations/wompi/transaction/{transactionId}": {
        get: {
          tags: ["Donations"],
          summary: "Verifica y obtiene la donación asociada a un ID de transacción de Wompi",
          parameters: [
            {
              name: "transactionId",
              in: "path",
              required: true,
              schema: { type: "string" },
              description: "ID de transacción devuelto por Wompi en la redirección (`?id=...`)",
            },
          ],
          responses: {
            "200": {
              description: "Donación sincronizada y recuperada",
            },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/donations/ref/{reference}": {
        get: {
          tags: ["Donations"],
          summary: "Obtiene el detalle de una donación por su referencia única de Wompi",
          parameters: [
            {
              name: "reference",
              in: "path",
              required: true,
              schema: { type: "string" },
              description: "Referencia única de la donación (ej. ASISCO-DON-...)",
            },
            {
              name: "sync",
              in: "query",
              required: false,
              schema: { type: "boolean" },
              description: "Si es `true`, consulta primero el estado actualizado en Wompi",
            },
            {
              name: "transactionId",
              in: "query",
              required: false,
              schema: { type: "string" },
              description: "ID de transacción en Wompi opcional para sincronización",
            },
          ],
          responses: {
            "200": {
              description: "Detalle de la donación, donante, certificados e indicadores de cuenta",
            },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/donations/reference/{reference}": {
        get: {
          tags: ["Donations"],
          summary: "Alias para consultar donación por referencia única (`/api/donations/ref/{reference}`)",
          parameters: [
            {
              name: "reference",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            "200": {
              description: "Detalle de la donación por referencia",
            },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/donations/ref/{reference}/simulate-wompi": {
        post: {
          tags: ["Donations"],
          summary: "Simula el cambio de estado en Wompi (Sandbox / Pruebas - Solo ADMINISTRADOR)",
          description:
            "Permite cambiar el estado de una donación entre `PENDING`, `APPROVED` y `DECLINED` en entorno de pruebas para verificar la emisión automática de certificados y actualización de metas.",
          security: [{ bearerAuth: [] }],
          parameters: [
            {
              name: "reference",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          requestBody: {
            required: false,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: {
                      type: "string",
                      enum: ["PENDING", "APPROVED", "DECLINED"],
                      default: "APPROVED",
                    },
                    payment_method_type: {
                      type: "string",
                      default: "PSE",
                    },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Transición simulada aplicada exitosamente",
            },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/donations/public-impact": {
        get: {
          tags: ["Donations"],
          summary: "Obtiene cifras públicas agregadas de impacto para el portal web",
          description:
            "Endpoint público que retorna métricas no sensibles (total recaudado, donantes, entregas, iniciativas) para mostrar en la landing page.",
          responses: {
            "200": { description: "Métricas públicas de impacto obtenidas exitosamente" },
          },
        },
      },
      "/api/donations/stats": {
        get: {
          tags: ["Donations"],
          summary: "Obtiene estadísticas financieras y de distribución de donaciones (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "donante_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "iniciativa_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "suscripcion_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "tipo", in: "query", schema: { type: "string" } },
            { name: "estado_transaccion", in: "query", schema: { $ref: "#/components/schemas/EstadoTransaccion" } },
            { name: "estado_entrega", in: "query", schema: { $ref: "#/components/schemas/EstadoEntrega" } },
            { name: "search", in: "query", schema: { type: "string" } },
          ],
          responses: {
            "200": { description: "Estadísticas agregadas de donaciones" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
      },
      "/api/donations/{id}": {
        get: {
          tags: ["Donations"],
          summary: "Obtiene el detalle de una donación por su UUID (Usuario autenticado)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": {
              description: "Detalle de la donación",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: { $ref: "#/components/schemas/Donation" },
                    },
                  },
                },
              },
            },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        put: {
          tags: ["Donations"],
          summary: "Actualiza una donación por su UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateDonationInput" },
              },
            },
          },
          responses: {
            "200": { description: "Donación actualizada exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        patch: {
          tags: ["Donations"],
          summary: "Actualiza parcialmente una donación por su UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateDonationInput" },
              },
            },
          },
          responses: {
            "200": { description: "Donación actualizada exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        delete: {
          tags: ["Donations"],
          summary: "Elimina un registro de donación por su UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Donación eliminada exitosamente" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/donations/{id}/delivery-status": {
        patch: {
          tags: ["Donations"],
          summary: "Actualiza el estado logístico de entrega de una donación en especie (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["estado_entrega"],
                  properties: {
                    estado_entrega: { $ref: "#/components/schemas/EstadoEntrega" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Estado de entrega actualizado exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },

      // ==========================================
      // 4. DONORS (/api/donors)
      // ==========================================
      "/api/donors": {
        get: {
          tags: ["Donors"],
          summary: "Lista todos los donantes con su historial y métricas de aportes (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "search", in: "query", schema: { type: "string" }, description: "Búsqueda por nombre, documento o correo" },
            { name: "tipo_persona", in: "query", schema: { $ref: "#/components/schemas/TipoPersona" } },
            { name: "tipo_documento", in: "query", schema: { $ref: "#/components/schemas/TipoDocumento" } },
            { $ref: "#/components/parameters/PageParam" },
            { $ref: "#/components/parameters/LimitParam" },
            { $ref: "#/components/parameters/PageSizeParam" },
          ],
          responses: {
            "200": {
              description: "Lista de donantes registrada en el sistema",
            },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
        post: {
          tags: ["Donors"],
          summary: "Crea o actualiza (upsert) el perfil de un donante",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/DonorInput" },
              },
            },
          },
          responses: {
            "201": { description: "Donante creado o actualizado exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
          },
        },
      },
      "/api/donors/stats": {
        get: {
          tags: ["Donors"],
          summary: "Obtiene estadísticas demográficas y de apadrinamiento de donantes (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "search", in: "query", schema: { type: "string" } },
            { name: "tipo_persona", in: "query", schema: { $ref: "#/components/schemas/TipoPersona" } },
            { name: "tipo_documento", in: "query", schema: { $ref: "#/components/schemas/TipoDocumento" } },
          ],
          responses: {
            "200": { description: "Estadísticas agregadas de donantes" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
      },
      "/api/donors/{id}": {
        get: {
          tags: ["Donors"],
          summary: "Obtiene un donante por UUID con su trazabilidad histórica completa (Usuario autenticado)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Detalle del donante" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        put: {
          tags: ["Donors"],
          summary: "Actualiza el perfil de un donante por UUID (Usuario autenticado)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateDonorInput" },
              },
            },
          },
          responses: {
            "200": { description: "Donante actualizado exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        patch: {
          tags: ["Donors"],
          summary: "Actualiza parcialmente el perfil de un donante por UUID (Usuario autenticado)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateDonorInput" },
              },
            },
          },
          responses: {
            "200": { description: "Donante actualizado exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        delete: {
          tags: ["Donors"],
          summary: "Elimina el perfil de un donante por UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Donante eliminado exitosamente" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },

      // ==========================================
      // 5. SPONSORSHIPS / PLAN PADRINO (/api/sponsorships)
      // ==========================================
      "/api/sponsorships": {
        get: {
          tags: ["Sponsorships"],
          summary: "Lista las suscripciones del Plan Padrino (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "estado", in: "query", schema: { $ref: "#/components/schemas/EstadoSuscripcion" } },
            { name: "donante_id", in: "query", schema: { type: "string", format: "uuid" } },
            { $ref: "#/components/parameters/PageParam" },
            { $ref: "#/components/parameters/LimitParam" },
            { $ref: "#/components/parameters/PageSizeParam" },
          ],
          responses: {
            "200": { description: "Lista de suscripciones Plan Padrino" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
        post: {
          tags: ["Sponsorships"],
          summary: "Registra una nueva suscripción recurrente del Plan Padrino (Mensual o Anual)",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateSponsorshipInput" },
              },
            },
          },
          responses: {
            "201": { description: "Suscripción creada exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
          },
        },
      },
      "/api/sponsorships/process-due": {
        post: {
          tags: ["Sponsorships"],
          summary: "Procesa en lote las suscripciones del Plan Padrino con cobro vencido hoy (ADMIN o Cron)",
          description:
            "Evalúa todas las suscripciones activas (`MENSUAL` o `ANUAL`) cuyo `dia_cobro` corresponde a la fecha de referencia y ejecuta cobros automáticos o envía recordatorios de pago. Acepta `bearerAuth` (ADMINISTRADOR) o header `x-cron-secret`.",
          security: [{ bearerAuth: [] }, { cronSecret: [] }],
          parameters: [
            { name: "force", in: "query", schema: { type: "boolean" }, description: "Forzar ejecución incluso si no corresponde el día de cobro" },
            { name: "forceAll", in: "query", schema: { type: "boolean" }, description: "Alias de `force`" },
          ],
          requestBody: {
            required: false,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProcessDueSponsorshipsInput" },
              },
            },
          },
          responses: {
            "200": { description: "Resumen del lote de cobros/recordatorios procesados" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
      },
      "/api/sponsorships/stats": {
        get: {
          tags: ["Sponsorships"],
          summary: "Obtiene estadísticas agregadas del Plan Padrino (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "estado", in: "query", schema: { $ref: "#/components/schemas/EstadoSuscripcion" } },
            { name: "donante_id", in: "query", schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Estadísticas de suscripciones activas y recaudación recurrente" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
      },
      "/api/sponsorships/{id}": {
        get: {
          tags: ["Sponsorships"],
          summary: "Obtiene el detalle de una suscripción del Plan Padrino por UUID (Usuario autenticado)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Detalle de la suscripción" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        put: {
          tags: ["Sponsorships"],
          summary: "Actualiza una suscripción del Plan Padrino por UUID (Usuario autenticado)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateSponsorshipInput" },
              },
            },
          },
          responses: {
            "200": { description: "Suscripción actualizada exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        patch: {
          tags: ["Sponsorships"],
          summary: "Actualiza parcialmente una suscripción del Plan Padrino por UUID (Usuario autenticado)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateSponsorshipInput" },
              },
            },
          },
          responses: {
            "200": { description: "Suscripción actualizada exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        delete: {
          tags: ["Sponsorships"],
          summary: "Cancela una suscripción activa del Plan Padrino y registra fecha de fin (Usuario autenticado)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Suscripción cancelada exitosamente" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/sponsorships/{id}/tokenize": {
        post: {
          tags: ["Sponsorships"],
          summary: "Tokeniza o vincula un medio de pago Wompi (Tarjeta o Nequi) a una suscripción",
          description:
            "Requiere usuario autenticado titular de la suscripción o rol `ADMINISTRADOR`.",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/TokenizeSponsorshipInput" },
              },
            },
          },
          responses: {
            "200": { description: "Medio de pago tokenizado y vinculado a la suscripción" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/sponsorships/{id}/charge": {
        post: {
          tags: ["Sponsorships"],
          summary: "Ejecuta un cobro recurrente individual sobre una suscripción tokenizada (ADMIN o Cron)",
          security: [{ bearerAuth: [] }, { cronSecret: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
            { name: "force", in: "query", schema: { type: "boolean" }, description: "Omitir validación de ciclo ya cobrado" },
          ],
          requestBody: {
            required: false,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ChargeSponsorshipInput" },
              },
            },
          },
          responses: {
            "200": { description: "Cobro recurrente ejecutado" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/sponsorships/{id}/status": {
        patch: {
          tags: ["Sponsorships"],
          summary: "Cambia el estado de una suscripción (ACTIVA, PAUSADA, CANCELADA)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["estado"],
                  properties: {
                    estado: { $ref: "#/components/schemas/EstadoSuscripcion" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Estado de suscripción actualizado" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/sponsorships/{id}/cancel": {
        post: {
          tags: ["Sponsorships"],
          summary: "Endpoint alternativo para cancelar una suscripción activa",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Suscripción cancelada exitosamente" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },

      // ==========================================
      // 6. INITIATIVES (/api/initiatives)
      // ==========================================
      "/api/initiatives": {
        get: {
          tags: ["Initiatives"],
          summary: "Lista todas las campañas e iniciativas con porcentaje de avance",
          parameters: [
            { name: "estado", in: "query", schema: { $ref: "#/components/schemas/EstadoIniciativa" } },
            { $ref: "#/components/parameters/PageParam" },
            { $ref: "#/components/parameters/LimitParam" },
            { $ref: "#/components/parameters/PageSizeParam" },
          ],
          responses: {
            "200": {
              description: "Lista de iniciativas",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: {
                        type: "array",
                        items: { $ref: "#/components/schemas/InitiativeSummary" },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        post: {
          tags: ["Initiatives"],
          summary: "Crea una nueva campaña o iniciativa de recaudación (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateInitiativeInput" },
              },
            },
          },
          responses: {
            "201": { description: "Iniciativa creada exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
      },
      "/api/initiatives/summary": {
        get: {
          tags: ["Initiatives"],
          summary: "Obtiene el resumen agregado (meta total, recaudado y avance) de las iniciativas activas",
          responses: {
            "200": {
              description: "Resumen agregado de iniciativas activas",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: { $ref: "#/components/schemas/InitiativeProgressSummary" },
                    },
                  },
                },
              },
            },
          },
        },
      },
      "/api/initiatives/stats": {
        get: {
          tags: ["Initiatives"],
          summary: "Obtiene estadísticas agregadas de todas las iniciativas de recaudación",
          responses: {
            "200": { description: "Estadísticas agregadas de iniciativas" },
          },
        },
      },
      "/api/initiatives/{id}": {
        get: {
          tags: ["Initiatives"],
          summary: "Obtiene el detalle de una iniciativa con sus informes de impacto y evidencias",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Detalle de la iniciativa" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        put: {
          tags: ["Initiatives"],
          summary: "Actualiza una iniciativa por UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateInitiativeInput" },
              },
            },
          },
          responses: {
            "200": { description: "Iniciativa actualizada exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        patch: {
          tags: ["Initiatives"],
          summary: "Actualiza parcialmente una iniciativa por UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateInitiativeInput" },
              },
            },
          },
          responses: {
            "200": { description: "Iniciativa actualizada exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        delete: {
          tags: ["Initiatives"],
          summary: "Elimina una iniciativa por UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Iniciativa eliminada exitosamente" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },

      // ==========================================
      // 7. IMPACT REPORTS (/api/impact-reports)
      // ==========================================
      "/api/impact-reports": {
        get: {
          tags: ["Impact Reports"],
          summary: "Lista los informes de impacto con filtro opcional por iniciativa",
          parameters: [
            { name: "iniciativa_id", in: "query", schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Lista de informes de impacto" },
          },
        },
        post: {
          tags: ["Impact Reports"],
          summary: "Crea un nuevo informe de impacto para una iniciativa (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateImpactReportInput" },
              },
            },
          },
          responses: {
            "201": { description: "Informe de impacto creado exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
      },
      "/api/impact-reports/{id}": {
        get: {
          tags: ["Impact Reports"],
          summary: "Obtiene un informe de impacto por UUID con sus evidencias y fotos",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Detalle del informe de impacto" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        put: {
          tags: ["Impact Reports"],
          summary: "Actualiza un informe de impacto por UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateImpactReportInput" },
              },
            },
          },
          responses: {
            "200": { description: "Informe de impacto actualizado" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        patch: {
          tags: ["Impact Reports"],
          summary: "Actualiza parcialmente un informe de impacto por UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateImpactReportInput" },
              },
            },
          },
          responses: {
            "200": { description: "Informe de impacto actualizado" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        delete: {
          tags: ["Impact Reports"],
          summary: "Elimina un informe de impacto por UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Informe de impacto eliminado" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },

      // ==========================================
      // 8. EVIDENCES & PHOTOS (/api/evidences)
      // ==========================================
      "/api/evidences": {
        get: {
          tags: ["Evidences"],
          summary: "Lista las evidencias cualitativas (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "reporte_impacto_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "search", in: "query", schema: { type: "string" }, description: "Búsqueda en la descripción de la evidencia" },
            { $ref: "#/components/parameters/PageParam" },
            { $ref: "#/components/parameters/LimitParam" },
            { $ref: "#/components/parameters/PageSizeParam" },
          ],
          responses: {
            "200": { description: "Lista de evidencias" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
        post: {
          tags: ["Evidences"],
          summary: "Crea una evidencia con carga opcional de fotografías hasta 10MB (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateEvidenceInput" },
              },
            },
          },
          responses: {
            "201": { description: "Evidencia creada exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
      },
      "/api/evidences/stats": {
        get: {
          tags: ["Evidences"],
          summary: "Obtiene estadísticas agregadas de evidencias y fotografías asociadas (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "reporte_impacto_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "search", in: "query", schema: { type: "string" } },
          ],
          responses: {
            "200": { description: "Estadísticas agregadas de evidencias" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
      },
      "/api/evidences/{id}": {
        get: {
          tags: ["Evidences"],
          summary: "Obtiene el detalle de una evidencia y sus fotografías por UUID",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Detalle de la evidencia" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        put: {
          tags: ["Evidences"],
          summary: "Actualiza una evidencia por UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateEvidenceInput" },
              },
            },
          },
          responses: {
            "200": { description: "Evidencia actualizada" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        patch: {
          tags: ["Evidences"],
          summary: "Actualiza parcialmente una evidencia por UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateEvidenceInput" },
              },
            },
          },
          responses: {
            "200": { description: "Evidencia actualizada" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        delete: {
          tags: ["Evidences"],
          summary: "Elimina una evidencia y sus archivos en Supabase Storage (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Evidencia eliminada" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/evidences/{id}/photos": {
        get: {
          tags: ["Evidences"],
          summary: "Lista todas las fotografías asociadas a una evidencia",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Lista de fotografías de la evidencia" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        post: {
          tags: ["Evidences"],
          summary: "Agrega o sube una fotografía a una evidencia (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/EvidencePhotoInput" },
              },
            },
          },
          responses: {
            "201": { description: "Fotografía vinculada exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/evidences/{id}/photos/upload": {
        post: {
          tags: ["Evidences"],
          summary: "Alias explícito para subir una fotografía a Supabase Storage (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/EvidencePhotoInput" },
              },
            },
          },
          responses: {
            "201": { description: "Fotografía subida y vinculada exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/evidences/photos/{photoId}": {
        delete: {
          tags: ["Evidences"],
          summary: "Elimina una fotografía de evidencia por su UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "photoId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Fotografía eliminada exitosamente" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/evidences/{id}/photos/{photoId}": {
        delete: {
          tags: ["Evidences"],
          summary: "Elimina una fotografía específica perteneciente a una evidencia (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
            { name: "photoId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Fotografía eliminada exitosamente" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },

      // ==========================================
      // 9. CERTIFICATES (/api/certificates)
      // ==========================================
      "/api/certificates/signers-config": {
        get: {
          tags: ["Certificates"],
          summary: "Obtiene la configuración institucional de firmantes (Revisor Fiscal y Representante Legal)",
          responses: {
            "200": {
              description: "Configuración de firmantes obtenida exitosamente",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: { $ref: "#/components/schemas/SignersConfigInput" },
                    },
                  },
                },
              },
            },
          },
        },
        put: {
          tags: ["Certificates"],
          summary: "Guarda o actualiza la configuración de firmantes e imágenes de firma (ADMIN o REVISOR_FISCAL)",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/SignersConfigInput" },
              },
            },
          },
          responses: {
            "200": { description: "Configuración de firmantes guardada exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
        post: {
          tags: ["Certificates"],
          summary: "Endpoint alternativo (POST) para guardar la configuración de firmantes (ADMIN o REVISOR_FISCAL)",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/SignersConfigInput" },
              },
            },
          },
          responses: {
            "200": { description: "Configuración de firmantes guardada exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
      },
      "/api/certificates": {
        get: {
          tags: ["Certificates"],
          summary: "Lista los certificados de donación emitidos (ADMIN o REVISOR_FISCAL)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "donante_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "donacion_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "tipo_certificado", in: "query", schema: { $ref: "#/components/schemas/TipoCertificado" } },
            { name: "firmado_por_contador", in: "query", schema: { type: "boolean" } },
            {
              name: "deduplicar",
              in: "query",
              schema: { type: "boolean" },
              description: "Si es `true`, deduplica certificados priorizando el más reciente/firmado por donación.",
            },
            { $ref: "#/components/parameters/PageParam" },
            { $ref: "#/components/parameters/LimitParam" },
            { $ref: "#/components/parameters/PageSizeParam" },
          ],
          responses: {
            "200": { description: "Lista de certificados" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
        post: {
          tags: ["Certificates"],
          summary: "Emite un nuevo certificado de donación (ADMIN o REVISOR_FISCAL)",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateCertificateInput" },
              },
            },
          },
          responses: {
            "201": { description: "Certificado emitido exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
      },
      "/api/certificates/stats": {
        get: {
          tags: ["Certificates"],
          summary: "Obtiene métricas agregadas de certificados por tipo y estado de firma (ADMIN o REVISOR_FISCAL)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "donante_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "donacion_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "tipo_certificado", in: "query", schema: { $ref: "#/components/schemas/TipoCertificado" } },
            { name: "firmado_por_contador", in: "query", schema: { type: "boolean" } },
            { name: "deduplicar", in: "query", schema: { type: "boolean" } },
          ],
          responses: {
            "200": { description: "Estadísticas agregadas de certificados" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
      },
      "/api/certificates/consecutivo/{numero_consecutivo}": {
        get: {
          tags: ["Certificates"],
          summary: "Consulta un certificado por su número consecutivo único (Usuario autenticado)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "numero_consecutivo", in: "path", required: true, schema: { type: "string" } },
          ],
          responses: {
            "200": { description: "Detalle del certificado" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/certificates/{id}": {
        get: {
          tags: ["Certificates"],
          summary: "Obtiene el detalle de un certificado por UUID (Usuario autenticado)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Detalle del certificado" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        put: {
          tags: ["Certificates"],
          summary: "Actualiza un certificado por UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateCertificateInput" },
              },
            },
          },
          responses: {
            "200": { description: "Certificado actualizado" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        patch: {
          tags: ["Certificates"],
          summary: "Actualiza parcialmente un certificado por UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateCertificateInput" },
              },
            },
          },
          responses: {
            "200": { description: "Certificado actualizado" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        delete: {
          tags: ["Certificates"],
          summary: "Elimina un certificado por UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Certificado eliminado" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/certificates/{id}/sign": {
        patch: {
          tags: ["Certificates"],
          summary: "Firma un certificado tributario con los datos del Revisor Fiscal (Solo REVISOR_FISCAL)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/SignCertificateInput" },
              },
            },
          },
          responses: {
            "200": { description: "Certificado firmado exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        post: {
          tags: ["Certificates"],
          summary: "Endpoint alternativo (POST) para firmar un certificado (Solo REVISOR_FISCAL)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/SignCertificateInput" },
              },
            },
          },
          responses: {
            "200": { description: "Certificado firmado exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },

      // ==========================================
      // 10. CONTRIBUTOR MESSAGES (/api/messages & /api/contributor-messages)
      // ==========================================
      "/api/messages": {
        get: {
          tags: ["Messages"],
          summary: "Lista la bitácora de mensajes y comunicaciones a donantes (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "donante_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "donacion_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "tipo_canal", in: "query", schema: { $ref: "#/components/schemas/CanalComunicacion" } },
            { name: "estado_envio", in: "query", schema: { $ref: "#/components/schemas/EstadoEnvio" } },
            { name: "asunto_contains", in: "query", schema: { type: "string" }, description: "Filtra por texto contenido en el asunto" },
            { name: "search", in: "query", schema: { type: "string" }, description: "Búsqueda libre en asunto, cuerpo o donante" },
            { $ref: "#/components/parameters/PageParam" },
            { $ref: "#/components/parameters/LimitParam" },
            { $ref: "#/components/parameters/PageSizeParam" },
          ],
          responses: {
            "200": { description: "Lista de mensajes" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
        post: {
          tags: ["Messages"],
          summary: "Registra un nuevo mensaje o comunicación enviada a un donante",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateMessageInput" },
              },
            },
          },
          responses: {
            "201": { description: "Mensaje registrado exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
          },
        },
      },
      "/api/messages/stats": {
        get: {
          tags: ["Messages"],
          summary: "Obtiene estadísticas de comunicaciones por canal y estado de envío (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "donante_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "donacion_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "tipo_canal", in: "query", schema: { $ref: "#/components/schemas/CanalComunicacion" } },
            { name: "estado_envio", in: "query", schema: { $ref: "#/components/schemas/EstadoEnvio" } },
            { name: "asunto_contains", in: "query", schema: { type: "string" } },
            { name: "search", in: "query", schema: { type: "string" } },
          ],
          responses: {
            "200": { description: "Estadísticas agregadas de mensajes" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
      },
      "/api/messages/{id}": {
        get: {
          tags: ["Messages"],
          summary: "Obtiene un mensaje por su UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Detalle del mensaje" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        put: {
          tags: ["Messages"],
          summary: "Actualiza un mensaje por UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateMessageInput" },
              },
            },
          },
          responses: {
            "200": { description: "Mensaje actualizado" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        patch: {
          tags: ["Messages"],
          summary: "Actualiza parcialmente un mensaje por UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateMessageInput" },
              },
            },
          },
          responses: {
            "200": { description: "Mensaje actualizado" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
        delete: {
          tags: ["Messages"],
          summary: "Elimina un mensaje por UUID (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Mensaje eliminado" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/messages/{id}/status": {
        patch: {
          tags: ["Messages"],
          summary: "Actualiza el estado de envío (PENDIENTE, ENVIADO, FALLIDO) de un mensaje (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateMessageStatusInput" },
              },
            },
          },
          responses: {
            "200": { description: "Estado de envío actualizado" },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
            "404": { $ref: "#/components/responses/NotFound" },
          },
        },
      },
      "/api/contributor-messages": {
        get: {
          tags: ["Messages"],
          summary: "Alias de `/api/messages` para listar comunicaciones a donantes (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "donante_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "donacion_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "tipo_canal", in: "query", schema: { $ref: "#/components/schemas/CanalComunicacion" } },
            { name: "estado_envio", in: "query", schema: { $ref: "#/components/schemas/EstadoEnvio" } },
            { name: "asunto_contains", in: "query", schema: { type: "string" } },
            { name: "search", in: "query", schema: { type: "string" } },
            { $ref: "#/components/parameters/PageParam" },
            { $ref: "#/components/parameters/LimitParam" },
            { $ref: "#/components/parameters/PageSizeParam" },
          ],
          responses: {
            "200": { description: "Lista de mensajes" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
        post: {
          tags: ["Messages"],
          summary: "Alias de `/api/messages` para registrar comunicación a un donante",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateMessageInput" },
              },
            },
          },
          responses: {
            "201": { description: "Mensaje registrado exitosamente" },
            "400": { $ref: "#/components/responses/BadRequest" },
          },
        },
      },

      // ==========================================
      // 11. WEBHOOKS (/api/webhooks)
      // ==========================================
      "/api/webhooks/wompi": {
        post: {
          tags: ["Webhooks"],
          summary: "Recibe eventos transaccionales de la pasarela de pagos Wompi",
          description:
            "Verifica criptográficamente el `signature.checksum` (SHA-256) con `WOMPI_EVENTS_SECRET` y actualiza de forma atómica e idempotente el estado de la donación, el monto recaudado de la iniciativa y la emisión de certificados.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/WompiWebhookEventInput" },
              },
            },
          },
          responses: {
            "200": {
              description: "Evento de webhook procesado exitosamente (o ignorado por idempotencia)",
            },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
          },
        },
      },

      // ==========================================
      // 12. SYSTEM CONFIG (/api/config)
      // ==========================================
      "/api/config/system": {
        get: {
          tags: ["Config"],
          summary: "Obtiene la configuración general de contacto institucional (WhatsApp, teléfono, correo y dirección)",
          responses: {
            "200": {
              description: "Configuración general obtenida exitosamente",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: { $ref: "#/components/schemas/SystemConfig" },
                    },
                  },
                },
              },
            },
          },
        },
        put: {
          tags: ["Config"],
          summary: "Actualiza el número de WhatsApp y datos de contacto institucional (Solo ADMINISTRADOR)",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateSystemConfigInput" },
              },
            },
          },
          responses: {
            "200": {
              description: "Configuración actualizada exitosamente",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      data: { $ref: "#/components/schemas/SystemConfig" },
                    },
                  },
                },
              },
            },
            "400": { $ref: "#/components/responses/BadRequest" },
            "401": { $ref: "#/components/responses/Unauthorized" },
            "403": { $ref: "#/components/responses/Forbidden" },
          },
        },
      },
    },
  },
  apis: [ruta("../routes/*.{ts,js}"), ruta("../index.{ts,js}")],
};

export const swaggerSpec = swaggerJSDoc(options);

