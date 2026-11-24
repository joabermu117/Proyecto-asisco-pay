/**
 * Tipos de donación disponibles en el formulario (Home y /donar).
 */
export const DONATION_TYPES = [
  { id: 'once',      label: 'Una vez' },
  { id: 'padrino',   label: 'Padrino' },
  { id: 'inkind',    label: 'En especie' },
  { id: 'volunteer', label: 'Voluntariado' },
];

/**
 * Frecuencias disponibles para el Plan Padrino.
 */
export const PADRINO_FREQUENCIES = [
  {
    id: 'monthly',
    label: 'Mensual',
    backendValue: 'MENSUAL',
    suffix: '/ mes',
    badgeLabel: 'Padrino mensual',
  },
  {
    id: 'annual',
    label: 'Anual',
    backendValue: 'ANUAL',
    suffix: '/ año',
    badgeLabel: 'Padrino anual',
  },
];

/**
 * Descripción breve del Plan Padrino mostrada dentro del formulario de donación.
 */
export const PADRINO_DESCRIPTION =
  'Como Padrino sostienes de manera continua la educación no formal, estimulación temprana y programas culturales de los participantes de ASISCO. Elige la periodicidad de tu aporte:';

/**
 * Montos predefinidos de donación (en COP).
 */
export const DONATION_AMOUNTS = [50000, 100000, 200000];

/**
 * Monto seleccionado por defecto.
 */
export const DEFAULT_AMOUNT = 100000;

/**
 * Beneficios que recibe el donante.
 */
export const DONATION_BENEFITS = [
  'Certificado de donación firmado por el revisor fiscal',
  'Comprobante de pago al instante',
  'Informe de cómo se usaron los recursos',
  'Invitación a los eventos de la fundación',
];

/**
 * Información legal de la organización.
 */
export const ORGANIZATION_INFO = {
  name: 'Entidad sin ánimo de lucro',
  nit: '830.500.388-9',
  address: 'Calle 58 #23 a 30, Manizales, Caldas',
  phone: '300 267 50 41 · 891 69 88',
  email: 'asisco.triunfos@gmail.com',
  website: 'www.asiscoup.org',
  fullName: 'Asociación de Interés Social Comunitario ASISCO',
};

/**
 * Tipos de documento de identidad disponibles en el formulario de datos.
 */
export const DOCUMENT_TYPES = [
  { id: 'cc',  label: 'Cédula de ciudadanía' },
  { id: 'ce',  label: 'Cédula de extranjería' },
  { id: 'nit', label: 'NIT' },
  { id: 'pp',  label: 'Pasaporte' },
];

/**
 * Pasos para recibir el certificado de donación.
 */
export const CERTIFICATE_STEPS = [
  {
    id: 'request',
    title: 'Lo pides al donar',
    description: 'Marca la casilla y deja tu documento: cédula o NIT, tal como deba salir en el certificado.',
    icon: 'document',
  },
  {
    id: 'sign',
    title: 'El revisor fiscal lo firma',
    description: 'Revisa que la donación esté consignada o recibida y lo firma junto con la representante legal.',
    icon: 'pen',
  },
  {
    id: 'email',
    title: 'Te llega a tu correo',
    description: 'Recibes el PDF numerado. También puedes descargarlo en "Mis certificados".',
    icon: 'mail',
  },
];

/**
 * Categorías en las que se invierte la donación.
 */
export const INVESTMENT_CATEGORIES = [
  {
    id: 'education',
    title: 'Educación no formal',
    description: 'Lectura, escritura, matemáticas funcionales y habilidades para la vida diaria.',
    color: 'verde',
    icon: 'book',
  },
  {
    id: 'stimulation',
    title: 'Estimulación temprana',
    description: 'Acompañamiento a personas con síndrome de Down y orientación a sus familias.',
    color: 'naranja',
    icon: 'star',
  },
  {
    id: 'sport',
    title: 'Deporte y recreación',
    description: 'Actividad física adaptada, juego y salidas recreativas.',
    color: 'verde',
    icon: 'activity',
  },
  {
    id: 'culture',
    title: 'Arte y cultura',
    description: 'Danza, música y artes plásticas para expresarse y participar.',
    color: 'naranja',
    icon: 'palette',
  },
];

/**
 * Logros de impacto institucional para la sección "Tu aporte logró…".
 */
export const IMPACT_STORIES = [
  {
    id: 'materials',
    text: 'Cada aporte sostiene materiales pedagógicos y sesiones de estimulación temprana para las familias de Manizales.',
    tag: 'Estimulación y educación',
    color: 'verde',
    icon: 'book',
  },
  {
    id: 'padrinos',
    text: 'Nuestros padrinos dan continuidad a los procesos de autonomía, formación y acompañamiento integral durante todo el año.',
    tag: 'Plan Padrino ASISCO UP',
    color: 'naranja',
    icon: 'star',
    featured: true,
  },
  {
    id: 'culture',
    text: 'En los talleres de danza, arte y acompañamiento juvenil, los participantes fortalecen su expresión, confianza e inclusión comunitaria.',
    tag: 'Talleres ASISCO UP · Manizales',
    color: 'verde',
    icon: 'gift',
  },
];

/**
 * Beneficios del Plan Padrino (donación recurrente mensual o anual).
 */
export const PLAN_PADRINO_BENEFITS = [
  'Elige tu modalidad de apadrinamiento: aporte mensual o aporte anual',
  'Informe trimestral de los programas',
  'Certificado anual de donación con la suma de tus aportes',
  'Invitación a los eventos de la fundación',
  'Puedes pausar o cancelar cuando quieras',
];
