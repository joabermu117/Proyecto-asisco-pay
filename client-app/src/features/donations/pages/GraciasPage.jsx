import React, { useEffect, useState } from 'react';
import { useLocation, useSearchParams, Link } from 'react-router-dom';
import styles from './GraciasPage.module.css';
import {
  getDonationByReference,
  simulateWompiGatewayStatus,
} from '../services/donationApi.js';
import { downloadDonationReceiptPdf } from '../utils/receiptPdfGenerator.js';

/** Ícono de check para comprobante */
const CheckIcon = ({ size = 28, strokeWidth = 3 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

/** Ícono de reloj para estado PENDIENTE */
const ClockIcon = ({ size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

/** Ícono de X para estado RECHAZADA */
const CloseIcon = ({ size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

/** Ícono de usuario recurrente / corazón para el modal */
const ReturningDonorIcon = () => (
  <svg
    width="26"
    height="26"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
  </svg>
);

/**
 * Página de estado de pasarela y confirmación (/donar/gracias).
 * - La donación nace en estado PENDIENTE esperando respuesta de Wompi.
 * - Incluye un Switch Provisional de Simulación Wompi (PENDING <-> APPROVED <-> DECLINED)
 *   para probar la emisión real del COMPROBANTE_PAGO y CERTIFICADO_TRIBUTARIO en Supabase
 *   antes de contar con las credenciales comerciales definitivas de Wompi.
 */
const GraciasPage = () => {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const refParam = searchParams.get('ref');

  const [fetchedRecord, setFetchedRecord] = useState(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simError, setSimError] = useState('');
  const [showReturningModal, setShowReturningModal] = useState(
    Boolean(location.state?.isReturningDonor)
  );
  const [loginPromptNotice, setLoginPromptNotice] = useState(false);

  const stateData = location.state || null;
  const activeReference =
     fetchedRecord?.referencia ||
    stateData?.reference ||
    refParam ||
    '';

  useEffect(() => {
    if (activeReference) {
      getDonationByReference(activeReference)
        .then((record) => {
          setFetchedRecord(record);
        })
        .catch(() => {
          // Si falla la consulta inicial, usa los datos pasados por location.state
        });
    }
  }, [activeReference]);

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
    fetchedRecord?.monto ?? stateData?.amount ?? 100000
  );
  const donationType =
    stateData?.donationType ||
    (fetchedRecord?.tipo === 'RECURRENTE_PADRINO' ? 'Padrino mensual' : 'Donación única');
  const email =
    donorFromFetch?.correo ||
    stateData?.email ||
    'correo@asisco.org';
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
  const paymentMethod =
    fetchedRecord?.medio_pago ||
    stateData?.paymentMethod ||
    'PSE';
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

  const handleSimulateGateway = async (targetWompiStatus) => {
    if (!activeReference || isSimulating) return;
    setSimError('');
    setIsSimulating(true);
    try {
      const updated = await simulateWompiGatewayStatus(
        activeReference,
        targetWompiStatus,
        'PSE'
      );
      setFetchedRecord(updated);
    } catch (err) {
      setSimError(err?.message || 'No se pudo simular el cambio de estado de Wompi.');
    } finally {
      setIsSimulating(false);
    }
  };

  const handleDownload = () => {
    if (!isApproved) return;
    downloadDonationReceiptPdf({
      receiptNumber: receiptNumber || 'CERT-EMITIDO',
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

  return (
    <main className={styles.page}>
      {/* Modal / Popup para Donantes Recurrentes */}
      {showReturningModal && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="returning-donor-title"
        >
          <div className={styles.modalCard}>
            <div className={styles.modalBadge} aria-hidden="true">
              <ReturningDonorIcon />
            </div>
            <h2 id="returning-donor-title" className={styles.modalTitle}>
              ¡Qué alegría tenerte de nuevo, {firstName}!
            </h2>
            <p className={styles.modalText}>
              Detectamos que no es la primera vez que haces una donación en ASISCO. Te invitamos a{' '}
              <strong>iniciar sesión</strong> para poder ver tus donaciones históricas, acceder a
              tus certificados tributarios y conocer el impacto de tus aportes.
            </p>

            {loginPromptNotice && (
              <div className={styles.infoBanner} style={{ marginBottom: '16px' }}>
                El módulo de autenticación de usuarios (ms-security) estará habilitado próximamente.
                Por ahora puedes continuar con tu donación y descargar tu comprobante.
              </div>
            )}

            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.modalPrimaryBtn}
                onClick={() => setLoginPromptNotice(true)}
              >
                Iniciar sesión en mi cuenta
              </button>
              <button
                type="button"
                className={styles.modalSecondaryBtn}
                onClick={() => setShowReturningModal(false)}
              >
                Continuar con mi donación
              </button>
            </div>
          </div>
        </div>
      )}

      <div className={styles.container}>
        <div className={styles.card}>
          {/* SWITCH PROVISIONAL DE PASARELA WOMPI (Solo pruebas pre-credenciales) */}
          {activeReference && (
            <div className={styles.simulatorBanner} role="region" aria-label="Simulador provisional de Wompi">
              <div className={styles.simulatorHeader}>
                <span className={styles.simulatorBadge}>Switch Provisional Wompi (Pruebas)</span>
                <span style={{ fontSize: '0.75rem', color: '#0369a1', fontWeight: 600 }}>
                  Ref: {activeReference}
                </span>
              </div>
              <p className={styles.simulatorDesc}>
                La donación se creó en estado <strong>PENDIENTE</strong> esperando confirmación de Wompi.
                Usa este switch provisional para simular la respuesta de Wompi y generar el comprobante real en la BD:
              </p>
              <div className={styles.simulatorSwitchRow}>
                <span className={styles.simulatorSwitchLabel}>
                  Estado en Wompi: {transactionStatus}
                </span>
                <div className={styles.simulatorBtns}>
                  <button
                    type="button"
                    disabled={isSimulating}
                    onClick={() => handleSimulateGateway('PENDING')}
                    className={`${styles.simBtn} ${isPending ? styles.simBtnPendingActive : ''}`}
                  >
                    ⏳ Pending
                  </button>
                  <button
                    type="button"
                    disabled={isSimulating}
                    onClick={() => handleSimulateGateway('APPROVED')}
                    className={`${styles.simBtn} ${isApproved ? styles.simBtnApprovedActive : ''}`}
                  >
                    ✅ Approved
                  </button>
                  <button
                    type="button"
                    disabled={isSimulating}
                    onClick={() => handleSimulateGateway('DECLINED')}
                    className={`${styles.simBtn} ${isDeclined ? styles.simBtnDeclinedActive : ''}`}
                  >
                    ❌ Declined
                  </button>
                </div>
              </div>
              {simError && (
                <p style={{ color: '#b91c1c', fontSize: '0.78rem', marginTop: '8px', fontWeight: 600 }}>
                  {simError}
                </p>
              )}
            </div>
          )}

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
            {isPending && `Donación pendiente de pago`}
            {isDeclined && `Transacción rechazada`}
          </h1>
          <p className={styles.subtitle}>
            {isApproved && `Recibimos tu donación de $${formattedAmount}.`}
            {isPending &&
              `Tu intención de donación por $${formattedAmount} fue registrada y espera confirmación de la pasarela Wompi.`}
            {isDeclined &&
              `La pasarela Wompi reportó el rechazo de la transferencia por $${formattedAmount}. No se generó ningún cobro.`}
          </p>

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
                  {isApproved ? receiptNumber || 'Emitido' : 'Pendiente de aprobación Wompi'}
                </span>
              </div>
              <div className={styles.receiptRow}>
                <span className={styles.receiptLabel}>Referencia Wompi</span>
                <span className={styles.receiptValue}>{activeReference || '-'}</span>
              </div>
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
              <h2 className={styles.trackerTitle}>Tu certificado de donación</h2>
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
                      isApproved ? styles.trackerIconActive : styles.trackerIconPending
                    }`}
                    aria-hidden="true"
                  />
                  <div className={styles.trackerContent}>
                    <p className={styles.trackerStepTitle}>En firma del revisor fiscal</p>
                    <p className={styles.trackerStepDesc}>
                      Te avisamos por correo cuando esté firmado.
                    </p>
                  </div>
                </div>

                <div className={styles.trackerItem}>
                  <div className={`${styles.trackerIcon} ${styles.trackerIconPending}`} aria-hidden="true" />
                  <div className={styles.trackerContent}>
                    <p className={styles.trackerStepTitle}>Enviado a {email}</p>
                    <p className={styles.trackerStepDesc}>
                      En PDF, con número consecutivo oficial.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Banner informativo naranja */}
          <div className={styles.infoBanner}>
            {isApproved
              ? 'El comprobante confirma el pago. El documento para tu declaración de renta es el certificado de donación.'
              : isPending
                ? 'Cuando Wompi apruebe la transferencia (puedes simularlo arriba con el botón Approved), se generará tu comprobante descargable.'
                : 'Puedes volver a intentar el pago desde el formulario de donación o cambiar el switch de prueba arriba.'}
          </div>

          {/* Botón de descarga y link volver */}
          <button
            type="button"
            onClick={handleDownload}
            disabled={!isApproved}
            className={styles.downloadBtn}
          >
            {isApproved
              ? 'Descargar comprobante (PDF)'
              : 'Comprobante disponible al aprobarse el pago'}
          </button>

          <Link to="/" className={styles.homeLink}>
            Volver al inicio
          </Link>
        </div>
      </div>
    </main>
  );
};

export default GraciasPage;
