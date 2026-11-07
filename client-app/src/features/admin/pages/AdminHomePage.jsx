import React, { useMemo } from 'react';
import Badge from '../../../components/ui/Badge.jsx';
import Button from '../../../components/ui/Button.jsx';
import KpiCard from '../../../components/ui/KpiCard.jsx';
import {
  CertificateIcon,
  DollarIcon,
  GiftIcon,
  HeartIcon,
  LockIcon,
  PlusIcon,
  TargetIcon,
  UsersIcon,
  ChatBubbleIcon,
  CameraIcon,
} from '../../../components/ui/Icons.jsx';
import AnnualGoalProgress from '../../donations/components/AnnualGoalProgress.jsx';
import './AdminHomePage.css';

const formatCop = (value) => `$ ${Number(value || 0).toLocaleString('es-CO')}`;

const formatShortDate = (dateStr) => {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return String(dateStr);
  return date.toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const AdminHomePage = ({
  donations = [],
  donors = [],
  sponsorships = [],
  certificates = [],
  messages = [],
  evidences = [],
  annualGoalTarget = 60000000,
  loading = false,
  onNavigate,
  onOpenRegisterDonation,
}) => {
  const currentYear = new Date().getFullYear();

  const metrics = useMemo(() => {
    const approvedDonations = donations.filter(
      (d) =>
        d.estado_transaccion === 'APROBADA' || d.estado_transaccion === 'ENTREGADA'
    );

    const totalRecaudado = approvedDonations.reduce(
      (acc, d) => acc + Number(d.monto || 0),
      0
    );

    const activeSponsorships = sponsorships.filter((s) => s.estado === 'ACTIVA');
    const monthlyRecurringTotal = activeSponsorships.reduce(
      (acc, s) => acc + Number(s.cuota_mensual || 0),
      0
    );

    const empresasCount = donors.filter((d) => d.tipo_persona === 'JURIDICA').length;
    const naturalesCount = donors.length - empresasCount;

    const safeTarget = Number(annualGoalTarget) > 0 ? Number(annualGoalTarget) : 60000000;
    const rawPercentage = Math.round((totalRecaudado / safeTarget) * 100);
    const clampedPercentage = Math.min(100, Math.max(0, rawPercentage));

    const pendingCertificatesCount = certificates.filter(
      (c) => !c.firmado_por_contador
    ).length;

    const pendingInKindCount = donations.filter(
      (d) =>
        d.tipo === 'EN_ESPECIE' &&
        d.estado_entrega !== 'ENTREGADO_COMUNIDAD' &&
        d.estado_entrega !== 'CANCELADO'
    ).length;

    const pendingMessagesCount = messages.filter(
      (m) => m.estado_envio === 'PENDIENTE' || m.estado_envio === 'FALLIDO'
    ).length;

    return {
      totalRecaudado,
      approvedCount: approvedDonations.length,
      donorsCount: donors.length,
      empresasCount,
      naturalesCount,
      activeSponsorshipsCount: activeSponsorships.length,
      monthlyRecurringTotal,
      safeTarget,
      rawPercentage,
      clampedPercentage,
      pendingCertificatesCount,
      pendingInKindCount,
      pendingMessagesCount,
    };
  }, [donations, donors, sponsorships, certificates, messages, annualGoalTarget]);

  const recentDonations = useMemo(() => {
    return donations.slice(0, 5);
  }, [donations]);

  const goalData = {
    title: `Progreso Meta Anual ${currentYear}`,
    currentFormatted: formatCop(metrics.totalRecaudado),
    targetFormatted: formatCop(metrics.safeTarget),
    percentage: metrics.clampedPercentage,
    startLabel: `Enero ${currentYear}`,
    endLabel: `Meta: ${formatCop(metrics.safeTarget)} · Diciembre ${currentYear}`,
  };

  const getStatusBadge = (donation) => {
    const status = donation.estado_transaccion;
    if (status === 'APROBADA' || status === 'ENTREGADA') {
      return (
        <Badge variant="activo" showDot>
          {status === 'ENTREGADA' ? 'Entregada' : 'Aprobada'}
        </Badge>
      );
    }
    if (status === 'RECHAZADA' || status === 'ANULADA') {
      return <Badge variant="neutral">{status === 'ANULADA' ? 'Anulada' : 'Rechazada'}</Badge>;
    }
    return (
      <Badge variant="pendiente" showDot>
        Pendiente
      </Badge>
    );
  };

  const getTypeBadge = (tipo) => {
    if (tipo === 'RECURRENTE_PADRINO') {
      return <Badge variant="padrino">Plan Padrino</Badge>;
    }
    if (tipo === 'EN_ESPECIE') {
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
            Asociación de Interés Social Comunitario ASISCO · Métricas consolidadas en tiempo real
          </p>
        </div>

        <div className="asisco-admin-home__cta-group">
          <Button
            variant="outline"
            icon={<CertificateIcon size={17} />}
            onClick={() => onNavigate('certificados')}
          >
            Certificados ({metrics.pendingCertificatesCount} por firmar)
          </Button>
          <Button
            variant="primary"
            icon={<PlusIcon size={17} />}
            onClick={onOpenRegisterDonation}
          >
            Registrar donación
          </Button>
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
          sublabel={`${metrics.approvedCount} aportes aprobados en BD`}
          tone="primary"
          icon={<DollarIcon size={20} />}
        />
        <KpiCard
          value={String(metrics.donorsCount)}
          label="Donantes Registrados"
          sublabel={`${metrics.naturalesCount} personas · ${metrics.empresasCount} empresas`}
          tone="amber"
          icon={<UsersIcon size={20} />}
        />
        <KpiCard
          value={String(metrics.activeSponsorshipsCount)}
          label="Padrinos Activos"
          sublabel={`${formatCop(metrics.monthlyRecurringTotal)} / mes recurrentes`}
          tone="purple"
          icon={<HeartIcon size={20} />}
        />
        <KpiCard
          value={`${metrics.rawPercentage}%`}
          label="Meta Anual Actual"
          sublabel={`${formatCop(metrics.totalRecaudado)} de ${formatCop(metrics.safeTarget)}`}
          tone="primary"
          icon={<TargetIcon size={20} />}
        />
      </section>

      {/* Barra de Progreso Meta Anual */}
      <AnnualGoalProgress goalData={goalData} />

      {/* Grid Inferior: Últimas 5 Donaciones + Acciones Pendientes */}
      <div className="asisco-admin-home__bottom-grid">
        {/* Columna izquierda: Últimas 5 donaciones */}
        <section className="asisco-admin-home__card" aria-labelledby="home-recent-donations-title">
          <div className="asisco-admin-home__card-header">
            <div>
              <h2 id="home-recent-donations-title" className="asisco-admin-home__card-title">
                Últimas Donaciones Registradas
              </h2>
              <p className="asisco-admin-home__card-subtitle">
                Vista rápida de las 5 transacciones más recientes en la base de datos
              </p>
            </div>
            <Button
              variant="link"
              size="sm"
              onClick={() => onNavigate('donaciones')}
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
                {loading ? (
                  <tr>
                    <td colSpan={5} className="asisco-donors-table__empty">
                      Cargando transacciones recientes...
                    </td>
                  </tr>
                ) : recentDonations.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="asisco-donors-table__empty">
                      Aún no hay donaciones registradas en la base de datos.
                    </td>
                  </tr>
                ) : (
                  recentDonations.map((donation) => {
                    const donorName =
                      donation.donante?.nombre_razon_social || 'Donante ASISCO';
                    const donorEmail = donation.donante?.correo || donation.referencia;
                    return (
                      <tr key={donation.id}>
                        <th>
                          <div className="asisco-donors-table__donor-info">
                            <span className="asisco-donors-table__name">{donorName}</span>
                            <span className="asisco-donors-table__email">{donorEmail}</span>
                          </div>
                        </th>
                        <td>{getTypeBadge(donation.tipo)}</td>
                        <td>
                          <span className="asisco-donors-table__amount">
                            {donation.tipo === 'EN_ESPECIE'
                              ? donation.descripcion_especie || 'Bienes en especie'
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
        <section className="asisco-admin-home__card" aria-labelledby="home-quick-actions-title">
          <div className="asisco-admin-home__card-header">
            <div>
              <h2 id="home-quick-actions-title" className="asisco-admin-home__card-title">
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
                  {metrics.pendingCertificatesCount} certificados pendientes de firma
                </h3>
                <p className="asisco-admin-home__task-desc">
                  Revisa y registra la firma del revisor fiscal (Ley 1819 de 2016).
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate('certificados')}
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
                  {metrics.pendingInKindCount} donaciones en especie en seguimiento
                </h3>
                <p className="asisco-admin-home__task-desc">
                  Actualiza el estado de recepción, verificación o entrega a la comunidad.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate('donaciones', { tab: 'especie' })}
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
                  Banco de Evidencias ({evidences.length} registros)
                </h3>
                <p className="asisco-admin-home__task-desc">
                  Sube fotografías con descripción para correos de agradecimiento a donadores.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate('evidencias')}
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
                  Bitácora de Mensajes y Colas ({messages.length} registros)
                </h3>
                <p className="asisco-admin-home__task-desc">
                  Consulta comunicaciones a benefactores y el monitor Bull Board.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate('mensajes')}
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
                  Ajusta el monto objetivo del año actual y los datos de representación legal.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate('configuracion')}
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
