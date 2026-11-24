import React, { useCallback, useEffect, useMemo, useState } from "react";
import Badge from "../../../components/ui/Badge.jsx";
import Button from "../../../components/ui/Button.jsx";
import {
  CameraIcon,
  CertificateIcon,
  ChatBubbleIcon,
  DollarIcon,
  GiftIcon,
  HeartIcon,
  LockIcon,
  PlusIcon,
  TargetIcon,
  UsersIcon,
} from "../../../components/ui/Icons.jsx";
import KpiCard from "../../../components/ui/KpiCard.jsx";
import AnnualGoalProgress from "../../donations/components/AnnualGoalProgress.jsx";
import {
  EVENT_DONATIONS_UPDATED,
  useFundraisingProgress,
} from "../../donations/services/donationsStorage.js";
import {
  fetchCertificatesStats,
  fetchDonationsPage,
  fetchDonationsStats,
  fetchDonorsStats,
  fetchEvidencesStats,
  fetchMessagesStats,
  fetchSponsorshipsStats,
} from "../services/adminApi.js";
import "./AdminHomePage.css";

const formatCop = (value) => `$ ${Number(value || 0).toLocaleString("es-CO")}`;

const formatShortDate = (dateStr) => {
  if (!dateStr) return "—";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return String(dateStr);
  return date.toLocaleDateString("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const AdminHomePage = ({
  donations: fallbackDonations = [],
  donors: fallbackDonors = [],
  sponsorships: fallbackSponsorships = [],
  certificates: fallbackCertificates = [],
  messages: fallbackMessages = [],
  evidences: fallbackEvidences = [],
  loading = false,
  onNavigate,
  onOpenRegisterDonation,
}) => {
  const currentYear = new Date().getFullYear();
  // Meta y avance provienen de las iniciativas ACTIVAS agregadas en el backend (PostgreSQL).
  const progress = useFundraisingProgress();

  const [serverMetrics, setServerMetrics] = useState({
    totalRecaudado: 0,
    approvedCount: 0,
    donorsCount: 0,
    empresasCount: 0,
    naturalesCount: 0,
    activeSponsorshipsCount: 0,
    monthlyRecurringTotal: 0,
    pendingCertificatesCount: 0,
    pendingInKindCount: 0,
    pendingMessagesCount: 0,
    evidencesCount: 0,
    messagesCount: 0,
  });
  const [recentDonations, setRecentDonations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadDashboardData = useCallback(async (signal) => {
    setIsLoading(true);
    try {
      const [
        donationsStatsRes,
        donorsStatsRes,
        sponsorshipsStatsRes,
        certificatesStatsRes,
        messagesStatsRes,
        evidencesStatsRes,
        recentDonationsRes,
      ] = await Promise.allSettled([
        fetchDonationsStats({}, { signal }),
        fetchDonorsStats({}, { signal }),
        fetchSponsorshipsStats({}, { signal }),
        fetchCertificatesStats({ deduplicar: true }, { signal }),
        fetchMessagesStats({}, { signal }),
        fetchEvidencesStats({}, { signal }),
        fetchDonationsPage({ page: 1, limit: 5 }, { signal }),
      ]);

      const donStats =
        donationsStatsRes.status === "fulfilled"
          ? donationsStatsRes.value?.data || {}
          : {};
      const dnrStats =
        donorsStatsRes.status === "fulfilled"
          ? donorsStatsRes.value?.data || {}
          : {};
      const sponStats =
        sponsorshipsStatsRes.status === "fulfilled"
          ? sponsorshipsStatsRes.value?.data || {}
          : {};
      const certStats =
        certificatesStatsRes.status === "fulfilled"
          ? certificatesStatsRes.value?.data || {}
          : {};
      const msgStats =
        messagesStatsRes.status === "fulfilled"
          ? messagesStatsRes.value?.data || {}
          : {};
      const eviStats =
        evidencesStatsRes.status === "fulfilled"
          ? evidencesStatsRes.value?.data || {}
          : {};

      const recentList =
        recentDonationsRes.status === "fulfilled"
          ? Array.isArray(recentDonationsRes.value?.data)
            ? recentDonationsRes.value.data
            : []
          : [];

      const totalRecaudado = Number(donStats.total_monto || 0);
      const approvedCount = Number(donStats.aprobadas_count || 0);

      const donorsCount = Number(dnrStats.total || 0);
      const naturalesCount = Number(dnrStats.por_tipo_persona?.NATURAL || 0);
      const empresasCount = Number(dnrStats.por_tipo_persona?.JURIDICA || 0);

      const activeSponsorshipsCount = Number(
        sponStats.activas ?? dnrStats.padrinos_activos ?? 0,
      );
      const monthlyRecurringTotal = Number(
        sponStats.recaudo_mensual_estimado || 0,
      );

      const pendingCertificatesCount =
        certStats.pendientes_firma !== undefined
          ? Number(certStats.pendientes_firma)
          : Math.max(
              0,
              Number(certStats.total || 0) -
                Number(certStats.firmados_contador || 0),
            );
      const pendingInKindCount = Number(donStats.por_tipo?.EN_ESPECIE || 0);

      const pendingMessagesCount =
        Number(msgStats.pendientes || 0) + Number(msgStats.fallidos || 0);
      const messagesCount = Number(msgStats.total || 0);
      const evidencesCount = Number(eviStats.total || 0);

      setServerMetrics({
        totalRecaudado,
        approvedCount,
        donorsCount,
        empresasCount,
        naturalesCount,
        activeSponsorshipsCount,
        monthlyRecurringTotal,
        pendingCertificatesCount,
        pendingInKindCount,
        pendingMessagesCount,
        messagesCount,
        evidencesCount,
      });

      setRecentDonations(recentList);
    } catch (err) {
      if (!signal?.aborted) {
        console.error("Error al cargar métricas ejecutivas de inicio:", err);
      }
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadDashboardData(controller.signal);

    const handleUpdate = () => {
      loadDashboardData();
    };

    window.addEventListener(EVENT_DONATIONS_UPDATED, handleUpdate);
    return () => {
      controller.abort();
      window.removeEventListener(EVENT_DONATIONS_UPDATED, handleUpdate);
    };
  }, [loadDashboardData]);

  // Si se proveen colecciones en props con datos (ej. modo mock o pruebas unitarias), fallback
  const metrics = useMemo(() => {
    if (fallbackDonations.length > 0 || fallbackDonors.length > 0) {
      const approved = fallbackDonations.filter(
        (d) =>
          d.estado_transaccion === "APROBADA" ||
          d.estado_transaccion === "ENTREGADA",
      );
      const activeSpon = fallbackSponsorships.filter(
        (s) => s.estado === "ACTIVA",
      );
      const emp = fallbackDonors.filter(
        (d) => d.tipo_persona === "JURIDICA",
      ).length;
      return {
        totalRecaudado: approved.reduce(
          (acc, d) => acc + Number(d.monto || 0),
          0,
        ),
        approvedCount: approved.length,
        donorsCount: fallbackDonors.length,
        empresasCount: emp,
        naturalesCount: fallbackDonors.length - emp,
        activeSponsorshipsCount: activeSpon.length,
        monthlyRecurringTotal: activeSpon.reduce(
          (acc, s) => acc + Number(s.cuota_mensual || 0),
          0,
        ),
        pendingCertificatesCount: fallbackCertificates.filter(
          (c) => !c.firmado_por_contador,
        ).length,
        pendingInKindCount: fallbackDonations.filter(
          (d) =>
            d.tipo === "EN_ESPECIE" &&
            d.estado_entrega !== "ENTREGADO_COMUNIDAD" &&
            d.estado_entrega !== "CANCELADO",
        ).length,
        pendingMessagesCount: fallbackMessages.filter(
          (m) => m.estado_envio === "PENDIENTE" || m.estado_envio === "FALLIDO",
        ).length,
        messagesCount: fallbackMessages.length,
        evidencesCount: fallbackEvidences.length,
      };
    }
    return serverMetrics;
  }, [
    serverMetrics,
    fallbackDonations,
    fallbackDonors,
    fallbackSponsorships,
    fallbackCertificates,
    fallbackMessages,
    fallbackEvidences,
  ]);

  const displayedRecentDonations = useMemo(() => {
    if (recentDonations.length > 0) return recentDonations;
    if (fallbackDonations.length > 0) return fallbackDonations.slice(0, 5);
    return [];
  }, [recentDonations, fallbackDonations]);

  const effectiveLoading = loading || isLoading;

  const alignedRecaudado =
    metrics.totalRecaudado > 0 ? metrics.totalRecaudado : progress.recaudado;
  const alignedGoal = progress.goal > 0 ? progress.goal : 0;
  const alignedPercentage =
    alignedGoal > 0
      ? Math.round((alignedRecaudado / alignedGoal) * 100)
      : progress.percentage;
  const alignedClampedPercentage = Math.min(100, Math.max(0, alignedPercentage));

  const goalData = {
    title: `Progreso Meta Anual ${currentYear}`,
    currentFormatted: formatCop(alignedRecaudado),
    targetFormatted: formatCop(alignedGoal),
    percentage: alignedClampedPercentage,
    startLabel: `Enero ${currentYear}`,
    endLabel: `Meta: ${formatCop(alignedGoal)} · Diciembre ${currentYear}`,
  };

  const getStatusBadge = (donation) => {
    const status = donation.estado_transaccion;
    if (status === "APROBADA" || status === "ENTREGADA") {
      return (
        <Badge variant="activo" showDot>
          {status === "ENTREGADA" ? "Entregada" : "Aprobada"}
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

  const getTypeBadge = (tipo) => {
    if (tipo === "RECURRENTE_PADRINO") {
      return <Badge variant="padrino">Plan Padrino</Badge>;
    }
    if (tipo === "EN_ESPECIE") {
      return <Badge variant="por-emitir">En Especie</Badge>;
    }
    return <Badge variant="unica">Monetaria</Badge>;
  };

  return (
    <div className="asisco-admin-home">
      {/* Encabezado principal */}
      <header className="asisco-admin-home__header">
        <div className="asisco-admin-home__title-group">
          <div className="asisco-admin-home__badge-row">
            <span className="asisco-admin-home__private-pill">
              <LockIcon size={13} />
              <span>Panel Administrativo · Resumen Ejecutivo</span>
            </span>
          </div>
          <h1 className="asisco-admin-home__title">Inicio · Estado General</h1>
          <p className="asisco-admin-home__subtitle">
            Asociación de Interés Social Comunitario ASISCO · Métricas
            consolidadas en tiempo real
          </p>
        </div>

        <div className="asisco-admin-home__cta-group">
          <Button
            variant="outline"
            icon={<CertificateIcon size={17} />}
            onClick={() => onNavigate("certificados")}
          >
            Certificados ({metrics.pendingCertificatesCount} por firmar)
          </Button>
          {/* <Button
            variant="primary"
            icon={<PlusIcon size={17} />}
            onClick={onOpenRegisterDonation}
          >
            Registrar donación
          </Button> */}
        </div>
      </header>

      {/* 4 Indicadores Clave (KPIs) sin datos fuera de alcance */}
      <section
        className="asisco-admin-home__kpis"
        aria-label="Indicadores principales de recaudación y comunidad"
      >
        <KpiCard
          value={formatCop(metrics.totalRecaudado)}
          label={`Total Recaudado ${currentYear}`}
          sublabel={`${metrics.approvedCount} ${metrics.approvedCount === 1 ? "aporte aprobado" : "aportes aprobados"}`}
          tone="primary"
          icon={<DollarIcon size={20} />}
        />
        <KpiCard
          value={String(metrics.donorsCount)}
          label="Donantes Registrados"
          sublabel={`${metrics.naturalesCount} ${metrics.naturalesCount === 1 ? "persona" : "personas"} · ${metrics.empresasCount} ${metrics.empresasCount === 1 ? "empresa" : "empresas"}`}
          tone="amber"
          icon={<UsersIcon size={20} />}
        />
        <KpiCard
          value={String(metrics.activeSponsorshipsCount)}
          label="Padrinos Activos"
          sublabel={`${formatCop(metrics.monthlyRecurringTotal)} en compromisos activos`}
          tone="purple"
          icon={<HeartIcon size={20} />}
        />
        <KpiCard
          value={`${alignedPercentage}%`}
          label="Meta Anual Actual"
          sublabel={`${formatCop(alignedRecaudado)} de ${formatCop(alignedGoal)}`}
          tone="primary"
          icon={<TargetIcon size={20} />}
        />
      </section>

      {/* Barra de Progreso Meta Anual */}
      <AnnualGoalProgress goalData={goalData} />

      {/* Grid Inferior: Últimas 5 Donaciones + Acciones Pendientes */}
      <div className="asisco-admin-home__bottom-grid">
        {/* Columna izquierda: Últimas 5 donaciones */}
        <section
          className="asisco-admin-home__card"
          aria-labelledby="home-recent-donations-title"
        >
          <div className="asisco-admin-home__card-header">
            <div>
              <h2
                id="home-recent-donations-title"
                className="asisco-admin-home__card-title"
              >
                Últimas Donaciones Registradas
              </h2>
              <p className="asisco-admin-home__card-subtitle">
                Vista rápida de las 5 transacciones más recientes
              </p>
            </div>
            <Button
              variant="link"
              size="sm"
              onClick={() => onNavigate("donaciones")}
            >
              Ver todas →
            </Button>
          </div>

          <div
            className="asisco-donors-table-wrapper"
            tabIndex={0}
            role="region"
            aria-labelledby="home-recent-donations-title"
          >
            <table className="asisco-donors-table">
              <thead>
                <tr>
                  <th>DONANTE</th>
                  <th>MODALIDAD</th>
                  <th>VALOR / APORTE</th>
                  <th>FECHA</th>
                  <th>ESTADO</th>
                </tr>
              </thead>
              <tbody>
                {effectiveLoading ? (
                  <tr>
                    <td colSpan={5} className="asisco-donors-table__empty">
                      Cargando transacciones recientes...
                    </td>
                  </tr>
                ) : displayedRecentDonations.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="asisco-donors-table__empty">
                      Aún no hay donaciones registradas.
                    </td>
                  </tr>
                ) : (
                  displayedRecentDonations.map((donation) => {
                    const donorName =
                      donation.donante?.nombre_razon_social || "Donante ASISCO";
                    const donorEmail =
                      donation.donante?.correo || donation.referencia;
                    return (
                      <tr key={donation.id}>
                        <th>
                          <div className="asisco-donors-table__donor-info">
                            <span className="asisco-donors-table__name">
                              {donorName}
                            </span>
                            <span className="asisco-donors-table__email">
                              {donorEmail}
                            </span>
                          </div>
                        </th>
                        <td>{getTypeBadge(donation.tipo)}</td>
                        <td>
                          <span className="asisco-donors-table__amount">
                            {donation.tipo === "EN_ESPECIE"
                              ? donation.descripcion_especie ||
                                "Bienes en especie"
                              : formatCop(donation.monto)}
                          </span>
                        </td>
                        <td className="asisco-donors-table__date">
                          {formatShortDate(donation.createdAt)}
                        </td>
                        <td>{getStatusBadge(donation)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Columna derecha: Acciones Rápidas y Pendientes */}
        <section
          className="asisco-admin-home__card"
          aria-labelledby="home-quick-actions-title"
        >
          <div className="asisco-admin-home__card-header">
            <div>
              <h2
                id="home-quick-actions-title"
                className="asisco-admin-home__card-title"
              >
                Tareas Pendientes y Accesos Rápidos
              </h2>
              <p className="asisco-admin-home__card-subtitle">
                Gestión operativa directa por módulo
              </p>
            </div>
          </div>

          <div className="asisco-admin-home__tasks-list">
            <div className="asisco-admin-home__task-item">
              <div className="asisco-admin-home__task-icon asisco-admin-home__task-icon--amber">
                <CertificateIcon size={20} />
              </div>
              <div className="asisco-admin-home__task-body">
                <h3 className="asisco-admin-home__task-title">
                  {metrics.pendingCertificatesCount} certificados pendientes de
                  firma
                </h3>
                <p className="asisco-admin-home__task-desc">
                  Revisa y registra la firma del revisor fiscal (Ley 1819 de
                  2016).
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate("certificados")}
              >
                Revisar
              </Button>
            </div>

            <div className="asisco-admin-home__task-item">
              <div className="asisco-admin-home__task-icon asisco-admin-home__task-icon--primary">
                <GiftIcon size={20} />
              </div>
              <div className="asisco-admin-home__task-body">
                <h3 className="asisco-admin-home__task-title">
                  {metrics.pendingInKindCount} donaciones en especie en
                  seguimiento
                </h3>
                <p className="asisco-admin-home__task-desc">
                  Actualiza el estado de recepción, verificación o entrega a la
                  comunidad.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate("donaciones", { tab: "especie" })}
              >
                Gestionar
              </Button>
            </div>

            <div className="asisco-admin-home__task-item">
              <div className="asisco-admin-home__task-icon asisco-admin-home__task-icon--primary">
                <CameraIcon size={20} />
              </div>
              <div className="asisco-admin-home__task-body">
                <h3 className="asisco-admin-home__task-title">
                  Banco de Evidencias ({metrics.evidencesCount} registros)
                </h3>
                <p className="asisco-admin-home__task-desc">
                  Sube fotografías con descripción para correos de
                  agradecimiento a donadores.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate("evidencias")}
              >
                Subir / Ver
              </Button>
            </div>

            <div className="asisco-admin-home__task-item">
              <div className="asisco-admin-home__task-icon asisco-admin-home__task-icon--purple">
                <ChatBubbleIcon size={20} />
              </div>
              <div className="asisco-admin-home__task-body">
                <h3 className="asisco-admin-home__task-title">
                  Bitácora de Comunicaciones ({metrics.messagesCount}{" "}
                  {metrics.messagesCount === 1 ? "registro" : "registros"})
                </h3>
                <p className="asisco-admin-home__task-desc">
                  Consulta y envía comunicaciones y agradecimientos a los
                  donantes.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate("mensajes")}
              >
                Abrir
              </Button>
            </div>

            <div className="asisco-admin-home__task-item">
              <div className="asisco-admin-home__task-icon asisco-admin-home__task-icon--primary">
                <TargetIcon size={20} />
              </div>
              <div className="asisco-admin-home__task-body">
                <h3 className="asisco-admin-home__task-title">
                  Parámetros de Meta Anual y Firmantes
                </h3>
                <p className="asisco-admin-home__task-desc">
                  Ajusta el monto objetivo del año actual y los datos de
                  representación legal.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate("configuracion")}
              >
                Configurar
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default AdminHomePage;
