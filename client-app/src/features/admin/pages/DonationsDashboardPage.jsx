import React, { useCallback, useEffect, useMemo, useState } from "react";
import Badge from "../../../components/ui/Badge.jsx";
import Button from "../../../components/ui/Button.jsx";
import {
  CertificateIcon,
  ChatBubbleIcon,
  ChevronDownIcon,
  LockIcon,
  PlusIcon,
} from "../../../components/ui/Icons.jsx";
import Pagination from "../../../components/ui/Pagination.jsx";
import SearchInput from "../../../components/ui/SearchInput.jsx";
import { useAuth } from "../../auth/context/AuthContext.jsx";
import { getStoredSignersConfig } from "../../certificates/data/certificatesMock.js";
import { downloadTaxCertificatePdf } from "../../certificates/utils/taxCertificatePdfGenerator.js";
import DonationCategoryTabs from "../../donations/components/DonationCategoryTabs.jsx";
import "../../donations/components/DonorsTable.css";
import "../../donations/pages/DonationsDashboardPage.css";
import { usePaginatedResource } from "../hooks/usePaginatedResource.js";
import {
  fetchDonationsPage,
  fetchDonationsStats,
  fetchMessagesPage,
  fetchMessagesStats,
  updateContributorMessage,
  updateMessageDeliveryStatus,
} from "../services/adminApi.js";

const DELIVERY_STATUS_OPTIONS = [
  { value: "PENDIENTE_ENTREGA", label: "Pendiente de entrega" },
  { value: "PENDIENTE_RECEPCION", label: "Pendiente de recepción" },
  { value: "RECIBIDO", label: "Recibido en sede" },
  { value: "VERIFICADO", label: "Verificado" },
  { value: "ENTREGADO_COMUNIDAD", label: "Entregado a comunidad" },
  { value: "CANCELADO", label: "Cancelado" },
];

const VOLUNTEER_STATUS_OPTIONS = [
  { value: "PENDIENTE", label: "Por asignar / Pendiente" },
  { value: "ENVIADO", label: "Contactado / En proceso" },
  { value: "COMPLETADO", label: "Completado" },
  { value: "FALLIDO", label: "No concretado / Cancelado" },
];

const VOLUNTEER_COMPLETED_TAG = "[ESTADO_VOL:COMPLETADO]";

const getInitials = (name = "") => {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return String(name).slice(0, 2).toUpperCase() || "AS";
};

const formatCop = (val) => `$ ${Number(val || 0).toLocaleString("es-CO")}`;

const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const isAnnualDonation = (item) => {
  if (!item) return false;
  const freq = String(
    item.frecuencia || item.suscripcion?.frecuencia || "",
  ).toUpperCase();
  if (freq === "ANUAL") return true;
  if (
    typeof item.referencia === "string" &&
    item.referencia.toUpperCase().startsWith("ASISCO-PADA")
  ) {
    return true;
  }
  if (
    typeof item.suscripcion?.token_metodo_pago === "string" &&
    item.suscripcion.token_metodo_pago.toUpperCase().includes("ANUAL")
  ) {
    return true;
  }
  return false;
};

const resolveDonationCertificateInfo = (item) => {
  const certs = Array.isArray(item.certificates) ? item.certificates : [];
  const taxCert = certs.find(
    (c) => c.tipo_certificado === "CERTIFICADO_TRIBUTARIO",
  );
  const receiptCert = certs.find(
    (c) => c.tipo_certificado === "COMPROBANTE_PAGO",
  );
  const targetCert = taxCert || receiptCert || null;
  const isSigned = Boolean(
    taxCert?.firmado_por_contador || receiptCert?.firmado_por_contador,
  );
  const isPendingSignature =
    !isSigned && Boolean(taxCert || item.requiere_certificado);

  return {
    certDbId: targetCert?.id || null,
    targetCert,
    numero_consecutivo:
      taxCert?.numero_consecutivo || receiptCert?.numero_consecutivo || null,
    isSigned,
    isPendingSignature,
  };
};

/**
 * Panel de Donaciones y Aportes (/admin/donaciones).
 * Cada pestaña (Monetarias, En Especie, Voluntariado) utiliza usePaginatedResource para
 * paginación en backend, KPIs generales vía fetchDonationsStats y controles de <Pagination />.
 */
const DonationsDashboardPage = ({
  activeCategoryTab = "monetarias",
  onChangeCategoryTab,
  donations: fallbackDonations = [],
  messages: fallbackMessages = [],
  loading: externalLoading = false,
  onOpenRegisterModal,
  onOpenContactModal,
  onNavigateToCertificates,
  onIssueCertificateFromDonor,
  onApproveDonation,
  onUpdateInKindDelivery,
  onDeleteDonation,
}) => {
  const { isRevisorFiscal } = useAuth();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("todos");
  const [statusFilter, setStatusFilter] = useState("todos");
  const [inKindStatusFilter, setInKindStatusFilter] = useState("todos");
  const [volunteerStatusFilter, setVolunteerStatusFilter] = useState("todos");
  const [updatingVolunteerId, setUpdatingVolunteerId] = useState(null);
  const [volunteerStatsTotal, setVolunteerStatsTotal] = useState(0);
  const [contactModalTarget, setContactModalTarget] = useState(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  // 1. Pestaña Monetaria: usePaginatedResource
  const monetaryFilters = useMemo(() => {
    const f = {
      tipo: typeFilter !== "todos" ? typeFilter : "MONETARIA,RECURRENTE_PADRINO",
    };
    if (statusFilter !== "todos") f.estado_transaccion = statusFilter;
    if (search.trim()) f.search = search.trim();
    return f;
  }, [typeFilter, statusFilter, search]);

  const {
    data: paginatedMonetary,
    page: monetaryPage,
    limit: monetaryLimit,
    total: monetaryTotal,
    totalPages: monetaryTotalPages,
    setPage: setMonetaryPage,
    setLimit: setMonetaryLimit,
    isLoading: isMonetaryLoading,
    refetch: refetchMonetary,
  } = usePaginatedResource(fetchDonationsPage, {
    initialLimit: 20,
    filters: monetaryFilters,
    enabled: activeCategoryTab === "monetarias",
  });

  // 2. Pestaña En Especie: usePaginatedResource
  const inKindFilters = useMemo(() => {
    const f = { tipo: "EN_ESPECIE" };
    if (inKindStatusFilter !== "todos") f.estado_entrega = inKindStatusFilter;
    if (search.trim()) f.search = search.trim();
    return f;
  }, [search, inKindStatusFilter]);

  const {
    data: paginatedInKind,
    page: inKindPage,
    limit: inKindLimit,
    total: inKindTotal,
    totalPages: inKindTotalPages,
    setPage: setInKindPage,
    setLimit: setInKindLimit,
    isLoading: isInKindLoading,
    refetch: refetchInKind,
  } = usePaginatedResource(fetchDonationsPage, {
    initialLimit: 20,
    filters: inKindFilters,
    enabled: activeCategoryTab === "especie",
  });

  // 3. Pestaña Voluntariado: usePaginatedResource vía mensajes [VOLUNTARIADO]
  const volunteerFilters = useMemo(() => {
    const f = { asunto_contains: "[VOLUNTARIADO]" };
    if (search.trim()) f.search = search.trim();
    if (volunteerStatusFilter === "COMPLETADO") {
      f.estado_envio = "ENVIADO";
    } else if (volunteerStatusFilter !== "todos") {
      f.estado_envio = volunteerStatusFilter;
    }
    return f;
  }, [search, volunteerStatusFilter]);

  const {
    data: paginatedVolunteer,
    page: volunteerPage,
    limit: volunteerLimit,
    total: volunteerTotal,
    totalPages: volunteerTotalPages,
    setPage: setVolunteerPage,
    setLimit: setVolunteerLimit,
    isLoading: isVolunteerLoading,
    refetch: refetchVolunteer,
  } = usePaginatedResource(fetchMessagesPage, {
    initialLimit: 20,
    filters: volunteerFilters,
    enabled: activeCategoryTab === "servicios",
  });

  // KPIs globales desde /donations/stats y conteo real de voluntariado
  const [stats, setStats] = useState({
    total: 0,
    total_monto: 0,
    aprobadas_count: 0,
    por_tipo: {},
    por_estado: {},
  });

  const loadStats = useCallback(async () => {
    try {
      const [res, volStatsRes] = await Promise.all([
        fetchDonationsStats(),
        fetchMessagesStats({ asunto_contains: "[VOLUNTARIADO]" }).catch(() => null),
      ]);
      const s = res?.data || res || {};
      setStats({
        total: Number(s.total || 0),
        total_monto: Number(s.total_monto || 0),
        aprobadas_count: Number(s.aprobadas_count || 0),
        por_tipo: s.por_tipo || {},
        por_estado: s.por_estado || {},
      });
      const vs = volStatsRes?.data || volStatsRes || {};
      if (typeof vs.total === "number") {
        setVolunteerStatsTotal(vs.total);
      }
    } catch {
      // fallback
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  // Transformación de registros REALES de voluntariado (sin datos mock)
  const volunteerServicesList = useMemo(() => {
    const sourceList = Array.isArray(paginatedVolunteer)
      ? paginatedVolunteer
      : fallbackMessages;

    const realVolunteerEntries = sourceList.filter((m) =>
      String(m.asunto || "")
        .toUpperCase()
        .includes("[VOLUNTARIADO]"),
    );

    const mapped = realVolunteerEntries.map((m) => {
      const donor = m.donante || m.donor || {};
      const name =
        donor.nombre_razon_social ||
        donor.nombre_completo ||
        "Voluntario ASISCO";
      const cleanSubject = String(m.asunto || "")
        .replace(/^\[VOLUNTARIADO\]\s*/i, "")
        .trim();
      const rawBody = String(m.cuerpo || m.mensaje || "");
      const isCompleted = rawBody.includes(VOLUNTEER_COMPLETED_TAG);
      const cleanBody = rawBody
        .replace(VOLUNTEER_COMPLETED_TAG, "")
        .replace(/\|\s*$/, "")
        .trim();
      const parts = cleanBody
        .split("|")
        .map((p) => p.trim());
      const dispPart = parts.find((p) =>
        p.toLowerCase().startsWith("disponibilidad:"),
      );
      const modPart = parts.find((p) =>
        p.toLowerCase().startsWith("modalidad:"),
      );
      const detallePart = parts.find((p) =>
        p.toLowerCase().startsWith("detalle:"),
      );
      const availabilityText = dispPart
        ? dispPart.replace(/^disponibilidad:\s*/i, "")
        : "Por coordinar";
      const modalityText = modPart
        ? modPart.replace(/^modalidad:\s*/i, "")
        : "";
      const detalleText = detallePart
        ? detallePart.replace(/^detalle:\s*/i, "")
        : "";

      const rawStatus = String(m.estado_envio || "PENDIENTE").toUpperCase();
      const volunteerStatus =
        rawStatus === "ENVIADO" && isCompleted ? "COMPLETADO" : rawStatus;

      return {
        id: m.id,
        donante_id: m.donante_id || donor.id,
        iniciales: getInitials(name),
        profesional: name,
        correo: donor.correo || "",
        celular: donor.celular || "",
        ciudad: donor.ciudad || "",
        especialidad: cleanSubject || "Voluntariado General",
        detalle: detalleText,
        rawCuerpo: cleanBody,
        disponibilidad: modalityText
          ? `${availabilityText} (${modalityText})`
          : availabilityText,
        fecha: formatDate(m.fecha_envio || m.createdAt),
        estado_envio: rawStatus,
        volunteer_status: volunteerStatus,
        estado:
          volunteerStatus === "COMPLETADO" || volunteerStatus === "ENVIADO"
            ? "activo"
            : volunteerStatus === "FALLIDO"
              ? "neutral"
              : "pendiente",
        estadoLabel:
          volunteerStatus === "COMPLETADO"
            ? "Completado"
            : volunteerStatus === "ENVIADO"
              ? "Contactado / En proceso"
              : volunteerStatus === "FALLIDO"
                ? "No concretado / Cancelado"
                : "Por asignar / Pendiente",
      };
    });

    if (volunteerStatusFilter === "COMPLETADO") {
      return mapped.filter((v) => v.volunteer_status === "COMPLETADO");
    }
    if (volunteerStatusFilter === "ENVIADO") {
      return mapped.filter((v) => v.volunteer_status === "ENVIADO");
    }
    return mapped;
  }, [paginatedVolunteer, fallbackMessages, volunteerStatusFilter]);

  // Selección de listas a mostrar según pestaña activa
  const displayedMonetary = useMemo(() => {
    if (Array.isArray(paginatedMonetary) && paginatedMonetary.length > 0) {
      if (typeFilter === "todos") {
        return paginatedMonetary.filter((d) => d.tipo !== "EN_ESPECIE");
      }
      return paginatedMonetary;
    }
    if (fallbackDonations.length > 0 && monetaryTotal === 0) {
      return fallbackDonations.filter(
        (d) => d.tipo === "MONETARIA" || d.tipo === "RECURRENTE_PADRINO",
      );
    }
    return [];
  }, [paginatedMonetary, fallbackDonations, monetaryTotal, typeFilter]);

  const displayedInKind = useMemo(() => {
    if (Array.isArray(paginatedInKind) && paginatedInKind.length > 0) {
      return paginatedInKind;
    }
    if (fallbackDonations.length > 0 && inKindTotal === 0) {
      return fallbackDonations.filter((d) => d.tipo === "EN_ESPECIE");
    }
    return [];
  }, [paginatedInKind, fallbackDonations, inKindTotal]);

  const totalFilteredAmount = useMemo(() => {
    return displayedMonetary
      .filter((d) => d.estado_transaccion === "APROBADA")
      .reduce((acc, item) => acc + Number(item.monto || 0), 0);
  }, [displayedMonetary]);

  const renderTransactionBadge = (status) => {
    if (status === "APROBADA" || status === "ENTREGADA") {
      return (
        <Badge variant="activo" showDot>
          Aprobada
        </Badge>
      );
    }
    if (status === "RECHAZADA" || status === "ANULADA") {
      return (
        <Badge variant="neutral">
          {status === "ANULADA" ? "Anulada" : "Rechazada"}
        </Badge>
      );
    }
    return (
      <Badge variant="pendiente" showDot>
        Pendiente
      </Badge>
    );
  };

  const handleApprove = async (item) => {
    await onApproveDonation?.(item);
    refetchMonetary();
    loadStats();
  };

  const handleDeliveryUpdate = async (donationId, nextStatus) => {
    await onUpdateInKindDelivery?.(donationId, nextStatus);
    refetchInKind();
    loadStats();
  };

  const handleVolunteerStatusUpdate = async (srv, nextStatus) => {
    setUpdatingVolunteerId(srv.id);
    try {
      const cleanBody = String(srv.rawCuerpo || "Postulación de voluntariado")
        .replace(VOLUNTEER_COMPLETED_TAG, "")
        .replace(/\|\s*$/, "")
        .trim();

      if (nextStatus === "COMPLETADO") {
        await updateContributorMessage(srv.id, {
          estado_envio: "ENVIADO",
          cuerpo: `${cleanBody} | ${VOLUNTEER_COMPLETED_TAG}`,
        });
      } else {
        await updateContributorMessage(srv.id, {
          estado_envio: nextStatus,
          cuerpo: cleanBody,
        });
      }
      await refetchVolunteer();
      loadStats();
    } catch (err) {
      alert(err?.message || "No se pudo actualizar el estado del voluntariado.");
    } finally {
      setUpdatingVolunteerId(null);
    }
  };

  const handleOpenContact = (info) => {
    setCopiedEmail(false);
    setContactModalTarget({
      nombre: info?.nombre_razon_social || info?.nombre || "Donante ASISCO",
      correo: info?.correo || "",
      celular: info?.celular || "",
      ciudad: info?.ciudad || "",
    });
  };

  const handleCopyContactEmail = async () => {
    const emailToCopy = contactModalTarget?.correo;
    if (!emailToCopy) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(emailToCopy);
      } else {
        const tempInput = document.createElement("input");
        tempInput.value = emailToCopy;
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand("copy");
        document.body.removeChild(tempInput);
      }
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2500);
    } catch {
      alert(`Correo: ${emailToCopy}`);
    }
  };

  const handleDownloadSignedCertificate = (item, donor, certInfo, isInKind) => {
    const signersConfig = getStoredSignersConfig();
    const cert = certInfo.targetCert || {};
    downloadTaxCertificatePdf({
      consecutivo:
        certInfo.numero_consecutivo || cert.numero_consecutivo || "CERT-ASISCO",
      periodo: cert.anio_gravable || new Date().getFullYear(),
      fechaDonacion: formatDate(item.createdAt),
      fechaFirma: cert.fecha_firma || cert.updatedAt || new Date().toISOString(),
      donorName: donor.nombre_razon_social || "Donante ASISCO",
      donorDocType: donor.tipo_documento || (isInKind ? "NIT" : "CC"),
      donorDocNumber: donor.numero_documento || "",
      donationType: isInKind ? "Especie" : "Dinero",
      amount: Number(cert.monto_total || item.monto || 0),
      inKindDescription: item.descripcion_especie || "",
      isSigned: true,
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
  };

  const handleDelete = async (donationId) => {
    if (window.confirm("¿Eliminar esta donación?")) {
      await onDeleteDonation?.(donationId);
      refetchMonetary();
      refetchInKind();
      loadStats();
    }
  };

  const monetaryBadgeCount =
    (stats.por_tipo?.MONETARIA || 0) +
      (stats.por_tipo?.RECURRENTE_PADRINO || 0) || monetaryTotal;
  const inKindBadgeCount = stats.por_tipo?.EN_ESPECIE ?? inKindTotal;

  return (
    <div className="asisco-donations-page">
      {/* Encabezado administrativo */}
      <header className="asisco-donations-page__header">
        <div className="asisco-donations-page__title-group">
          <div className="asisco-donations-page__badge-row">
            <span className="asisco-donations-page__private-pill">
              <LockIcon size={13} />
              <span>Gestión Transaccional</span>
            </span>
          </div>
          <h1 className="asisco-donations-page__title">Donaciones y Aportes</h1>
          <p className="asisco-donations-page__subtitle">
            Control centralizado de donaciones monetarias, aportes en especie y
            ofrecimientos de voluntariado
          </p>
        </div>

        <div className="asisco-donations-page__cta-group">
          <Button
            variant="outline"
            icon={<CertificateIcon size={17} />}
            onClick={onNavigateToCertificates}
          >
            Certificados de donación
          </Button>
          {/* <Button
            variant="primary"
            icon={<PlusIcon size={17} />}
            onClick={onOpenRegisterModal}
          >
            Registrar donación
          </Button> */}
        </div>
      </header>

      {/* Pestañas de categorías con badges dinámicos desde stats */}
      <DonationCategoryTabs
        activeTab={activeCategoryTab}
        onChangeTab={onChangeCategoryTab}
        counts={{
          monetarias: monetaryBadgeCount,
          especie: inKindBadgeCount,
          servicios: volunteerTotal || volunteerStatsTotal || volunteerServicesList.length,
        }}
      />

      {/* Pestaña 1: Donaciones Monetarias y Recurrentes */}
      {activeCategoryTab === "monetarias" && (
        <section
          className="asisco-donors-card"
          aria-labelledby="monetary-donations-heading"
        >
          <div className="asisco-donors-card__header">
            <div className="asisco-donors-card__title-block">
              <h2
                id="monetary-donations-heading"
                className="asisco-donors-card__title"
              >
                Transacciones Monetarias y Plan Padrino
              </h2>
              <p className="asisco-donors-card__subtitle">
                {monetaryTotal} transacciones · Total aprobado en página:{" "}
                {formatCop(totalFilteredAmount)}
              </p>
            </div>

            <div className="asisco-donors-card__controls">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Buscar donante, doc o ref..."
              />

              <div className="asisco-donors-card__select-wrap">
                <select
                  aria-label="Filtrar por modalidad de donación"
                  className="asisco-donors-card__select"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                >
                  <option value="todos">Todas las modalidades</option>
                  <option value="MONETARIA">Donación Única</option>
                  <option value="RECURRENTE_PADRINO">Plan Padrino</option>
                </select>
                <span
                  className="asisco-donors-card__select-icon"
                  aria-hidden="true"
                >
                  <ChevronDownIcon size={15} />
                </span>
              </div>

              <div className="asisco-donors-card__select-wrap">
                <select
                  aria-label="Filtrar por estado de transacción"
                  className="asisco-donors-card__select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="todos">Todos los estados</option>
                  <option value="APROBADA">Aprobada</option>
                  <option value="PENDIENTE">Pendiente</option>
                  <option value="RECHAZADA">Rechazada</option>
                </select>
                <span
                  className="asisco-donors-card__select-icon"
                  aria-hidden="true"
                >
                  <ChevronDownIcon size={15} />
                </span>
              </div>
            </div>
          </div>

          <div
            className="asisco-donors-table-wrapper"
            tabIndex={0}
            role="region"
            aria-labelledby="monetary-donations-heading"
          >
            <table className="asisco-donors-table">
              <thead>
                <tr>
                  <th>DONANTE</th>
                  <th>REFERENCIA / MEDIO</th>
                  <th>MONTO</th>
                  <th>MODALIDAD</th>
                  <th>FECHA</th>
                  <th>ESTADO</th>
                  <th>ACCIÓN</th>
                </tr>
              </thead>
              <tbody>
                {isMonetaryLoading && displayedMonetary.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="asisco-donors-table__empty">
                      Cargando transacciones...
                    </td>
                  </tr>
                ) : displayedMonetary.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="asisco-donors-table__empty">
                      No se encontraron donaciones monetarias para los filtros
                      seleccionados.
                    </td>
                  </tr>
                ) : (
                  displayedMonetary.map((item) => {
                    const donor = item.donante || {};
                    const donorName =
                      donor.nombre_razon_social || "Donante ASISCO";
                    const certInfo = resolveDonationCertificateInfo(item);

                    return (
                      <tr key={item.id}>
                        <th>
                          <div className="asisco-donors-table__donor-cell">
                            <div
                              className="asisco-donors-table__avatar"
                              aria-hidden="true"
                            >
                              {getInitials(donorName)}
                            </div>
                            <div className="asisco-donors-table__donor-info">
                              <span className="asisco-donors-table__name">
                                {donorName}
                              </span>
                              <span className="asisco-donors-table__email">
                                {donor.tipo_documento || "CC"}{" "}
                                {donor.numero_documento || ""} ·{" "}
                                {donor.correo || ""}
                              </span>
                            </div>
                          </div>
                        </th>
                        <td>
                          <div className="asisco-donors-table__donor-info">
                            <span className="asisco-donors-table__ref">
                              {item.referencia}
                            </span>
                            <span className="asisco-donors-table__email">
                              {item.medio_pago || "WOMPI"}
                            </span>
                          </div>
                        </td>
                        <td>
                          <div className="asisco-donors-table__amount-cell">
                            <span className="asisco-donors-table__amount">
                              {formatCop(item.monto)}
                            </span>
                            {item.tipo === "RECURRENTE_PADRINO" && (
                              <span className="asisco-donors-table__freq">
                                {isAnnualDonation(item) ? "/año" : "/mes"}
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <Badge
                            variant={
                              item.tipo === "RECURRENTE_PADRINO"
                                ? "padrino"
                                : "unica"
                            }
                          >
                            {item.tipo === "RECURRENTE_PADRINO"
                              ? "Plan Padrino"
                              : "Única"}
                          </Badge>
                        </td>
                        <td className="asisco-donors-table__date">
                          {formatDate(item.createdAt)}
                        </td>
                        <td>
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: "4px",
                              alignItems: "flex-start",
                            }}
                          >
                            {renderTransactionBadge(item.estado_transaccion)}
                            {certInfo.isSigned ? (
                              <span
                                style={{
                                  fontSize: "0.73rem",
                                  color: "#1b6d39",
                                  fontWeight: 600,
                                }}
                              >
                                ✓ Certificado firmado RF
                              </span>
                            ) : certInfo.isPendingSignature ? (
                              <span
                                style={{
                                  fontSize: "0.73rem",
                                  color: "#b45309",
                                  fontWeight: 600,
                                }}
                              >
                                ⏳ Pendiente firma RF
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td>
                          <div className="asisco-donors-table__actions">
                            {item.estado_transaccion === "PENDIENTE" &&
                              onApproveDonation && (
                                <Button
                                  variant="subtle"
                                  size="sm"
                                  onClick={() => handleApprove(item)}
                                >
                                  Aprobar
                                </Button>
                              )}
                            <Button
                              variant="subtle"
                              size="sm"
                              icon={<ChatBubbleIcon size={14} />}
                              onClick={() =>
                                handleOpenContact({
                                  nombre_razon_social: donorName,
                                  correo: donor.correo,
                                  celular: donor.celular,
                                  ciudad: donor.ciudad,
                                })
                              }
                            >
                              Contactar
                            </Button>
                            {isRevisorFiscal ? (
                              <Button
                                variant="link"
                                size="sm"
                                onClick={() =>
                                  onIssueCertificateFromDonor?.({
                                    donacion_id: item.id,
                                    donante_id: donor.id || item.donante_id,
                                    certDbId: certInfo.certDbId,
                                    numero_consecutivo:
                                      certInfo.numero_consecutivo,
                                    firmado_por_contador: certInfo.isSigned,
                                    nombre: donorName,
                                    documento: donor.numero_documento || "",
                                    tipoDocumento: donor.tipo_documento || "CC",
                                    monto: Number(item.monto || 0),
                                    fecha: formatDate(item.createdAt),
                                    esEspecie: false,
                                  })
                                }
                              >
                                {certInfo.isSigned
                                  ? "Ver Certificado"
                                  : certInfo.isPendingSignature
                                    ? "Firmar Certificado"
                                    : "Certificar"}
                              </Button>
                            ) : certInfo.isSigned ? (
                              <Button
                                variant="link"
                                size="sm"
                                onClick={() =>
                                  handleDownloadSignedCertificate(
                                    item,
                                    donor,
                                    certInfo,
                                    false,
                                  )
                                }
                              >
                                Descargar Certificado
                              </Button>
                            ) : null}
                            {onDeleteDonation && (
                              <Button
                                variant="link"
                                size="sm"
                                onClick={() => handleDelete(item.id)}
                              >
                                Eliminar
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Paginación pestaña monetaria */}
          <Pagination
            page={monetaryPage}
            limit={monetaryLimit}
            total={monetaryTotal}
            totalPages={monetaryTotalPages}
            onPageChange={setMonetaryPage}
            onLimitChange={setMonetaryLimit}
          />
        </section>
      )}

      {/* Pestaña 2: Donaciones en Especie */}
      {activeCategoryTab === "especie" && (
        <section
          className="asisco-donors-card"
          aria-labelledby="inkind-donations-heading"
        >
          <div className="asisco-donors-card__header">
            <div className="asisco-donors-card__title-block">
              <h2
                id="inkind-donations-heading"
                className="asisco-donors-card__title"
              >
                Donaciones en Especie Registradas
              </h2>
              <p className="asisco-donors-card__subtitle">
                {inKindTotal} donaciones en especie registradas
              </p>
            </div>

            <div className="asisco-donors-card__controls">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Buscar donante, bien o ref..."
              />

              <div className="asisco-donors-card__select-wrap">
                <select
                  aria-label="Filtrar donaciones en especie por estado de entrega"
                  className="asisco-donors-card__select"
                  value={inKindStatusFilter}
                  onChange={(e) => setInKindStatusFilter(e.target.value)}
                >
                  <option value="todos">Todos los estados</option>
                  {DELIVERY_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <span
                  className="asisco-donors-card__select-icon"
                  aria-hidden="true"
                >
                  <ChevronDownIcon size={14} />
                </span>
              </div>
            </div>
          </div>

          <div
            className="asisco-donors-table-wrapper"
            tabIndex={0}
            role="region"
            aria-labelledby="inkind-donations-heading"
          >
            <table className="asisco-donors-table">
              <thead>
                <tr>
                  <th>DONANTE</th>
                  <th>BIENES DESCRITOS</th>
                  <th>REFERENCIA</th>
                  <th>FECHA</th>
                  <th>ESTADO DE ENTREGA</th>
                  <th>ACCIÓN</th>
                </tr>
              </thead>
              <tbody>
                {isInKindLoading && displayedInKind.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="asisco-donors-table__empty">
                      Cargando donaciones en especie...
                    </td>
                  </tr>
                ) : displayedInKind.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="asisco-donors-table__empty">
                      No hay donaciones en especie registradas. Las solicitudes
                      recibidas desde el sitio público aparecerán aquí.
                    </td>
                  </tr>
                ) : (
                  displayedInKind.map((item) => {
                    const donor = item.donante || {};
                    const donorName =
                      donor.nombre_razon_social || "Donante en Especie";
                    const certInfo = resolveDonationCertificateInfo(item);

                    return (
                      <tr key={item.id}>
                        <th>
                          <div className="asisco-donors-table__donor-cell">
                            <div className="asisco-donors-table__avatar">
                              {getInitials(donorName)}
                            </div>
                            <div className="asisco-donors-table__donor-info">
                              <span className="asisco-donors-table__name">
                                {donorName}
                              </span>
                              <span className="asisco-donors-table__email">
                                {donor.tipo_documento || "NIT"}{" "}
                                {donor.numero_documento || ""} ·{" "}
                                {donor.correo || ""}
                              </span>
                            </div>
                          </div>
                        </th>
                        <td>
                          <strong>
                            {item.descripcion_especie || "Bienes donados"}
                          </strong>
                        </td>
                        <td className="asisco-donors-table__ref">
                          {item.referencia}
                        </td>
                        <td className="asisco-donors-table__date">
                          {formatDate(item.createdAt)}
                        </td>
                        <td>
                          <div className="asisco-donors-card__select-wrap">
                            <select
                              aria-label={`Estado de entrega para ${donorName}`}
                              className="asisco-donors-card__select"
                              value={
                                item.estado_entrega || "PENDIENTE_RECEPCION"
                              }
                              onChange={(e) =>
                                handleDeliveryUpdate(item.id, e.target.value)
                              }
                            >
                              {DELIVERY_STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <span
                              className="asisco-donors-card__select-icon"
                              aria-hidden="true"
                            >
                              <ChevronDownIcon size={14} />
                            </span>
                          </div>
                        </td>
                        <td>
                          <div className="asisco-donors-table__actions">
                            <Button
                              variant="subtle"
                              size="sm"
                              icon={<ChatBubbleIcon size={14} />}
                              onClick={() =>
                                handleOpenContact({
                                  nombre_razon_social: donorName,
                                  correo: donor.correo,
                                  celular: donor.celular,
                                  ciudad: donor.ciudad,
                                })
                              }
                            >
                              Contactar
                            </Button>
                            {isRevisorFiscal ? (
                              <Button
                                variant="link"
                                size="sm"
                                onClick={() =>
                                  onIssueCertificateFromDonor?.({
                                    donacion_id: item.id,
                                    donante_id: donor.id || item.donante_id,
                                    certDbId: certInfo.certDbId,
                                    numero_consecutivo:
                                      certInfo.numero_consecutivo,
                                    firmado_por_contador: certInfo.isSigned,
                                    nombre: donorName,
                                    documento: donor.numero_documento || "",
                                    tipoDocumento: donor.tipo_documento || "NIT",
                                    monto: Number(item.monto || 1000000),
                                    fecha: formatDate(item.createdAt),
                                    esEspecie: true,
                                    descripcionBienes:
                                      item.descripcion_especie || "",
                                  })
                                }
                              >
                                {certInfo.isSigned
                                  ? "Ver Certificado"
                                  : certInfo.isPendingSignature
                                    ? "Firmar Certificado"
                                    : "Certificar"}
                              </Button>
                            ) : certInfo.isSigned ? (
                              <Button
                                variant="link"
                                size="sm"
                                onClick={() =>
                                  handleDownloadSignedCertificate(
                                    item,
                                    donor,
                                    certInfo,
                                    true,
                                  )
                                }
                              >
                                Descargar Certificado
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Paginación pestaña en especie */}
          <Pagination
            page={inKindPage}
            limit={inKindLimit}
            total={inKindTotal}
            totalPages={inKindTotalPages}
            onPageChange={setInKindPage}
            onLimitChange={setInKindLimit}
          />
        </section>
      )}

      {/* Pestaña 3: Voluntariado y Servicios */}
      {activeCategoryTab === "servicios" && (
        <section
          className="asisco-donors-card"
          aria-labelledby="volunteer-services-heading"
        >
          <div className="asisco-donors-card__header">
            <div className="asisco-donors-card__title-block">
              <h2
                id="volunteer-services-heading"
                className="asisco-donors-card__title"
              >
                Servicios Profesionales y Voluntariado Ofrecido
              </h2>
              <p className="asisco-donors-card__subtitle">
                {volunteerTotal || volunteerServicesList.length} postulaciones
                reales de voluntariado registradas en el sistema
              </p>
            </div>

            <div className="asisco-donors-card__controls">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Buscar voluntario, área o correo..."
              />

              <div className="asisco-donors-card__select-wrap">
                <select
                  aria-label="Filtrar voluntariado por estado"
                  className="asisco-donors-card__select"
                  value={volunteerStatusFilter}
                  onChange={(e) => setVolunteerStatusFilter(e.target.value)}
                >
                  <option value="todos">Todos los estados</option>
                  {VOLUNTEER_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <span
                  className="asisco-donors-card__select-icon"
                  aria-hidden="true"
                >
                  <ChevronDownIcon size={14} />
                </span>
              </div>
            </div>
          </div>

          <div
            className="asisco-donors-table-wrapper"
            tabIndex={0}
            role="region"
            aria-labelledby="volunteer-services-heading"
          >
            <table className="asisco-donors-table">
              <thead>
                <tr>
                  <th>PROFESIONAL / VOLUNTARIO</th>
                  <th>ESPECIALIDAD / PROGRAMA</th>
                  <th>DISPONIBILIDAD</th>
                  <th>FECHA</th>
                  <th>ESTADO</th>
                  <th>ACCIÓN</th>
                </tr>
              </thead>
              <tbody>
                {isVolunteerLoading && volunteerServicesList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="asisco-donors-table__empty">
                      Consultando postulaciones de voluntariado...
                    </td>
                  </tr>
                ) : volunteerServicesList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="asisco-donors-table__empty">
                      No hay postulaciones de voluntariado registradas que
                      coincidan con los filtros actuales.
                    </td>
                  </tr>
                ) : (
                  volunteerServicesList.map((srv) => (
                    <tr key={srv.id}>
                      <th>
                        <div className="asisco-donors-table__donor-cell">
                          <div className="asisco-donors-table__avatar">
                            {srv.iniciales}
                          </div>
                          <div className="asisco-donors-table__donor-info">
                            <span className="asisco-donors-table__name">
                              {srv.profesional}
                            </span>
                            <span className="asisco-donors-table__email">
                              {srv.correo}
                              {srv.celular ? ` · ${srv.celular}` : ""}
                              {srv.ciudad ? ` (${srv.ciudad})` : ""}
                            </span>
                          </div>
                        </div>
                      </th>
                      <td>
                        <div>
                          <strong>{srv.especialidad}</strong>
                          {srv.detalle && (
                            <div
                              style={{
                                fontSize: "0.78rem",
                                color: "#64748b",
                                marginTop: "2px",
                                maxWidth: "280px",
                              }}
                            >
                              {srv.detalle}
                            </div>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className="asisco-donors-table__amount">
                          {srv.disponibilidad}
                        </span>
                      </td>
                      <td className="asisco-donors-table__date">{srv.fecha}</td>
                      <td>
                        <div className="asisco-donors-card__select-wrap">
                          <select
                            aria-label={`Estado de voluntariado para ${srv.profesional}`}
                            className="asisco-donors-card__select"
                            value={srv.volunteer_status || "PENDIENTE"}
                            disabled={updatingVolunteerId === srv.id}
                            onChange={(e) =>
                              handleVolunteerStatusUpdate(srv, e.target.value)
                            }
                          >
                            {VOLUNTEER_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <span
                            className="asisco-donors-card__select-icon"
                            aria-hidden="true"
                          >
                            <ChevronDownIcon size={14} />
                          </span>
                        </div>
                      </td>
                      <td>
                        <Button
                          variant="subtle"
                          size="sm"
                          icon={<ChatBubbleIcon size={14} />}
                          onClick={() =>
                            handleOpenContact({
                              nombre: srv.profesional,
                              correo: srv.correo,
                              celular: srv.celular,
                              ciudad: srv.ciudad,
                            })
                          }
                        >
                          Contactar
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Paginación pestaña voluntariado */}
          <Pagination
            page={volunteerPage}
            limit={volunteerLimit}
            total={volunteerTotal}
            totalPages={volunteerTotalPages}
            onPageChange={setVolunteerPage}
            onLimitChange={setVolunteerLimit}
          />
        </section>
      )}

      {/* Modal de contacto rápido (muestra el correo y botón para copiarlo) */}
      {contactModalTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-email-modal-title"
          onClick={() => setContactModalTarget(null)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 1000,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "14px",
              padding: "24px",
              width: "100%",
              maxWidth: "440px",
              boxShadow: "0 20px 45px rgba(15, 23, 42, 0.22)",
              border: "1px solid #e2e8f0",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "12px",
              }}
            >
              <h3
                id="contact-email-modal-title"
                style={{
                  margin: 0,
                  fontSize: "1.12rem",
                  fontWeight: 700,
                  color: "#0f172a",
                }}
              >
                Datos de contacto
              </h3>
              <button
                type="button"
                aria-label="Cerrar modal"
                onClick={() => setContactModalTarget(null)}
                style={{
                  background: "transparent",
                  border: "none",
                  fontSize: "1.25rem",
                  color: "#64748b",
                  cursor: "pointer",
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </div>

            <p
              style={{
                margin: "0 0 14px",
                fontSize: "0.92rem",
                color: "#334155",
              }}
            >
              <strong>{contactModalTarget.nombre}</strong>
              {contactModalTarget.ciudad
                ? ` · ${contactModalTarget.ciudad}`
                : ""}
              {contactModalTarget.celular
                ? ` · Tel: ${contactModalTarget.celular}`
                : ""}
            </p>

            <div
              style={{
                backgroundColor: "#f8fafc",
                border: "1px solid #cbd5e1",
                borderRadius: "10px",
                padding: "12px 14px",
                marginBottom: "18px",
                display: "flex",
                flexDirection: "column",
                gap: "4px",
              }}
            >
              <span
                style={{
                  fontSize: "0.74rem",
                  textTransform: "uppercase",
                  fontWeight: 700,
                  color: "#64748b",
                }}
              >
                Correo electrónico
              </span>
              <span
                style={{
                  fontSize: "0.98rem",
                  fontWeight: 600,
                  color: "#0f172a",
                  wordBreak: "break-all",
                }}
              >
                {contactModalTarget.correo || "Sin correo registrado"}
              </span>
            </div>

            <div
              style={{
                display: "flex",
                gap: "10px",
                justifyContent: "flex-end",
                flexWrap: "wrap",
              }}
            >
              {contactModalTarget.correo && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleCopyContactEmail}
                >
                  {copiedEmail ? "✓ Correo copiado" : "Copiar correo"}
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setContactModalTarget(null)}
              >
                Cerrar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DonationsDashboardPage;
