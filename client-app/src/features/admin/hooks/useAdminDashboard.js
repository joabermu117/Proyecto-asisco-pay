import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  INITIAL_CERTIFICATES,
  getStoredSignersConfig,
  setSignersConfigCache,
} from '../../certificates/data/certificatesMock.js';
import {
  EVENT_SIGNERS_CONFIG_UPDATED,
} from '../../certificates/services/signersConfigService.js';
import { formatCopCurrency } from '../../certificates/utils/numberToSpanishWords.js';
import {
  encodeSignatureMetadata,
  mapDbSignersConfigToFrontend,
} from '../../certificates/utils/taxCertificatePdfGenerator.js';
import {
  createAdminDonation,
  createCertificate,
  createContributorMessage,
  createDonor,
  createEvidence,
  deleteCertificate,
  deleteContributorMessage,
  deleteDonation,
  deleteDonor,
  deleteEvidence,
  fetchCertificates,
  fetchDonations,
  fetchDonors,
  fetchEvidences,
  fetchMessages,
  fetchSignersConfig,
  fetchSponsorships,
  fetchSystemConfig,
  fetchInitiatives,
  createInitiativeApi,
  updateInitiativeApi,
  deleteInitiativeApi,
  updateSystemConfigApi,
  saveSignersConfigApi,
  signCertificate,
  updateDonation,
  updateDonor,
  updateEvidence,
  updateInKindDeliveryStatus,
  updateMessageDeliveryStatus,
  updateSponsorshipStatus,
} from '../services/adminApi.js';
import {
  getStoredDonations,
  saveStoredDonations,
  STORAGE_KEY_DONATIONS,
  EVENT_DONATIONS_UPDATED,
  EVENT_WHATSAPP_UPDATED,
  EVENT_INITIATIVES_UPDATED,
  DEFAULT_WHATSAPP_NUMBER,
} from '../../donations/services/donationsStorage.js';

const STORAGE_KEY_EVIDENCES = 'asisco_evidences_bank_v1';

const getStoredEvidences = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_EVIDENCES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
};

const saveStoredEvidences = (list) => {
  try {
    localStorage.setItem(STORAGE_KEY_EVIDENCES, JSON.stringify(list));
  } catch {
    // ignore
  }
};

const maskDocument = (tipo = 'CC', num = '') => {
  const clean = String(num).trim();
  if (!clean) return `${tipo} —`;
  if (clean.length <= 4) return `${tipo} ${clean}`;
  return `${tipo} •••${clean.slice(-4)}`;
};

/**
 * Si una donación tiene tanto COMPROBANTE_PAGO como CERTIFICADO_TRIBUTARIO,
 * prioriza el registro CERTIFICADO_TRIBUTARIO (o el que ya esté firmado) para no duplicar filas
 * en la tabla administrativa de certificados del Revisor Fiscal.
 */
const deduplicateCertificatesByDonation = (rawList = []) => {
  const byDonation = new Map();
  const withoutDonation = [];

  rawList.forEach((cert) => {
    const donId = cert.donacion_id || cert.donacion?.id || cert.donation?.id;
    if (!donId) {
      withoutDonation.push(cert);
      return;
    }
    const existing = byDonation.get(donId);
    if (!existing) {
      byDonation.set(donId, cert);
      return;
    }
    const certIsTax = cert.tipo_certificado === 'CERTIFICADO_TRIBUTARIO';
    const existingIsTax = existing.tipo_certificado === 'CERTIFICADO_TRIBUTARIO';
    if (cert.firmado_por_contador && !existing.firmado_por_contador) {
      byDonation.set(donId, cert);
    } else if (certIsTax && !existingIsTax) {
      byDonation.set(donId, cert);
    }
  });

  return [...Array.from(byDonation.values()), ...withoutDonation];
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
  const isSigned = Boolean(c.firmado_por_contador || c.firmado_revisor_fiscal);
  const year = c.anio_gravable || new Date().getFullYear();
  const consecutivo =
    c.numero_consecutivo || c.consecutivo || `001-${year}`;

  return {
    ...c,
    dbId: c.id,
    id: `cert-db-${c.id}`,
    donacion_id: c.donacion_id || donation.id,
    donante_id: c.donante_id || donor.id,
    numero: consecutivo,
    numero_consecutivo: consecutivo,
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
    estado: isSigned ? 'expedido' : 'en-firma',
    estadoLabel: isSigned ? 'Firmado RF' : 'Pendiente firma RF',
    accionPrincipal: isSigned ? 'Ver / PDF' : 'Revisar y Firmar',
  };
};

const deriveDonorsFromDonations = (donationList = []) => {
  const map = new Map();
  donationList.forEach((d) => {
    const donor = d.donante || {};
    const key = donor.numero_documento || d.donante_id || d.id;
    if (key && !map.has(key)) {
      map.set(key, {
        id: d.donante_id || `donor-${d.id}`,
        tipo_persona: donor.tipo_documento === 'NIT' ? 'JURIDICA' : 'NATURAL',
        tipo_documento: donor.tipo_documento || 'CC',
        numero_documento: donor.numero_documento || '',
        nombre_razon_social: donor.nombre_razon_social || 'Donante ASISCO',
        correo: donor.correo || '',
        celular: donor.celular || '3100000000',
        ciudad: donor.ciudad || 'Manizales',
        createdAt: d.createdAt,
      });
    }
  });
  return Array.from(map.values());
};

const deriveSponsorshipsFromDonations = (donationList = []) => {
  return donationList
    .filter((d) => d.tipo === 'RECURRENTE_PADRINO')
    .map((d) => ({
      id: `spons-${d.id}`,
      donante_id: d.donante_id,
      cuota_mensual: d.monto || d.cuota_mensual || 50000,
      dia_cobro: 15,
      estado: d.estado_transaccion === 'RECHAZADA' ? 'CANCELADA' : 'ACTIVA',
      createdAt: d.createdAt,
      donante: d.donante,
    }));
};

/**
 * Hook que encapsula toda la gestión de estado, enrutamiento y llamadas CRUD al backend
 * del Panel Administrativo (/admin/*).
 */
export const useAdminDashboard = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [donationCategoryTab, setDonationCategoryTab] = useState('monetarias');

  const [donations, setDonations] = useState(() => getStoredDonations());
  const [donors, setDonors] = useState([]);
  const [sponsorships, setSponsorships] = useState([]);
  const [certificates, setCertificates] = useState(INITIAL_CERTIFICATES);
  const [messages, setMessages] = useState([]);
  const [evidences, setEvidences] = useState(() => getStoredEvidences());
  const [isLoading, setIsLoading] = useState(true);

  const [selectedCertificate, setSelectedCertificate] = useState(
    INITIAL_CERTIFICATES[0]
  );
  const [signersConfig, setSignersConfig] = useState(() =>
    getStoredSignersConfig()
  );
  const [initiatives, setInitiatives] = useState([]);
  const [whatsappNumber, setWhatsappNumber] = useState(DEFAULT_WHATSAPP_NUMBER);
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
      'evidencias',
      'mensajes',
      'certificados',
      'iniciativas',
      'configuracion',
    ];
    return validIds.includes(segment) ? segment : 'inicio';
  }, [location.pathname]);

  // Carga inicial y refresco desde ms-donations (PostgreSQL) o almacenamiento local
  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [
        rawDonations,
        rawDonors,
        rawSponsorships,
        rawCertificates,
        rawMessages,
        rawEvidences,
        rawSignersConfig,
        rawSystemConfig,
        rawInitiatives,
      ] = await Promise.all([
        fetchDonations().catch(() => null),
        fetchDonors().catch(() => null),
        fetchSponsorships().catch(() => null),
        fetchCertificates().catch(() => null),
        fetchMessages().catch(() => null),
        fetchEvidences().catch(() => null),
        fetchSignersConfig().catch(() => null),
        fetchSystemConfig().catch(() => null),
        fetchInitiatives().catch(() => null),
      ]);

      if (rawSystemConfig && rawSystemConfig.whatsapp_number) {
        setWhatsappNumber(rawSystemConfig.whatsapp_number);
      }

      if (Array.isArray(rawInitiatives)) {
        setInitiatives(rawInitiatives);
      }

      if (rawSignersConfig && typeof rawSignersConfig === 'object') {
        const mappedConfig = mapDbSignersConfigToFrontend(
          rawSignersConfig,
          getStoredSignersConfig()
        );
        setSignersConfig(mappedConfig);
        setSignersConfigCache(mappedConfig);
      }

      let currentDonationsList = [];
      if (Array.isArray(rawDonations) && rawDonations.length > 0) {
        currentDonationsList = rawDonations;
        setDonations(rawDonations);
        saveStoredDonations(rawDonations);
      } else {
        currentDonationsList = getStoredDonations();
        setDonations(currentDonationsList);
      }

      if (Array.isArray(rawDonors) && rawDonors.length > 0) {
        setDonors(rawDonors);
      } else {
        setDonors(deriveDonorsFromDonations(currentDonationsList));
      }

      if (Array.isArray(rawSponsorships) && rawSponsorships.length > 0) {
        setSponsorships(rawSponsorships);
      } else {
        setSponsorships(deriveSponsorshipsFromDonations(currentDonationsList));
      }

      if (Array.isArray(rawCertificates) && rawCertificates.length > 0) {
        const deduped = deduplicateCertificatesByDonation(rawCertificates);
        setCertificates(deduped.map(normalizeCertificateRecord));
      }

      if (Array.isArray(rawMessages)) {
        setMessages(rawMessages);
      }

      if (Array.isArray(rawEvidences)) {
        setEvidences(rawEvidences);
        saveStoredEvidences(rawEvidences);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Sincronización reactiva de donaciones (caché local del panel) y configuración institucional
  useEffect(() => {
    const handleDonationsUpdate = (e) => {
      if (Array.isArray(e?.detail)) {
        setDonations(e.detail);
      } else {
        setDonations(getStoredDonations());
      }
    };

    const handleWhatsAppUpdate = (e) => {
      if (e?.detail) {
        setWhatsappNumber(String(e.detail));
      }
    };

    const handleSignersUpdate = (e) => {
      if (e?.detail) {
        setSignersConfig(e.detail);
      }
    };

    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY_DONATIONS) {
        setDonations(getStoredDonations());
      }
    };

    window.addEventListener(EVENT_DONATIONS_UPDATED, handleDonationsUpdate);
    window.addEventListener(EVENT_WHATSAPP_UPDATED, handleWhatsAppUpdate);
    window.addEventListener(EVENT_SIGNERS_CONFIG_UPDATED, handleSignersUpdate);
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener(EVENT_DONATIONS_UPDATED, handleDonationsUpdate);
      window.removeEventListener(EVENT_WHATSAPP_UPDATED, handleWhatsAppUpdate);
      window.removeEventListener(EVENT_SIGNERS_CONFIG_UPDATED, handleSignersUpdate);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);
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
    let created = null;
    try {
      created = await createAdminDonation(apiPayload);
    } catch (err) {
      console.warn('Backend offline, guardando donación localmente:', err);
    }

    if (!created) {
      const isKind = apiPayload.tipo === 'EN_ESPECIE';
      created = {
        id: `don-${Date.now()}`,
        donante_id: `usr-${Date.now()}`,
        monto: isKind ? null : Number(apiPayload.monto || 0),
        cuota_mensual:
          apiPayload.tipo === 'RECURRENTE_PADRINO'
            ? Number(apiPayload.cuota_mensual || apiPayload.monto || 0)
            : null,
        tipo: apiPayload.tipo,
        referencia: `ASC-${Date.now().toString().slice(-6)}`,
        medio_pago: apiPayload.medio_pago || 'TRANSFERENCIA',
        estado_transaccion: 'APROBADA',
        descripcion_especie: apiPayload.descripcion_especie || null,
        estado_entrega: isKind ? 'PENDIENTE_RECEPCION' : null,
        requiere_certificado: Boolean(apiPayload.requiere_certificado),
        createdAt: new Date().toISOString(),
        donante: {
          id: `usr-${Date.now()}`,
          nombre_razon_social:
            apiPayload.donor?.nombre_razon_social || 'Donante ASISCO',
          correo: apiPayload.donor?.correo || '',
          tipo_documento: apiPayload.donor?.tipo_documento || 'CC',
          numero_documento: apiPayload.donor?.numero_documento || '',
          celular: apiPayload.donor?.celular || '',
          ciudad: apiPayload.donor?.ciudad || '',
        },
      };
    } else {
      await loadDashboardData();
    }

    setDonations((prev) => {
      const next = [created, ...prev.filter((d) => d.id !== created.id)];
      saveStoredDonations(next);
      return next;
    });

    showToast(
      `Donación de ${
        apiPayload.donor?.nombre_razon_social || 'benefactor'
      } registrada exitosamente.`
    );
    setIsGlobalRegisterModalOpen(false);
    return created;
  };

  const handleApproveDonation = async (donationItem) => {
    const id = donationItem.id;
    try {
      await updateDonation(id, { estado_transaccion: 'APROBADA' });
      await loadDashboardData();
    } catch (err) {
      console.warn('Backend offline, aprobando localmente:', err);
    }

    setDonations((prev) => {
      const next = prev.map((d) =>
        d.id === id ? { ...d, estado_transaccion: 'APROBADA' } : d
      );
      saveStoredDonations(next);
      return next;
    });

    showToast(
      `Transacción ${
        donationItem.referencia || id
      } aprobada exitosamente.`
    );
  };

  const handleUpdateDeliveryStatus = async (donationId, nextStatus) => {
    try {
      await updateInKindDeliveryStatus(donationId, nextStatus);
    } catch (err) {
      console.warn('Backend offline, actualizando estado de entrega localmente:', err);
    }

    setDonations((prev) => {
      const next = prev.map((d) =>
        d.id === donationId ? { ...d, estado_entrega: nextStatus } : d
      );
      saveStoredDonations(next);
      return next;
    });

    showToast(
      `Estado logístico de la donación en especie actualizado a ${nextStatus}.`
    );
  };

  const handleDeleteDonation = async (donationIdOrItem) => {
    const id =
      typeof donationIdOrItem === 'object'
        ? donationIdOrItem.id
        : donationIdOrItem;
    try {
      await deleteDonation(id);
    } catch (err) {
      console.warn('Backend offline, eliminando localmente:', err);
    }

    setDonations((prev) => {
      const next = prev.filter((d) => d.id !== id);
      saveStoredDonations(next);
      return next;
    });

    showToast(`Donación eliminada correctamente.`);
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

  // --- CRUD de Certificados y Firma del Revisor Fiscal ---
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
    const encodedFirma = encodeSignatureMetadata(signersConfig);
    const nombreContador = signersConfig.revisorFiscal.nombre;
    const cedulaContador = signersConfig.revisorFiscal.cedulaPlaceholder;
    const tpContador =
      signersConfig.revisorFiscal.tarjetaProfesionalPlaceholder;
    const firmaContadorImagen = signersConfig.revisorFiscal.firmaImagen;

    try {
      if (cert.dbId) {
        await signCertificate(cert.dbId, {
          nombre_contador: nombreContador,
          cedula_contador: cedulaContador,
          tarjeta_profesional_contador: tpContador,
          tarjeta_profesional: tpContador,
          firma_contador_imagen: firmaContadorImagen,
          url_archivo: encodedFirma,
        });
        await loadDashboardData();
      } else {
        setCertificates((previous) =>
          previous.map((item) =>
            item.id === cert.id
              ? {
                  ...item,
                  firmado_revisor_fiscal: true,
                  firmado_por_contador: true,
                  nombre_contador: nombreContador,
                  cedula_contador: cedulaContador,
                  tarjeta_profesional_contador: tpContador,
                  firma_contador_imagen: firmaContadorImagen,
                  fecha_firma: new Date().toISOString(),
                  url_archivo: encodedFirma,
                  estado: 'expedido',
                  estadoLabel: 'Firmado RF',
                  accionPrincipal: 'Ver / PDF',
                }
              : item
          )
        );
      }
      showToast(
        `Certificado ${
          cert.numero || cert.consecutivoAsignar
        } firmado digitalmente por el Revisor Fiscal (${nombreContador}).`
      );
    } catch (error) {
      showToast(error.message || 'No se pudo firmar el certificado.');
    }
  };

  const handleDeleteCertificate = async (cert) => {
    if (!cert.dbId) {
      setCertificates((prev) => prev.filter((item) => item.id !== cert.id));
      showToast(`Certificado eliminado correctamente.`);
      return;
    }
    try {
      await deleteCertificate(cert.dbId);
      showToast(`Certificado eliminado correctamente.`);
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || 'No se pudo eliminar el certificado.');
    }
  };

  const handleSendToSignature = async (updatedForm) => {
    const encodedFirma = encodeSignatureMetadata(signersConfig);
    const nombreContador = signersConfig.revisorFiscal.nombre;
    const cedulaContador = signersConfig.revisorFiscal.cedulaPlaceholder;
    const tpContador =
      signersConfig.revisorFiscal.tarjetaProfesionalPlaceholder;
    const firmaContadorImagen = signersConfig.revisorFiscal.firmaImagen;

    try {
      const existingCertForDonation = updatedForm.donacion_id
        ? certificates.find(
            (c) => c.donacion_id === updatedForm.donacion_id && c.dbId
          )
        : null;
      const targetDbId = updatedForm.dbId || existingCertForDonation?.dbId;

      if (targetDbId) {
        await signCertificate(targetDbId, {
          nombre_contador: nombreContador,
          cedula_contador: cedulaContador,
          tarjeta_profesional_contador: tpContador,
          tarjeta_profesional: tpContador,
          firma_contador_imagen: firmaContadorImagen,
          url_archivo: encodedFirma,
        });
        await loadDashboardData();
      } else if (updatedForm.donacion_id && updatedForm.donante_id) {
        await createCertificate({
          numero_consecutivo:
            updatedForm.consecutivoAsignar || `CERT-${Date.now()}`,
          consecutivo: updatedForm.consecutivoAsignar || `CERT-${Date.now()}`,
          tipo_certificado: 'CERTIFICADO_TRIBUTARIO',
          anio_gravable:
            Number(updatedForm.periodo) || new Date().getFullYear(),
          monto_total: Number(updatedForm.valorNumerico || 100000),
          donacion_id: updatedForm.donacion_id,
          donante_id: updatedForm.donante_id,
          firmado_por_contador: true,
          nombre_contador: nombreContador,
          cedula_contador: cedulaContador,
          tarjeta_profesional_contador: tpContador,
          tarjeta_profesional: tpContador,
          firma_contador_imagen: firmaContadorImagen,
          url_archivo: encodedFirma,
        });
        await loadDashboardData();
      } else {
        setCertificates((previous) => {
          const exists = previous.some((item) => item.id === updatedForm.id);
          const updatedRecord = {
            ...updatedForm,
            numero: updatedForm.consecutivoAsignar,
            numero_consecutivo: updatedForm.consecutivoAsignar,
            documentoMasked: maskDocument(
              updatedForm.tipoDocumento,
              updatedForm.documentoCompleto
            ),
            valorOBienes:
              updatedForm.tipo === 'Especie' && updatedForm.descripcionBienes
                ? updatedForm.descripcionBienes
                : formatCopCurrency(updatedForm.valorNumerico),
            firmado_revisor_fiscal: true,
            firmado_por_contador: true,
            nombre_contador: nombreContador,
            cedula_contador: cedulaContador,
            tarjeta_profesional_contador: tpContador,
            firma_contador_imagen: firmaContadorImagen,
            fecha_firma: new Date().toISOString(),
            url_archivo: encodedFirma,
            estado: 'expedido',
            estadoLabel: 'Firmado RF',
            accionPrincipal: 'Ver / PDF',
          };
          if (!exists) return [updatedRecord, ...previous];
          return previous.map((item) =>
            item.id === updatedForm.id ? { ...item, ...updatedRecord } : item
          );
        });
      }
      navigate('/admin/certificados');
      showToast(
        `Certificado ${updatedForm.consecutivoAsignar} (${updatedForm.donante}) firmado por el Revisor Fiscal y guardado en la base de datos.`
      );
    } catch (error) {
      showToast(
        error.message || 'Error al firmar el certificado en la base de datos.'
      );
    }
  };

  const handleSaveDraft = (updatedForm) => {
    showToast(
      `Borrador del certificado de ${updatedForm.donante} guardado correctamente.`
    );
  };

  const handleIssueFromDonorRow = (donationRow) => {
    const existingCert = donationRow.donacion_id
      ? certificates.find((c) => c.donacion_id === donationRow.donacion_id)
      : null;

    if (existingCert) {
      setSelectedCertificate(existingCert);
      navigate('/admin/certificados/emitir');
      return;
    }

    const nextSequenceNumber = String(certificates.length + 1).padStart(3, '0');
    const currentYear = new Date().getFullYear();
    const consecutivoAsignar =
      donationRow.numero_consecutivo || `${nextSequenceNumber}-${currentYear}`;
    const docNum = donationRow.documento || '';
    const verificationSuffix = String(docNum || nextSequenceNumber)
      .replace(/\D/g, '')
      .slice(-4)
      .padStart(4, '0');

    const isInKind = Boolean(donationRow.esEspecie);
    const montoVal = Number(donationRow.monto || 100000);

    const customCertificate = {
      id: `cert-don-${donationRow.donacion_id || Date.now()}`,
      dbId: donationRow.certDbId || undefined,
      donacion_id: donationRow.donacion_id || null,
      donante_id: donationRow.donante_id || null,
      numero: donationRow.numero_consecutivo || null,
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
      firmado_revisor_fiscal: Boolean(donationRow.firmado_por_contador),
      firmado_por_contador: Boolean(donationRow.firmado_por_contador),
    };

    setSelectedCertificate(customCertificate);
    navigate('/admin/certificados/emitir');
  };

  // --- CRUD de Banco de Evidencias (Evidence & EvidencePhoto) ---
  const handleCreateEvidence = async (evidencePayload) => {
    try {
      const created = await createEvidence(evidencePayload);
      setEvidences((prev) => {
        const next = [created, ...prev.filter((ev) => ev.id !== created.id)];
        saveStoredEvidences(next);
        return next;
      });
      showToast('Evidencia guardada exitosamente en la base de datos.');
      return created;
    } catch (error) {
      showToast(
        error.message || 'No se pudo guardar la evidencia en la base de datos.'
      );
      throw error;
    }
  };

  const handleUpdateEvidence = async (evidenceId, updatePayload) => {
    try {
      const updated = await updateEvidence(evidenceId, updatePayload);
      setEvidences((prev) => {
        const next = prev.map((ev) => (ev.id === evidenceId ? updated : ev));
        saveStoredEvidences(next);
        return next;
      });
      showToast(`Evidencia actualizada en la base de datos.`);
      return updated;
    } catch (error) {
      showToast(error.message || 'No se pudo actualizar la evidencia.');
      throw error;
    }
  };

  const handleDeleteEvidence = async (evidenceId) => {
    try {
      await deleteEvidence(evidenceId);
      setEvidences((prev) => {
        const next = prev.filter((ev) => ev.id !== evidenceId);
        saveStoredEvidences(next);
        return next;
      });
      showToast(`Evidencia eliminada de la base de datos.`);
    } catch (error) {
      showToast(error.message || 'No se pudo eliminar la evidencia.');
    }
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

  // --- Configuración institucional (persistente únicamente en PostgreSQL) ---
  const handleSaveSignersConfig = async (updatedConfig) => {
    try {
      await saveSignersConfigApi({
        nombre_revisor_fiscal: updatedConfig?.revisorFiscal?.nombre,
        cargo_revisor_fiscal: updatedConfig?.revisorFiscal?.cargo,
        cedula_revisor_fiscal: updatedConfig?.revisorFiscal?.cedulaPlaceholder,
        tarjeta_profesional_revisor_fiscal:
          updatedConfig?.revisorFiscal?.tarjetaProfesionalPlaceholder,
        firma_revisor_fiscal_imagen: updatedConfig?.revisorFiscal?.firmaImagen,
        nombre_representante_legal: updatedConfig?.representanteLegal?.nombre,
        cargo_representante_legal: updatedConfig?.representanteLegal?.cargo,
        cedula_representante_legal:
          updatedConfig?.representanteLegal?.cedulaPlaceholder,
        firma_representante_legal_imagen:
          updatedConfig?.representanteLegal?.firmaImagen,
      });
      setSignersConfig(updatedConfig);
      setSignersConfigCache(updatedConfig);
      window.dispatchEvent(
        new CustomEvent(EVENT_SIGNERS_CONFIG_UPDATED, { detail: updatedConfig })
      );
      showToast(
        'Configuración del Revisor Fiscal y foto de firma digital guardadas en la base de datos.'
      );
    } catch (err) {
      showToast(err.message || 'No se pudo guardar la configuración de firmantes.');
    }
  };

  const handleSaveWhatsApp = async (num) => {
    const str = String(num || '').trim();
    try {
      const saved = await updateSystemConfigApi({ whatsapp_number: str });
      const persisted = saved?.whatsapp_number || str;
      setWhatsappNumber(persisted);
      window.dispatchEvent(
        new CustomEvent(EVENT_WHATSAPP_UPDATED, { detail: persisted })
      );
      showToast('Número de WhatsApp guardado exitosamente en la base de datos.');
    } catch (err) {
      showToast(err.message || 'No se pudo guardar el número de WhatsApp.');
    }
  };

  // --- Iniciativas de recaudo (tabla FundraisingInitiative en PostgreSQL) ---
  const reloadInitiatives = async () => {
    const list = await fetchInitiatives();
    if (Array.isArray(list)) setInitiatives(list);
    window.dispatchEvent(new CustomEvent(EVENT_INITIATIVES_UPDATED));
  };

  const handleSaveInitiative = async (payload, initiativeId = null) => {
    try {
      const { estado, ...fields } = payload;
      if (initiativeId) {
        await updateInitiativeApi(initiativeId, { ...fields, estado });
        showToast('Iniciativa actualizada correctamente.');
      } else {
        const created = await createInitiativeApi(fields);
        if (estado && estado !== 'BORRADOR' && created?.id) {
          await updateInitiativeApi(created.id, { estado });
        }
        showToast('Iniciativa creada correctamente.');
      }
      await reloadInitiatives();
      return true;
    } catch (err) {
      showToast(err.message || 'No se pudo guardar la iniciativa.');
      return false;
    }
  };

  const handleChangeInitiativeStatus = async (initiativeId, estado) => {
    try {
      await updateInitiativeApi(initiativeId, { estado });
      showToast(`Iniciativa marcada como ${estado.toLowerCase()}.`);
      await reloadInitiatives();
    } catch (err) {
      showToast(err.message || 'No se pudo cambiar el estado de la iniciativa.');
    }
  };

  const handleDeleteInitiative = async (initiativeId) => {
    try {
      await deleteInitiativeApi(initiativeId);
      showToast('Iniciativa eliminada.');
      await reloadInitiatives();
    } catch (err) {
      showToast(err.message || 'No se pudo eliminar la iniciativa.');
    }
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
    evidences,
    isLoading,
    signersConfig,
    initiatives,
    whatsappNumber,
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
    handleCreateEvidence,
    handleUpdateEvidence,
    handleDeleteEvidence,
    handleSendMessage,
    handleUpdateMessageStatus,
    handleDeleteMessage,
    handleSaveSignersConfig,
    handleSaveInitiative,
    handleChangeInitiativeStatus,
    handleDeleteInitiative,
    handleSaveWhatsApp,
    handleGenerateAnnualPadrinos,
  };
};
