import React, { useEffect, useState, useCallback } from 'react';
import { useLocation, useSearchParams, Link } from 'react-router-dom';
import styles from './GraciasPage.module.css';
import {
  CheckIcon,
  CheckCircleIcon,
  ClockIcon,
  CloseIcon,
  HeartIcon,
} from '../../../components/ui/Icons.jsx';
import {
  getDonationByReference,
  syncWompiTransaction,
  saveDonationRecurringPreference,
} from '../services/donationApi.js';
import { downloadDonationReceiptPdf } from '../utils/receiptPdfGenerator.js';
import { downloadTaxCertificatePdf } from '../../certificates/utils/taxCertificatePdfGenerator.js';
import { getStoredSignersConfig } from '../../certificates/data/certificatesMock.js';
import { useAuth } from '../../auth/context/AuthContext.jsx';

const PAYMENT_METHOD_LABELS = {
  CARD: 'Tarjeta de crédito / débito (Wompi)',
  PSE: 'PSE (Wompi)',
  NEQUI: 'Nequi (Wompi)',
  BANCOLOMBIA_TRANSFER: 'Transferencia Bancolombia (Wompi)',
  BANCOLOMBIA_COLLECT: 'Corresponsal Bancolombia (Wompi)',
  BANCOLOMBIA_QR: 'QR Bancolombia (Wompi)',
  DAVIPLATA: 'Daviplata (Wompi)',
  WOMPI: 'Pasarela Wompi',
};

/**
 * Extrae de forma segura la referencia interna y el ID de transacción de Wompi
 * desde los query params de retorno (?id=...&env=test o ?ref=...).
 */
function parseGatewayParams(searchParams) {
  let rawRef = searchParams.get('ref') || '';
  let rawTxId = searchParams.get('id') || '';

  if (rawRef.includes('?id=')) {
    const [refPart, queryPart] = rawRef.split('?');
    rawRef = refPart;
    const nestedParams = new URLSearchParams(queryPart);
    if (!rawTxId && nestedParams.get('id')) {
      rawTxId = nestedParams.get('id') || '';
    }
  }

  return {
    urlReference: rawRef.trim(),
    wompiTransactionId: rawTxId.trim(),
  };
}

/**
 * Lee el contexto guardado en sessionStorage antes de abrir el Widget / Web Checkout de Wompi.
 */
function loadSavedDonationSnapshot() {
  try {
    const raw = sessionStorage.getItem('asisco_last_donation');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getFriendlyError(err, fallback) {
  const raw = err?.message || '';
  const isTechnical =
    !raw ||
    /failed to fetch|networkerror|load failed|http\s*\d{3}|database|prisma|postgres|econnrefused|unexpected token/i.test(
      raw
    );
  return isTechnical ? fallback : raw;
}

/**
 * Página de confirmación y verificación de pago con Wompi (/donar/gracias).
 * - Recibe el retorno desde Wompi (?id=<wompi_tx_id>&ref=<reference>).
 * - Sincroniza el estado real de la transacción servidor a servidor contra Wompi.
 */
const GraciasPage = () => {
  const { isAuthenticated, quickRegister } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { urlReference, wompiTransactionId } = parseGatewayParams(searchParams);

  const [savedSnapshot] = useState(() => loadSavedDonationSnapshot());
  const stateData = location.state || savedSnapshot || null;
  const hasTransactionContext = Boolean(
    wompiTransactionId || urlReference || stateData?.reference || stateData?.amount
  );

  const [fetchedRecord, setFetchedRecord] = useState(null);
  const [isVerifying, setIsVerifying] = useState(
    Boolean(wompiTransactionId || urlReference || stateData?.reference)
  );
  const [syncError, setSyncError] = useState('');
  const [showReturningModal, setShowReturningModal] = useState(
    Boolean(
      !isAuthenticated &&
        (stateData?.isReturningDonor ||
          stateData?.donationType === 'monthly' ||
          stateData?.donationType === 'padrino' ||
          String(stateData?.donationType || '').startsWith('Padrino'))
    )
  );

  const activeReference =
    fetchedRecord?.referencia ||
    urlReference ||
    stateData?.reference ||
    '';

  const verifyWithBackend = useCallback(
    async (silent = false) => {
      if (!wompiTransactionId && !activeReference) {
        setIsVerifying(false);
        return null;
      }

      if (!silent) {
        setIsVerifying(true);
        setSyncError('');
      }

      try {
        const synced = await syncWompiTransaction({
          transactionId: wompiTransactionId || undefined,
          reference: activeReference || undefined,
        });
        if (synced) {
          setFetchedRecord(synced);
        }
        return synced;
      } catch (err) {
        if (activeReference) {
          try {
            const record = await getDonationByReference(activeReference, {
              sync: true,
              transactionId: wompiTransactionId,
            });
            setFetchedRecord(record);
            return record;
          } catch {
            if (!silent) {
              setSyncError(
                getFriendlyError(
                  err,
                  'No pudimos verificar el estado de tu pago en este momento. Intenta actualizar en unos segundos.'
                )
              );
            }
          }
        } else if (!silent) {
          setSyncError(
            getFriendlyError(
              err,
              'No pudimos verificar el estado de tu transacción en este momento.'
            )
          );
        }
        return null;
      } finally {
        if (!silent) {
          setIsVerifying(false);
        }
      }
    },
    [wompiTransactionId, activeReference]
  );

  // Verificación inicial y sondeo corto si Wompi sigue procesando (estado PENDIENTE)
  useEffect(() => {
    let isMounted = true;
    let pollTimer = null;
    let attempts = 0;
    const maxAttempts = 8;

    const runVerification = async () => {
      const record = await verifyWithBackend(false);
      if (!isMounted) return;

      const currentStatus = record?.estado_transaccion || 'PENDIENTE';
      if (currentStatus === 'PENDIENTE' && (wompiTransactionId || activeReference)) {
        const schedulePoll = () => {
          pollTimer = setTimeout(async () => {
            if (!isMounted || attempts >= maxAttempts) return;
            attempts += 1;
            const updated = await verifyWithBackend(true);
            if (!isMounted) return;
            if (!updated || updated.estado_transaccion === 'PENDIENTE') {
              schedulePoll();
            }
          }, 4000);
        };
        schedulePoll();
      }
    };

    runVerification();

    return () => {
      isMounted = false;
      if (pollTimer) clearTimeout(pollTimer);
    };
  }, [verifyWithBackend, wompiTransactionId, activeReference]);

  const donorFromFetch = fetchedRecord?.donor || fetchedRecord?.donante || null;
  const certFromFetch =
    fetchedRecord?.certificate ||
    fetchedRecord?.certificates?.find((c) => c.tipo_certificado === 'COMPROBANTE_PAGO') ||
    fetchedRecord?.certificates?.[0] ||
    null;
  const taxCertFromFetch =
    fetchedRecord?.taxCertificate ||
    fetchedRecord?.certificates?.find((c) => c.tipo_certificado === 'CERTIFICADO_TRIBUTARIO') ||
    null;
  const isTaxSigned = Boolean(taxCertFromFetch?.firmado_por_contador);

  const transactionStatus =
    fetchedRecord?.estado_transaccion ||
    stateData?.transactionStatus ||
    'PENDIENTE';

  const isApproved = transactionStatus === 'APROBADA';
  const isDeclined = transactionStatus === 'RECHAZADA' || transactionStatus === 'ANULADA';
  const isPending = !isApproved && !isDeclined;

  const fullName =
    donorFromFetch?.nombre_razon_social ||
    stateData?.fullName ||
    'Donante ASISCO';
  const amount = Number(
    fetchedRecord?.monto ?? stateData?.amount ?? 0
  );

  const upperRef = (activeReference || '').toUpperCase();
  const isAnnualPadrino =
    fetchedRecord?.frecuencia === 'ANUAL' ||
    stateData?.frecuencia === 'ANUAL' ||
    stateData?.padrinoFrequency === 'annual' ||
    upperRef.startsWith('ASISCO-PADA-') ||
    upperRef.startsWith('ASISCO-PADAC-');

  const donationType =
    (fetchedRecord?.tipo === 'RECURRENTE_PADRINO'
      ? isAnnualPadrino
        ? 'Padrino anual'
        : 'Padrino mensual'
      : fetchedRecord?.tipo === 'MONETARIA'
      ? 'Donación única'
      : stateData?.donationType) || 'Donación única';

  const email =
    donorFromFetch?.correo ||
    stateData?.email ||
    '';
  const docType =
    donorFromFetch?.tipo_documento ||
    stateData?.docType ||
    'CC';
  const docNumber =
    donorFromFetch?.numero_documento ||
    stateData?.docNumber ||
    '';
  const city =
    donorFromFetch?.ciudad ||
    stateData?.city ||
    'Manizales';
  const phone =
    donorFromFetch?.celular ||
    stateData?.phone ||
    '';
  const wantsCertificate =
    fetchedRecord?.requiere_certificado !== undefined
      ? Boolean(fetchedRecord.requiere_certificado)
      : Boolean(stateData?.wantsCertificate ?? true);
  const receiptNumber =
    certFromFetch?.numero_consecutivo ||
    stateData?.receiptNumber ||
    null;
  const taxCertificateNumber =
    taxCertFromFetch?.numero_consecutivo ||
    stateData?.taxCertificateNumber ||
    null;
  const rawPaymentMethod =
    fetchedRecord?.medio_pago ||
    stateData?.paymentMethod ||
    'WOMPI';
  const paymentMethod =
    PAYMENT_METHOD_LABELS[rawPaymentMethod] || rawPaymentMethod;
  const gatewayTransactionId =
    fetchedRecord?.id_transaccion_pasarela ||
    wompiTransactionId ||
    null;
  const rawDate =
    certFromFetch?.fecha_emision ||
    fetchedRecord?.createdAt ||
    stateData?.issueDate ||
    new Date().toISOString();

  const formattedDate = new Date(rawDate).toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const firstName = fullName.split(' ')[0] || 'Donante';
  const formattedAmount = amount.toLocaleString('es-CO');

  const isRecurring =
    String(donationType).startsWith('Padrino') ||
    fetchedRecord?.tipo === 'RECURRENTE_PADRINO' ||
    stateData?.donationType === 'monthly' ||
    stateData?.donationType === 'padrino';

  const isReturning = Boolean(
    fetchedRecord?.isReturningDonor ||
      stateData?.isReturningDonor ||
      (fetchedRecord?.previousDonationsCount && fetchedRecord.previousDonationsCount > 0)
  );

  const hasSecurityAccount = Boolean(
    fetchedRecord?.hasSecurityAccount || stateData?.hasSecurityAccount
  );

  const [showQuickForm, setShowQuickForm] = useState(false);
  const [quickPassword, setQuickPassword] = useState('');
  const [quickConfirmPassword, setQuickConfirmPassword] = useState('');
  const [quickRegisterLoading, setQuickRegisterLoading] = useState(false);
  const [quickRegisterError, setQuickRegisterError] = useState('');
  const [quickRegisterResult, setQuickRegisterResult] = useState(null);

  const canQuickRegister = Boolean(
    !hasSecurityAccount &&
      email &&
      email !== 'correo@asisco.org' &&
      docNumber &&
      String(docNumber).trim().length >= 4 &&
      fullName &&
      fullName !== 'Donante ASISCO'
  );

  // Activar modal si el donante no tiene sesión activa y completó una donación (o es recurrente / frecuente)
  useEffect(() => {
    if (
      !isAuthenticated &&
      !isDeclined &&
      (isApproved || isReturning || isRecurring) &&
      email &&
      email !== 'correo@asisco.org'
    ) {
      setShowReturningModal(true);
    }
  }, [isAuthenticated, isDeclined, isApproved, isReturning, isRecurring, email]);

  const handleQuickRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!canQuickRegister || quickRegisterLoading) return;
    setQuickRegisterError('');

    const passwordRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;
    if (!passwordRegex.test(quickPassword)) {
      setQuickRegisterError(
        'La contraseña debe tener mínimo 8 caracteres, una mayúscula, una minúscula, un número y un carácter especial.'
      );
      return;
    }
    if (quickPassword !== quickConfirmPassword) {
      setQuickRegisterError('Las contraseñas no coinciden.');
      return;
    }

    setQuickRegisterLoading(true);
    try {
      const result = await quickRegister({
        nombre: fullName,
        email,
        password: quickPassword,
        tipo_documento: docType || 'CC',
        numero_documento: String(docNumber).trim(),
        tipo_persona: docType === 'NIT' ? 'JURIDICA' : 'NATURAL',
        celular: phone || undefined,
        ciudad: city || undefined,
      });
      setQuickRegisterResult(result);
      setQuickPassword('');
      setQuickConfirmPassword('');
    } catch (err) {
      setQuickRegisterError(
        getFriendlyError(
          err,
          'No pudimos crear tu cuenta rápida en este momento. Si ya estás registrado, usa "Iniciar sesión".'
        )
      );
    } finally {
      setQuickRegisterLoading(false);
    }
  };

  // Estado para la pregunta interactiva de aporte periódico / recordatorio (por defecto: solo recordatorio)
  const [selectedOption, setSelectedOption] = useState('REMINDER'); // 'REMINDER' | 'AUTO'
  const [selectedFrequency, setSelectedFrequency] = useState(
    isAnnualPadrino ? 'ANUAL' : 'MENSUAL'
  );
  const [isSavingPreference, setIsSavingPreference] = useState(false);
  const [preferenceSaved, setPreferenceSaved] = useState(false);
  const [preferenceSavedMessage, setPreferenceSavedMessage] = useState('');
  const [preferenceError, setPreferenceError] = useState('');

  const handleSavePreference = async () => {
    setIsSavingPreference(true);
    setPreferenceError('');
    try {
      await saveDonationRecurringPreference({
        donor: {
          tipo_persona: docType === 'NIT' ? 'JURIDICA' : 'NATURAL',
          tipo_documento: docType,
          numero_documento: docNumber || '00000000',
          nombre_razon_social: fullName,
          correo: email,
          celular: phone,
          ciudad: city,
        },
        amount,
        frequency: selectedFrequency,
        preference: selectedOption,
      });

      setPreferenceSaved(true);
      if (selectedOption === 'AUTO') {
        setPreferenceSavedMessage(
          `Has configurado tu aporte para que se cobre automáticamente de forma ${
            selectedFrequency === 'ANUAL' ? 'anual' : 'mensual'
          }. ¡Muchas gracias por tu compromiso continuo con la Fundación ASISCO UP!`
        );
      } else {
        setPreferenceSavedMessage(
          `Te enviaremos una notificación de recordatorio${email ? ` a ${email}` : ' a tu correo'} cada período (${
            selectedFrequency === 'ANUAL' ? 'anual' : 'mensual'
          }) para que puedas realizar tu donación fácilmente.`
        );
      }
    } catch (err) {
      setPreferenceSaved(false);
      setPreferenceError(
        getFriendlyError(
          err,
          'No pudimos guardar tu preferencia de recordatorio en este momento. Por favor intenta nuevamente.'
        )
      );
    } finally {
      setIsSavingPreference(false);
    }
  };

  const handleDownload = () => {
    if (!isApproved) return;
    downloadDonationReceiptPdf({
      receiptNumber: receiptNumber || 'REC-EMITIDO',
      reference: activeReference || 'ASISCO-MON',
      issueDate: rawDate,
      donationTypeLabel: donationType,
      paymentMethod,
      amount,
      donorName: fullName,
      donorDocType: docType,
      donorDocNumber: docNumber,
      donorEmail: email,
      donorCity: city,
      donorPhone: phone,
      wantsCertificate,
      taxCertificateNumber,
    });
  };

  const handleDownloadSignedTaxCert = () => {
    if (!isApproved || !isTaxSigned || !taxCertFromFetch) return;
    const signersConfig = getStoredSignersConfig();
    downloadTaxCertificatePdf({
      consecutivo: taxCertFromFetch.numero_consecutivo || 'CERT-ASISCO',
      periodo:
        taxCertFromFetch.anio_gravable || new Date(rawDate).getFullYear(),
      fechaDonacion: rawDate,
      fechaFirma:
        taxCertFromFetch.fecha_firma ||
        taxCertFromFetch.updatedAt ||
        new Date().toISOString(),
      donorName: fullName,
      donorDocType: docType,
      donorDocNumber: docNumber,
      donationType: 'Dinero',
      amount,
      accountId: 'davivienda-corriente',
      verificationCode: `ASC-${taxCertFromFetch.numero_consecutivo || 'CERT'}`,
      isSigned: true,
      nombreContador:
        taxCertFromFetch.nombre_contador ||
        signersConfig.revisorFiscal.nombre,
      cedulaContador:
        taxCertFromFetch.cedula_contador ||
        signersConfig.revisorFiscal.cedulaPlaceholder,
      tarjetaProfesionalContador:
        taxCertFromFetch.tarjeta_profesional_contador ||
        signersConfig.revisorFiscal.tarjetaProfesionalPlaceholder,
      firmaContadorImagen:
        taxCertFromFetch.firma_contador_imagen ||
        signersConfig.revisorFiscal.firmaImagen,
      urlArchivo: taxCertFromFetch.url_archivo,
      signersConfig,
    });
  };

  if (!hasTransactionContext && !fetchedRecord) {
    return (
      <main className={styles.page}>
        <div className={styles.container}>
          <div className={styles.card}>
            <div className={styles.modalBadge} aria-hidden="true" style={{ margin: '0 auto 16px' }}>
              <HeartIcon size={26} strokeWidth={2.2} />
            </div>
            <h1 className={styles.title}>No encontramos una donación reciente</h1>
            <p className={styles.subtitle}>
              Para ver el comprobante de un aporte o consultar tus certificados, puedes realizar una
              nueva donación o ingresar a tu cuenta.
            </p>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                marginTop: '24px',
              }}
            >
              <Link
                to="/donar"
                className={styles.downloadBtn}
                style={{ textDecoration: 'none', display: 'block', textAlign: 'center' }}
              >
                Hacer una donación
              </Link>
              <Link
                to={isAuthenticated ? '/mi-cuenta' : '/iniciar-sesion'}
                className={styles.homeLink}
                style={{ marginTop: '4px' }}
              >
                {isAuthenticated ? 'Ir a Mi Cuenta' : 'Iniciar sesión para ver mi historial'}
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      {/* Modal / Popup Proactivo para Donantes no autenticados (Iniciar sesión, Registrarse o Ingreso rápido) */}
      {showReturningModal && (!isAuthenticated || Boolean(quickRegisterResult)) && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="returning-donor-title"
        >
          <div className={styles.modalCard}>
            <div className={styles.modalBadge} aria-hidden="true">
              <HeartIcon size={26} strokeWidth={2.2} />
            </div>

            {quickRegisterResult ? (
              <>
                <h2 id="returning-donor-title" className={styles.modalTitle}>
                  ¡Listo, {firstName}! Tu cuenta fue creada
                </h2>
                <p className={styles.modalText}>
                  Creamos tu perfil de donante automáticamente con los datos de tu donación y la
                  contraseña que elegiste. Ya iniciaste sesión.
                </p>

                <div className={styles.quickSummaryBox}>
                  <div>
                    <strong>Correo de acceso:</strong> {email}
                  </div>
                  <div>
                    <strong>Documento:</strong> {docType} {docNumber}
                  </div>
                </div>

                <div className={styles.modalActions}>
                  <Link
                    to="/mi-cuenta"
                    className={styles.modalPrimaryBtn}
                    style={{ textDecoration: 'none', textAlign: 'center' }}
                  >
                    Ir a mi cuenta
                  </Link>
                  <button
                    type="button"
                    className={styles.modalSecondaryBtn}
                    onClick={() => setShowReturningModal(false)}
                  >
                    Ver mi comprobante
                  </button>
                </div>
              </>
            ) : showQuickForm && canQuickRegister ? (
              <>
                <h2 id="returning-donor-title" className={styles.modalTitle}>
                  Ingreso rápido
                </h2>
                <p className={styles.modalText}>
                  Usaremos los datos de tu donación. Solo elige una contraseña para crear tu cuenta
                  al instante:
                </p>

                <div className={styles.quickSummaryBox}>
                  <div>
                    <strong>{fullName}</strong> · {docType} {docNumber}
                  </div>
                  <div>{email}</div>
                </div>

                <form onSubmit={handleQuickRegisterSubmit} className={styles.quickForm} noValidate>
                  <div className={styles.quickField}>
                    <label htmlFor="quick-password" className={styles.quickLabel}>
                      Crea tu contraseña
                    </label>
                    <input
                      id="quick-password"
                      type="password"
                      className={styles.quickInput}
                      value={quickPassword}
                      onChange={(e) => setQuickPassword(e.target.value)}
                      placeholder="Mín. 8 caracteres, mayúscula, número y símbolo"
                      autoComplete="new-password"
                      disabled={quickRegisterLoading}
                      required
                    />
                  </div>

                  <div className={styles.quickField}>
                    <label htmlFor="quick-password-confirm" className={styles.quickLabel}>
                      Confirma tu contraseña
                    </label>
                    <input
                      id="quick-password-confirm"
                      type="password"
                      className={styles.quickInput}
                      value={quickConfirmPassword}
                      onChange={(e) => setQuickConfirmPassword(e.target.value)}
                      placeholder="Repite tu contraseña"
                      autoComplete="new-password"
                      disabled={quickRegisterLoading}
                      required
                    />
                  </div>

                  {quickRegisterError && (
                    <p className={styles.quickErrorText} role="alert">
                      {quickRegisterError}
                    </p>
                  )}

                  <div className={styles.modalActions}>
                    <button
                      type="submit"
                      id="btn-quick-register-submit"
                      className={styles.modalQuickBtn}
                      disabled={quickRegisterLoading}
                    >
                      {quickRegisterLoading
                        ? 'Creando tu perfil...'
                        : 'Crear cuenta e ingresar'}
                    </button>
                    <button
                      type="button"
                      className={styles.modalSecondaryBtn}
                      disabled={quickRegisterLoading}
                      onClick={() => {
                        setShowQuickForm(false);
                        setQuickRegisterError('');
                      }}
                    >
                      Volver a las opciones
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <>
                <h2 id="returning-donor-title" className={styles.modalTitle}>
                  {hasSecurityAccount
                    ? `¡Qué alegría tenerte de nuevo, ${firstName}!`
                    : `¡Crea o accede a tu cuenta ASISCO, ${firstName}!`}
                </h2>
                <p className={styles.modalText}>
                  {hasSecurityAccount
                    ? 'Detectamos que ya tienes una cuenta en ASISCO. Inicia sesión para vincular esta donación a tu historial y consultar tus certificados tributarios.'
                    : 'Guarda tu historial de donaciones, descarga tus certificados tributarios y gestiona tu Plan Padrino sin volver a llenar tus datos.'}
                </p>

                {canQuickRegister && (
                  <div className={styles.quickSummaryBox}>
                    <div>
                      <strong>{fullName}</strong> · {docType} {docNumber}
                    </div>
                    <div>{email}</div>
                  </div>
                )}

                <div className={styles.modalActions}>
                  {canQuickRegister && (
                    <button
                      type="button"
                      id="btn-quick-register"
                      className={styles.modalQuickBtn}
                      onClick={() => {
                        setQuickRegisterError('');
                        setShowQuickForm(true);
                      }}
                    >
                      ⚡ Ingreso rápido (solo crea tu contraseña)
                    </button>
                  )}

                  <Link
                    to={`/iniciar-sesion?email=${encodeURIComponent(email)}`}
                    className={
                      hasSecurityAccount ? styles.modalPrimaryBtn : styles.modalOutlineBtn
                    }
                    style={{ textDecoration: 'none', textAlign: 'center' }}
                  >
                    Iniciar sesión
                  </Link>

                  {!hasSecurityAccount && (
                    <Link
                      to={`/iniciar-sesion?mode=activate&doc=${encodeURIComponent(
                        docNumber
                      )}&docType=${encodeURIComponent(docType)}&email=${encodeURIComponent(
                        email
                      )}&ref=${encodeURIComponent(activeReference)}`}
                      className={styles.modalOutlineBtn}
                      style={{ textDecoration: 'none', textAlign: 'center' }}
                    >
                      Registrarse (formulario completo)
                    </Link>
                  )}

                  <button
                    type="button"
                    className={styles.modalSecondaryBtn}
                    onClick={() => setShowReturningModal(false)}
                  >
                    Continuar sin cuenta
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <div className={styles.container}>
        <div className={styles.card}>
          {/* Ícono dinámico según estado de la transacción */}
          {isApproved && (
            <div className={styles.successCircle} aria-hidden="true">
              <CheckIcon size={32} />
            </div>
          )}
          {isPending && (
            <div className={styles.pendingCircle} aria-hidden="true">
              <ClockIcon size={30} />
            </div>
          )}
          {isDeclined && (
            <div className={styles.declinedCircle} aria-hidden="true">
              <CloseIcon size={30} />
            </div>
          )}

          <h1 className={styles.title}>
            {isApproved && `Gracias, ${firstName}`}
            {isPending &&
              (isVerifying ? 'Verificando tu pago con Wompi...' : 'Donación en verificación')}
            {isDeclined && 'Transacción no completada'}
          </h1>
          <p className={styles.subtitle}>
            {isApproved && `Recibimos tu donación de $${formattedAmount} a través de Wompi.`}
            {isPending &&
              `Estamos confirmando con la pasarela Wompi el estado de tu aporte por $${formattedAmount}.`}
            {isDeclined &&
              `La pasarela Wompi reportó que la transacción por $${formattedAmount} fue rechazada o anulada. No se realizó ningún cobro.`}
          </p>

          {syncError && (
            <div className={styles.infoBanner} role="alert" style={{ marginBottom: '16px' }}>
              {syncError}
            </div>
          )}

          {/* Pregunta interactiva de aporte periódico / recordatorio */}
          {!isDeclined && (
            <section className={styles.preferenceCard} aria-labelledby="recurring-preference-title">
              <div className={styles.preferenceBadge} aria-hidden="true">
                <HeartIcon size={18} strokeWidth={2.4} />
                <span>¿Deseas seguir apoyando?</span>
              </div>
              <h2 id="recurring-preference-title" className={styles.preferenceTitle}>
                Recibe recordatorios para tu próximo aporte
              </h2>
              <p className={styles.preferenceSubtitle}>
                No realizamos cobros automáticos. Si deseas seguir apoyando como Padrino, te
                enviaremos un correo recordatorio con la periodicidad que elijas para que dones
                cuando quieras:
              </p>

              {preferenceSaved ? (
                <div className={styles.preferenceSuccessBanner} role="status">
                  <CheckCircleIcon size={22} className={styles.preferenceSuccessIcon} />
                  <div>
                    <strong className={styles.preferenceSuccessTitle}>¡Recordatorio configurado con éxito!</strong>
                    <p className={styles.preferenceSuccessDesc}>{preferenceSavedMessage}</p>
                  </div>
                </div>
              ) : (
                <div className={styles.preferenceForm}>
                  <div className={styles.preferenceOptions}>
                    <button
                      type="button"
                      onClick={() => setSelectedOption('REMINDER')}
                      className={`${styles.preferenceOptionBtn} ${styles.preferenceOptionActive}`}
                    >
                      <div className={styles.preferenceRadioCircle}>
                        <div className={styles.preferenceRadioInner} />
                      </div>
                      <div className={styles.preferenceOptionContent}>
                        <div className={styles.preferenceOptionHeader}>
                          <span className={styles.preferenceOptionLabel}>Recibir recordatorio por correo</span>
                          <span className={styles.preferenceTag}>Sin cobro automático</span>
                        </div>
                        <p className={styles.preferenceOptionDesc}>
                          Te avisaremos por correo cuando se acerque la fecha de tu aporte para que realices tu donación manualmente cuando desees.
                        </p>
                      </div>
                    </button>

                    {/*
                    [PAGO AUTOMÁTICO COMENTADO POR REQUERIMIENTO — reservado para uso futuro]
                    <button
                      type="button"
                      onClick={() => setSelectedOption('AUTO')}
                      className={`${styles.preferenceOptionBtn} ${
                        selectedOption === 'AUTO' ? styles.preferenceOptionActive : ''
                      }`}
                    >
                      <div className={styles.preferenceRadioCircle}>
                        {selectedOption === 'AUTO' && <div className={styles.preferenceRadioInner} />}
                      </div>
                      <div className={styles.preferenceOptionContent}>
                        <div className={styles.preferenceOptionHeader}>
                          <span className={styles.preferenceOptionLabel}>Activar pago automático (Opcional)</span>
                          <span className={styles.preferenceTag}>Opcional</span>
                        </div>
                        <p className={styles.preferenceOptionDesc}>
                          Si lo prefieres, autoriza el cobro automático según la periodicidad elegida. Puedes desactivarlo cuando quieras desde tu perfil.
                        </p>
                      </div>
                    </button>
                    */}
                  </div>

                  <div className={styles.frequencyRow}>
                    <span className={styles.frequencyLabel}>Periodicidad del aporte:</span>
                    <div className={styles.frequencyBtns}>
                      <button
                        type="button"
                        onClick={() => setSelectedFrequency('MENSUAL')}
                        className={`${styles.freqBtn} ${
                          selectedFrequency === 'MENSUAL' ? styles.freqBtnActive : ''
                        }`}
                      >
                        Mensual
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedFrequency('ANUAL')}
                        className={`${styles.freqBtn} ${
                          selectedFrequency === 'ANUAL' ? styles.freqBtnActive : ''
                        }`}
                      >
                        Anual
                      </button>
                    </div>
                  </div>

                  {preferenceError && (
                    <p className={styles.preferenceErrorText} role="alert">
                      {preferenceError}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={handleSavePreference}
                    disabled={isSavingPreference}
                    className={styles.savePreferenceBtn}
                  >
                    {isSavingPreference ? 'Guardando tu preferencia...' : 'Confirmar mi elección'}
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Comprobante de pago */}
          <div className={styles.receiptBox}>
            <p className={styles.receiptHeading}>
              {isApproved ? 'Comprobante de pago emitido' : 'Resumen de la transacción'}
            </p>
            <div className={styles.receiptTable}>
              <div className={styles.receiptRow}>
                <span className={styles.receiptLabel}>Estado</span>
                <span className={styles.receiptValue}>{transactionStatus}</span>
              </div>
              <div className={styles.receiptRow}>
                <span className={styles.receiptLabel}>Número de comprobante</span>
                <span className={styles.receiptValue}>
                  {isApproved ? receiptNumber || 'Emitido' : 'Se emite al aprobarse el pago'}
                </span>
              </div>
              <div className={styles.receiptRow}>
                <span className={styles.receiptLabel}>Referencia ASISCO</span>
                <span className={styles.receiptValue}>{activeReference || '-'}</span>
              </div>
              {gatewayTransactionId && (
                <div className={styles.receiptRow}>
                  <span className={styles.receiptLabel}>ID Transacción Wompi</span>
                  <span className={styles.receiptValue}>{gatewayTransactionId}</span>
                </div>
              )}
              <div className={styles.receiptRow}>
                <span className={styles.receiptLabel}>Fecha</span>
                <span className={styles.receiptValue}>{formattedDate}</span>
              </div>
              <div className={styles.receiptRow}>
                <span className={styles.receiptLabel}>Tipo</span>
                <span className={styles.receiptValue}>{donationType}</span>
              </div>
              <div className={styles.receiptRow}>
                <span className={styles.receiptLabel}>Medio de pago</span>
                <span className={styles.receiptValue}>{paymentMethod}</span>
              </div>
              <div className={styles.receiptRow}>
                <span className={styles.receiptLabel}>Valor</span>
                <span className={styles.receiptValue}>${formattedAmount}</span>
              </div>
            </div>
          </div>

          {/* Tracker del certificado (visible cuando quiere certificado y está aprobada o pendiente) */}
          {wantsCertificate !== false && !isDeclined && (
            <div className={styles.trackerSection}>
              <h2 className={styles.trackerTitle}>Tu certificado tributario de donación</h2>
              <div className={styles.trackerList}>
                <div className={styles.trackerItem}>
                  <div
                    className={`${styles.trackerIcon} ${
                      isApproved ? styles.trackerIconDone : styles.trackerIconActive
                    }`}
                    aria-hidden="true"
                  >
                    {isApproved && <CheckIcon size={14} strokeWidth={3} />}
                  </div>
                  <div className={styles.trackerContent}>
                    <p className={styles.trackerStepTitle}>
                      {isApproved
                        ? `Solicitado ${taxCertificateNumber ? `(${taxCertificateNumber})` : ''}`
                        : 'Pendiente de confirmación de pago'}
                    </p>
                    <p className={styles.trackerStepDesc}>
                      Con tu documento {docType} {docNumber}
                    </p>
                  </div>
                </div>

                <div className={styles.trackerItem}>
                  <div
                    className={`${styles.trackerIcon} ${
                      isTaxSigned
                        ? styles.trackerIconDone
                        : isApproved
                        ? styles.trackerIconActive
                        : styles.trackerIconPending
                    }`}
                    aria-hidden="true"
                  >
                    {isTaxSigned && <CheckIcon size={14} strokeWidth={3} />}
                  </div>
                  <div className={styles.trackerContent}>
                    <p className={styles.trackerStepTitle}>
                      {isTaxSigned
                        ? 'Firmado por el Revisor Fiscal'
                        : 'En firma del Revisor Fiscal'}
                    </p>
                    <p className={styles.trackerStepDesc}>
                      {isTaxSigned
                        ? `Firmado digitalmente por ${
                            taxCertFromFetch?.nombre_contador || 'el Revisor Fiscal'
                          }.`
                        : 'Una vez el Revisor Fiscal lo firme en el portal administrativo, podrás descargarlo en "Mis Certificados".'}
                    </p>
                  </div>
                </div>

                <div className={styles.trackerItem}>
                  <div
                    className={`${styles.trackerIcon} ${
                      isTaxSigned ? styles.trackerIconDone : styles.trackerIconPending
                    }`}
                    aria-hidden="true"
                  >
                    {isTaxSigned && <CheckIcon size={14} strokeWidth={3} />}
                  </div>
                  <div className={styles.trackerContent}>
                    <p className={styles.trackerStepTitle}>
                      {isTaxSigned
                        ? 'Disponible en Mis Certificados'
                        : email
                        ? `Disponible tras firma (${email})`
                        : 'Disponible tras firma'}
                    </p>
                    <p className={styles.trackerStepDesc}>
                      En PDF oficial Ley 1819 de 2016 con firma del Revisor Fiscal.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Banner informativo naranja */}
          <div className={styles.infoBanner}>
            {isApproved
              ? 'El comprobante de pago se descarga de inmediato. El Certificado Tributario oficial para declaración de renta se habilita en tu portal ("Mis Certificados") tan pronto como el Revisor Fiscal lo firme.'
              : isPending
                ? 'Tu pago está siendo validado con Wompi. Si ya completaste la transferencia, pulsa "Actualizar estado del pago" para sincronizar tu comprobante.'
                : 'Puedes intentar nuevamente el pago eligiendo otro medio en la pasarela de Wompi (PSE, Nequi, Tarjeta o Bancolombia).'}
          </div>

          {/* Acciones según estado */}
          {isPending && (
            <button
              type="button"
              onClick={() => verifyWithBackend(false)}
              disabled={isVerifying}
              className={styles.downloadBtn}
              style={{ marginBottom: '12px' }}
            >
              {isVerifying ? 'Consultando estado en Wompi...' : 'Actualizar estado del pago'}
            </button>
          )}

          {isDeclined ? (
            <Link
              to="/donar"
              className={styles.downloadBtn}
              style={{ textDecoration: 'none', display: 'block' }}
            >
              Intentar nuevamente el pago
            </Link>
          ) : (
            <>
              <button
                type="button"
                onClick={handleDownload}
                disabled={!isApproved}
                className={styles.downloadBtn}
              >
                {isApproved
                  ? 'Descargar comprobante de pago (PDF)'
                  : 'Comprobante disponible al aprobarse el pago'}
              </button>

              {isApproved && isTaxSigned && (
                <button
                  type="button"
                  onClick={handleDownloadSignedTaxCert}
                  className={styles.downloadBtn}
                  style={{ marginTop: '10px', backgroundColor: '#1b6d39' }}
                >
                  Descargar Certificado Tributario Firmado (PDF)
                </button>
              )}
            </>
          )}

          <Link to="/" className={styles.homeLink}>
            Volver al inicio
          </Link>
        </div>
      </div>
    </main>
  );
};

export default GraciasPage;
