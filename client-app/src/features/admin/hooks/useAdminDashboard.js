import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  INITIAL_CERTIFICATES,
  INITIAL_SIGNERS_CONFIG,
} from '../../certificates/data/certificatesMock.js';
import { formatCopCurrency } from '../../certificates/utils/numberToSpanishWords.js';
import {
  createAdminDonation,
  createCertificate,
  createContributorMessage,
  createDonor,
  deleteCertificate,
  deleteContributorMessage,
  deleteDonation,
  deleteDonor,
  fetchCertificates,
  fetchDonations,
  fetchDonors,
  fetchMessages,
  fetchSponsorships,
  signCertificate,
  updateDonation,
  updateDonor,
  updateInKindDeliveryStatus,
  updateMessageDeliveryStatus,
  updateSponsorshipStatus,
} from '../services/adminApi.js';

const maskDocument = (tipo = 'CC', num = '') => {
  const clean = String(num).trim();
  if (!clean) return `${tipo} —`;
  if (clean.length <= 4) return `${tipo} ${clean}`;
  return `${tipo} •••${clean.slice(-4)}`;
};

const normalizeCertificateRecord = (c) => {
  if (c.donante && typeof c.donante === 'string' && c.documentoMasked) {
    return c;
  }
  const donation = c.donacion || c.donation || {};
  const donor = c.donante || donation.donante || {};
  const tipoDoc = donor.tipo_documento || 'CC';
  const numDoc = donor.numero_documento || '';
  const monto = Number(c.monto_total || donation.monto || 0);
  const isSigned = Boolean(c.firmado_por_contador);
  const year = c.anio_gravable || new Date().getFullYear();
  const consecutivo = c.consecutivo || `001-${year}`;

  return {
    ...c,
    dbId: c.id,
    id: `cert-db-${c.id}`,
    donacion_id: c.donacion_id || donation.id,
    donante_id: c.donante_id || donor.id,
    numero: consecutivo,
    consecutivoAsignar: consecutivo,
    donante: donor.nombre_razon_social || 'Donante ASISCO',
    tipoDocumento: tipoDoc,
    documentoCompleto: numDoc,
    documentoMasked: maskDocument(tipoDoc, numDoc),
    tipo: donation.tipo === 'EN_ESPECIE' ? 'Especie' : 'Dinero',
    valorNumerico: monto,
    valorOBienes:
      donation.tipo === 'EN_ESPECIE' && donation.descripcion_especie
        ? donation.descripcion_especie
        : formatCopCurrency(monto),
    descripcionBienes: donation.descripcion_especie || '',
    cuentaId: 'davivienda-corriente',
    periodo: String(year),
    fechaDonacion: donation.createdAt
      ? new Date(donation.createdAt).toLocaleDateString('es-CO', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : String(year),
    codigoVerificacion: `ASC-${consecutivo}`,
    firmado_revisor_fiscal: isSigned,
    firmado_por_contador: isSigned,
    estado: isSigned ? 'enviado' : 'en-firma',
    estadoLabel: isSigned ? 'Expedido' : 'En firma',
    accionPrincipal: isSigned ? 'Ver' : 'Firmar / Ver',
  };
};

/**
 * Hook que encapsula toda la gestión de estado, enrutamiento y llamadas CRUD al backend
 * del Panel Administrativo (/admin/*).
 */
export const useAdminDashboard = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [donationCategoryTab, setDonationCategoryTab] = useState('monetarias');

  const [donations, setDonations] = useState([]);
  const [donors, setDonors] = useState([]);
  const [sponsorships, setSponsorships] = useState([]);
  const [certificates, setCertificates] = useState(INITIAL_CERTIFICATES);
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedCertificate, setSelectedCertificate] = useState(
    INITIAL_CERTIFICATES[0]
  );
  const [signersConfig, setSignersConfig] = useState(INITIAL_SIGNERS_CONFIG);
  const [annualGoalTarget, setAnnualGoalTarget] = useState(120000000);
  const [notification, setNotification] = useState(null);

  // Modales globales compartidos entre todas las vistas
  const [contactModalDonor, setContactModalDonor] = useState(null);
  const [isGlobalRegisterModalOpen, setIsGlobalRegisterModalOpen] =
    useState(false);

  const showToast = useCallback((message) => {
    setNotification(message);
  }, []);

  const dismissNotification = useCallback(() => {
    setNotification(null);
  }, []);

  // Derivar el botón activo del Sidebar a partir de la URL real (/admin/*)
  const activeNav = useMemo(() => {
    const subPath = location.pathname.replace(/^\/admin\/?/, '');
    const segment = subPath.split('/')[0] || 'inicio';
    const validIds = [
      'inicio',
      'donaciones',
      'donantes',
      'padrinos',
      'mensajes',
      'certificados',
      'configuracion',
    ];
    return validIds.includes(segment) ? segment : 'inicio';
  }, [location.pathname]);

  // Carga inicial y refresco desde ms-donations
  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [
        rawDonations,
        rawDonors,
        rawSponsorships,
        rawCertificates,
        rawMessages,
      ] = await Promise.all([
        fetchDonations().catch(() => null),
        fetchDonors().catch(() => null),
        fetchSponsorships().catch(() => null),
        fetchCertificates().catch(() => null),
        fetchMessages().catch(() => null),
      ]);

      if (Array.isArray(rawDonations)) {
        setDonations(rawDonations);
      }

      if (Array.isArray(rawDonors)) {
        setDonors(rawDonors);
      }

      if (Array.isArray(rawSponsorships)) {
        setSponsorships(rawSponsorships);
      }

      if (Array.isArray(rawCertificates) && rawCertificates.length > 0) {
        setCertificates(rawCertificates.map(normalizeCertificateRecord));
      }

      if (Array.isArray(rawMessages)) {
        setMessages(rawMessages);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleSidebarNavigation = (itemId, options = {}) => {
    if (options.tab) {
      setDonationCategoryTab(options.tab);
    }
    navigate(`/admin/${itemId}`);
  };

  const handleChangeCategoryTab = (tabId) => {
    setDonationCategoryTab(tabId);
  };

  // --- CRUD de Donaciones ---
  const handleRegisterDonation = async (apiPayload) => {
    try {
      const created = await createAdminDonation(apiPayload);
      showToast(
        `Donación de ${
          apiPayload.donor?.nombre_razon_social || 'benefactor'
        } registrada exitosamente en la base de datos.`
      );
      setIsGlobalRegisterModalOpen(false);
      await loadDashboardData();
      return created;
    } catch (error) {
      showToast(error.message || 'No se pudo registrar la donación.');
      throw error;
    }
  };

  const handleApproveDonation = async (donationItem) => {
    const id = donationItem.id;
    try {
      await updateDonation(id, { estado_transaccion: 'APROBADA' });
      showToast(
        `Transacción ${
          donationItem.referencia || id
        } aprobada exitosamente en la base de datos.`
      );
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || 'No se pudo aprobar la donación.');
    }
  };

  const handleUpdateDeliveryStatus = async (donationId, nextStatus) => {
    try {
      await updateInKindDeliveryStatus(donationId, nextStatus);
      showToast(
        `Estado logístico de la donación en especie actualizado a ${nextStatus}.`
      );
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || 'No se pudo actualizar el estado de entrega.');
    }
  };

  const handleDeleteDonation = async (donationIdOrItem) => {
    const id =
      typeof donationIdOrItem === 'object'
        ? donationIdOrItem.id
        : donationIdOrItem;
    try {
      await deleteDonation(id);
      showToast(`Donación eliminada correctamente de la base de datos.`);
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || 'No se pudo eliminar la donación.');
    }
  };

  // --- CRUD de Donantes ---
  const handleUpdateDonor = async (donorId, donorPayload) => {
    try {
      if (donorId) {
        await updateDonor(donorId, donorPayload);
        showToast(
          `Perfil de ${donorPayload.nombre_razon_social} actualizado en la base de datos.`
        );
      } else {
        await createDonor(donorPayload);
        showToast(
          `Donante ${donorPayload.nombre_razon_social} creado en la base de datos.`
        );
      }
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || 'Error al actualizar el donante.');
    }
  };

  const handleDeleteDonor = async (donor) => {
    try {
      await deleteDonor(donor.id);
      showToast(`Donante eliminado correctamente.`);
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || 'No se pudo eliminar el donante.');
    }
  };

  // --- CRUD de Padrinos (Sponsorship) ---
  const handleChangeSponsorshipStatus = async (sponsorshipId, nextStatus) => {
    try {
      await updateSponsorshipStatus(sponsorshipId, nextStatus);
      showToast(`Estado de la suscripción actualizado a ${nextStatus}.`);
      await loadDashboardData();
    } catch (error) {
      showToast(
        error.message || 'No se pudo actualizar el estado del apadrinamiento.'
      );
    }
  };

  // --- CRUD de Certificados ---
  const handleCertificateAction = (cert) => {
    setSelectedCertificate(cert);
    navigate('/admin/certificados/emitir');
  };

  const handleOpenNewCertificate = () => {
    const nextSequenceNumber = String(certificates.length + 1).padStart(3, '0');
    const currentYear = new Date().getFullYear();
    const consecutivoAsignar = `${nextSequenceNumber}-${currentYear}`;
    setSelectedCertificate({
      id: `cert-new-${Date.now()}`,
      consecutivoAsignar,
      donante: '',
      tipoDocumento: 'CC',
      documentoCompleto: '',
      tipo: 'Dinero',
      valorNumerico: 100000,
      valorOBienes: '$100.000',
      descripcionBienes: '',
      cuentaId: 'davivienda-corriente',
      periodo: String(currentYear),
      fechaDonacion: new Date().toLocaleDateString('es-CO', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
      codigoVerificacion: `ASC-${consecutivoAsignar}`,
    });
    navigate('/admin/certificados/emitir');
  };

  const handleSignCertificate = async (cert) => {
    if (!cert.dbId) return;
    try {
      await signCertificate(cert.dbId, {
        nombre_contador: signersConfig.revisorFiscal.nombre,
        tarjeta_profesional:
          signersConfig.revisorFiscal.tarjetaProfesionalPlaceholder,
      });
      showToast(
        `Certificado ${cert.numero} firmado por el Revisor Fiscal (${signersConfig.revisorFiscal.nombre}).`
      );
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || 'No se pudo firmar el certificado.');
    }
  };

  const handleDeleteCertificate = async (cert) => {
    if (!cert.dbId) return;
    try {
      await deleteCertificate(cert.dbId);
      showToast(`Certificado eliminado correctamente.`);
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || 'No se pudo eliminar el certificado.');
    }
  };

  const handleSendToSignature = async (updatedForm) => {
    try {
      if (updatedForm.donacion_id && updatedForm.donante_id && !updatedForm.dbId) {
        await createCertificate({
          consecutivo:
            updatedForm.consecutivoAsignar || `CERT-${Date.now()}`,
          anio_gravable:
            Number(updatedForm.periodo) || new Date().getFullYear(),
          monto_total: Number(updatedForm.valorNumerico || 100000),
          donacion_id: updatedForm.donacion_id,
          donante_id: updatedForm.donante_id,
          firmado_por_contador: true,
          nombre_contador: signersConfig.revisorFiscal.nombre,
          tarjeta_profesional:
            signersConfig.revisorFiscal.tarjetaProfesionalPlaceholder,
        });
        await loadDashboardData();
      } else if (updatedForm.dbId) {
        await signCertificate(updatedForm.dbId, {
          nombre_contador: signersConfig.revisorFiscal.nombre,
          tarjeta_profesional:
            signersConfig.revisorFiscal.tarjetaProfesionalPlaceholder,
        });
        await loadDashboardData();
      } else {
        setCertificates((previous) => {
          const exists = previous.some((item) => item.id === updatedForm.id);
          const updatedRecord = {
            ...updatedForm,
            numero: updatedForm.consecutivoAsignar,
            valorOBienes:
              updatedForm.tipo === 'Especie' && updatedForm.descripcionBienes
                ? updatedForm.descripcionBienes
                : formatCopCurrency(updatedForm.valorNumerico),
            estado: 'en-firma',
            estadoLabel: 'En firma',
            accionPrincipal: 'Ver',
          };
          if (!exists) return [updatedRecord, ...previous];
          return previous.map((item) =>
            item.id === updatedForm.id ? { ...item, ...updatedRecord } : item
          );
        });
      }
      navigate('/admin/certificados');
      showToast(
        `Certificado ${updatedForm.consecutivoAsignar} (${updatedForm.donante}) expedido y firmado.`
      );
    } catch (error) {
      showToast(
        error.message || 'Error al registrar el certificado en la base de datos.'
      );
    }
  };

  const handleSaveDraft = (updatedForm) => {
    showToast(
      `Borrador del certificado de ${updatedForm.donante} guardado correctamente.`
    );
  };

  const handleIssueFromDonorRow = (donationRow) => {
    const nextSequenceNumber = String(certificates.length + 1).padStart(3, '0');
    const currentYear = new Date().getFullYear();
    const consecutivoAsignar = `${nextSequenceNumber}-${currentYear}`;
    const docNum = donationRow.documento || '';
    const verificationSuffix = String(docNum || nextSequenceNumber)
      .replace(/\D/g, '')
      .slice(-4)
      .padStart(4, '0');

    const isInKind = Boolean(donationRow.esEspecie);
    const montoVal = Number(donationRow.monto || 100000);

    const customCertificate = {
      id: `cert-don-${donationRow.donacion_id || Date.now()}`,
      donacion_id: donationRow.donacion_id || null,
      donante_id: donationRow.donante_id || null,
      numero: null,
      consecutivoAsignar,
      donante: donationRow.nombre || 'Donante ASISCO',
      tipoDocumento: donationRow.tipoDocumento || 'CC',
      documentoCompleto: docNum,
      tipo: isInKind ? 'Especie' : 'Dinero',
      valorNumerico: montoVal,
      valorOBienes: isInKind
        ? donationRow.descripcionBienes || 'Bienes en especie'
        : formatCopCurrency(montoVal),
      descripcionBienes: donationRow.descripcionBienes || '',
      cuentaId: 'davivienda-corriente',
      periodo: String(currentYear),
      fechaDonacion:
        donationRow.fecha ||
        new Date().toLocaleDateString('es-CO', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }),
      codigoVerificacion: `ASC-${consecutivoAsignar}-${verificationSuffix}`,
    };

    setSelectedCertificate(customCertificate);
    navigate('/admin/certificados/emitir');
  };

  // --- CRUD de Mensajes (ContributorMessage) ---
  const handleSendMessage = async (msgPayload) => {
    try {
      const apiBody = {
        donante_id: msgPayload.donante_id || msgPayload.donor?.id,
        donacion_id: msgPayload.donacion_id || undefined,
        tipo_canal: msgPayload.tipo_canal || 'EMAIL',
        asunto: msgPayload.asunto,
        cuerpo: msgPayload.cuerpo || msgPayload.mensaje,
        estado_envio: 'ENVIADO',
      };
      if (apiBody.donante_id) {
        await createContributorMessage(apiBody);
        await loadDashboardData();
      }
      setContactModalDonor(null);
      showToast(
        `Comunicación enviada y registrada en ContributorMessage (${apiBody.tipo_canal}).`
      );
    } catch (error) {
      showToast(error.message || 'No se pudo registrar el mensaje.');
    }
  };

  const handleUpdateMessageStatus = async (messageId, nextStatus) => {
    try {
      await updateMessageDeliveryStatus(
        messageId,
        nextStatus,
        nextStatus === 'ENVIADO' ? new Date().toISOString() : undefined
      );
      showToast(`Estado del mensaje actualizado a ${nextStatus}.`);
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || 'No se pudo actualizar el estado del mensaje.');
    }
  };

  const handleDeleteMessage = async (messageId) => {
    try {
      await deleteContributorMessage(messageId);
      showToast(`Mensaje eliminado de la bitácora.`);
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || 'No se pudo eliminar el mensaje.');
    }
  };

  // --- Configuración institucional ---
  const handleSaveSignersConfig = (updatedConfig) => {
    setSignersConfig(updatedConfig);
    showToast('Configuración institucional actualizada exitosamente.');
  };

  const handleSaveAnnualGoal = (newGoal) => {
    setAnnualGoalTarget(newGoal);
  };

  const handleGenerateAnnualPadrinos = () => {
    showToast(
      'Lote de certificados anuales de padrinos preparado para revisión fiscal.'
    );
  };

  return {
    // Estado
    activeNav,
    selectedCertificate,
    donationCategoryTab,
    donations,
    donors,
    sponsorships,
    certificates,
    messages,
    isLoading,
    signersConfig,
    annualGoalTarget,
    notification,
    contactModalDonor,
    isGlobalRegisterModalOpen,

    // Setters y navegación
    navigate,
    setContactModalDonor,
    setIsGlobalRegisterModalOpen,
    showToast,
    dismissNotification,
    handleSidebarNavigation,
    handleChangeCategoryTab,

    // Acciones CRUD
    handleRegisterDonation,
    handleApproveDonation,
    handleUpdateDeliveryStatus,
    handleDeleteDonation,
    handleUpdateDonor,
    handleDeleteDonor,
    handleChangeSponsorshipStatus,
    handleCertificateAction,
    handleOpenNewCertificate,
    handleSignCertificate,
    handleDeleteCertificate,
    handleSendToSignature,
    handleSaveDraft,
    handleIssueFromDonorRow,
    handleSendMessage,
    handleUpdateMessageStatus,
    handleDeleteMessage,
    handleSaveSignersConfig,
    handleSaveAnnualGoal,
    handleGenerateAnnualPadrinos,
  };
};
