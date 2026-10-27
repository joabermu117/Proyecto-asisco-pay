// tests/empirical_m2_challenge.ts
import assert from 'node:assert';
import {
  validateDonorDTO,
  assertValidDonorDTO,
  validateCreateDonationDTO,
  assertValidCreateDonationDTO,
  validateCreateSponsorshipDTO,
  assertValidCreateSponsorshipDTO,
  validateWompiWebhookEvent,
  assertValidWompiWebhookEvent,
  ValidationError,
  createErrorResponse,
  createSuccessResponse,
} from '../src/dtos/index.js';
import { AppError } from '../src/utils/errors.js';

console.log('================================================================');
console.log('  EMPIRICAL CHALLENGER: MILESTONE 2 DTO VALIDATION STRESS TEST  ');
console.log('================================================================\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const failures: { name: string; error: string }[] = [];

function runTest(name: string, fn: () => void) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`  [PASS] ${name}`);
  } catch (err: any) {
    failedTests++;
    const errMsg = err?.message || String(err);
    failures.push({ name, error: errMsg });
    console.error(`  [FAIL] ${name}: ${errMsg}`);
  }
}

// Helper: standard valid donor template
function makeValidDonor(overrides: Record<string, unknown> = {}) {
  return {
    tipo_persona: 'NATURAL',
    tipo_documento: 'CC',
    numero_documento: '1020304050',
    nombre_razon_social: 'Carlos Alberto Perez',
    correo: 'carlos.perez@example.com',
    celular: '3001234567',
    ciudad: 'Bogota',
    ...overrides,
  };
}

// Helper: standard valid monetary donation template
function makeValidMonetaryDonation(overrides: Record<string, unknown> = {}) {
  return {
    donor: makeValidDonor(),
    tipo: 'MONETARIA',
    monto: 50000,
    requiere_certificado: true,
    habeas_data: true,
    ...overrides,
  };
}

// -----------------------------------------------------------------------------
// SUITE 1: DONOR DTO VALIDATION (validateDonorDTO & assertValidDonorDTO)
// -----------------------------------------------------------------------------
console.log('--- SUITE 1: Donor DTO Validation Stress Tests ---');

runTest('Donor: Valid NATURAL person passes with normalized fields', () => {
  const input = makeValidDonor({ correo: '  User.Test@Domain.COM  ', ciudad: '  Medellin  ' });
  const res = validateDonorDTO(input);
  assert.strictEqual(res.isValid, true);
  assert.ok(res.value);
  assert.strictEqual(res.value.correo, 'user.test@domain.com');
  assert.strictEqual(res.value.ciudad, 'Medellin');
  assert.strictEqual(res.value.usuario_id, null);
});

runTest('Donor: Valid JURIDICA entity with NIT and international phone passes', () => {
  const input = makeValidDonor({
    tipo_persona: 'JURIDICA',
    tipo_documento: 'NIT',
    numero_documento: '900123456-1',
    nombre_razon_social: 'Fundacion Esperanza SAS',
    celular: '+573109876543',
    correo: 'contacto@fundacionesperanza.org',
  });
  const res = validateDonorDTO(input);
  assert.strictEqual(res.isValid, true);
  assert.strictEqual(res.value?.tipo_persona, 'JURIDICA');
  assert.strictEqual(res.value?.tipo_documento, 'NIT');
});

runTest('Donor: Foreign documents (PASAPORTE, PP, CE, DNI, TI) are supported', () => {
  const docTypes = ['PASAPORTE', 'PP', 'CE', 'DNI', 'TI'] as const;
  for (const doc of docTypes) {
    const res = validateDonorDTO(makeValidDonor({ tipo_documento: doc, numero_documento: 'AB123456' }));
    assert.strictEqual(res.isValid, true, `Document type ${doc} should be valid`);
    assert.strictEqual(res.value?.tipo_documento, doc);
  }
});

runTest('Donor: Rejects non-object inputs (null, undefined, primitives)', () => {
  for (const bad of [null, undefined, '', 123, true, false]) {
    const res = validateDonorDTO(bad);
    assert.strictEqual(res.isValid, false);
    assert.ok(res.details && res.details.length > 0);
    assert.strictEqual(res.details[0]?.field, 'donor');
  }
});

runTest('Donor: Rejects invalid or missing tipo_persona', () => {
  for (const bad of ['OTHER', 'natural', 'EMPRESA', '', 123, null, undefined]) {
    const res = validateDonorDTO(makeValidDonor({ tipo_persona: bad }));
    assert.strictEqual(res.isValid, false);
    assert.ok(res.details?.some((d) => d.field === 'donor.tipo_persona'));
  }
});

runTest('Donor: Rejects invalid or unsupported tipo_documento', () => {
  for (const bad of ['RUT', 'cc', 'XYZ', '', 123, null, undefined]) {
    const res = validateDonorDTO(makeValidDonor({ tipo_documento: bad }));
    assert.strictEqual(res.isValid, false);
    assert.ok(res.details?.some((d) => d.field === 'donor.tipo_documento'));
  }
});

runTest('Donor: numero_documento boundary tests (4 to 20 alphanumeric)', () => {
  // Too short (3 chars)
  const shortRes = validateDonorDTO(makeValidDonor({ numero_documento: '123' }));
  assert.strictEqual(shortRes.isValid, false);
  assert.ok(shortRes.details?.some((d) => d.field === 'donor.numero_documento'));

  // Min valid (4 chars)
  const minRes = validateDonorDTO(makeValidDonor({ numero_documento: 'A123' }));
  assert.strictEqual(minRes.isValid, true);

  // Max valid (20 chars)
  const maxRes = validateDonorDTO(makeValidDonor({ numero_documento: '12345678901234567890' }));
  assert.strictEqual(maxRes.isValid, true);

  // Too long (21 chars)
  const longRes = validateDonorDTO(makeValidDonor({ numero_documento: '123456789012345678901' }));
  assert.strictEqual(longRes.isValid, false);
  assert.ok(longRes.details?.some((d) => d.field === 'donor.numero_documento'));

  // Disallowed special characters
  const specRes = validateDonorDTO(makeValidDonor({ numero_documento: '1234#56*&' }));
  assert.strictEqual(specRes.isValid, false);
  assert.ok(specRes.details?.some((d) => d.field === 'donor.numero_documento'));

  // Whitespace only
  const blankRes = validateDonorDTO(makeValidDonor({ numero_documento: '     ' }));
  assert.strictEqual(blankRes.isValid, false);
});

runTest('Donor: nombre_razon_social boundary tests (2 to 150 characters)', () => {
  // Too short (1 char)
  const shortRes = validateDonorDTO(makeValidDonor({ nombre_razon_social: 'A' }));
  assert.strictEqual(shortRes.isValid, false);
  assert.ok(shortRes.details?.some((d) => d.field === 'donor.nombre_razon_social'));

  // Min valid (2 chars)
  const minRes = validateDonorDTO(makeValidDonor({ nombre_razon_social: 'Al' }));
  assert.strictEqual(minRes.isValid, true);

  // Max valid (150 chars)
  const max150 = 'A'.repeat(150);
  const maxRes = validateDonorDTO(makeValidDonor({ nombre_razon_social: max150 }));
  assert.strictEqual(maxRes.isValid, true);

  // Too long (151 chars)
  const max151 = 'A'.repeat(151);
  const longRes = validateDonorDTO(makeValidDonor({ nombre_razon_social: max151 }));
  assert.strictEqual(longRes.isValid, false);
});

runTest('Donor: correo validation (rejects invalid emails, accepts valid)', () => {
  const invalidEmails = [
    'plainaddress',
    '#@%^%#$@#$@#.com',
    '@example.com',
    'Joe Smith <email@example.com>',
    'email.example.com',
    'email@example@example.com',
    'email@example',
    '',
    null,
  ];

  for (const bad of invalidEmails) {
    const res = validateDonorDTO(makeValidDonor({ correo: bad }));
    assert.strictEqual(res.isValid, false, `Email '${bad}' should fail`);
    assert.ok(res.details?.some((d) => d.field === 'donor.correo'));
  }

  const validEmails = ['user@test.co', 'first.last+tag@sub.domain.org', '123@digits.com'];
  for (const good of validEmails) {
    const res = validateDonorDTO(makeValidDonor({ correo: good }));
    assert.strictEqual(res.isValid, true, `Email '${good}' should pass`);
  }
});

runTest('Donor: celular validation (7 to 15 digits, optional +)', () => {
  const invalidPhones = ['123456', '1234567890123456', '300-123-4567', 'phone12345', '', null];
  for (const bad of invalidPhones) {
    const res = validateDonorDTO(makeValidDonor({ celular: bad }));
    assert.strictEqual(res.isValid, false, `Phone '${bad}' should fail`);
    assert.ok(res.details?.some((d) => d.field === 'donor.celular'));
  }

  const validPhones = ['1234567', '+573001234567', '3001234567', '+12345678901234'];
  for (const good of validPhones) {
    const res = validateDonorDTO(makeValidDonor({ celular: good }));
    assert.strictEqual(res.isValid, true, `Phone '${good}' should pass`);
  }
});

runTest('Donor: ciudad boundary tests (2 to 100 characters)', () => {
  const short = validateDonorDTO(makeValidDonor({ ciudad: 'B' }));
  assert.strictEqual(short.isValid, false);
  assert.ok(short.details?.some((d) => d.field === 'donor.ciudad'));

  const minGood = validateDonorDTO(makeValidDonor({ ciudad: 'Cali' }));
  assert.strictEqual(minGood.isValid, true);

  const max100 = 'X'.repeat(100);
  assert.strictEqual(validateDonorDTO(makeValidDonor({ ciudad: max100 })).isValid, true);

  const max101 = 'X'.repeat(101);
  assert.strictEqual(validateDonorDTO(makeValidDonor({ ciudad: max101 })).isValid, false);
});

runTest('Donor: optional usuario_id handling (valid string vs invalid blank)', () => {
  // Valid string
  const validUser = validateDonorDTO(makeValidDonor({ usuario_id: 'usr_abc123' }));
  assert.strictEqual(validUser.isValid, true);
  assert.strictEqual(validUser.value?.usuario_id, 'usr_abc123');

  // Blank string must fail
  const blankUser = validateDonorDTO(makeValidDonor({ usuario_id: '   ' }));
  assert.strictEqual(blankUser.isValid, false);
  assert.ok(blankUser.details?.some((d) => d.field === 'donor.usuario_id'));
});

runTest('Donor: assertValidDonorDTO throws ValidationError on invalid input', () => {
  assert.throws(
    () => assertValidDonorDTO({}),
    (err: any) => {
      assert.ok(err instanceof ValidationError);
      assert.ok(err instanceof AppError);
      assert.strictEqual(err.statusCode, 400);
      assert.strictEqual(err.code, 'VALIDATION_ERROR');
      assert.ok(Array.isArray(err.details));
      assert.ok(err.details.length > 0);
      return true;
    }
  );

  const valid = assertValidDonorDTO(makeValidDonor());
  assert.strictEqual(valid.numero_documento, '1020304050');
});

// -----------------------------------------------------------------------------
// SUITE 2: VALID DONATIONS MATRIX (MONETARY, IN-KIND, SPONSORSHIP)
// -----------------------------------------------------------------------------
console.log('\n--- SUITE 2: Valid Donations Matrix ---');

runTest('Donation: Valid MONETARIA donation succeeds', () => {
  const input = makeValidMonetaryDonation();
  const res = validateCreateDonationDTO(input);
  assert.strictEqual(res.isValid, true);
  assert.ok(res.value);
  assert.strictEqual(res.value.tipo, 'MONETARIA');
  assert.strictEqual(res.value.monto, 50000);
  assert.strictEqual(res.value.habeas_data, true);
  assert.strictEqual(res.value.requiere_certificado, true);
});

runTest('Donation: Valid MONETARIA with initiative and user references', () => {
  const input = makeValidMonetaryDonation({
    iniciativa_id: 'init_edu_2026',
    usuario_id: 'usr_logged_in_42',
  });
  const res = validateCreateDonationDTO(input);
  assert.strictEqual(res.isValid, true);
  assert.strictEqual(res.value?.iniciativa_id, 'init_edu_2026');
  assert.strictEqual(res.value?.usuario_id, 'usr_logged_in_42');
});

runTest('Donation: Valid EN_ESPECIE donation with description and default delivery status', () => {
  const input = {
    donor: makeValidDonor(),
    tipo: 'EN_ESPECIE',
    descripcion_especie: 'Lote de 50 kits escolares y cuadernos',
    requiere_certificado: false,
    habeas_data: true,
  };
  const res = validateCreateDonationDTO(input);
  assert.strictEqual(res.isValid, true);
  assert.ok(res.value);
  assert.strictEqual(res.value.tipo, 'EN_ESPECIE');
  if (res.value.tipo === 'EN_ESPECIE') {
    assert.strictEqual(res.value.descripcion_especie, 'Lote de 50 kits escolares y cuadernos');
    assert.strictEqual(res.value.estado_entrega, 'PENDIENTE_RECEPCION');
  }
});

runTest('Donation: Valid EN_ESPECIE donation with explicit delivery status', () => {
  const input = {
    donor: makeValidDonor(),
    tipo: 'EN_ESPECIE',
    descripcion_especie: '10 computadores portatiles para la sala comunal',
    estado_entrega: 'VERIFICADO',
    requiere_certificado: true,
    habeas_data: true,
  };
  const res = validateCreateDonationDTO(input);
  assert.strictEqual(res.isValid, true);
  if (res.value?.tipo === 'EN_ESPECIE') {
    assert.strictEqual(res.value.estado_entrega, 'VERIFICADO');
  }
});

runTest('Donation: Valid RECURRENTE_PADRINO donation succeeds with dia_cobro and token', () => {
  const input = {
    donor: makeValidDonor(),
    tipo: 'RECURRENTE_PADRINO',
    monto: 120000,
    dia_cobro: 15,
    token_metodo_pago: 'tok_test_card_123',
    requiere_certificado: true,
    habeas_data: true,
  };
  const res = validateCreateDonationDTO(input);
  assert.strictEqual(res.isValid, true);
  assert.ok(res.value);
  assert.strictEqual(res.value.tipo, 'RECURRENTE_PADRINO');
  if (res.value.tipo === 'RECURRENTE_PADRINO') {
    assert.strictEqual(res.value.monto, 120000);
    assert.strictEqual(res.value.cuota_mensual, 120000);
    assert.strictEqual(res.value.dia_cobro, 15);
    assert.strictEqual(res.value.token_metodo_pago, 'tok_test_card_123');
  }
});

runTest('Donation: Valid RECURRENTE_PADRINO with cuota_mensual fallback and default dia_cobro', () => {
  const input = {
    donor: makeValidDonor(),
    tipo: 'RECURRENTE_PADRINO',
    cuota_mensual: 80000,
    requiere_certificado: false,
    habeas_data: true,
  };
  const res = validateCreateDonationDTO(input);
  assert.strictEqual(res.isValid, true);
  if (res.value?.tipo === 'RECURRENTE_PADRINO') {
    assert.strictEqual(res.value.monto, 80000);
    assert.strictEqual(res.value.dia_cobro, 1);
  }
});

// -----------------------------------------------------------------------------
// SUITE 3: EDGE AND BOUNDARY NEGATIVE CASES
// -----------------------------------------------------------------------------
console.log('\n--- SUITE 3: Negative Edge & Boundary Stress Tests ---');

runTest('Donation: Rejects non-object request body', () => {
  for (const bad of [null, undefined, 'string', 999, true]) {
    const res = validateCreateDonationDTO(bad);
    assert.strictEqual(res.isValid, false);
    assert.ok(res.details?.some((d) => d.field === 'body'));
  }
});

runTest('Donation: Rejects request with missing or malformed donor object', () => {
  const resMissing = validateCreateDonationDTO({
    tipo: 'MONETARIA',
    monto: 50000,
    habeas_data: true,
    requiere_certificado: true,
  });
  assert.strictEqual(resMissing.isValid, false);
  assert.ok(resMissing.details?.some((d) => d.field === 'donor'));

  const resPartial = validateCreateDonationDTO({
    donor: { tipo_persona: 'NATURAL' },
    tipo: 'MONETARIA',
    monto: 50000,
    habeas_data: true,
    requiere_certificado: true,
  });
  assert.strictEqual(resPartial.isValid, false);
  assert.ok(resPartial.details?.some((d) => d.field.startsWith('donor.')));
});

runTest('Donation: Rejects invalid donation tipo', () => {
  for (const bad of ['CRYPTO', 'EFECTIVO', 'RECURRENTE', '', 123, null, undefined]) {
    const res = validateCreateDonationDTO(makeValidMonetaryDonation({ tipo: bad }));
    assert.strictEqual(res.isValid, false);
    assert.ok(res.details?.some((d) => d.field === 'tipo'));
  }
});

runTest('Habeas Data: MUST fail when habeas_data is false, omitted, null, or non-boolean', () => {
  // Case A: explicitly false
  const resFalse = validateCreateDonationDTO(makeValidMonetaryDonation({ habeas_data: false }));
  assert.strictEqual(resFalse.isValid, false);
  assert.ok(resFalse.details?.some((d) => d.field === 'habeas_data'));

  // Case B: omitted (undefined)
  const inputOmitted = makeValidMonetaryDonation();
  delete (inputOmitted as any).habeas_data;
  const resOmitted = validateCreateDonationDTO(inputOmitted);
  assert.strictEqual(resOmitted.isValid, false);
  assert.ok(resOmitted.details?.some((d) => d.field === 'habeas_data'));

  // Case C: null
  const resNull = validateCreateDonationDTO(makeValidMonetaryDonation({ habeas_data: null }));
  assert.strictEqual(resNull.isValid, false);
  assert.ok(resNull.details?.some((d) => d.field === 'habeas_data'));

  // Case D: truthy string "true"
  const resString = validateCreateDonationDTO(makeValidMonetaryDonation({ habeas_data: 'true' }));
  assert.strictEqual(resString.isValid, false);
  assert.ok(resString.details?.some((d) => d.field === 'habeas_data'));

  // Case E: truthy number 1
  const resNum = validateCreateDonationDTO(makeValidMonetaryDonation({ habeas_data: 1 }));
  assert.strictEqual(resNum.isValid, false);
  assert.ok(resNum.details?.some((d) => d.field === 'habeas_data'));
});

runTest('Donation: Rejects missing or non-boolean requiere_certificado', () => {
  for (const bad of [null, undefined, 'true', 'false', 1, 0, '']) {
    const input = makeValidMonetaryDonation({ requiere_certificado: bad });
    if (bad === undefined) delete (input as any).requiere_certificado;
    const res = validateCreateDonationDTO(input);
    assert.strictEqual(res.isValid, false);
    assert.ok(res.details?.some((d) => d.field === 'requiere_certificado'));
  }
});

runTest('Monetary: MUST fail with zero, negative, NaN, or non-numeric monto', () => {
  const badMontos = [0, -1, -50000, -0.01, NaN, '50000', null, undefined, {}];
  for (const bad of badMontos) {
    const input = makeValidMonetaryDonation({ monto: bad });
    if (bad === undefined) delete (input as any).monto;
    const res = validateCreateDonationDTO(input);
    assert.strictEqual(res.isValid, false, `Monto ${bad} should fail for MONETARIA`);
    assert.ok(res.details?.some((d) => d.field === 'monto'));
  }
});

runTest('In-Kind: MUST fail if monetary monto is specified (zero or positive or negative)', () => {
  const badInKindWithMonto = [
    { monto: 50000 },
    { monto: 0 },
    { monto: -100 },
    { monto: '1000' },
  ];

  for (const bad of badInKindWithMonto) {
    const input = {
      donor: makeValidDonor(),
      tipo: 'EN_ESPECIE',
      descripcion_especie: 'Cajas de alimentos no perecederos',
      requiere_certificado: true,
      habeas_data: true,
      ...bad,
    };
    const res = validateCreateDonationDTO(input);
    assert.strictEqual(res.isValid, false, `In-kind with monto ${bad.monto} must fail`);
    assert.ok(res.details?.some((d) => d.field === 'monto'));
    assert.strictEqual(
      res.details?.find((d) => d.field === 'monto')?.message,
      'In-kind donations must not specify a monetary amount'
    );
  }
});

runTest('In-Kind: MUST fail if descripcion_especie is missing, empty, or < 5 characters', () => {
  const badDescriptions = ['', '   ', 'Ropa', '1234', null, undefined, 12345];
  for (const bad of badDescriptions) {
    const input = {
      donor: makeValidDonor(),
      tipo: 'EN_ESPECIE',
      descripcion_especie: bad,
      requiere_certificado: true,
      habeas_data: true,
    };
    if (bad === undefined) delete (input as any).descripcion_especie;
    const res = validateCreateDonationDTO(input);
    assert.strictEqual(res.isValid, false, `In-kind with description '${bad}' must fail`);
    assert.ok(res.details?.some((d) => d.field === 'descripcion_especie'));
  }
});

runTest('In-Kind: Rejects invalid estado_entrega', () => {
  const input = {
    donor: makeValidDonor(),
    tipo: 'EN_ESPECIE',
    descripcion_especie: 'Sillas de ruedas para adultos mayores',
    estado_entrega: 'ESTADO_INEXISTENTE',
    requiere_certificado: true,
    habeas_data: true,
  };
  const res = validateCreateDonationDTO(input);
  assert.strictEqual(res.isValid, false);
  assert.ok(res.details?.some((d) => d.field === 'estado_entrega'));
});

runTest('Sponsorship: MUST fail if monto / cuota_mensual is zero, negative, or missing', () => {
  const badMontos = [0, -5000, NaN, null, undefined, '50000'];
  for (const bad of badMontos) {
    const input = {
      donor: makeValidDonor(),
      tipo: 'RECURRENTE_PADRINO',
      monto: bad,
      dia_cobro: 5,
      requiere_certificado: true,
      habeas_data: true,
    };
    if (bad === undefined) delete (input as any).monto;
    const res = validateCreateDonationDTO(input);
    assert.strictEqual(res.isValid, false, `Sponsorship with monto ${bad} must fail`);
    assert.ok(res.details?.some((d) => d.field === 'monto'));
  }
});

runTest('Sponsorship: dia_cobro boundary checks (must be integer 1 to 31)', () => {
  const invalidDays = [0, -1, 32, 100, 15.5, NaN, '15'];
  for (const bad of invalidDays) {
    const input = {
      donor: makeValidDonor(),
      tipo: 'RECURRENTE_PADRINO',
      monto: 50000,
      dia_cobro: bad,
      requiere_certificado: true,
      habeas_data: true,
    };
    const res = validateCreateDonationDTO(input);
    assert.strictEqual(res.isValid, false, `Sponsorship with dia_cobro ${bad} must fail`);
    assert.ok(res.details?.some((d) => d.field === 'dia_cobro'));
  }

  // Valid boundaries
  for (const good of [1, 15, 28, 30, 31]) {
    const input = {
      donor: makeValidDonor(),
      tipo: 'RECURRENTE_PADRINO',
      monto: 50000,
      dia_cobro: good,
      requiere_certificado: true,
      habeas_data: true,
    };
    const res = validateCreateDonationDTO(input);
    assert.strictEqual(res.isValid, true, `dia_cobro ${good} should pass`);
  }
});

runTest('Donation: Rejects empty or whitespace-only iniciativa_id', () => {
  const inputBlank = makeValidMonetaryDonation({ iniciativa_id: '   ' });
  const resBlank = validateCreateDonationDTO(inputBlank);
  assert.strictEqual(resBlank.isValid, false);
  assert.ok(resBlank.details?.some((d) => d.field === 'iniciativa_id'));
});

// -----------------------------------------------------------------------------
// SUITE 4: RFC 7807 ERROR DETAILS & ASSERTION INTEGRITY
// -----------------------------------------------------------------------------
console.log('\n--- SUITE 4: RFC 7807 Error Details & Assertion Functions ---');

runTest('assertValidCreateDonationDTO throws ValidationError with RFC 7807 structured details', () => {
  try {
    assertValidCreateDonationDTO({
      donor: makeValidDonor({ correo: 'invalid-email' }),
      tipo: 'MONETARIA',
      monto: -500,
      habeas_data: false,
      requiere_certificado: true,
    });
    assert.fail('Should have thrown ValidationError');
  } catch (err: any) {
    assert.ok(err instanceof ValidationError, 'Must be instance of ValidationError');
    assert.ok(err instanceof AppError, 'Must be instance of AppError');
    assert.strictEqual(err.statusCode, 400);
    assert.strictEqual(err.code, 'VALIDATION_ERROR');
    assert.strictEqual(err.message, 'Donation request validation failed');
    assert.ok(Array.isArray(err.details));

    // Verify all 3 errors are captured
    const fields = err.details.map((d: any) => d.field);
    assert.ok(fields.includes('donor.correo'), 'Should report donor.correo error');
    assert.ok(fields.includes('monto'), 'Should report monto error');
    assert.ok(fields.includes('habeas_data'), 'Should report habeas_data error');

    // Verify detail item structure: { field: string, message: string }
    for (const d of err.details) {
      assert.strictEqual(typeof d.field, 'string');
      assert.strictEqual(typeof d.message, 'string');
      assert.ok(d.message.length > 5);
    }
  }
});

runTest('createErrorResponse builds standard API error envelope', () => {
  const details = [
    { field: 'monto', message: 'monto is required' },
    { field: 'habeas_data', message: 'habeas data is mandatory' },
  ];
  const envelope = createErrorResponse('VALIDATION_ERROR', 'Validation failed', details);

  assert.strictEqual(envelope.success, false);
  assert.strictEqual(envelope.error.code, 'VALIDATION_ERROR');
  assert.strictEqual(envelope.error.message, 'Validation failed');
  assert.deepStrictEqual(envelope.error.details, details);
});

runTest('createSuccessResponse builds standard API success envelope with timestamp', () => {
  const envelope = createSuccessResponse({ id: 'don_123', reference: 'ASISCO-MON-123' });
  assert.strictEqual(envelope.success, true);
  assert.strictEqual((envelope.data as any).id, 'don_123');
  assert.ok(envelope.meta?.timestamp);
  assert.ok(Date.parse(envelope.meta.timestamp) > 0);
});

// -----------------------------------------------------------------------------
// SUITE 5: COMPLEMENTARY DTOs (Sponsorship DTO & Wompi Webhook Event DTO)
// -----------------------------------------------------------------------------
console.log('\n--- SUITE 5: Sponsorship & Webhook DTO Validation Tests ---');

runTest('Sponsorship: validateCreateSponsorshipDTO succeeds with valid data', () => {
  const valid = {
    donor: makeValidDonor(),
    cuota_mensual: 100000,
    dia_cobro: 5,
    token_metodo_pago: 'tok_card_xyz',
  };
  const res = validateCreateSponsorshipDTO(valid);
  assert.strictEqual(res.isValid, true);
  assert.strictEqual(res.value?.cuota_mensual, 100000);
  assert.strictEqual(res.value?.dia_cobro, 5);

  const asserted = assertValidCreateSponsorshipDTO(valid);
  assert.strictEqual(asserted.cuota_mensual, 100000);
});

runTest('Sponsorship: validateCreateSponsorshipDTO fails on invalid fields', () => {
  const invalid = {
    donor: makeValidDonor({ numero_documento: '1' }),
    cuota_mensual: -10,
    dia_cobro: 35,
  };
  const res = validateCreateSponsorshipDTO(invalid);
  assert.strictEqual(res.isValid, false);
  assert.ok(res.details?.some((d) => d.field === 'donor.numero_documento'));
  assert.ok(res.details?.some((d) => d.field === 'cuota_mensual'));
  assert.ok(res.details?.some((d) => d.field === 'dia_cobro'));
});

runTest('Webhook: validateWompiWebhookEvent succeeds with valid payload', () => {
  const validPayload = {
    event: 'transaction.updated',
    data: {
      transaction: {
        id: 'tx_wompi_001',
        reference: 'ASISCO-MON-20261027-ABCD',
        amount_in_cents: 5000000,
        currency: 'COP',
        status: 'APPROVED',
        customer_email: 'donor@example.com',
      },
    },
    environment: 'test',
    signature: {
      properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'],
      checksum: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    },
    timestamp: 1729990000,
  };
  const res = validateWompiWebhookEvent(validPayload);
  assert.strictEqual(res.isValid, true);
  assert.strictEqual(res.value?.event, 'transaction.updated');

  const asserted = assertValidWompiWebhookEvent(validPayload);
  assert.strictEqual(asserted.data.transaction.status, 'APPROVED');
});

runTest('Webhook: validateWompiWebhookEvent rejects invalid event structure', () => {
  const badEvent = {
    event: '',
    environment: 'staging',
    timestamp: 'not-a-number',
    data: {
      transaction: {
        id: '',
        reference: '',
        amount_in_cents: -50,
        status: 'UNAUTHORIZED_STATUS',
        currency: '',
      },
    },
  };
  const res = validateWompiWebhookEvent(badEvent);
  assert.strictEqual(res.isValid, false);
  assert.ok(res.details?.some((d) => d.field === 'event'));
  assert.ok(res.details?.some((d) => d.field === 'environment'));
  assert.ok(res.details?.some((d) => d.field === 'timestamp'));
  assert.ok(res.details?.some((d) => d.field === 'data.transaction.id'));
  assert.ok(res.details?.some((d) => d.field === 'data.transaction.reference'));
  assert.ok(res.details?.some((d) => d.field === 'data.transaction.amount_in_cents'));
  assert.ok(res.details?.some((d) => d.field === 'data.transaction.status'));
});

// -----------------------------------------------------------------------------
// SUMMARY AND VERDICT
// -----------------------------------------------------------------------------
console.log('\n================================================================');
console.log(`TOTAL TESTS:  ${totalTests}`);
console.log(`PASSED TESTS: ${passedTests}`);
console.log(`FAILED TESTS: ${failedTests}`);
console.log('================================================================\n');

if (failedTests > 0) {
  console.error('FAILURES SUMMARY:');
  for (const f of failures) {
    console.error(`- ${f.name}: ${f.error}`);
  }
  process.exit(1);
} else {
  console.log('ALL EMPIRICAL CHALLENGE TESTS PASSED SUCCESSFULLY! ✅');
  process.exit(0);
}
