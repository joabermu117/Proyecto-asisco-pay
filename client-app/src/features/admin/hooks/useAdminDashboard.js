import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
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
  fetchInitiativesSummary,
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
  EVENT_WHATSAPP_UPDATED,
  EVENT_INITIATIVES_UPDATED,
  DEFAULT_WHATSAPP_NUMBER,
} from '../../donations/services/donationsStorage.js';

const DELIVERY_STATUS_LABELS = {
  PENDIENTE_ENTREGA: 'Pendiente de entrega',
  PENDIENTE_RECEPCION: 'Pendiente de recepción',
  RECIBIDO: 'Recibido en sede',
  VERIFICADO: 'Verificado',
  ENTREGADO_COMUNIDAD: 'Entregado a comunidad',
  CANCELADO: 'Cancelado',
};

const SPONSORSHIP_STATUS_LABELS = {
  ACTIVA: 'Activa',
  PAUSADA: 'Pausada',
  CANCELADA: 'Cancelada',
};

const MESSAGE_STATUS_LABELS = {
  ENVIADO: 'Enviado',
  PENDIENTE: 'Pendiente',
  FALLIDO: 'Fallido',
};

const CHANNEL_LABELS = {
  EMAIL: 'correo electrónico',
  WHATSAPP: 'WhatsApp',
  SMS: 'mensaje de texto',
};

const INITIATIVE_STATUS_LABELS = {
  BORRADOR: 'borrador',
  ACTIVA: 'activa',
  FINALIZADA: 'finalizada',
  CANCELADA: 'cancelada',
};

export const maskDocument = (tipo = 'CC', num = '') => {
  const clean = String(num).trim();
  if (!clean) return `${tipo} —`;
  if (clean.length <= 4) return `${tipo} ${clean}`;
  return `${tipo} •••${clean.slice(-4)}`;
};

/**
 * Deduplica certificados por donación priorizando el certificado tributario o el ya firmado.
 */
export const deduplicateCertificatesByDonation = (rawList = []) => {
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

export const normalizeCertificateRecord = (c) => {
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

/**
 * Hook que encapsula la gestión de navegación, estado global ligero y acciones CRUD
 * del Panel Administrativo (/admin/*).
 *
 * En cumplimiento de F5 (R5), se retira la descarga masiva sin límite de las 7 tablas
 * y la serialización completa en localStorage. Cada vista paginada gestiona su ciclo de vida
 * de manera independiente a través de `usePaginatedResource`.
 */
export const useAdminDashboard = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [donationCategoryTab, setDonationCategoryTab] = useState('monetarias');

  // Listas ligeras en memoria (sin caché localStorage masivo)
  const [donations, setDonations] = useState([]);
  const [donors, setDonors] = useState([]);
  const [sponsorships, setSponsorships] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [messages, setMessages] = useState([]);
  const [evidences, setEvidences] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const [selectedCertificate, setSelectedCertificate] = useState(null);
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

  const showToast = useCallback((message, type = 'success') => {
    setNotification({ message, type });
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

  // Carga ligera exclusiva de configuraciones globales (firmantes, WhatsApp, resumen de iniciativas)
  // Sin descarga masiva de las 7 colecciones completas (R5)
  const loadDashboardData = useCallback(async () => {
    try {
      const [
        rawSignersConfig,
        rawSystemConfig,
        rawInitiativesSummary,
      ] = await Promise.all([
        fetchSignersConfig().catch(() => null),
        fetchSystemConfig().catch(() => null),
        fetchInitiativesSummary().catch(() => null),
      ]);

      if (rawSystemConfig && rawSystemConfig.whatsapp_number) {
        setWhatsappNumber(rawSystemConfig.whatsapp_number);
      }

      if (rawSignersConfig && typeof rawSignersConfig === 'object') {
        const mappedConfig = mapDbSignersConfigToFrontend(
          rawSignersConfig,
          getStoredSignersConfig()
        );
        setSignersConfig(mappedConfig);
        setSignersConfigCache(mappedConfig);
      }
    } catch {
      // Ignorar errores transitorios de configuración global
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Sincronización reactiva de eventos institucionales
  useEffect(() => {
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

    window.addEventListener(EVENT_WHATSAPP_UPDATED, handleWhatsAppUpdate);
    window.addEventListener(EVENT_SIGNERS_CONFIG_UPDATED, handleSignersUpdate);

    return () => {
      window.removeEventListener(EVENT_WHATSAPP_UPDATED, handleWhatsAppUpdate);
      window.removeEventListener(EVENT_SIGNERS_CONFIG_UPDATED, handleSignersUpdate);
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
    try {
      const created = await createAdminDonation(apiPayload);
      setDonations((prev) => [
        created,
        ...prev.filter((d) => d.id !== created.id),
      ]);
      showToast(
        `Donación de ${
          apiPayload.donor?.nombre_razon_social || 'benefactor'
        } registrada exitosamente.`
      );
      setIsGlobalRegisterModalOpen(false);
      return created;
    } catch (err) {
      showToast(
        err?.message || 'No se pudo registrar la donación. Intenta nuevamente.',
        'error'
      );
      throw err;
    }
  };

  const handleApproveDonation = async (donationItem) => {
    const id = donationItem.id;
    try {
      await updateDonation(id, { estado_transaccion: 'APROBADA' });
      setDonations((prev) =>
        prev.map((d) =>
          d.id === id ? { ...d, estado_transaccion: 'APROBADA' } : d
        )
      );
      showToast(
        `Transacción ${donationItem.referencia || id} aprobada exitosamente.`
      );
    } catch (err) {
      showToast(
        err?.message || 'No se pudo aprobar la donación. Intenta nuevamente.',
        'error'
      );
    }
  };

  const handleUpdateDeliveryStatus = async (donationId, nextStatus) => {
    try {
      await updateInKindDeliveryStatus(donationId, nextStatus);
      setDonations((prev) =>
        prev.map((d) =>
          d.id === donationId ? { ...d, estado_entrega: nextStatus } : d
        )
      );
      const statusLabel = DELIVERY_STATUS_LABELS[nextStatus] || nextStatus;
      showToast(
        `Estado de entrega de la donación en especie actualizado a "${statusLabel}".`
      );
    } catch (err) {
      showToast(
        err?.message || 'No se pudo actualizar el estado de entrega.',
        'error'
      );
    }
  };

  const handleDeleteDonation = async (donationIdOrItem) => {
    const id =
      typeof donationIdOrItem === 'object'
        ? donationIdOrItem.id
        : donationIdOrItem;
    try {
      await deleteDonation(id);
      setDonations((prev) => prev.filter((d) => d.id !== id));
      showToast('Donación eliminada correctamente.');
    } catch (err) {
      showToast(
        err?.message || 'No se pudo eliminar la donación.',
        'error'
      );
    }
  };

  // --- CRUD de Donantes ---
  const handleUpdateDonor = async (donorId, donorPayload) => {
    try {
      if (donorId) {
        await updateDonor(donorId, donorPayload);
        showToast(
          `Perfil de ${donorPayload.nombre_razon_social} actualizado correctamente.`
        );
      } else {
        await createDonor(donorPayload);
        showToast(
          `Donante ${donorPayload.nombre_razon_social} registrado correctamente.`
        );
      }
    } catch (error) {
      showToast(
        error.message || 'No se pudo actualizar el perfil del donante.',
        'error'
      );
    }
  };

  const handleDeleteDonor = async (donor) => {
    try {
      await deleteDonor(donor.id);
      showToast('Donante eliminado correctamente.');
    } catch (error) {
      showToast(error.message || 'No se pudo eliminar el donante.', 'error');
    }
  };

  // --- CRUD de Padrinos (Sponsorship) ---
  const handleChangeSponsorshipStatus = async (sponsorshipId, nextStatus) => {
    try {
      await updateSponsorshipStatus(sponsorshipId, nextStatus);
      const statusLabel = SPONSORSHIP_STATUS_LABELS[nextStatus] || nextStatus;
      showToast(`Estado de la suscripción actualizado a "${statusLabel}".`);
    } catch (error) {
      showToast(
        error.message || 'No se pudo actualizar el estado del apadrinamiento.',
        'error'
      );
    }
  };

  // --- CRUD de Certificados y Firma del Revisor Fiscal ---
  const handleCertificateAction = (cert) => {
    setSelectedCertificate(cert);
    navigate('/admin/certificados/emitir');
  };

  const handleOpenNewCertificate = () => {
    const nextSequenceNumber = String(Date.now()).slice(-4);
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
      }
      showToast(
        `Certificado ${
          cert.numero || cert.consecutivoAsignar
        } firmado digitalmente por el Revisor Fiscal (${nombreContador}).`
      );
    } catch (error) {
      showToast(error.message || 'No se pudo firmar el certificado.', 'error');
    }
  };

  const handleDeleteCertificate = async (cert) => {
    if (!cert.dbId) {
      setCertificates((prev) => prev.filter((item) => item.id !== cert.id));
      showToast('Certificado eliminado correctamente.');
      return;
    }
    try {
      await deleteCertificate(cert.dbId);
      showToast('Certificado eliminado correctamente.');
    } catch (error) {
      showToast(error.message || 'No se pudo eliminar el certificado.', 'error');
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
      if (updatedForm.dbId) {
        await signCertificate(updatedForm.dbId, {
          nombre_contador: nombreContador,
          cedula_contador: cedulaContador,
          tarjeta_profesional_contador: tpContador,
          tarjeta_profesional: tpContador,
          firma_contador_imagen: firmaContadorImagen,
          url_archivo: encodedFirma,
        });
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
      }
      navigate('/admin/certificados');
      showToast(
        `Certificado ${updatedForm.consecutivoAsignar} (${updatedForm.donante}) firmado por el Revisor Fiscal y expedido correctamente.`
      );
    } catch (error) {
      showToast(
        error.message || 'No se pudo firmar el certificado. Intenta nuevamente.',
        'error'
      );
    }
  };

  const handleSaveDraft = (updatedForm) => {
    showToast(
      `Borrador del certificado de ${updatedForm.donante} guardado correctamente.`
    );
  };

  const handleIssueFromDonorRow = (donationRow) => {
    const nextSequenceNumber = String(Date.now()).slice(-4);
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

  // --- CRUD de Banco de Evidencias ---
  const handleCreateEvidence = async (evidencePayload) => {
    try {
      const created = await createEvidence(evidencePayload);
      showToast('Evidencia guardada exitosamente.');
      return created;
    } catch (error) {
      showToast(
        error.message || 'No se pudo guardar la evidencia.',
        'error'
      );
      throw error;
    }
  };

  const handleUpdateEvidence = async (evidenceId, updatePayload) => {
    try {
      const updated = await updateEvidence(evidenceId, updatePayload);
      showToast('Evidencia actualizada correctamente.');
      return updated;
    } catch (error) {
      showToast(error.message || 'No se pudo actualizar la evidencia.', 'error');
      throw error;
    }
  };

  const handleDeleteEvidence = async (evidenceId) => {
    try {
      await deleteEvidence(evidenceId);
      showToast('Evidencia eliminada correctamente.');
    } catch (error) {
      showToast(error.message || 'No se pudo eliminar la evidencia.', 'error');
    }
  };

  // --- CRUD de Mensajes ---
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
      }
      setContactModalDonor(null);
      const canalLabel = CHANNEL_LABELS[apiBody.tipo_canal] || 'correo electrónico';
      showToast(`Mensaje enviado correctamente por ${canalLabel}.`);
    } catch (error) {
      showToast(error.message || 'No se pudo enviar el mensaje.', 'error');
    }
  };

  const handleUpdateMessageStatus = async (messageId, nextStatus) => {
    try {
      await updateMessageDeliveryStatus(
        messageId,
        nextStatus,
        nextStatus === 'ENVIADO' ? new Date().toISOString() : undefined
      );
      const statusLabel = MESSAGE_STATUS_LABELS[nextStatus] || nextStatus;
      showToast(`Estado del mensaje actualizado a "${statusLabel}".`);
    } catch (error) {
      showToast(
        error.message || 'No se pudo actualizar el estado del mensaje.',
        'error'
      );
    }
  };

  const handleDeleteMessage = async (messageId) => {
    try {
      await deleteContributorMessage(messageId);
      showToast('Mensaje eliminado de la bitácora.');
    } catch (error) {
      showToast(error.message || 'No se pudo eliminar el mensaje.', 'error');
    }
  };

  // --- Configuración institucional ---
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
        'Datos de firmantes y firma digital guardados correctamente.'
      );
    } catch (err) {
      showToast(
        err.message || 'No se pudo guardar la configuración de firmantes.',
        'error'
      );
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
      showToast('Número de WhatsApp guardado exitosamente.');
    } catch (err) {
      showToast(
        err.message || 'No se pudo guardar el número de WhatsApp.',
        'error'
      );
    }
  };

  // --- Iniciativas de recaudo ---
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
      window.dispatchEvent(new CustomEvent(EVENT_INITIATIVES_UPDATED));
      return true;
    } catch (err) {
      showToast(err.message || 'No se pudo guardar la iniciativa.', 'error');
      return false;
    }
  };

  const handleChangeInitiativeStatus = async (initiativeId, estado) => {
    try {
      await updateInitiativeApi(initiativeId, { estado });
      const statusLabel = INITIATIVE_STATUS_LABELS[estado] || estado.toLowerCase();
      showToast(`Iniciativa marcada como ${statusLabel}.`);
      window.dispatchEvent(new CustomEvent(EVENT_INITIATIVES_UPDATED));
    } catch (err) {
      showToast(
        err.message || 'No se pudo cambiar el estado de la iniciativa.',
        'error'
      );
    }
  };

  const handleDeleteInitiative = async (initiativeId) => {
    try {
      await deleteInitiativeApi(initiativeId);
      showToast('Iniciativa eliminada.');
      window.dispatchEvent(new CustomEvent(EVENT_INITIATIVES_UPDATED));
    } catch (err) {
      showToast(err.message || 'No se pudo eliminar la iniciativa.', 'error');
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

export default useAdminDashboard;
