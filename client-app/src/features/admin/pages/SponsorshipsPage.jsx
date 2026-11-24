import React, { useCallback, useEffect, useId, useMemo, useState } from "react";
import Badge from "../../../components/ui/Badge.jsx";
import Button from "../../../components/ui/Button.jsx";
import {
  CertificateIcon,
  ChatBubbleIcon,
  ChevronDownIcon,
  DollarIcon,
  HeartIcon,
  PlusIcon,
  UsersIcon,
} from "../../../components/ui/Icons.jsx";
import KpiCard from "../../../components/ui/KpiCard.jsx";
import Pagination from "../../../components/ui/Pagination.jsx";
import SearchInput from "../../../components/ui/SearchInput.jsx";
import { NativeModalDialog } from "../../donations/components/DonorActionModals.jsx";
import "../../donations/components/DonorsTable.css";
import { useAuth } from "../../auth/context/AuthContext.jsx";
import { usePaginatedResource } from "../hooks/usePaginatedResource.js";
import {
  fetchDonations,
  fetchSponsorshipsPage,
  fetchSponsorshipsStats,
} from "../services/adminApi.js";
import "./SponsorshipsPage.css";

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

const getInitials = (name = "") => {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return String(name).slice(0, 2).toUpperCase() || "PD";
};

const isAnnualSponsorship = (sub) => {
  if (!sub) return false;
  if (sub.frecuencia === "ANUAL") return true;
  if (
    typeof sub.token_metodo_pago === "string" &&
    sub.token_metodo_pago.toUpperCase().includes("ANUAL")
  ) {
    return true;
  }
  return false;
};

const SPONSORSHIP_STATUS_LABELS = {
  ACTIVA: "Activa",
  PAUSADA: "Pausada",
  CANCELADA: "Cancelada",
};

const TX_STATUS_LABELS = {
  APROBADA: "Aprobada",
  ENTREGADA: "Entregada",
  PENDIENTE: "Pendiente",
  RECHAZADA: "Rechazada",
  ANULADA: "Anulada",
};

const TX_TYPE_LABELS = {
  MONETARIA: "Donación única",
  EN_ESPECIE: "En especie",
};

const SponsorshipHistoryModal = ({
  sponsorship,
  onClose,
  onIssueCertificate,
  canIssueCertificate = false,
}) => {
  const titleId = useId();
  const [historyList, setHistoryList] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  useEffect(() => {
    if (!sponsorship) return;
    let isCurrent = true;
    setLoadingHistory(true);
    const donorId = sponsorship.donante_id || sponsorship.donante?.id;

    fetchDonations({ donante_id: donorId })
      .then((res) => {
        if (!isCurrent) return;
        const list = Array.isArray(res) ? res : res?.data || [];
        const bySub = sponsorship.donations || [];
        const map = new Map();
        [...bySub, ...list].forEach((d) => {
          if (d?.id) map.set(d.id, d);
        });
        const merged = Array.from(map.values()).sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
        setHistoryList(merged);
      })
      .catch((err) => {
        console.warn("Error fetching sponsor history on demand:", err);
      })
      .finally(() => {
        if (isCurrent) setLoadingHistory(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [sponsorship]);

  if (!sponsorship) return null;

  const donor = sponsorship.donante || {};
  const donorName = donor.nombre_razon_social || "Padrino ASISCO";
  const isAnnual = isAnnualSponsorship(sponsorship);

  const totalApproved = historyList
    .filter((d) => d.estado_transaccion === "APROBADA")
    .reduce((acc, d) => acc + Number(d.monto || 0), 0);

  return (
    <NativeModalDialog titleId={titleId} wide onClose={onClose}>
      <header className="asisco-modal__header">
        <div>
          <h3 id={titleId} className="asisco-modal__title">
            Registro Histórico del Padrino · {donorName}
          </h3>
          <p className="asisco-modal__subtitle">
            {donor.tipo_documento || "CC"} {donor.numero_documento || ""} ·
            Cuota {isAnnual ? "anual" : "mensual"}:{" "}
            {formatCop(sponsorship.cuota_mensual)} (Día {sponsorship.dia_cobro})
          </p>
        </div>
        <button
          type="button"
          className="asisco-modal__close"
          onClick={onClose}
          aria-label="Cerrar historial del padrino"
        >
          ✕
        </button>
      </header>

      <div className="asisco-sponsorship-history">
        <div className="asisco-sponsorship-history__stats">
          <div className="asisco-sponsorship-history__stat">
            <span>Estado Suscripción</span>
            <strong>
              {SPONSORSHIP_STATUS_LABELS[sponsorship.estado] ||
                sponsorship.estado}{" "}
              ({isAnnual ? "Anual" : "Mensual"})
            </strong>
          </div>
          <div className="asisco-sponsorship-history__stat">
            <span>Total Histórico Aprobado</span>
            <strong>{formatCop(totalApproved)}</strong>
          </div>
          <div className="asisco-sponsorship-history__stat">
            <span>Aportes Registrados</span>
            <strong>
              {loadingHistory ? "Cargando..." : historyList.length}
            </strong>
          </div>
          <div className="asisco-sponsorship-history__stat">
            <span>Vinculado Desde</span>
            <strong>{formatDate(sponsorship.fecha_inicio)}</strong>
          </div>
        </div>

        <div
          className="asisco-donors-table-wrapper"
          tabIndex={0}
          role="region"
          aria-label={`Historial de cobros de ${donorName}`}
        >
          <table className="asisco-donors-table">
            <thead>
              <tr>
                <th>REFERENCIA</th>
                <th>MODALIDAD</th>
                <th>MONTO</th>
                <th>FECHA</th>
                <th>ESTADO</th>
                {canIssueCertificate && <th>ACCIÓN</th>}
              </tr>
            </thead>
            <tbody>
              {loadingHistory ? (
                <tr>
                  <td
                    colSpan={canIssueCertificate ? 6 : 5}
                    className="asisco-donors-table__empty"
                  >
                    Consultando cobros históricos...
                  </td>
                </tr>
              ) : historyList.length === 0 ? (
                <tr>
                  <td
                    colSpan={canIssueCertificate ? 6 : 5}
                    className="asisco-donors-table__empty"
                  >
                    No se encontraron cobros históricos para este padrino.
                  </td>
                </tr>
              ) : (
                historyList.map((tx) => (
                  <tr key={tx.id}>
                    <th className="asisco-donors-table__ref">
                      {tx.referencia}
                    </th>
                    <td>
                      <Badge
                        variant={
                          tx.tipo === "RECURRENTE_PADRINO" ? "padrino" : "unica"
                        }
                      >
                        {tx.tipo === "RECURRENTE_PADRINO"
                          ? (tx.referencia || "")
                              .toUpperCase()
                              .startsWith("ASISCO-PADA")
                            ? "Padrino Anual"
                            : "Padrino Mensual"
                          : TX_TYPE_LABELS[tx.tipo] || tx.tipo}
                      </Badge>
                    </td>
                    <td>
                      <span className="asisco-donors-table__amount">
                        {formatCop(tx.monto)}
                      </span>
                    </td>
                    <td className="asisco-donors-table__date">
                      {formatDate(tx.createdAt)}
                    </td>
                    <td>
                      <Badge
                        variant={
                          tx.estado_transaccion === "APROBADA"
                            ? "activo"
                            : tx.estado_transaccion === "PENDIENTE"
                              ? "pendiente"
                              : "neutral"
                        }
                        showDot
                      >
                        {TX_STATUS_LABELS[tx.estado_transaccion] ||
                          tx.estado_transaccion}
                      </Badge>
                    </td>
                    {canIssueCertificate && (
                      <td>
                        <Button
                          variant="link"
                          size="sm"
                          onClick={() => {
                            onClose();
                            onIssueCertificate?.({
                              donacion_id: tx.id,
                              donante_id: donor.id || sponsorship.donante_id,
                              nombre: donorName,
                              documento: donor.numero_documento || "",
                              tipoDocumento: donor.tipo_documento || "CC",
                              monto: Number(
                                tx.monto || sponsorship.cuota_mensual || 100000,
                              ),
                              fecha: formatDate(tx.createdAt),
                              esEspecie: false,
                            });
                          }}
                        >
                          Certificar
                        </Button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <footer className="asisco-modal__footer">
        {canIssueCertificate && historyList.length > 0 && (
          <Button
            variant="outline"
            icon={<CertificateIcon size={16} />}
            onClick={() => {
              const latestTx = historyList[0];
              onClose();
              onIssueCertificate?.({
                donacion_id: latestTx.id,
                donante_id: donor.id || sponsorship.donante_id,
                nombre: donorName,
                documento: donor.numero_documento || "",
                tipoDocumento: donor.tipo_documento || "CC",
                monto:
                  totalApproved || Number(sponsorship.cuota_mensual || 100000),
                fecha: formatDate(latestTx.createdAt),
                esEspecie: false,
              });
            }}
          >
            Certificar acumulado anual ({formatCop(totalApproved)})
          </Button>
        )}
        <Button variant="primary" onClick={onClose}>
          Cerrar
        </Button>
      </footer>
    </NativeModalDialog>
  );
};

/**
 * Vista de Plan Padrino (/admin/padrinos).
 * Utiliza paginación en backend vía usePaginatedResource(fetchSponsorshipsPage),
 * KPIs cargados vía fetchSponsorshipsStats, y modal de detalle con carga bajo demanda.
 */
const SponsorshipsPage = ({
  sponsorships: fallbackSponsorships = [],
  donations: fallbackDonations = [],
  loading: externalLoading = false,
  onOpenRegisterDonation,
  onOpenContactModal,
  onUpdateSponsorshipStatus,
  onIssueCertificateFromDonor,
}) => {
  const { isRevisorFiscal } = useAuth();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("todos");
  const [selectedSponsorshipForHistory, setSelectedSponsorshipForHistory] =
    useState(null);

  // Filtros para paginación en backend
  const filters = useMemo(() => {
    const f = {};
    if (statusFilter !== "todos") f.estado = statusFilter;
    if (search.trim()) f.search = search.trim();
    return f;
  }, [statusFilter, search]);

  const {
    data: paginatedData,
    page,
    limit,
    total,
    totalPages,
    setPage,
    setLimit,
    isLoading: isResourceLoading,
    refetch,
  } = usePaginatedResource(fetchSponsorshipsPage, {
    initialLimit: 20,
    filters,
  });

  // Métricas agregadas de padrinos vía /sponsorships/stats
  const [stats, setStats] = useState({
    total: 0,
    activeCount: 0,
    pausedCount: 0,
    cancelledCount: 0,
    monthlyTotal: 0,
    recurringDonationsCount: 0,
  });

  const loadStats = useCallback(async () => {
    try {
      const res = await fetchSponsorshipsStats();
      const s = res?.data || res || {};
      const activeCount = Number(s.activas ?? s.por_estado?.ACTIVA ?? 0);
      const pausedCount = Number(s.pausadas ?? s.por_estado?.PAUSADA ?? 0);
      const cancelledCount = Number(
        s.canceladas ?? s.por_estado?.CANCELADA ?? 0,
      );
      setStats({
        total: Number(s.total || 0),
        activeCount,
        pausedCount,
        cancelledCount,
        monthlyTotal: Number(s.recaudo_mensual_estimado || 0),
        recurringDonationsCount: Number(s.total || 0),
      });
    } catch {
      if (
        Array.isArray(fallbackSponsorships) &&
        fallbackSponsorships.length > 0
      ) {
        const active = fallbackSponsorships.filter(
          (s) => s.estado === "ACTIVA",
        );
        const paused = fallbackSponsorships.filter(
          (s) => s.estado === "PAUSADA",
        );
        const cancelled = fallbackSponsorships.filter(
          (s) => s.estado === "CANCELADA",
        );
        setStats({
          total: fallbackSponsorships.length,
          activeCount: active.length,
          pausedCount: paused.length,
          cancelledCount: cancelled.length,
          monthlyTotal: active.reduce(
            (acc, s) => acc + Number(s.cuota_mensual || 0),
            0,
          ),
          recurringDonationsCount: fallbackDonations.filter(
            (d) => d.tipo === "RECURRENTE_PADRINO",
          ).length,
        });
      }
    }
  }, [fallbackSponsorships, fallbackDonations]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const displayedSponsorships =
    Array.isArray(paginatedData) && paginatedData.length > 0
      ? paginatedData
      : paginatedData?.length === 0 &&
          total === 0 &&
          fallbackSponsorships.length > 0
        ? fallbackSponsorships
        : paginatedData || [];

  const isLoading = isResourceLoading || externalLoading;

  const handleStatusChange = async (sponsorshipId, nextStatus) => {
    await onUpdateSponsorshipStatus?.(sponsorshipId, nextStatus);
    refetch();
    loadStats();
  };

  return (
    <div className="asisco-sponsorships-page">
      <header className="asisco-sponsorships-page__header">
        <div>
          <h1 className="asisco-sponsorships-page__title">
            Plan Padrino · Suscripciones y Registro Histórico
          </h1>
          <p className="asisco-sponsorships-page__subtitle">
            Seguimiento de benefactores recurrentes (mensuales y anuales),
            estado de suscripción e historial de cobros
          </p>
        </div>

        {/* <Button
          variant="primary"
          icon={<PlusIcon size={17} />}
          onClick={onOpenRegisterDonation}
        >
          Vincular nuevo padrino
        </Button> */}
      </header>

      {/* Tarjetas KPI */}
      <section
        className="asisco-sponsorships-page__kpis"
        aria-label="Métricas de Plan Padrino"
      >
        <KpiCard
          value={String(stats.activeCount)}
          label="Padrinos Activos"
          sublabel={`De ${stats.total} ${stats.total === 1 ? "suscripción registrada" : "suscripciones registradas"}`}
          tone="primary"
          icon={<HeartIcon size={20} />}
        />
        <KpiCard
          value={formatCop(stats.monthlyTotal)}
          label="Compromisos Recurrentes Activos"
          sublabel="Suma de cuotas activas (mensuales y anuales)"
          tone="amber"
          icon={<DollarIcon size={20} />}
        />
        <KpiCard
          value={String(stats.pausedCount + stats.cancelledCount)}
          label="Pausados / Cancelados"
          sublabel={`${stats.pausedCount} ${stats.pausedCount === 1 ? "pausado" : "pausados"} · ${stats.cancelledCount} ${stats.cancelledCount === 1 ? "cancelado" : "cancelados"}`}
          tone="default"
          icon={<UsersIcon size={20} />}
        />
        <KpiCard
          value={String(stats.recurringDonationsCount)}
          label="Aportes Históricos Padrinos"
          sublabel="Transacciones recurrentes registradas"
          tone="purple"
        />
      </section>

      <section
        className="asisco-donors-card"
        aria-labelledby="sponsorships-table-heading"
      >
        <div className="asisco-donors-card__header">
          <div className="asisco-donors-card__title-block">
            <h2
              id="sponsorships-table-heading"
              className="asisco-donors-card__title"
            >
              Padrinos Vinculados ({total})
            </h2>
            <p className="asisco-donors-card__subtitle">
              Administra el estado de cada suscripción y consulta el historial
              de donaciones del padrino
            </p>
          </div>

          <div className="asisco-donors-card__controls">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Buscar padrino por nombre, doc o correo..."
            />

            <div className="asisco-donors-card__select-wrap">
              <select
                aria-label="Filtrar por estado de suscripción"
                className="asisco-donors-card__select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="todos">Todos los estados</option>
                <option value="ACTIVA">Activa</option>
                <option value="PAUSADA">Pausada</option>
                <option value="CANCELADA">Cancelada</option>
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
          aria-labelledby="sponsorships-table-heading"
        >
          <table className="asisco-donors-table">
            <thead>
              <tr>
                <th>PADRINO / BENEFACTOR</th>
                <th>CUOTA / FRECUENCIA</th>
                <th>DÍA DE COBRO</th>
                <th>INICIO</th>
                <th>APORTES</th>
                <th>ESTADO SUSCRIPCIÓN</th>
                <th>ACCIÓN</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && displayedSponsorships.length === 0 ? (
                <tr>
                  <td colSpan={7} className="asisco-donors-table__empty">
                    Cargando suscripciones de Plan Padrino...
                  </td>
                </tr>
              ) : displayedSponsorships.length === 0 ? (
                <tr>
                  <td colSpan={7} className="asisco-donors-table__empty">
                    No se encontraron suscripciones de padrinos con los
                    criterios actuales.
                  </td>
                </tr>
              ) : (
                displayedSponsorships.map((sub) => {
                  const donor = sub.donante || {};
                  const donorName =
                    donor.nombre_razon_social || "Padrino ASISCO";
                  const isAnnual = isAnnualSponsorship(sub);
                  const donorTxCount =
                    sub.donations_count ?? sub.donations?.length ?? 0;

                  return (
                    <tr key={sub.id}>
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
                              {donor.tipo_documento || "CC"}{" "}
                              {donor.numero_documento || ""} ·{" "}
                              {donor.correo || ""}
                            </span>
                          </div>
                        </div>
                      </th>
                      <td>
                        <div className="asisco-donors-table__amount-cell">
                          <span className="asisco-donors-table__amount">
                            {formatCop(sub.cuota_mensual)}
                          </span>
                          <span className="asisco-donors-table__freq">
                            {isAnnual ? "/año" : "/mes"}
                          </span>
                        </div>
                      </td>
                      <td>Día {sub.dia_cobro}</td>
                      <td className="asisco-donors-table__date">
                        {formatDate(sub.fecha_inicio)}
                      </td>
                      <td>
                        <Badge variant="padrino">{donorTxCount} cobro(s)</Badge>
                      </td>
                      <td>
                        <div className="asisco-donors-card__select-wrap">
                          <select
                            aria-label={`Estado de suscripción de ${donorName}`}
                            className="asisco-donors-card__select"
                            value={sub.estado}
                            onChange={(e) =>
                              handleStatusChange(sub.id, e.target.value)
                            }
                          >
                            <option value="ACTIVA">Activa</option>
                            <option value="PAUSADA">Pausada</option>
                            <option value="CANCELADA">Cancelada</option>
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
                            onClick={() =>
                              setSelectedSponsorshipForHistory(sub)
                            }
                          >
                            Ver historial
                          </Button>
                          <Button
                            variant="link"
                            size="sm"
                            icon={<ChatBubbleIcon size={14} />}
                            onClick={() =>
                              onOpenContactModal?.({
                                id: donor.id || sub.donante_id,
                                donante_id: donor.id || sub.donante_id,
                                nombre_razon_social: donorName,
                                correo: donor.correo,
                                estado: sub.estado,
                              })
                            }
                          >
                            Mensaje
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación accesible */}
        <Pagination
          page={page}
          limit={limit}
          total={total}
          totalPages={totalPages}
          onPageChange={setPage}
          onLimitChange={setLimit}
        />
      </section>

      {/* Modal de detalle */}
      {selectedSponsorshipForHistory && (
        <SponsorshipHistoryModal
          sponsorship={selectedSponsorshipForHistory}
          onClose={() => setSelectedSponsorshipForHistory(null)}
          onIssueCertificate={onIssueCertificateFromDonor}
          canIssueCertificate={isRevisorFiscal}
        />
      )}
    </div>
  );
};

export default SponsorshipsPage;
