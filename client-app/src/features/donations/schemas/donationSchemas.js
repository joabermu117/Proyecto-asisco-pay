import { z } from 'zod';

/**
 * Monto mínimo permitido para donaciones monetarias y Plan Padrino (en COP).
 */
export const MIN_DONATION_AMOUNT = 5000;

/**
 * Monto máximo permitido por transacción en pasarela (en COP).
 */
export const MAX_DONATION_AMOUNT = 500000000;

/**
 * Esquema Zod para el Paso 1: Selección de monto y modalidad de donación.
 * Equivalente declarativo a Validators de Angular.
 */
export const amountStepSchema = z.object({
  donationType: z.enum(['once', 'padrino', 'monthly', 'inkind', 'volunteer'], {
    error: 'Selecciona una modalidad de donación válida.',
  }),
  padrinoFrequency: z
    .enum(['monthly', 'annual'], {
      error: 'Selecciona si tu aporte de Padrino será mensual o anual.',
    })
    .optional()
    .default('monthly'),
  amount: z
    .number({
      error: 'Ingresa un monto válido en pesos colombianos.',
    })
    .int('El monto debe ser un número entero sin decimales.')
    .min(
      MIN_DONATION_AMOUNT,
      `El monto mínimo de donación es $${MIN_DONATION_AMOUNT.toLocaleString('es-CO')} COP.`
    )
    .max(
      MAX_DONATION_AMOUNT,
      `El monto máximo permitido por transacción es $${MAX_DONATION_AMOUNT.toLocaleString('es-CO')} COP.`
    ),
  wantsCertificate: z.boolean(),
  autoPay: z.boolean().optional().default(false),
});

/**
 * Reglas específicas por tipo de documento en Colombia,
 * sincronizadas con ms-donations/src/dtos/donation.dto.ts.
 */
const DOCUMENT_VALIDATION_RULES = {
  cc: {
    regex: /^\d{6,10}$/,
    message: 'La cédula de ciudadanía debe tener entre 6 y 10 dígitos numéricos (sin puntos).',
  },
  nit: {
    regex: /^\d{8,10}(-\d)?$/,
    message: 'El NIT debe tener entre 8 y 10 dígitos sin puntos (ej: 900123456 o 900123456-1).',
  },
  ce: {
    regex: /^[A-Za-z0-9]{5,15}$/,
    message: 'La cédula de extranjería debe tener entre 5 y 15 caracteres alfanuméricos sin espacios.',
  },
  pp: {
    regex: /^[A-Za-z0-9]{5,20}$/,
    message: 'El pasaporte debe tener entre 5 y 20 caracteres alfanuméricos sin espacios ni símbolos.',
  },
};

/**
 * Esquema Zod para el Paso 2: Datos del donante (/donar/datos).
 * Valida en vivo cada campo con reglas estrictas y sin permitir datos sucios.
 */
export const donorStepSchema = z
  .object({
    donorType: z.enum(['natural', 'empresa']),
    fullName: z
      .string()
      .trim()
      .min(3, 'Debe contener al menos 3 caracteres.')
      .max(150, 'No puede superar los 150 caracteres.'),
    docType: z.enum(['cc', 'ce', 'nit', 'pp']),
    docNumber: z
      .string()
      .trim()
      .min(1, 'El número de documento es obligatorio.'),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, 'El correo electrónico es obligatorio.')
      .email('Ingresa un correo electrónico válido (ej: nombre@dominio.com).'),
    phone: z
      .string()
      .trim()
      .regex(
        /^3\d{9}$/,
        'Ingresa un número de celular colombiano válido de 10 dígitos (debe iniciar en 3).'
      ),
    city: z
      .string()
      .trim()
      .min(2, 'Ingresa una ciudad válida (mínimo 2 letras).')
      .max(100, 'El nombre de la ciudad es demasiado largo.')
      .regex(
        /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]+$/,
        'La ciudad solo debe contener letras y espacios.'
      ),
    wantsCert: z.boolean(),
    acceptedTerms: z.boolean().refine((val) => val === true, {
      message: 'Debes autorizar el tratamiento de datos personales (Ley 1581 de 2012) para continuar.',
    }),
  })
  .superRefine((data, ctx) => {
    // 1. Validar nombre vs razón social según tipo de persona
    if (data.donorType === 'natural') {
      if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]+$/.test(data.fullName)) {
        ctx.addIssue({
          code: 'custom',
          path: ['fullName'],
          message: 'Los nombres y apellidos solo deben contener letras y espacios.',
        });
      } else if (data.fullName.trim().split(/\s+/).length < 2) {
        ctx.addIssue({
          code: 'custom',
          path: ['fullName'],
          message: 'Por favor ingresa tu nombre y al menos un apellido.',
        });
      }
    } else if (data.donorType === 'empresa') {
      if (!/^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s.,&-]+$/.test(data.fullName)) {
        ctx.addIssue({
          code: 'custom',
          path: ['fullName'],
          message: 'La razón social contiene caracteres no permitidos.',
        });
      }
    }

    // 2. Validar documento según su tipo (CC, NIT, CE, PP)
    const rule = DOCUMENT_VALIDATION_RULES[data.docType] || DOCUMENT_VALIDATION_RULES.cc;
    if (!rule.regex.test(data.docNumber)) {
      ctx.addIssue({
        code: 'custom',
        path: ['docNumber'],
        message: rule.message,
      });
    }
  });

/**
 * Esquema Zod para el modal administrativo de registro manual de donación.
 * Alineado con el contrato real de POST /api/donations (MONETARIA, RECURRENTE_PADRINO, EN_ESPECIE).
 */
export const adminRegisterDonationSchema = z
  .object({
    tipoPersona: z.enum(['NATURAL', 'JURIDICA']),
    tipoDocumento: z.enum(['CC', 'NIT', 'CE', 'PP']),
    nombre: z
      .string()
      .trim()
      .min(3, 'Ingresa el nombre completo o razón social (mínimo 3 caracteres).')
      .max(150, 'Máximo 150 caracteres.')
      .regex(
        /^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s.,&-]+$/,
        'Contiene caracteres no válidos.'
      ),
    correo: z
      .string()
      .trim()
      .toLowerCase()
      .email('Ingresa un correo electrónico válido.'),
    documento: z
      .string()
      .trim()
      .min(4, 'Ingresa un número de documento válido.')
      .max(20, 'Máximo 20 caracteres.')
      .regex(
        /^[A-Za-z0-9-]+$/,
        'Ingresa el documento sin puntos ni espacios.'
      ),
    celular: z
      .string()
      .trim()
      .regex(
        /^\d{7,15}$/,
        'Ingresa un número de contacto válido (7 a 15 dígitos).'
      ),
    ciudad: z
      .string()
      .trim()
      .min(2, 'Ingresa la ciudad del donante.')
      .max(100, 'Máximo 100 caracteres.'),
    tipo: z.enum(['MONETARIA', 'RECURRENTE_PADRINO', 'EN_ESPECIE']),
    monto: z.string().optional(),
    descripcionEspecie: z.string().optional(),
    medioPago: z.string().optional(),
    requiereCertificado: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.tipo === 'EN_ESPECIE') {
      const desc = (data.descripcionEspecie || '').trim();
      if (desc.length < 5) {
        ctx.addIssue({
          code: 'custom',
          path: ['descripcionEspecie'],
          message: 'Describe los bienes donados (mínimo 5 caracteres).',
        });
      }
    } else {
      const numMonto = Number(data.monto || 0);
      if (!Number.isInteger(numMonto) || numMonto < MIN_DONATION_AMOUNT) {
        ctx.addIssue({
          code: 'custom',
          path: ['monto'],
          message: `El monto mínimo es $${MIN_DONATION_AMOUNT.toLocaleString('es-CO')} COP.`,
        });
      }
    }
  });

/**
 * Esquema Zod para el formulario de Donación de Materiales / En Especie (/donar-en-especie).
 * Sincronizado con el contrato de POST /api/donations (tipo: EN_ESPECIE) en ms-donations.
 */
export const inKindDonationSchema = z
  .object({
    category: z.enum(['juguetes', 'ropa', 'terapeutico', 'alimentos', 'otros'], {
      error: 'Selecciona una categoría de materiales.',
    }),
    description: z
      .string()
      .trim()
      .min(10, 'Describe los materiales con más detalle (mínimo 10 caracteres).')
      .max(500, 'La descripción no puede superar los 500 caracteres.'),
    itemCondition: z.enum(['Nuevo', 'Usado - Como nuevo', 'Usado - Buen estado'], {
      error: 'Selecciona el estado del ítem.',
    }),
    estimatedQuantity: z
      .string()
      .trim()
      .min(2, 'Indica la cantidad estimada (ej: 3 unidades, 1 bolsa).')
      .max(80, 'Máximo 80 caracteres.'),
    deliveryMethod: z.enum(['sede', 'recogida']),
    donorType: z.enum(['natural', 'empresa']),
    fullName: z
      .string()
      .trim()
      .min(3, 'Debe contener al menos 3 caracteres.')
      .max(150, 'No puede superar los 150 caracteres.'),
    docType: z.enum(['cc', 'ce', 'nit', 'pp']),
    docNumber: z
      .string()
      .trim()
      .min(1, 'El número de documento es obligatorio.'),
    phone: z
      .string()
      .trim()
      .regex(
        /^3\d{9}$/,
        'Ingresa un número de celular colombiano válido de 10 dígitos (debe iniciar en 3).'
      ),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, 'El correo electrónico es obligatorio.')
      .email('Ingresa un correo electrónico válido (ej: andrea@ejemplo.com).'),
    city: z
      .string()
      .trim()
      .min(2, 'Ingresa una ciudad válida (mínimo 2 letras).')
      .max(100, 'El nombre de la ciudad es demasiado largo.')
      .regex(
        /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]+$/,
        'La ciudad solo debe contener letras y espacios.'
      ),
    wantsCert: z.boolean(),
    acceptedTerms: z.boolean().refine((val) => val === true, {
      message:
        'Debes aceptar la Política de Habeas Data (Ley 1581 de 2012) para registrar la donación.',
    }),
  })
  .superRefine((data, ctx) => {
    if (data.donorType === 'natural') {
      if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]+$/.test(data.fullName)) {
        ctx.addIssue({
          code: 'custom',
          path: ['fullName'],
          message: 'El nombre completo solo debe contener letras y espacios.',
        });
      } else if (data.fullName.trim().split(/\s+/).length < 2) {
        ctx.addIssue({
          code: 'custom',
          path: ['fullName'],
          message: 'Por favor ingresa tu nombre y al menos un apellido.',
        });
      }
    } else if (data.donorType === 'empresa') {
      if (!/^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s.,&-]+$/.test(data.fullName)) {
        ctx.addIssue({
          code: 'custom',
          path: ['fullName'],
          message: 'La razón social contiene caracteres no permitidos.',
        });
      }
    }

    const rule = DOCUMENT_VALIDATION_RULES[data.docType] || DOCUMENT_VALIDATION_RULES.cc;
    if (!rule.regex.test(data.docNumber)) {
      ctx.addIssue({
        code: 'custom',
        path: ['docNumber'],
        message: rule.message,
      });
    }
  });

/**
 * Esquema Zod para el formulario de Ofrecer Servicios Voluntarios (/voluntariado).
 * Sincronizado con POST /api/donors y POST /api/messages en ms-donations.
 */
export const volunteerServiceSchema = z
  .object({
    serviceArea: z.enum(['salud', 'talleristas', 'profesionales', 'mantenimiento'], {
      error: 'Selecciona un área de servicio.',
    }),
    profession: z
      .string()
      .trim()
      .min(3, 'Indica tu profesión, oficio o especialidad (mínimo 3 caracteres).')
      .max(120, 'Máximo 120 caracteres.'),
    serviceDescription: z
      .string()
      .trim()
      .min(10, 'Cuéntanos brevemente cómo deseas apoyar (mínimo 10 caracteres).')
      .max(500, 'La descripción no puede superar los 500 caracteres.'),
    availability: z.string().min(1, 'Selecciona tu disponibilidad de tiempo.'),
    modality: z.enum(['presencial', 'virtual', 'hibrida'], {
      error: 'Selecciona una modalidad de trabajo.',
    }),
    fullName: z
      .string()
      .trim()
      .min(3, 'Debe contener al menos 3 caracteres.')
      .max(150, 'No puede superar los 150 caracteres.')
      .regex(
        /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]+$/,
        'El nombre completo solo debe contener letras y espacios.'
      )
      .refine((val) => val.trim().split(/\s+/).length >= 2, {
        message: 'Por favor ingresa tu nombre y al menos un apellido.',
      }),
    docType: z.enum(['cc', 'ce', 'nit', 'pp']),
    docNumber: z
      .string()
      .trim()
      .min(1, 'El número de documento es obligatorio.'),
    phone: z
      .string()
      .trim()
      .regex(
        /^3\d{9}$/,
        'Ingresa un número de celular colombiano válido de 10 dígitos (debe iniciar en 3).'
      ),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, 'El correo electrónico es obligatorio.')
      .email('Ingresa un correo electrónico válido (ej: andrea@ejemplo.com).'),
    city: z
      .string()
      .trim()
      .min(2, 'Ingresa una ciudad válida (mínimo 2 letras).')
      .max(100, 'El nombre de la ciudad es demasiado largo.')
      .regex(
        /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]+$/,
        'La ciudad solo debe contener letras y espacios.'
      ),
    acceptedTerms: z.boolean().refine((val) => val === true, {
      message:
        'Debes aceptar la Política de Habeas Data (Ley 1581 de 2012) para enviar tu postulación.',
    }),
  })
  .superRefine((data, ctx) => {
    const rule = DOCUMENT_VALIDATION_RULES[data.docType] || DOCUMENT_VALIDATION_RULES.cc;
    if (!rule.regex.test(data.docNumber)) {
      ctx.addIssue({
        code: 'custom',
        path: ['docNumber'],
        message: rule.message,
      });
    }
  });
