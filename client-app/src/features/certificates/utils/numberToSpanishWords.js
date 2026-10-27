/**
 * Utilidades para formatear moneda colombiana (COP) y convertir montos numéricos a letras
 * según el estándar contable colombiano ("... PESOS M/L").
 */

const UNIDADES = [
  '',
  'UN',
  'DOS',
  'TRES',
  'CUATRO',
  'CINCO',
  'SEIS',
  'SIETE',
  'OCHO',
  'NUEVE',
];

const DECENAS_ESPECIALES = [
  'DIEZ',
  'ONCE',
  'DOCE',
  'TRECE',
  'CATORCE',
  'QUINCE',
  'DIECISÉIS',
  'DIECISIETE',
  'DIECIOCHO',
  'DIECINUEVE',
];

const VEINTIS = [
  'VEINTE',
  'VEINTIÚN',
  'VEINTIDÓS',
  'VEINTITRÉS',
  'VEINTICUATRO',
  'VEINTICINCO',
  'VEINTISÉIS',
  'VEINTISIETE',
  'VEINTIOCHO',
  'VEINTINUEVE',
];

const DECENAS = [
  '',
  'DIEZ',
  'VEINTE',
  'TREINTA',
  'CUARENTA',
  'CINCUENTA',
  'SESENTA',
  'SETENTA',
  'OCHENTA',
  'NOVENTA',
];

const CENTENAS = [
  '',
  'CIENTO',
  'DOSCIENTOS',
  'TRESCIENTOS',
  'CUATROCIENTOS',
  'QUINIENTOS',
  'SEISCIENTOS',
  'SETECIENTOS',
  'OCHOCIENTOS',
  'NOVECIENTOS',
];

function convertThreeDigits(num) {
  if (num === 0) return '';
  if (num === 100) return 'CIEN';

  const c = Math.floor(num / 100);
  const remainder = num % 100;
  const d = Math.floor(remainder / 10);
  const u = remainder % 10;

  let result = CENTENAS[c];

  if (remainder > 0) {
    if (result) result += ' ';
    if (remainder < 10) {
      result += UNIDADES[remainder];
    } else if (remainder < 20) {
      result += DECENAS_ESPECIALES[remainder - 10];
    } else if (remainder < 30) {
      result += VEINTIS[remainder - 20];
    } else {
      result += DECENAS[d];
      if (u > 0) {
        result += ` Y ${UNIDADES[u]}`;
      }
    }
  }

  return result;
}

export function numberToSpanishWords(rawAmount) {
  const cleanNumber =
    typeof rawAmount === 'number'
      ? Math.floor(rawAmount)
      : parseInt(String(rawAmount).replace(/[^\d]/g, ''), 10);

  if (!cleanNumber || Number.isNaN(cleanNumber) || cleanNumber <= 0) {
    return 'CERO PESOS M/L';
  }

  if (cleanNumber >= 1000000000) {
    return 'MONTO SUPERIOR AL LÍMITE ESTÁNDAR M/L';
  }

  const millions = Math.floor(cleanNumber / 1000000);
  const thousands = Math.floor((cleanNumber % 1000000) / 1000);
  const hundreds = cleanNumber % 1000;

  const parts = [];

  if (millions === 1) {
    parts.push('UN MILLÓN');
  } else if (millions > 1) {
    parts.push(`${convertThreeDigits(millions)} MILLONES`);
  }

  if (thousands === 1) {
    parts.push('MIL');
  } else if (thousands > 1) {
    parts.push(`${convertThreeDigits(thousands)} MIL`);
  }

  if (hundreds > 0) {
    parts.push(convertThreeDigits(hundreds));
  }

  const exactMillions = thousands === 0 && hundreds === 0 && millions > 0;
  const suffix = exactMillions ? 'DE PESOS M/L' : 'PESOS M/L';

  return `${parts.join(' ')} ${suffix}`;
}

export function formatCopCurrency(rawAmount) {
  const cleanNumber =
    typeof rawAmount === 'number'
      ? Math.floor(rawAmount)
      : parseInt(String(rawAmount).replace(/[^\d]/g, ''), 10);

  if (!cleanNumber || Number.isNaN(cleanNumber)) return '$0';
  return `$${cleanNumber.toLocaleString('es-CO')}`;
}

export function parseCopInput(value) {
  const digits = String(value).replace(/[^\d]/g, '');
  return digits ? parseInt(digits, 10) : 0;
}
