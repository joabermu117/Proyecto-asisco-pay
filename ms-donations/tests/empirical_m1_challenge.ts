// tests/empirical_m1_challenge.ts
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('=== EMPIRICAL CHALLENGER: MILESTONE 1 STRESS TEST ===\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function runTest(name: string, fn: () => void | Promise<void>) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`  [PASS] ${name}`);
  } catch (err: any) {
    failedTests++;
    console.error(`  [FAIL] ${name}:`, err.message || err);
  }
}

async function runAsyncTest(name: string, fn: () => Promise<void>) {
  totalTests++;
  try {
    await fn();
    passedTests++;
    console.log(`  [PASS] ${name}`);
  } catch (err: any) {
    failedTests++;
    console.error(`  [FAIL] ${name}:`, err.message || err);
  }
}

// ---------------------------------------------------------
// TEST SUITE 1: Schema File Integrity & Syntax
// ---------------------------------------------------------
console.log('--- Suite 1: Schema File Integrity & Physical Constraints ---');

const schemaPath = path.join(rootDir, 'prisma', 'schema.prisma');
const schemaContent = fs.readFileSync(schemaPath, 'utf-8');

runTest('schema.prisma exists and is non-empty', () => {
  assert.ok(fs.existsSync(schemaPath), 'schema.prisma must exist');
  assert.ok(schemaContent.length > 500, 'schema.prisma must not be empty');
});

runTest('schema.prisma uses postgresql datasource provider', () => {
  assert.match(schemaContent, /provider\s*=\s*"postgresql"/);
});

runTest('schema.prisma uses prisma-client generator with custom output', () => {
  assert.match(schemaContent, /provider\s*=\s*"prisma-client"/);
  assert.match(schemaContent, /output\s*=\s*"\.\.\/src\/generated\/prisma"/);
});

runTest('Financial Decimal(12, 2) precision constraints', () => {
  assert.match(schemaContent, /monto\s+Decimal\?\s+@db\.Decimal\(12,\s*2\)/, 'Donation.monto Decimal(12,2)');
  assert.match(schemaContent, /cuota_mensual\s+Decimal\s+@db\.Decimal\(12,\s*2\)/, 'Sponsorship.cuota_mensual Decimal(12,2)');
  assert.match(schemaContent, /meta_monto\s+Decimal\s+@db\.Decimal\(12,\s*2\)/, 'FundraisingInitiative.meta_monto Decimal(12,2)');
  assert.match(schemaContent, /monto_recaudado\s+Decimal\s+@default\(0\)\s+@db\.Decimal\(12,\s*2\)/, 'FundraisingInitiative.monto_recaudado Decimal(12,2)');
});

runTest('Long text @db.Text constraints', () => {
  assert.match(schemaContent, /descripcion_especie\s+String\?\s+@db\.Text/, 'Donation.descripcion_especie @db.Text');
  assert.match(schemaContent, /objetivo\s+String\s+@db\.Text/, 'FundraisingInitiative.objetivo @db.Text');
  assert.match(schemaContent, /resumen\s+String\s+@db\.Text/, 'ImpactReport.resumen @db.Text');
  assert.match(schemaContent, /descripcion\s+String\s+@db\.Text/, 'Evidence.descripcion @db.Text');
  assert.match(schemaContent, /cuerpo\s+String\s+@db\.Text/, 'ContributorMessage.cuerpo @db.Text');
});

runTest('Unique constraints presence', () => {
  assert.match(schemaContent, /@@unique\(\[tipo_documento,\s*numero_documento\]\)/, 'Donor compound unique constraint');
  assert.match(schemaContent, /referencia\s+String\s+@unique/, 'Donation referencia unique');
  assert.match(schemaContent, /numero_consecutivo\s+String\s+@unique/, 'DonationCertificate numero_consecutivo unique');
});

runTest('Cascade delete relations for impact reports, evidence and photos', () => {
  assert.match(schemaContent, /iniciativa\s+FundraisingInitiative\s+@relation\(fields:\s*\[iniciativa_id\],\s*references:\s*\[id\],\s*onDelete:\s*Cascade\)/, 'ImpactReport cascade');
  assert.match(schemaContent, /reporte\s+ImpactReport\s+@relation\(fields:\s*\[reporte_impacto_id\],\s*references:\s*\[id\],\s*onDelete:\s*Cascade\)/, 'Evidence cascade');
  assert.match(schemaContent, /evidencia\s+Evidence\s+@relation\(fields:\s*\[evidencia_id\],\s*references:\s*\[id\],\s*onDelete:\s*Cascade\)/, 'EvidencePhoto cascade');
});

// ---------------------------------------------------------
// TEST SUITE 2: Generated Client Enums & Types
// ---------------------------------------------------------
console.log('\n--- Suite 2: Generated Client Enums ---');

import * as GeneratedEnums from '../src/generated/prisma/enums.js';

runTest('Enum TipoPersona contains NATURAL and JURIDICA', () => {
  assert.deepStrictEqual(GeneratedEnums.TipoPersona, {
    NATURAL: 'NATURAL',
    JURIDICA: 'JURIDICA'
  });
});

runTest('Enum TipoDocumento contains all 7 document types', () => {
  assert.deepStrictEqual(GeneratedEnums.TipoDocumento, {
    CC: 'CC',
    CE: 'CE',
    NIT: 'NIT',
    PP: 'PP',
    PASAPORTE: 'PASAPORTE',
    TI: 'TI',
    DNI: 'DNI'
  });
});

runTest('Enum TipoDonacion contains MONETARIA, EN_ESPECIE, RECURRENTE_PADRINO', () => {
  assert.deepStrictEqual(GeneratedEnums.TipoDonacion, {
    MONETARIA: 'MONETARIA',
    EN_ESPECIE: 'EN_ESPECIE',
    RECURRENTE_PADRINO: 'RECURRENTE_PADRINO'
  });
});

runTest('Enum EstadoTransaccion contains 5 states', () => {
  assert.deepStrictEqual(GeneratedEnums.EstadoTransaccion, {
    PENDIENTE: 'PENDIENTE',
    APROBADA: 'APROBADA',
    RECHAZADA: 'RECHAZADA',
    ENTREGADA: 'ENTREGADA',
    ANULADA: 'ANULADA'
  });
});

runTest('Enum EstadoEntrega contains 6 physical delivery states', () => {
  assert.deepStrictEqual(GeneratedEnums.EstadoEntrega, {
    PENDIENTE_ENTREGA: 'PENDIENTE_ENTREGA',
    PENDIENTE_RECEPCION: 'PENDIENTE_RECEPCION',
    RECIBIDO: 'RECIBIDO',
    VERIFICADO: 'VERIFICADO',
    ENTREGADO_COMUNIDAD: 'ENTREGADO_COMUNIDAD',
    CANCELADO: 'CANCELADO'
  });
});

runTest('Enum EstadoSuscripcion contains ACTIVA, PAUSADA, CANCELADA', () => {
  assert.deepStrictEqual(GeneratedEnums.EstadoSuscripcion, {
    ACTIVA: 'ACTIVA',
    PAUSADA: 'PAUSADA',
    CANCELADA: 'CANCELADA'
  });
});

runTest('Enum EstadoIniciativa contains BORRADOR, ACTIVA, FINALIZADA, CANCELADA', () => {
  assert.deepStrictEqual(GeneratedEnums.EstadoIniciativa, {
    BORRADOR: 'BORRADOR',
    ACTIVA: 'ACTIVA',
    FINALIZADA: 'FINALIZADA',
    CANCELADA: 'CANCELADA'
  });
});

runTest('Enum TipoCertificado contains COMPROBANTE_PAGO, CERTIFICADO_TRIBUTARIO', () => {
  assert.deepStrictEqual(GeneratedEnums.TipoCertificado, {
    COMPROBANTE_PAGO: 'COMPROBANTE_PAGO',
    CERTIFICADO_TRIBUTARIO: 'CERTIFICADO_TRIBUTARIO'
  });
});

runTest('Enum CanalComunicacion contains EMAIL, SMS, WHATSAPP', () => {
  assert.deepStrictEqual(GeneratedEnums.CanalComunicacion, {
    EMAIL: 'EMAIL',
    SMS: 'SMS',
    WHATSAPP: 'WHATSAPP'
  });
});

runTest('Enum EstadoEnvio contains PENDIENTE, ENVIADO, FALLIDO', () => {
  assert.deepStrictEqual(GeneratedEnums.EstadoEnvio, {
    PENDIENTE: 'PENDIENTE',
    ENVIADO: 'ENVIADO',
    FALLIDO: 'FALLIDO'
  });
});

// ---------------------------------------------------------
// TEST SUITE 3: Generated Runtime Data Model (9 Models & Exact Fields)
// ---------------------------------------------------------
console.log('\n--- Suite 3: Generated Runtime Data Model (9 Models & Fields) ---');

import { PrismaClient } from '../src/generated/prisma/client.js';

// Read internal runtimeDataModel from class.ts to audit fields directly
const classTsPath = path.join(rootDir, 'src', 'generated', 'prisma', 'internal', 'class.ts');
const classTsContent = fs.readFileSync(classTsPath, 'utf-8');
const runtimeDataModelMatch = classTsContent.match(/config\.runtimeDataModel\s*=\s*JSON\.parse\("(.*?)"\)/);
assert.ok(runtimeDataModelMatch && runtimeDataModelMatch[1], 'Must find config.runtimeDataModel in class.ts');

const runtimeDataModel = JSON.parse(JSON.parse(`"${runtimeDataModelMatch[1]}"`));
const models = runtimeDataModel.models;

const expectedModels = [
  'Donor',
  'Donation',
  'Sponsorship',
  'FundraisingInitiative',
  'ImpactReport',
  'Evidence',
  'EvidencePhoto',
  'DonationCertificate',
  'ContributorMessage'
];

runTest('All 9 models exist in runtimeDataModel', () => {
  const modelKeys = Object.keys(models);
  for (const expected of expectedModels) {
    assert.ok(modelKeys.includes(expected), `Model ${expected} must exist in runtimeDataModel`);
  }
  assert.strictEqual(modelKeys.length, 9, 'Exactly 9 models must exist');
});

runTest('Donor model exact fields and types', () => {
  const fields = models['Donor'].fields.map((f: any) => ({ name: f.name, type: f.type, kind: f.kind }));
  const fieldMap = new Map(fields.map((f: any) => [f.name, f]));
  
  assert.deepStrictEqual(fieldMap.get('id'), { name: 'id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('usuario_id'), { name: 'usuario_id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('tipo_persona'), { name: 'tipo_persona', type: 'TipoPersona', kind: 'enum' });
  assert.deepStrictEqual(fieldMap.get('tipo_documento'), { name: 'tipo_documento', type: 'TipoDocumento', kind: 'enum' });
  assert.deepStrictEqual(fieldMap.get('numero_documento'), { name: 'numero_documento', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('nombre_razon_social'), { name: 'nombre_razon_social', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('correo'), { name: 'correo', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('celular'), { name: 'celular', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('ciudad'), { name: 'ciudad', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('createdAt'), { name: 'createdAt', type: 'DateTime', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('updatedAt'), { name: 'updatedAt', type: 'DateTime', kind: 'scalar' });
  // Relaciones
  assert.deepStrictEqual(fieldMap.get('donations'), { name: 'donations', type: 'Donation', kind: 'object' });
  assert.deepStrictEqual(fieldMap.get('sponsorships'), { name: 'sponsorships', type: 'Sponsorship', kind: 'object' });
  assert.deepStrictEqual(fieldMap.get('certificates'), { name: 'certificates', type: 'DonationCertificate', kind: 'object' });
  assert.deepStrictEqual(fieldMap.get('messages'), { name: 'messages', type: 'ContributorMessage', kind: 'object' });
});

runTest('Donation model exact fields and types', () => {
  const fields = models['Donation'].fields.map((f: any) => ({ name: f.name, type: f.type, kind: f.kind }));
  const fieldMap = new Map(fields.map((f: any) => [f.name, f]));

  assert.deepStrictEqual(fieldMap.get('id'), { name: 'id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('donante_id'), { name: 'donante_id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('usuario_id'), { name: 'usuario_id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('iniciativa_id'), { name: 'iniciativa_id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('suscripcion_id'), { name: 'suscripcion_id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('monto'), { name: 'monto', type: 'Decimal', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('tipo'), { name: 'tipo', type: 'TipoDonacion', kind: 'enum' });
  assert.deepStrictEqual(fieldMap.get('medio_pago'), { name: 'medio_pago', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('referencia'), { name: 'referencia', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('id_transaccion_pasarela'), { name: 'id_transaccion_pasarela', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('estado_transaccion'), { name: 'estado_transaccion', type: 'EstadoTransaccion', kind: 'enum' });
  assert.deepStrictEqual(fieldMap.get('descripcion_especie'), { name: 'descripcion_especie', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('estado_entrega'), { name: 'estado_entrega', type: 'EstadoEntrega', kind: 'enum' });
  assert.deepStrictEqual(fieldMap.get('requiere_certificado'), { name: 'requiere_certificado', type: 'Boolean', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('fecha_autorizacion_datos'), { name: 'fecha_autorizacion_datos', type: 'DateTime', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('createdAt'), { name: 'createdAt', type: 'DateTime', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('updatedAt'), { name: 'updatedAt', type: 'DateTime', kind: 'scalar' });
  // Relaciones
  assert.deepStrictEqual(fieldMap.get('donante'), { name: 'donante', type: 'Donor', kind: 'object' });
  assert.deepStrictEqual(fieldMap.get('iniciativa'), { name: 'iniciativa', type: 'FundraisingInitiative', kind: 'object' });
  assert.deepStrictEqual(fieldMap.get('suscripcion'), { name: 'suscripcion', type: 'Sponsorship', kind: 'object' });
  assert.deepStrictEqual(fieldMap.get('certificates'), { name: 'certificates', type: 'DonationCertificate', kind: 'object' });
  assert.deepStrictEqual(fieldMap.get('messages'), { name: 'messages', type: 'ContributorMessage', kind: 'object' });
});

runTest('Sponsorship model exact fields and types', () => {
  const fields = models['Sponsorship'].fields.map((f: any) => ({ name: f.name, type: f.type, kind: f.kind }));
  const fieldMap = new Map(fields.map((f: any) => [f.name, f]));

  assert.deepStrictEqual(fieldMap.get('id'), { name: 'id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('donante_id'), { name: 'donante_id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('usuario_id'), { name: 'usuario_id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('cuota_mensual'), { name: 'cuota_mensual', type: 'Decimal', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('dia_cobro'), { name: 'dia_cobro', type: 'Int', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('estado'), { name: 'estado', type: 'EstadoSuscripcion', kind: 'enum' });
  assert.deepStrictEqual(fieldMap.get('token_metodo_pago'), { name: 'token_metodo_pago', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('fecha_inicio'), { name: 'fecha_inicio', type: 'DateTime', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('fecha_fin'), { name: 'fecha_fin', type: 'DateTime', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('donante'), { name: 'donante', type: 'Donor', kind: 'object' });
  assert.deepStrictEqual(fieldMap.get('donations'), { name: 'donations', type: 'Donation', kind: 'object' });
});

runTest('FundraisingInitiative model exact fields and types', () => {
  const fields = models['FundraisingInitiative'].fields.map((f: any) => ({ name: f.name, type: f.type, kind: f.kind }));
  const fieldMap = new Map(fields.map((f: any) => [f.name, f]));

  assert.deepStrictEqual(fieldMap.get('id'), { name: 'id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('titulo'), { name: 'titulo', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('objetivo'), { name: 'objetivo', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('meta_monto'), { name: 'meta_monto', type: 'Decimal', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('monto_recaudado'), { name: 'monto_recaudado', type: 'Decimal', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('fecha_inicio'), { name: 'fecha_inicio', type: 'DateTime', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('fecha_fin'), { name: 'fecha_fin', type: 'DateTime', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('estado'), { name: 'estado', type: 'EstadoIniciativa', kind: 'enum' });
  assert.deepStrictEqual(fieldMap.get('donations'), { name: 'donations', type: 'Donation', kind: 'object' });
  assert.deepStrictEqual(fieldMap.get('impactReports'), { name: 'impactReports', type: 'ImpactReport', kind: 'object' });
});

runTest('ImpactReport model exact fields and types', () => {
  const fields = models['ImpactReport'].fields.map((f: any) => ({ name: f.name, type: f.type, kind: f.kind }));
  const fieldMap = new Map(fields.map((f: any) => [f.name, f]));

  assert.deepStrictEqual(fieldMap.get('id'), { name: 'id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('iniciativa_id'), { name: 'iniciativa_id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('titulo'), { name: 'titulo', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('resumen'), { name: 'resumen', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('fecha_publicacion'), { name: 'fecha_publicacion', type: 'DateTime', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('iniciativa'), { name: 'iniciativa', type: 'FundraisingInitiative', kind: 'object' });
  assert.deepStrictEqual(fieldMap.get('evidences'), { name: 'evidences', type: 'Evidence', kind: 'object' });
});

runTest('Evidence model exact fields and types', () => {
  const fields = models['Evidence'].fields.map((f: any) => ({ name: f.name, type: f.type, kind: f.kind }));
  const fieldMap = new Map(fields.map((f: any) => [f.name, f]));

  assert.deepStrictEqual(fieldMap.get('id'), { name: 'id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('reporte_impacto_id'), { name: 'reporte_impacto_id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('descripcion'), { name: 'descripcion', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('fecha_registro'), { name: 'fecha_registro', type: 'DateTime', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('reporte'), { name: 'reporte', type: 'ImpactReport', kind: 'object' });
  assert.deepStrictEqual(fieldMap.get('photos'), { name: 'photos', type: 'EvidencePhoto', kind: 'object' });
});

runTest('EvidencePhoto model exact fields and types', () => {
  const fields = models['EvidencePhoto'].fields.map((f: any) => ({ name: f.name, type: f.type, kind: f.kind }));
  const fieldMap = new Map(fields.map((f: any) => [f.name, f]));

  assert.deepStrictEqual(fieldMap.get('id'), { name: 'id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('evidencia_id'), { name: 'evidencia_id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('url_foto'), { name: 'url_foto', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('caption'), { name: 'caption', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('createdAt'), { name: 'createdAt', type: 'DateTime', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('evidencia'), { name: 'evidencia', type: 'Evidence', kind: 'object' });
});

runTest('DonationCertificate model exact fields and types', () => {
  const fields = models['DonationCertificate'].fields.map((f: any) => ({ name: f.name, type: f.type, kind: f.kind }));
  const fieldMap = new Map(fields.map((f: any) => [f.name, f]));

  assert.deepStrictEqual(fieldMap.get('id'), { name: 'id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('donacion_id'), { name: 'donacion_id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('donante_id'), { name: 'donante_id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('tipo_certificado'), { name: 'tipo_certificado', type: 'TipoCertificado', kind: 'enum' });
  assert.deepStrictEqual(fieldMap.get('numero_consecutivo'), { name: 'numero_consecutivo', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('url_archivo'), { name: 'url_archivo', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('firmado_por_contador'), { name: 'firmado_por_contador', type: 'Boolean', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('nombre_contador'), { name: 'nombre_contador', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('tarjeta_profesional_contador'), { name: 'tarjeta_profesional_contador', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('fecha_emision'), { name: 'fecha_emision', type: 'DateTime', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('fecha_firma'), { name: 'fecha_firma', type: 'DateTime', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('donacion'), { name: 'donacion', type: 'Donation', kind: 'object' });
  assert.deepStrictEqual(fieldMap.get('donante'), { name: 'donante', type: 'Donor', kind: 'object' });
});

runTest('ContributorMessage model exact fields and types', () => {
  const fields = models['ContributorMessage'].fields.map((f: any) => ({ name: f.name, type: f.type, kind: f.kind }));
  const fieldMap = new Map(fields.map((f: any) => [f.name, f]));

  assert.deepStrictEqual(fieldMap.get('id'), { name: 'id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('donante_id'), { name: 'donante_id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('donacion_id'), { name: 'donacion_id', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('tipo_canal'), { name: 'tipo_canal', type: 'CanalComunicacion', kind: 'enum' });
  assert.deepStrictEqual(fieldMap.get('asunto'), { name: 'asunto', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('cuerpo'), { name: 'cuerpo', type: 'String', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('estado_envio'), { name: 'estado_envio', type: 'EstadoEnvio', kind: 'enum' });
  assert.deepStrictEqual(fieldMap.get('fecha_envio'), { name: 'fecha_envio', type: 'DateTime', kind: 'scalar' });
  assert.deepStrictEqual(fieldMap.get('donante'), { name: 'donante', type: 'Donor', kind: 'object' });
  assert.deepStrictEqual(fieldMap.get('donacion'), { name: 'donacion', type: 'Donation', kind: 'object' });
});

// ---------------------------------------------------------
// TEST SUITE 4: PrismaClient Instantiation & Delegates
// ---------------------------------------------------------
console.log('\n--- Suite 4: PrismaClient Delegates & Operations ---');

runTest('PrismaClient exposes delegates for all 9 models', () => {
  // Instantiate PrismaClient with dummy adapter to verify delegates without connecting
  const dummyAdapter = {
    provider: 'postgres',
    adapterName: 'dummy',
    queryRaw: async () => ({ rows: [] }),
    executeRaw: async () => 0,
    startTransaction: async () => ({} as any),
    close: async () => {},
  };

  const client = new PrismaClient({ adapter: dummyAdapter as any });

  const requiredDelegates = [
    'donor',
    'donation',
    'sponsorship',
    'fundraisingInitiative',
    'impactReport',
    'evidence',
    'evidencePhoto',
    'donationCertificate',
    'contributorMessage'
  ];

  for (const delegate of requiredDelegates) {
    assert.ok((client as any)[delegate], `client.${delegate} delegate must exist`);
    assert.strictEqual(typeof (client as any)[delegate].findUnique, 'function', `${delegate}.findUnique must be function`);
    assert.strictEqual(typeof (client as any)[delegate].findFirst, 'function', `${delegate}.findFirst must be function`);
    assert.strictEqual(typeof (client as any)[delegate].findMany, 'function', `${delegate}.findMany must be function`);
    assert.strictEqual(typeof (client as any)[delegate].create, 'function', `${delegate}.create must be function`);
    assert.strictEqual(typeof (client as any)[delegate].update, 'function', `${delegate}.update must be function`);
    assert.strictEqual(typeof (client as any)[delegate].delete, 'function', `${delegate}.delete must be function`);
    assert.strictEqual(typeof (client as any)[delegate].upsert, 'function', `${delegate}.upsert must be function`);
  }
});

// ---------------------------------------------------------
// TEST SUITE 5: Singleton Module (src/config/prisma.ts)
// ---------------------------------------------------------
console.log('\n--- Suite 5: Database Singleton Module (src/config/prisma.ts) ---');

runTest('src/config/prisma.ts throws descriptive error if DATABASE_URL is missing', () => {
  const prismaConfigPath = path.join(rootDir, 'src', 'config', 'prisma.ts');
  const content = fs.readFileSync(prismaConfigPath, 'utf-8');
  assert.match(content, /DATABASE_URL environment variable is missing/, 'Must check DATABASE_URL presence');
  assert.match(content, /globalThis\.__prismaInstance/, 'Must handle development reload caching');
  assert.match(content, /globalThis\.__pgPoolInstance/, 'Must handle pool reload caching');
  assert.match(content, /export async function disconnectPrisma/, 'Must export disconnectPrisma');
  assert.match(content, /export \{ prisma, pool \}/, 'Must export prisma and pool');
  assert.match(content, /export default prisma/, 'Must default export prisma');
});

runTest('Pool configuration parameters in src/config/prisma.ts', () => {
  const prismaConfigPath = path.join(rootDir, 'src', 'config', 'prisma.ts');
  const content = fs.readFileSync(prismaConfigPath, 'utf-8');
  assert.match(content, /max:\s*10/, 'Pool max connections set to 10');
  assert.match(content, /idleTimeoutMillis:\s*30000/, 'idleTimeoutMillis set to 30000');
  assert.match(content, /connectionTimeoutMillis:\s*10000/, 'connectionTimeoutMillis set to 10000');
  assert.match(content, /pool\.on\('error'/, 'Idle error handler registered on pool');
});

// ---------------------------------------------------------
// SUMMARY REPORT
// ---------------------------------------------------------
console.log('\n======================================================');
console.log(`TOTAL TESTS: ${totalTests}`);
console.log(`PASSED: ${passedTests}`);
console.log(`FAILED: ${failedTests}`);
console.log('======================================================\n');

if (failedTests > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
