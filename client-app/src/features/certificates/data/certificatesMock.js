// Firma manuscrita vectorial por defecto para el Revisor Fiscal (se reemplaza al subir foto en Configuración)
export const DEFAULT_REVISOR_SIGNATURE_DATA_URL =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="110" viewBox="0 0 320 110">
      <path d="M22 78 C45 32, 62 28, 72 68 C78 88, 92 42, 114 48 C132 52, 126 78, 148 64 C168 50, 185 30, 204 58 C216 74, 236 44, 265 52 C278 56, 290 48, 302 42" fill="none" stroke="#143b27" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M48 86 Q155 72 288 82" fill="none" stroke="#1b5e3a" stroke-width="1.4" stroke-linecap="round" opacity="0.75"/>
    </svg>`
  );

export const DEFAULT_REP_LEGAL_SIGNATURE_DATA_URL =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="110" viewBox="0 0 320 110">
      <path d="M28 74 C52 26, 78 36, 86 66 C94 86, 112 38, 134 52 C152 64, 166 38, 188 56 C206 70, 224 44, 252 54 C268 60, 282 46, 296 44" fill="none" stroke="#1d3557" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M40 84 Q160 74 282 80" fill="none" stroke="#1d3557" stroke-width="1.3" stroke-linecap="round" opacity="0.7"/>
    </svg>`
  );

export const INITIAL_SIGNERS_CONFIG = {
  revisorFiscal: {
    nombre: 'Juan Guillermo Osorio González',
    cargo: 'Revisor Fiscal',
    cedulaPlaceholder: '75.084.221',
    tarjetaProfesionalPlaceholder: '145892-T',
    firmaImagen: DEFAULT_REVISOR_SIGNATURE_DATA_URL,
  },
  representanteLegal: {
    nombre: 'Consuelo Giraldo Zuluaga',
    cargo: 'Representante Legal',
    cedulaPlaceholder: '30.294.118',
    firmaImagen: DEFAULT_REP_LEGAL_SIGNATURE_DATA_URL,
  },
  entidad: {
    nombreCompleto: 'ASOCIACIÓN DE INTERÉS SOCIAL COMUNITARIO ASISCO',
    nit: '830.500.388-9',
    direccion: 'Calle 58 #23 a 30, Manizales, Caldas',
    telefono: '300 267 50 41',
    correo: 'asisco.triunfos@gmail.com',
    ciudad: 'Manizales, Caldas',
    esalNumero: 'S0015559',
    libroRegistro: 'No. 00007579',
  },
};

/**
 * Caché en memoria de la configuración de firmantes. La fuente de verdad es la tabla
 * CertificateSignersConfig (PostgreSQL); se hidrata con `refreshSignersConfig()`
 * (ver signersConfigService.js) y no se persiste en localStorage.
 */
let signersConfigCache = INITIAL_SIGNERS_CONFIG;

export function setSignersConfigCache(config) {
  if (config && typeof config === 'object') {
    signersConfigCache = config;
  }
}

/**
 * Devuelve la última configuración de firmantes cargada desde el backend
 * (o los valores iniciales si aún no se ha cargado).
 */
export function getStoredSignersConfig() {
  return signersConfigCache;
}
export const BANK_ACCOUNTS = [
  {
    id: 'davivienda-corriente',
    label: 'Cuenta institucional · Davivienda',
    tipoCuenta: 'corriente',
    numeroCuenta: '',
    descripcionCuenta: 'cuenta institucional registrada de la Fundación ASISCO UP (Davivienda)',
    banco: 'Davivienda',
  },
  {
    id: 'bancolombia-ahorros',
    label: 'Cuenta institucional · Bancolombia',
    tipoCuenta: 'de ahorros',
    numeroCuenta: '',
    descripcionCuenta: 'cuenta institucional registrada de la Fundación ASISCO UP (Bancolombia)',
    banco: 'Bancolombia',
  },
  {
    id: 'bogota-corriente',
    label: 'Cuenta institucional · Banco de Bogotá',
    tipoCuenta: 'corriente',
    numeroCuenta: '',
    descripcionCuenta: 'cuenta institucional registrada de la Fundación ASISCO UP (Banco de Bogotá)',
    banco: 'Banco de Bogotá',
  },
];

export const FISCAL_PERIODS = ['2026', '2025', '2024'];

export const INITIAL_CERTIFICATES = [
  {
    id: 'cert-1',
    numero: 'TRIB-2026-014',
    consecutivoAsignar: 'TRIB-2026-014',
    donante: 'Laura Gómez Ríos',
    tipoDocumento: 'CC',
    documentoMasked: 'CC ···· 6441',
    documentoCompleto: '1.053.826.441',
    tipo: 'Dinero',
    valorNumerico: 100000,
    valorOBienes: '$100.000',
    descripcionBienes: '',
    periodo: '2026',
    fechaDonacion: '10 de febrero de 2026',
    cuentaId: 'davivienda-corriente',
    firmado_por_contador: false,
    firmado_revisor_fiscal: false,
    estado: 'en-firma',
    estadoLabel: 'Pendiente firma RF',
    accionPrincipal: 'Revisar y Firmar',
    codigoVerificacion: 'ASC-014-2026-9B2M',
  },
  {
    id: 'cert-2',
    numero: 'TRIB-2026-015',
    consecutivoAsignar: 'TRIB-2026-015',
    donante: 'Comercializadora Andina SAS',
    tipoDocumento: 'NIT',
    documentoMasked: 'NIT ···· 112-4',
    documentoCompleto: '900.418.112-4',
    tipo: 'Especie',
    valorNumerico: 4500000,
    valorOBienes: '15 colchones',
    descripcionBienes: '15 colchones ortopédicos clínicos de alta densidad',
    periodo: '2026',
    fechaDonacion: '28 de enero de 2026',
    cuentaId: 'davivienda-corriente',
    firmado_por_contador: false,
    firmado_revisor_fiscal: false,
    estado: 'en-firma',
    estadoLabel: 'Pendiente firma RF',
    accionPrincipal: 'Revisar y Firmar',
    codigoVerificacion: 'ASC-015-2026-4L8P',
  },
  {
    id: 'cert-3',
    numero: 'TRIB-2026-013',
    consecutivoAsignar: 'TRIB-2026-013',
    donante: 'Jorge Iván Salcedo',
    tipoDocumento: 'CC',
    documentoMasked: 'CC ···· 4221',
    documentoCompleto: '75.084.221',
    tipo: 'Dinero',
    valorNumerico: 1200000,
    valorOBienes: '$1.200.000',
    descripcionBienes: '',
    periodo: '2025',
    fechaDonacion: '14 de marzo de 2025',
    cuentaId: 'davivienda-corriente',
    firmado_por_contador: false,
    firmado_revisor_fiscal: false,
    estado: 'en-firma',
    estadoLabel: 'Pendiente firma RF',
    accionPrincipal: 'Revisar y Firmar',
    codigoVerificacion: 'ASC-013-2026-7F3K',
  },
  {
    id: 'cert-4',
    numero: 'TRIB-2026-012',
    consecutivoAsignar: 'TRIB-2026-012',
    donante: 'Distribuciones La Esperanza SAS',
    tipoDocumento: 'NIT',
    documentoMasked: 'NIT ···· 554-1',
    documentoCompleto: '890.801.554-1',
    tipo: 'Especie',
    valorNumerico: 6000000,
    valorOBienes: '20 colchones',
    descripcionBienes: '20 colchones semi-ortopédicos para dormitorios',
    periodo: '2026',
    fechaDonacion: '18 de enero de 2026',
    cuentaId: 'davivienda-corriente',
    firmado_por_contador: true,
    firmado_revisor_fiscal: true,
    nombre_contador: 'Juan Guillermo Osorio González',
    tarjeta_profesional_contador: '145892-T',
    estado: 'expedido',
    estadoLabel: 'Firmado RF',
    accionPrincipal: 'Ver / PDF',
    codigoVerificacion: 'ASC-012-2026-2C9Q',
  },
  {
    id: 'cert-5',
    numero: 'TRIB-2026-011',
    consecutivoAsignar: 'TRIB-2026-011',
    donante: 'Andrea Pineda Mora',
    tipoDocumento: 'CC',
    documentoMasked: 'CC ···· 3320',
    documentoCompleto: '30.394.3320',
    tipo: 'Dinero',
    valorNumerico: 600000,
    valorOBienes: '$600.000',
    descripcionBienes: '',
    periodo: '2025',
    fechaDonacion: '04 de noviembre de 2025',
    cuentaId: 'davivienda-corriente',
    firmado_por_contador: true,
    firmado_revisor_fiscal: true,
    nombre_contador: 'Juan Guillermo Osorio González',
    tarjeta_profesional_contador: '145892-T',
    estado: 'expedido',
    estadoLabel: 'Firmado RF',
    accionPrincipal: 'Ver / PDF',
    codigoVerificacion: 'ASC-011-2026-5H1R',
  },
];

export const CERTIFICATE_FILTER_TABS = [
  { value: 'todos', label: 'Todos' },
  { value: 'en-firma', label: 'Pendientes de firma RF' },
  { value: 'expedido', label: 'Firmados / Expedidos' },
];
