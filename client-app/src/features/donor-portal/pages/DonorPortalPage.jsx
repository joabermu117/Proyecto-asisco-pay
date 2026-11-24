// client-app/src/features/donor-portal/pages/DonorPortalPage.jsx
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Navigate, useLocation, useSearchParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext.jsx';
import styles from './DonorPortalPage.module.css';
import KpiCard from '../../../components/ui/KpiCard.jsx';
import Badge from '../../../components/ui/Badge.jsx';
import { downloadDonationReceiptPdf } from '../../donations/utils/receiptPdfGenerator.js';
import { downloadTaxCertificatePdf } from '../../certificates/utils/taxCertificatePdfGenerator.js';
import { getStoredSignersConfig } from '../../certificates/data/certificatesMock.js';
import {
  DollarIcon,
  HeartIcon,
  CertificateIcon,
  LockIcon,
} from '../../../components/ui/Icons.jsx';

const PRESET_QUOTAS = [30000, 50000, 100000, 200000];

const resolveSponsorshipFrequency = (spon) => {
  if (!spon) return 'MENSUAL';
  const explicit = String(spon.frecuencia || '').toUpperCase();
  if (explicit === 'ANUAL' || explicit === 'ANNUAL') return 'ANUAL';
  const token = String(spon.token_metodo_pago || '').toUpperCase();
  if (token.includes('FRECUENCIA:ANUAL') || token.includes('ANUAL')) return 'ANUAL';
  return 'MENSUAL';
};

const resolveSponsorshipAutoPay = (spon) => {
  if (!spon) return false;
  if (typeof spon.pago_automatico === 'boolean') return spon.pago_automatico;
  const token = String(spon.token_metodo_pago || '').toUpperCase();
  return token.includes('MODE:AUTO') || token.includes('AUTO:TRUE');
};

export const DonorPortalPage = () => {
  const {
    user,
    donor,
    donations,
    sponsorships,
    certificates,
    metrics,
    isAuthenticated,
    isLoading,
    logout,
    changePassword,
    updateSponsorship,
  } = useAuth();

  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Rastrear si el usuario estuvo autenticado en esta vista para redirigir a "/" al cerrar sesión
  const wasAuthenticatedRef = useRef(isAuthenticated);
  useEffect(() => {
    if (isAuthenticated) {
      wasAuthenticatedRef.current = true;
    }
  }, [isAuthenticated]);

  // Tab activo: 'donaciones' | 'padrino' | 'certificados' | 'perfil'
  const activeTab = searchParams.get('tab') || 'donaciones';

  const setTab = (tabName) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tabName);
    setSearchParams(next);
  };

  // Estados del formulario de cambio de clave
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passLoading, setPassLoading] = useState(false);
  const [passError, setPassError] = useState('');
  const [passSuccess, setPassSuccess] = useState('');

  // Estados de modales para suscripciones
  const [cancelModalSponsorship, setCancelModalSponsorship] = useState(null);
  const [editModalSponsorship, setEditModalSponsorship] = useState(null);
  const [editQuota, setEditQuota] = useState('');
  const [editDay, setEditDay] = useState('');
  const [editFrequency, setEditFrequency] = useState('MENSUAL');
  const [reactivateOnSave, setReactivateOnSave] = useState(false);
  const [sponsorshipActionLoading, setSponsorshipActionLoading] = useState(false);
  const [sponsorshipError, setSponsorshipError] = useState('');
  const [sponsorshipSuccess, setSponsorshipSuccess] = useState('');
  const [downloadError, setDownloadError] = useState('');

  // Cálculos de KPIs (antes de cualquier return condicional para cumplir Rules of Hooks)
  const currentYear = new Date().getFullYear();
  const currentYearTotal = useMemo(() => {
    if (!Array.isArray(donations)) return 0;
    return donations
      .filter((d) => {
        const dYear = new Date(d.createdAt).getFullYear();
        const status = (d.estado_transaccion || d.estado || '').toUpperCase();
        return (
          dYear === currentYear &&
          (status === 'APROBADA' || status === 'APROBADO' || status === 'APPROVED')
        );
      })
      .reduce((sum, d) => sum + Number(d.monto || 0), 0);
  }, [donations, currentYear]);

  // Consolidado de certificados para la pestaña
  const allCertificates = useMemo(() => {
    const directCerts = Array.isArray(certificates) ? [...certificates] : [];
    // Si la lista directa está vacía, extraer de donaciones
    if (directCerts.length === 0 && Array.isArray(donations)) {
      donations.forEach((d) => {
        if (Array.isArray(d.certificates)) {
          d.certificates.forEach((c) => {
            directCerts.push({
              ...c,
              referencia: d.referencia,
              monto: d.monto,
              createdAt: d.createdAt,
            });
          });
        }
      });
    }
    return directCerts;
  }, [certificates, donations]);

  // Si no está autenticado y no está cargando:
  // - Si acaba de cerrar sesión, llevar a la página inicial ("/")
  // - Si intentó entrar sin sesión, llevar a "/iniciar-sesion"
  if (!isLoading && !isAuthenticated) {
    if (wasAuthenticatedRef.current) {
      return <Navigate to="/" replace />;
    }
    return <Navigate to="/iniciar-sesion" state={{ from: location }} replace />;
  }

  const totalDonated = metrics?.totalDonado || 0;
  const countDonations = metrics?.cantidadDonaciones || donations?.length || 0;

  const handleLogout = () => {
    wasAuthenticatedRef.current = true;
    logout();
    navigate('/', { replace: true });
  };

  // Abrir modal de edición o reactivación con cambio de monto
  const openEditModal = (spon, shouldReactivate = false) => {
    setSponsorshipError('');
    setSponsorshipSuccess('');
    setEditModalSponsorship(spon);
    setEditQuota(String(spon.cuota_mensual || 50000));
    setEditDay(String(spon.dia_cobro || 5));
    setEditFrequency(resolveSponsorshipFrequency(spon));
    setReactivateOnSave(
      shouldReactivate || (spon.estado || '').toUpperCase() === 'CANCELADA'
    );
  };

  // Manejo de descarga de comprobante de pago inmediato
  const handleDownloadReceipt = (donation) => {
    setDownloadError('');
    try {
      const receiptCert = (donation.certificates || []).find(
        (c) => c.tipo_certificado === 'COMPROBANTE_PAGO'
      );
      const taxCert = (donation.certificates || []).find(
        (c) => c.tipo_certificado === 'CERTIFICADO_TRIBUTARIO'
      );

      const upperRef = String(donation.referencia || '').toUpperCase();
      const isAnnualPadrino =
        donation.frecuencia === 'ANUAL' ||
        upperRef.startsWith('ASISCO-PADA-') ||
        upperRef.startsWith('ASISCO-PADAC-') ||
        resolveSponsorshipFrequency(donation.suscripcion) === 'ANUAL';

      const typeLabel =
        donation.tipo === 'RECURRENTE_PADRINO'
          ? isAnnualPadrino
            ? 'Padrino anual'
            : 'Padrino mensual'
          : donation.tipo === 'EN_ESPECIE'
          ? 'En Especie'
          : 'Donación única';

      downloadDonationReceiptPdf({
        receiptNumber: receiptCert?.numero_consecutivo || `REC-${donation.referencia}`,
        reference: donation.referencia,
        issueDate: donation.createdAt,
        donationTypeLabel: typeLabel,
        paymentMethod: donation.metodo_pago || donation.medio_pago || 'Wompi Colombia',
        amount: Number(donation.monto || 0),
        donorName: donor?.nombre_razon_social || user?.nombre || 'Donante ASISCO',
        donorDocType: donor?.tipo_documento || 'CC',
        donorDocNumber: donor?.numero_documento || '',
        donorEmail: donor?.correo || user?.email || '',
        donorCity: donor?.ciudad || 'Manizales',
        donorPhone: donor?.celular || '',
        wantsCertificate: Boolean(donation.requiere_certificado),
        taxCertificateNumber: taxCert?.numero_consecutivo || undefined,
      });
    } catch {
      setDownloadError(
        'No pudimos generar el comprobante PDF en este momento. Intenta nuevamente.'
      );
    }
  };

  // Manejo de descarga de Certificado Tributario Oficial firmado por el Revisor Fiscal
  const handleDownloadTaxCertificate = (cert, matchingDonation = null) => {
    setDownloadError('');
    try {
      const signersConfig = getStoredSignersConfig();
      const donation =
        matchingDonation ||
        (Array.isArray(donations)
          ? donations.find((d) => d.id === cert.donacion_id)
          : null) ||
        {};

      downloadTaxCertificatePdf({
        consecutivo: cert.numero_consecutivo || 'CERT-ASISCO',
        periodo:
          cert.anio_gravable ||
          (donation.createdAt
            ? new Date(donation.createdAt).getFullYear()
            : new Date().getFullYear()),
        fechaDonacion:
          donation.createdAt || cert.fecha_emision || cert.createdAt,
        fechaFirma:
          cert.fecha_firma || cert.updatedAt || new Date().toISOString(),
        donorName:
          donor?.nombre_razon_social || user?.nombre || 'Donante ASISCO',
        donorDocType: donor?.tipo_documento || 'CC',
        donorDocNumber: donor?.numero_documento || '',
        donationType: donation.tipo === 'EN_ESPECIE' ? 'Especie' : 'Dinero',
        amount: Number(cert.monto_total || donation.monto || cert.monto || 0),
        inKindDescription: donation.descripcion_especie || '',
        accountId: 'davivienda-corriente',
        verificationCode: `ASC-${cert.numero_consecutivo || 'CERT'}`,
        isSigned: Boolean(cert.firmado_por_contador),
        nombreContador:
          cert.nombre_contador || signersConfig.revisorFiscal.nombre,
        cedulaContador:
          cert.cedula_contador || signersConfig.revisorFiscal.cedulaPlaceholder,
        tarjetaProfesionalContador:
          cert.tarjeta_profesional_contador ||
          signersConfig.revisorFiscal.tarjetaProfesionalPlaceholder,
        firmaContadorImagen:
          cert.firma_contador_imagen || signersConfig.revisorFiscal.firmaImagen,
        urlArchivo: cert.url_archivo,
        signersConfig,
      });
    } catch {
      setDownloadError(
        'No pudimos generar el Certificado Tributario en PDF en este momento. Intenta nuevamente.'
      );
    }
  };

  // Manejo de cambio de contraseña
  const handleChangePasswordSubmit = async (e) => {
    e.preventDefault();
    setPassError('');
    setPassSuccess('');

    if (!currentPassword) {
      setPassError('Debes ingresar tu contraseña actual');
      return;
    }
    if (newPassword.length < 8) {
      setPassError('La nueva contraseña debe tener al menos 8 caracteres');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassError('Las nuevas contraseñas no coinciden');
      return;
    }

    setPassLoading(true);
    try {
      await changePassword(currentPassword, newPassword);
      setPassSuccess('¡Contraseña actualizada exitosamente!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPassError(err?.message || 'Error al actualizar la contraseña');
    } finally {
      setPassLoading(false);
    }
  };

  // Manejo de activación/desactivación opcional de pago automático
  const handleToggleAutoPay = async (spon) => {
    const nextAutoPay = !resolveSponsorshipAutoPay(spon);
    setSponsorshipError('');
    setSponsorshipSuccess('');
    setSponsorshipActionLoading(true);
    try {
      await updateSponsorship(spon.id, { pago_automatico: nextAutoPay });
      setSponsorshipSuccess(
        nextAutoPay
          ? 'Pago automático opcional activado para tu Plan Padrino. Puedes desactivarlo nuevamente en cualquier momento.'
          : 'Pago automático desactivado. Ahora solo recibirás un correo recordatorio cuando se aproxime tu próximo aporte.'
      );
    } catch (err) {
      setSponsorshipError(
        err?.message || 'Error al actualizar la preferencia de pago automático.'
      );
    } finally {
      setSponsorshipActionLoading(false);
    }
  };

  // Manejo de pausa y reactivación de suscripción
  const handleToggleSponsorshipStatus = async (spon, newStatus) => {
    setSponsorshipError('');
    setSponsorshipSuccess('');
    setSponsorshipActionLoading(true);
    try {
      await updateSponsorship(spon.id, { estado: newStatus });
      setSponsorshipSuccess(
        newStatus === 'ACTIVA'
          ? '¡Tu Plan Padrino ha sido reactivado exitosamente! Gracias por seguir apoyando a nuestros participantes.'
          : 'Tu suscripción ha sido pausada temporalmente. Puedes reactivarla cuando quieras.'
      );
      setCancelModalSponsorship(null);
    } catch (err) {
      setSponsorshipError(err?.message || 'Error al actualizar el estado de la suscripción.');
    } finally {
      setSponsorshipActionLoading(false);
    }
  };

  // Manejo de cancelación definitiva de suscripción
  const handleConfirmCancelSponsorship = async () => {
    if (!cancelModalSponsorship) return;
    setSponsorshipError('');
    setSponsorshipSuccess('');
    setSponsorshipActionLoading(true);
    try {
      await updateSponsorship(cancelModalSponsorship.id, { estado: 'CANCELADA' });
      setSponsorshipSuccess(
        'Tu suscripción al Plan Padrino ha sido cancelada. Recuerda que puedes reactivarla o ajustar tu monto en cualquier momento.'
      );
      setCancelModalSponsorship(null);
    } catch (err) {
      setSponsorshipError(err?.message || 'Error al cancelar la suscripción.');
    } finally {
      setSponsorshipActionLoading(false);
    }
  };

  // Manejo de guardado de cuota, frecuencia y día de cobro editados (y reactivación si estaba cancelada)
  const handleSaveEditSponsorship = async (e) => {
    e.preventDefault();
    if (!editModalSponsorship) return;
    setSponsorshipError('');
    setSponsorshipSuccess('');

    const numericQuota = Number(editQuota);
    const numericDay = Number(editDay);

    if (isNaN(numericQuota) || numericQuota < 10000) {
      setSponsorshipError('La cuota debe ser de al menos $10.000 COP.');
      return;
    }
    if (isNaN(numericDay) || numericDay < 1 || numericDay > 31) {
      setSponsorshipError('El día de recordatorio debe estar entre 1 y 31.');
      return;
    }

    setSponsorshipActionLoading(true);
    try {
      const payload = {
        cuota_mensual: numericQuota,
        dia_cobro: numericDay,
        frecuencia: editFrequency === 'ANUAL' ? 'ANUAL' : 'MENSUAL',
      };
      if (reactivateOnSave) {
        payload.estado = 'ACTIVA';
      }

      await updateSponsorship(editModalSponsorship.id, payload);
      setSponsorshipSuccess(
        reactivateOnSave
          ? `¡Tu Plan Padrino (${editFrequency === 'ANUAL' ? 'Anual' : 'Mensual'}) ha sido reactivado exitosamente con una cuota de $ ${numericQuota.toLocaleString('es-CO')} COP!`
          : 'Cuota, frecuencia y día de recordatorio actualizados exitosamente.'
      );
      setEditModalSponsorship(null);
      setReactivateOnSave(false);
    } catch (err) {
      setSponsorshipError(err?.message || 'Error al actualizar los datos de la suscripción.');
    } finally {
      setSponsorshipActionLoading(false);
    }
  };

  const donorName = donor?.nombre_razon_social || user?.nombre || 'Donante';

  return (
    <div className={styles.pageContainer}>
      {/* Hero Banner Superior */}
      <section className={styles.heroBanner}>
        <div className={styles.heroContent}>
          <div>
            <h1 className={styles.greeting}>¡Hola, {donorName}!</h1>
            <div className={styles.donorSub}>
              <span>{user?.email}</span>
              {donor?.numero_documento && (
                <span className={styles.donorTag}>
                  {donor.tipo_documento} {donor.numero_documento}
                </span>
              )}
              {metrics?.esPadrinoActivo && (
                <span className={styles.donorTag} style={{ backgroundColor: '#f39200' }}>
                  ★ Padrino Activo
                </span>
              )}
            </div>
          </div>
          <div>
            <button
              type="button"
              className={styles.logoutHeaderBtn}
              onClick={handleLogout}
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </section>

      {/* Barra de pestañas */}
      <nav className={styles.tabsBar} aria-label="Secciones del portal del donante">
        <div className={styles.tabsContainer}>
          <button
            type="button"
            className={`${styles.tabLink} ${activeTab === 'donaciones' ? styles.tabLinkActive : ''}`}
            onClick={() => setTab('donaciones')}
            id="tab-btn-donaciones"
          >
            <DollarIcon size={18} /> Mis Donaciones
          </button>
          <button
            type="button"
            className={`${styles.tabLink} ${activeTab === 'padrino' ? styles.tabLinkActive : ''}`}
            onClick={() => setTab('padrino')}
            id="tab-btn-padrino"
          >
            <HeartIcon size={18} /> Mi Plan Padrino
          </button>
          <button
            type="button"
            className={`${styles.tabLink} ${activeTab === 'certificados' ? styles.tabLinkActive : ''}`}
            onClick={() => setTab('certificados')}
            id="tab-btn-certificados"
          >
            <CertificateIcon size={18} /> Mis Certificados
          </button>
          <button
            type="button"
            className={`${styles.tabLink} ${activeTab === 'perfil' ? styles.tabLinkActive : ''}`}
            onClick={() => setTab('perfil')}
            id="tab-btn-perfil"
          >
            <LockIcon size={18} /> Mi Perfil y Seguridad
          </button>
        </div>
      </nav>

      {/* Contenido principal según la pestaña activa */}
      <main className={styles.mainContainer}>
        {/* ======================= TAB 1: MIS DONACIONES ======================= */}
        {activeTab === 'donaciones' && (
          <div>
            {/* KPI Cards */}
            <div className={styles.kpiGrid}>
              <KpiCard
                value={`$ ${Number(totalDonated).toLocaleString('es-CO')}`}
                label="Total Donado Histórico"
                sublabel="Aportes monetarios aprobados"
                tone="primary"
                icon={<DollarIcon size={24} />}
              />
              <KpiCard
                value={countDonations}
                label="Donaciones Realizadas"
                sublabel="Monetarias y Plan Padrino"
                tone="amber"
                icon={<HeartIcon size={24} />}
              />
              <KpiCard
                value={`$ ${Number(currentYearTotal).toLocaleString('es-CO')}`}
                label={`Aportes del Año ${currentYear}`}
                sublabel="Válidos para deducción de renta"
                tone="purple"
                icon={<CertificateIcon size={24} />}
              />
            </div>

            {/* Tabla de Donaciones */}
            <div className={styles.sectionCard}>
              {downloadError && (
                <div className={styles.alertError} role="alert" style={{ marginBottom: '16px' }}>
                  {downloadError}
                </div>
              )}
              <div className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>Historial de Donaciones</h2>
                  <p className={styles.sectionDesc}>
                    Consulta el registro completo de tus aportes a la Fundación ASISCO, descarga tu
                    comprobante de pago y consulta el estado de tu certificado tributario.
                  </p>
                </div>
                <Link to="/donar" className={styles.ctaBtn}>
                  + Nueva donación
                </Link>
              </div>

              {donations && donations.length > 0 ? (
                <div className={styles.tableWrapper}>
                  <table className={styles.portalTable}>
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Referencia</th>
                        <th>Tipo</th>
                        <th>Monto</th>
                        <th>Estado y Certificación</th>
                        <th>Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {donations.map((don) => {
                        const status = (don.estado_transaccion || don.estado || 'PENDIENTE').toUpperCase();
                        let badgeVariant = 'neutral';
                        if (status === 'APROBADA' || status === 'APROBADO' || status === 'APPROVED') {
                          badgeVariant = 'activo';
                        } else if (status === 'PENDIENTE') {
                          badgeVariant = 'pendiente';
                        }

                        const upperRef = String(don.referencia || '').toUpperCase();
                        const isAnnual =
                          don.frecuencia === 'ANUAL' ||
                          upperRef.startsWith('ASISCO-PADA-') ||
                          upperRef.startsWith('ASISCO-PADAC-') ||
                          resolveSponsorshipFrequency(don.suscripcion) === 'ANUAL';

                        const typeLabel =
                          don.tipo === 'RECURRENTE_PADRINO'
                            ? isAnnual
                              ? 'Plan Padrino (Anual)'
                              : 'Plan Padrino (Mensual)'
                            : don.tipo === 'EN_ESPECIE'
                            ? 'En Especie'
                            : 'Donación Única';

                        const taxCert =
                          (don.certificates || []).find(
                            (c) => c.tipo_certificado === 'CERTIFICADO_TRIBUTARIO'
                          ) ||
                          allCertificates.find(
                            (c) =>
                              c.donacion_id === don.id &&
                              c.tipo_certificado === 'CERTIFICADO_TRIBUTARIO'
                          );
                        const isTaxSigned = Boolean(taxCert?.firmado_por_contador);
                        const isPendingTaxSignature = Boolean(
                          (taxCert || don.requiere_certificado) && !isTaxSigned
                        );

                        return (
                          <tr key={don.id || don.referencia}>
                            <td>
                              {new Date(don.createdAt).toLocaleDateString('es-CO', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </td>
                            <td>
                              <code>{don.referencia}</code>
                            </td>
                            <td>{typeLabel}</td>
                            <td>
                              <strong>
                                {don.monto
                                  ? `$ ${Number(don.monto).toLocaleString('es-CO')}`
                                  : 'En especie'}
                              </strong>
                            </td>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                                <Badge variant={badgeVariant}>{status}</Badge>
                                {isTaxSigned ? (
                                  <span style={{ fontSize: '0.74rem', color: '#1b6d39', fontWeight: 600 }}>
                                    ✓ Certificado firmado por Revisor Fiscal
                                  </span>
                                ) : isPendingTaxSignature ? (
                                  <span style={{ fontSize: '0.74rem', color: '#b45309', fontWeight: 600 }}>
                                    ⏳ Certificado en firma del Revisor Fiscal
                                  </span>
                                ) : null}
                              </div>
                            </td>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-start' }}>
                                <button
                                  type="button"
                                  className={styles.tableActionBtn}
                                  onClick={() => handleDownloadReceipt(don)}
                                >
                                  Descargar comprobante PDF
                                </button>
                                {isTaxSigned && taxCert && (
                                  <button
                                    type="button"
                                    className={styles.tableActionBtn}
                                    style={{ color: '#1b6d39', fontWeight: 700 }}
                                    onClick={() => handleDownloadTaxCertificate(taxCert, don)}
                                  >
                                    Descargar certificado firmado (PDF)
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className={styles.emptyState}>
                  <div className={styles.emptyIcon}>📂</div>
                  <h3 className={styles.emptyTitle}>Aún no tienes donaciones registradas</h3>
                  <p className={styles.emptyText}>
                    Cuando realices un aporte monetario o una donación en especie, podrás consultar
                    el estado y comprobante oficial aquí.
                  </p>
                  <Link to="/donar" className={styles.ctaBtn}>
                    Realizar mi primera donación
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ======================= TAB 2: MI PLAN PADRINO ======================= */}
        {activeTab === 'padrino' && (
          <div>
            {sponsorshipSuccess && (
              <div className={styles.alertSuccess} role="status">
                {sponsorshipSuccess}
              </div>
            )}
            {sponsorshipError && (
              <div className={styles.alertError} role="alert">
                {sponsorshipError}
              </div>
            )}

            <div className={styles.sectionCard}>
              <div className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>Mi Suscripción — Plan Padrino</h2>
                  <p className={styles.sectionDesc}>
                    Autogestión de tu aporte recurrente (mensual o anual) para la protección integral de niños,
                    jóvenes y adultos con síndrome de Down en Manizales.
                  </p>
                </div>
              </div>

              {sponsorships && sponsorships.length > 0 ? (
                sponsorships.map((spon) => {
                  const state = (spon.estado || 'ACTIVA').toUpperCase();
                  const freq = resolveSponsorshipFrequency(spon);
                  const isAnnual = freq === 'ANUAL';
                  const isAutoPay = resolveSponsorshipAutoPay(spon);
                  let badgeVariant = 'activo';
                  if (state === 'PAUSADA') badgeVariant = 'pendiente';
                  if (state === 'CANCELADA') badgeVariant = 'neutral';

                  return (
                    <article key={spon.id} className={styles.sponsorshipCard}>
                      <div className={styles.sponsorshipCardHeader}>
                        <div>
                          <span className={styles.sponsorshipTitle}>
                            {isAnnual ? 'Plan Padrino Anual' : 'Plan Padrino Mensual'}
                          </span>
                        </div>
                        <Badge variant={badgeVariant}>Estado: {state}</Badge>
                      </div>

                      <div className={styles.sponsorshipGrid}>
                        <div className={styles.sponsorshipField}>
                          <div className={styles.sponsorshipFieldLabel}>
                            {isAnnual ? 'Cuota Anual' : 'Cuota Mensual'}
                          </div>
                          <div className={styles.sponsorshipFieldValue}>
                            $ {Number(spon.cuota_mensual).toLocaleString('es-CO')} COP
                          </div>
                        </div>

                        <div className={styles.sponsorshipField}>
                          <div className={styles.sponsorshipFieldLabel}>Frecuencia y Día de Recordatorio</div>
                          <div className={styles.sponsorshipFieldValue}>
                            {isAnnual
                              ? `Anual (Día ${spon.dia_cobro})`
                              : `Mensual (Día ${spon.dia_cobro} de cada mes)`}
                          </div>
                        </div>

                        <div className={styles.sponsorshipField}>
                          <div className={styles.sponsorshipFieldLabel}>Fecha de Inicio</div>
                          <div className={styles.sponsorshipFieldValue}>
                            {new Date(spon.fecha_inicio).toLocaleDateString('es-CO', {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            })}
                          </div>
                        </div>

                        <div className={styles.sponsorshipField}>
                          <div className={styles.sponsorshipFieldLabel}>Modalidad de Aporte</div>
                          <div className={styles.sponsorshipFieldValue}>
                            Recordatorio por correo (sin cobro automático)
                          </div>
                        </div>
                      </div>

                      {state !== 'CANCELADA' && (
                        <div className={styles.autoPayToggleCard}>
                          <div className={styles.autoPayToggleInfo}>
                            <span className={styles.autoPayToggleTitle}>
                              Recordatorio por correo{' '}
                              <span className={styles.autoPayOptionalBadge}>Sin cobro automático</span>
                            </span>
                            <p className={styles.autoPayToggleDesc}>
                              No realizamos cobros automáticos. Cuando se acerque tu fecha de aporte
                              te enviaremos un correo recordatorio para que realices tu donación
                              manualmente si así lo deseas.
                            </p>
                          </div>
                          {/*
                          [PAGO AUTOMÁTICO COMENTADO POR REQUERIMIENTO — reservado para uso futuro]
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isAutoPay}
                            aria-label="Activar o desactivar pago automático opcional"
                            disabled={sponsorshipActionLoading}
                            onClick={() => handleToggleAutoPay(spon)}
                            className={`${styles.autoPaySwitch} ${
                              isAutoPay ? styles.autoPaySwitchOn : ''
                            }`}
                          >
                            <span className={styles.autoPayThumb} />
                          </button>
                          */}
                        </div>
                      )}

                      {state === 'CANCELADA' && (
                        <div className={styles.canceledNotice}>
                          Tu suscripción al Plan Padrino se encuentra cancelada. Puedes volver a
                          activarla en cualquier momento con tu monto actual o elegir un nuevo monto
                          que se ajuste a tus posibilidades.
                        </div>
                      )}

                      {/* Botones de Autogestión */}
                      <div className={styles.sponsorshipActions}>
                        {state === 'ACTIVA' && (
                          <button
                            type="button"
                            className={styles.actionBtnPause}
                            disabled={sponsorshipActionLoading}
                            onClick={() => handleToggleSponsorshipStatus(spon, 'PAUSADA')}
                          >
                            Pausar temporalmente
                          </button>
                        )}

                        {state === 'PAUSADA' && (
                          <button
                            type="button"
                            className={styles.actionBtnReactivate}
                            disabled={sponsorshipActionLoading}
                            onClick={() => handleToggleSponsorshipStatus(spon, 'ACTIVA')}
                          >
                            Reactivar suscripción
                          </button>
                        )}

                        {state === 'CANCELADA' && (
                          <>
                            <button
                              type="button"
                              className={styles.actionBtnReactivate}
                              disabled={sponsorshipActionLoading}
                              onClick={() => handleToggleSponsorshipStatus(spon, 'ACTIVA')}
                            >
                              Reactivar Plan Padrino
                            </button>

                            <button
                              type="button"
                              className={styles.actionBtnEdit}
                              disabled={sponsorshipActionLoading}
                              onClick={() => openEditModal(spon, true)}
                            >
                              Cambiar monto y reactivar
                            </button>
                          </>
                        )}

                        {state !== 'CANCELADA' && (
                          <>
                            <button
                              type="button"
                              className={styles.actionBtnEdit}
                              onClick={() => openEditModal(spon, false)}
                            >
                              Modificar cuota / frecuencia / fecha
                            </button>

                            <button
                              type="button"
                              className={styles.actionBtnCancel}
                              onClick={() => setCancelModalSponsorship(spon)}
                            >
                              Cancelar suscripción
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })
              ) : (
                <div className={styles.promoBanner}>
                  <h3 className={styles.promoTitle}>Conviértete en Padrino ASISCO</h3>
                  <p className={styles.promoText}>
                    El Plan Padrino permite acompañar de forma mensual o anual el crecimiento, educación y nutrición
                    de niños, jóvenes y adultos con síndrome de Down en Caldas. Con tu aporte
                    recurrente aseguras un impacto continuo.
                  </p>
                  <Link
                    to="/donar?tipo=padrino"
                    state={{ donationType: 'padrino', padrinoFrequency: 'monthly' }}
                    className={styles.ctaBtn}
                  >
                    Unirme al Plan Padrino
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ======================= TAB 3: MIS CERTIFICADOS ======================= */}
        {activeTab === 'certificados' && (
          <div className={styles.sectionCard}>
            {downloadError && (
              <div className={styles.alertError} role="alert" style={{ marginBottom: '16px' }}>
                {downloadError}
              </div>
            )}
            <div className={styles.sectionHeader}>
              <div>
                <h2 className={styles.sectionTitle}>Certificados Tributarios y Comprobantes</h2>
                <p className={styles.sectionDesc}>
                  El comprobante de pago se genera de forma inmediata. El Certificado Tributario
                  Oficial (válido ante la DIAN para el descuento del 25%, Art. 257 E.T.) se habilita
                  para descarga tan pronto como el Revisor Fiscal lo firma digitalmente.
                </p>
              </div>
            </div>

            {allCertificates && allCertificates.length > 0 ? (
              <div className={styles.tableWrapper}>
                <table className={styles.portalTable}>
                  <thead>
                    <tr>
                      <th>Consecutivo</th>
                      <th>Tipo</th>
                      <th>Fecha de Emisión / Firma</th>
                      <th>Estado</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allCertificates.map((cert) => {
                      const isTax = cert.tipo_certificado === 'CERTIFICADO_TRIBUTARIO';
                      const isSigned = Boolean(cert.firmado_por_contador);
                      const label = isTax
                        ? 'Certificado Tributario Oficial (Ley 1819)'
                        : 'Comprobante de Pago Inmediato';

                      const displayDate = isTax && isSigned && cert.fecha_firma
                        ? cert.fecha_firma
                        : cert.fecha_emision || cert.createdAt;

                      return (
                        <tr key={cert.id || cert.numero_consecutivo}>
                          <td>
                            <strong>{cert.numero_consecutivo}</strong>
                          </td>
                          <td>{label}</td>
                          <td>
                            {displayDate
                              ? new Date(displayDate).toLocaleDateString('es-CO', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })
                              : 'Al momento del pago'}
                          </td>
                          <td>
                            {isTax ? (
                              isSigned ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', alignItems: 'flex-start' }}>
                                  <Badge variant="activo">Firmado por Revisor Fiscal</Badge>
                                  {cert.nombre_contador && (
                                    <span style={{ fontSize: '0.73rem', color: '#475569' }}>
                                      RF: {cert.nombre_contador}
                                      {cert.tarjeta_profesional_contador
                                        ? ` (${cert.tarjeta_profesional_contador})`
                                        : ''}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <Badge variant="pendiente">
                                  Pendiente de firma del Revisor Fiscal
                                </Badge>
                              )
                            ) : (
                              <Badge variant="enviado">Comprobante generado</Badge>
                            )}
                          </td>
                          <td>
                            {isTax ? (
                              isSigned ? (
                                <button
                                  type="button"
                                  className={styles.tableActionBtn}
                                  onClick={() => handleDownloadTaxCertificate(cert)}
                                >
                                  Descargar Certificado Firmado (PDF)
                                </button>
                              ) : (
                                <span
                                  style={{
                                    fontSize: '0.82rem',
                                    color: '#92400e',
                                    fontWeight: 600,
                                  }}
                                >
                                  ⏳ En proceso de firma por Revisor Fiscal
                                </span>
                              )
                            ) : (
                              <button
                                type="button"
                                className={styles.tableActionBtn}
                                onClick={() => {
                                  const matchingDonation = donations.find(
                                    (d) => d.id === cert.donacion_id
                                  );
                                  if (matchingDonation) {
                                    handleDownloadReceipt(matchingDonation);
                                  } else {
                                    downloadDonationReceiptPdf({
                                      receiptNumber: cert.numero_consecutivo,
                                      reference: cert.referencia || 'ASISCO-DON',
                                      issueDate: cert.fecha_emision || cert.createdAt,
                                      donationTypeLabel: 'Donación ASISCO',
                                      paymentMethod: 'Wompi Colombia',
                                      amount: Number(cert.monto_total || cert.monto || 0),
                                      donorName:
                                        donor?.nombre_razon_social ||
                                        user?.nombre ||
                                        'Donante ASISCO',
                                      donorDocType: donor?.tipo_documento || 'CC',
                                      donorDocNumber: donor?.numero_documento || '',
                                      donorEmail: donor?.correo || user?.email || '',
                                      donorCity: donor?.ciudad || 'Manizales',
                                      donorPhone: donor?.celular || '',
                                      wantsCertificate: true,
                                    });
                                  }
                                }}
                              >
                                Descargar Comprobante (PDF)
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className={styles.emptyState}>
                <div className={styles.emptyIcon}>📜</div>
                <h3 className={styles.emptyTitle}>No tienes certificados emitidos aún</h3>
                <p className={styles.emptyText}>
                  Al realizar una donación se genera tu comprobante de pago de inmediato, y una vez
                  el Revisor Fiscal firme tu certificado tributario podrás descargarlo desde aquí.
                </p>
                <Link to="/donar" className={styles.ctaBtn}>
                  Realizar una donación
                </Link>
              </div>
            )}
          </div>
        )}

        {/* ======================= TAB 4: MI PERFIL Y SEGURIDAD ======================= */}
        {activeTab === 'perfil' && (
          <div>
            <div className={styles.sectionCard}>
              <h2 className={styles.sectionTitle} style={{ marginBottom: '16px' }}>
                Datos de mi Perfil de Donante
              </h2>
              <div className={styles.profileGrid}>
                <div className={styles.profileItem}>
                  <div className={styles.profileItemLabel}>Nombre o Razón Social</div>
                  <div className={styles.profileItemValue}>
                    {donor?.nombre_razon_social || user?.nombre || 'No registrado'}
                  </div>
                </div>

                <div className={styles.profileItem}>
                  <div className={styles.profileItemLabel}>Documento de Identidad</div>
                  <div className={styles.profileItemValue}>
                    {donor?.tipo_documento || 'CC'}: {donor?.numero_documento || 'No registrado'}
                  </div>
                </div>

                <div className={styles.profileItem}>
                  <div className={styles.profileItemLabel}>Correo Electrónico</div>
                  <div className={styles.profileItemValue}>{donor?.correo || user?.email}</div>
                </div>

                <div className={styles.profileItem}>
                  <div className={styles.profileItemLabel}>Teléfono Celular</div>
                  <div className={styles.profileItemValue}>
                    {donor?.celular || 'No registrado'}
                  </div>
                </div>

                <div className={styles.profileItem}>
                  <div className={styles.profileItemLabel}>Ciudad</div>
                  <div className={styles.profileItemValue}>{donor?.ciudad || 'Manizales'}</div>
                </div>

                <div className={styles.profileItem}>
                  <div className={styles.profileItemLabel}>Tipo de Persona</div>
                  <div className={styles.profileItemValue}>
                    {donor?.tipo_persona === 'JURIDICA' ? 'Persona Jurídica (Empresa)' : 'Persona Natural'}
                  </div>
                </div>
              </div>

              {/* Formulario de Cambio de Contraseña */}
              <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '24px' }}>
                <h3 className={styles.sectionTitle} style={{ fontSize: '1.2rem', marginBottom: '8px' }}>
                  Cambiar Contraseña
                </h3>
                <p className={styles.sectionDesc} style={{ marginBottom: '20px' }}>
                  Actualiza tu contraseña de acceso a tu cuenta.
                </p>

                {passSuccess && <div className={styles.alertSuccess}>{passSuccess}</div>}
                {passError && <div className={styles.alertError}>{passError}</div>}

                <form onSubmit={handleChangePasswordSubmit} className={styles.changePassForm}>
                  <div className={styles.formGroup}>
                    <label className={styles.label} htmlFor="cur-pass">
                      Contraseña actual
                    </label>
                    <input
                      id="cur-pass"
                      type="password"
                      className={styles.input}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.label} htmlFor="new-pass">
                      Nueva contraseña (mínimo 8 caracteres)
                    </label>
                    <input
                      id="new-pass"
                      type="password"
                      className={styles.input}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.label} htmlFor="conf-pass">
                      Confirmar nueva contraseña
                    </label>
                    <input
                      id="conf-pass"
                      type="password"
                      className={styles.input}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className={styles.saveBtn}
                    disabled={passLoading}
                    id="btn-change-password"
                  >
                    {passLoading ? 'Actualizando...' : 'Guardar nueva contraseña'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Modal de Confirmación con Mensaje Disuasorio para Cancelar Suscripción */}
      {cancelModalSponsorship && (
        <div className={styles.modalBackdrop}>
          <div className={`${styles.modalCard} ${styles.modalCardWide}`} role="dialog" aria-modal="true">
            <h3 className={styles.modalTitle}>
              ¡Gracias por transformar vidas junto a ASISCO! 💚
            </h3>

            <div className={styles.dissuasiveBox}>
              <p className={styles.dissuasiveLead}>
                Antes de cancelar tu <strong>Plan Padrino</strong> de{' '}
                <strong>
                  $ {Number(cancelModalSponsorship.cuota_mensual).toLocaleString('es-CO')} COP
                </strong>
                , queremos agradecerte de corazón por cada aporte que has brindado.
              </p>
              <p className={styles.dissuasiveText}>
                <strong>¿Por qué tu donación es tan importante?</strong> Gracias a tu apoyo constante,
                niños, jóvenes y adultos con síndrome de Down en Manizales acceden mes a mes a{' '}
                <strong>
                  educación no formal, estimulación temprana, terapias de fonoaudiología y terapia
                  ocupacional, así como programas culturales, recreativos y deportivos
                </strong>
                . Tu aporte recurrente es el pilar que permite que ningún participante interrumpa su
                proceso de desarrollo integral.
              </p>
              <p className={styles.dissuasiveText}>
                Si tu situación actual ha cambiado, <strong>no tienes que retirarte por completo</strong>:
                puedes disminuir el valor de tu cuota o pausar tu suscripción temporalmente.
              </p>

              <div className={styles.dissuasiveAlternatives}>
                <button
                  type="button"
                  className={styles.altActionBtn}
                  onClick={() => {
                    const target = cancelModalSponsorship;
                    setCancelModalSponsorship(null);
                    openEditModal(target, false);
                  }}
                >
                  Cambiar o reducir mi cuota
                </button>
                {(cancelModalSponsorship.estado || '').toUpperCase() === 'ACTIVA' && (
                  <button
                    type="button"
                    className={styles.altPauseBtn}
                    disabled={sponsorshipActionLoading}
                    onClick={() => handleToggleSponsorshipStatus(cancelModalSponsorship, 'PAUSADA')}
                  >
                    Pausar temporalmente mi plan
                  </button>
                )}
              </div>
            </div>

            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.modalConfirmBtn}
                onClick={() => setCancelModalSponsorship(null)}
              >
                Conservar mi Plan Padrino
              </button>
              <button
                type="button"
                className={styles.modalDangerBtn}
                disabled={sponsorshipActionLoading}
                onClick={handleConfirmCancelSponsorship}
              >
                {sponsorshipActionLoading
                  ? 'Cancelando...'
                  : 'Estoy seguro de cancelar suscripción'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para Editar Cuota / Frecuencia / Día de Cobro o Reactivar Plan Padrino */}
      {editModalSponsorship && (
        <div className={styles.modalBackdrop}>
          <div className={styles.modalCard} role="dialog" aria-modal="true">
            <h3 className={styles.modalTitle}>
              {reactivateOnSave
                ? 'Reactivar y ajustar mi Plan Padrino'
                : 'Modificar mi Plan Padrino'}
            </h3>
            <p className={styles.modalText}>
              {reactivateOnSave
                ? 'Elige la frecuencia, el monto con el que deseas reactivar tu suscripción y el día de recordatorio para tus aportes.'
                : 'Ajusta la frecuencia (mensual o anual), el valor de tu cuota o el día de recordatorio según tu comodidad.'}
            </p>
            <form onSubmit={handleSaveEditSponsorship}>
              <div className={styles.formGroup}>
                <label className={styles.label}>Frecuencia del Plan Padrino</label>
                <div className={styles.presetQuotasRow}>
                  <button
                    type="button"
                    className={`${styles.presetQuotaChip} ${
                      editFrequency === 'MENSUAL' ? styles.presetQuotaChipActive : ''
                    }`}
                    onClick={() => setEditFrequency('MENSUAL')}
                  >
                    Mensual
                  </button>
                  <button
                    type="button"
                    className={`${styles.presetQuotaChip} ${
                      editFrequency === 'ANUAL' ? styles.presetQuotaChipActive : ''
                    }`}
                    onClick={() => setEditFrequency('ANUAL')}
                  >
                    Anual
                  </button>
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="modal-quota">
                  {editFrequency === 'ANUAL' ? 'Cuota Anual ($ COP)' : 'Cuota Mensual ($ COP)'}
                </label>
                <div className={styles.presetQuotasRow}>
                  {PRESET_QUOTAS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`${styles.presetQuotaChip} ${
                        Number(editQuota) === preset ? styles.presetQuotaChipActive : ''
                      }`}
                      onClick={() => setEditQuota(String(preset))}
                    >
                      $ {preset.toLocaleString('es-CO')}
                    </button>
                  ))}
                </div>
                <input
                  id="modal-quota"
                  type="number"
                  min="10000"
                  step="5000"
                  className={styles.input}
                  value={editQuota}
                  onChange={(e) => setEditQuota(e.target.value)}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="modal-day">
                  Día de recordatorio (1 al 31)
                </label>
                <input
                  id="modal-day"
                  type="number"
                  min="1"
                  max="31"
                  className={styles.input}
                  value={editDay}
                  onChange={(e) => setEditDay(e.target.value)}
                  required
                />
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.modalCancelBtn}
                  onClick={() => {
                    setEditModalSponsorship(null);
                    setReactivateOnSave(false);
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={styles.modalConfirmBtn}
                  disabled={sponsorshipActionLoading}
                >
                  {sponsorshipActionLoading
                    ? 'Guardando...'
                    : reactivateOnSave
                    ? 'Reactivar y guardar cambios'
                    : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DonorPortalPage;
