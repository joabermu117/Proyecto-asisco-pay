/**
 * Filtros de entrada en vivo (Input Guards) para formularios.
 * Evitan que el usuario escriba o pegue caracteres no permitidos (puntos, espacios, símbolos)
 * garantizando que el estado del formulario contenga siempre datos limpios desde el origen.
 */

/**
 * Permite únicamente dígitos numéricos (0-9).
 * Elimina puntos, comas, espacios, guiones y letras.
 * Ideal para: Cédula (CC), Tarjeta de Identidad (TI), Celular y Montos en COP.
 *
 * @param {string} value
 * @returns {string}
 */
export const onlyDigits = (value = '') => String(value).replace(/\D/g, '');

/**
 * Permite dígitos numéricos y opcionalmente un único guion para el dígito de verificación del NIT.
 * Elimina puntos, espacios y cualquier letra.
 * Ejemplo: "900.123.456-1" -> "900123456-1"
 *
 * @param {string} value
 * @returns {string}
 */
export const onlyNit = (value = '') => {
  const cleaned = String(value).replace(/[^\d-]/g, '');
  const parts = cleaned.split('-');
  if (parts.length <= 1) return cleaned;
  // Mantiene solo el primer guion y máximo 1 dígito de verificación después del guion
  return `${parts[0]}-${parts.slice(1).join('').slice(0, 1)}`;
};

/**
 * Permite únicamente caracteres alfanuméricos sin espacios ni signos de puntuación, en mayúsculas.
 * Ideal para: Pasaporte (PP) o Cédula de Extranjería (CE).
 *
 * @param {string} value
 * @returns {string}
 */
export const onlyAlphanumeric = (value = '') =>
  String(value).replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

/**
 * Filtra dinámicamente el número de documento según el tipo de documento seleccionado.
 *
 * @param {string} docType - 'cc' | 'ce' | 'nit' | 'pp'
 * @returns {(value: string) => string}
 */
export const getDocumentFilter = (docType) => {
  switch ((docType || 'cc').toLowerCase()) {
    case 'nit':
      return onlyNit;
    case 'ce':
    case 'pp':
      return onlyAlphanumeric;
    case 'cc':
    default:
      return onlyDigits;
  }
};

/**
 * Permite únicamente letras (incluyendo tildes, diéresis y ñ) y espacios simples.
 * Ideal para: Nombres y apellidos de persona natural y Ciudad.
 *
 * @param {string} value
 * @returns {string}
 */
export const onlyLettersAndSpaces = (value = '') =>
  String(value)
    .replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^\s+/, '');

/**
 * Permite letras, números y signos básicos de razones sociales (.,&-), sin espacios dobles.
 * Ideal para: Razón social de empresas.
 *
 * @param {string} value
 * @returns {string}
 */
export const cleanCompanyName = (value = '') =>
  String(value)
    .replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s.,&-]/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^\s+/, '');

/**
 * Elimina cualquier espacio en blanco y convierte a minúsculas en tiempo real.
 * Ideal para: Correo electrónico.
 *
 * @param {string} value
 * @returns {string}
 */
export const cleanEmail = (value = '') =>
  String(value).replace(/\s/g, '').toLowerCase();
