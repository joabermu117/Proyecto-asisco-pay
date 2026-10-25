/**
 * Tipos de donación disponibles en el formulario.
 */
export const DONATION_TYPES = [
  { id: 'once', label: 'Una vez' },
  { id: 'monthly', label: 'Padrino mensual' },
  { id: 'inkind', label: 'En especie' },
];

/**
 * Montos predefinidos de donación (en COP).
 */
export const DONATION_AMOUNTS = [50000, 70000, 100000];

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
};
