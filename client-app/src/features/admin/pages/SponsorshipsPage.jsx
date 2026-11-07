import React, { useId, useMemo, useState } from 'react';
import Badge from '../../../components/ui/Badge.jsx';
import Button from '../../../components/ui/Button.jsx';
import KpiCard from '../../../components/ui/KpiCard.jsx';
import SearchInput from '../../../components/ui/SearchInput.jsx';
import {
  CertificateIcon,
  ChatBubbleIcon,
  ChevronDownIcon,
  DollarIcon,
  HeartIcon,
  PlusIcon,
  UsersIcon,
} from '../../../components/ui/Icons.jsx';
import { NativeModalDialog } from '../../donations/components/DonorActionModals.jsx';
import './SponsorshipsPage.css';
import '../../donations/components/DonorsTable.css';

const formatCop = (val) => `$ ${Number(val || 0).toLocaleString('es-CO')}`;

const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const getInitials = (name = '') => {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return String(name).slice(0, 2).toUpperCase() || 'PD';
};

const isAnnualSponsorship = (sub) => {
  if (!sub) return false;
  if (sub.frecuencia === 'ANUAL') return true;
  if (typeof sub.token_metodo_pago === 'string' && sub.token_metodo_pago.toUpperCase().includes('ANUAL')) {
    return true;
  }
  return false;
};

const SponsorshipHistoryModal = ({
  sponsorship,
  allDonations = [],
  onClose,
  onIssueCertificate,
}) => {
  const titleId = useId();
  if (!sponsorship) return null;

  const donor = sponsorship.donante || {};
  const donorName = donor.nombre_razon_social || 'Padrino ASISCO';
  const isAnnual = isAnnualSponsorship(sponsorship);

  // Combinar donaciones directas de la suscripción y donaciones históricas del mismo donante
  const historyList = useMemo(() => {
    const bySub = sponsorship.donations || [];
    const byDonor = allDonations.filter(
      (d) =>
        d.suscripcion_id === sponsorship.id ||
        d.donante_id === sponsorship.donante_id
    );
    const map = new Map();
    [...bySub, ...byDonor].forEach((d) => {
      if (d?.id) map.set(d.id, d);
    });
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [sponsorship, allDonations]);

  const totalApproved = historyList
    .filter((d) => d.estado_transaccion === 'APROBADA')
    .reduce((acc, d) => acc + Number(d.monto || 0), 0);

  return (
    <NativeModalDialog titleId={titleId} wide onClose={onClose}>
      <header className="asisco-modal__header">
        <div>
          <h3 id={titleId} className="asisco-modal__title">
            Registro Histórico del Padrino · {donorName}
          </h3>
          <p className="asisco-modal__subtitle">
            {donor.tipo_documento || 'CC'} {donor.numero_documento || ''} · Cuota{' '}
            {isAnnual ? 'anual' : 'mensual'}: {formatCop(sponsorship.cuota_mensual)} (Día{' '}
            {sponsorship.dia_cobro})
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
              {sponsorship.estado} ({isAnnual ? 'Anual' : 'Mensual'})
            </strong>
          </div>
          <div className="asisco-sponsorship-history__stat">
            <span>Total Histórico Aprobado</span>
            <strong>{formatCop(totalApproved)}</strong>
          </div>
          <div className="asisco-sponsorship-history__stat">
            <span>Aportes Registrados</span>
            <strong>{historyList.length}</strong>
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
                <th>ACCIÓN</th>
              </tr>
            </thead>
            <tbody>
              {historyList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="asisco-donors-table__empty">
                    No se encontraron cobros históricos para este padrino.
                  </td>
                </tr>
              ) : (
                historyList.map((tx) => (
                  <tr key={tx.id}>
                    <th className="asisco-donors-table__ref">{tx.referencia}</th>
                    <td>
                      <Badge
                        variant={
                          tx.tipo === 'RECURRENTE_PADRINO' ? 'padrino' : 'unica'
                        }
                      >
                        {tx.tipo === 'RECURRENTE_PADRINO'
                          ? (tx.referencia || '').toUpperCase().startsWith('ASISCO-PADA')
                            ? 'Padrino Anual'
                            : 'Padrino Mensual'
                          : tx.tipo}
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
                          tx.estado_transaccion === 'APROBADA'
                            ? 'activo'
                            : tx.estado_transaccion === 'PENDIENTE'
                            ? 'pendiente'
                            : 'neutral'
                        }
                        showDot
                      >
                        {tx.estado_transaccion}
                      </Badge>
                    </td>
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
                            documento: donor.numero_documento || '',
                            tipoDocumento: donor.tipo_documento || 'CC',
                            monto: Number(tx.monto || sponsorship.cuota_mensual || 100000),
                            fecha: formatDate(tx.createdAt),
                            esEspecie: false,
                          });
                        }}
                      >
                        Certificar
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <footer className="asisco-modal__footer">
        {historyList.length > 0 && (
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
                documento: donor.numero_documento || '',
                tipoDocumento: donor.tipo_documento || 'CC',
                monto: totalApproved || Number(sponsorship.cuota_mensual || 100000),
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

const SponsorshipsPage = ({
  sponsorships = [],
  donations = [],
  loading = false,
  onOpenRegisterDonation,
  onOpenContactModal,
  onUpdateSponsorshipStatus,
  onIssueCertificateFromDonor,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [selectedSponsorshipForHistory, setSelectedSponsorshipForHistory] =
    useState(null);

  const stats = useMemo(() => {
    const active = sponsorships.filter((s) => s.estado === 'ACTIVA');
    const paused = sponsorships.filter((s) => s.estado === 'PAUSADA');
    const cancelled = sponsorships.filter((s) => s.estado === 'CANCELADA');
    const monthlyTotal = active.reduce(
      (acc, s) => acc + Number(s.cuota_mensual || 0),
      0
    );
    const recurringDonationsCount = donations.filter(
      (d) => d.tipo === 'RECURRENTE_PADRINO'
    ).length;

    return {
      total: sponsorships.length,
      activeCount: active.length,
      pausedCount: paused.length,
      cancelledCount: cancelled.length,
      monthlyTotal,
      recurringDonationsCount,
    };
  }, [sponsorships, donations]);

  const filteredSponsorships = useMemo(() => {
    return sponsorships.filter((sub) => {
      const matchesStatus = statusFilter === 'todos' || sub.estado === statusFilter;
      const q = search.trim().toLowerCase();
      if (!q) return matchesStatus;

      const donorName = (sub.donante?.nombre_razon_social || '').toLowerCase();
      const donorEmail = (sub.donante?.correo || '').toLowerCase();
      const donorDoc = (sub.donante?.numero_documento || '').toLowerCase();

      return (
        matchesStatus &&
        (donorName.includes(q) || donorEmail.includes(q) || donorDoc.includes(q))
      );
    });
  }, [sponsorships, search, statusFilter]);

  return (
    <div className="asisco-sponsorships-page">
      <header className="asisco-sponsorships-page__header">
        <div>
          <h1 className="asisco-sponsorships-page__title">
            Plan Padrino · Suscripciones y Registro Histórico
          </h1>
          <p className="asisco-sponsorships-page__subtitle">
            Seguimiento de benefactores recurrentes (mensuales y anuales), estado de suscripción e
            historial auditable de cobros en la BD
          </p>
        </div>

        <Button
          variant="primary"
          icon={<PlusIcon size={17} />}
          onClick={onOpenRegisterDonation}
        >
          Vincular nuevo padrino
        </Button>
      </header>

      <section className="asisco-sponsorships-page__kpis" aria-label="Métricas de Plan Padrino">
        <KpiCard
          value={String(stats.activeCount)}
          label="Padrinos Activos"
          sublabel={`De ${stats.total} suscripciones registradas`}
          tone="primary"
          icon={<HeartIcon size={20} />}
        />
        <KpiCard
          value={formatCop(stats.monthlyTotal)}
          label="Recaudo Recurrente Estimado"
          sublabel="Cuotas activas (mensuales y anuales)"
          tone="amber"
          icon={<DollarIcon size={20} />}
        />
        <KpiCard
          value={String(stats.pausedCount + stats.cancelledCount)}
          label="Pausados / Cancelados"
          sublabel={`${stats.pausedCount} pausados · ${stats.cancelledCount} cancelados`}
          tone="default"
          icon={<UsersIcon size={20} />}
        />
        <KpiCard
          value={String(stats.recurringDonationsCount)}
          label="Aportes Históricos Padrinos"
          sublabel="Transacciones recurrentes en BD"
          tone="purple"
        />
      </section>

      <section className="asisco-donors-card" aria-labelledby="sponsorships-table-heading">
        <div className="asisco-donors-card__header">
          <div className="asisco-donors-card__title-block">
            <h2 id="sponsorships-table-heading" className="asisco-donors-card__title">
              Padrinos Vinculados ({filteredSponsorships.length})
            </h2>
            <p className="asisco-donors-card__subtitle">
              Administra el estado de cada suscripción y consulta el historial de donaciones del
              padrino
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
              <span className="asisco-donors-card__select-icon" aria-hidden="true">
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
                <th>APORTES EN BD</th>
                <th>ESTADO SUSCRIPCIÓN</th>
                <th>ACCIÓN</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="asisco-donors-table__empty">
                    Cargando suscripciones de Plan Padrino desde la base de datos...
                  </td>
                </tr>
              ) : filteredSponsorships.length === 0 ? (
                <tr>
                  <td colSpan={7} className="asisco-donors-table__empty">
                    No se encontraron suscripciones de padrinos con los criterios actuales.
                  </td>
                </tr>
              ) : (
                filteredSponsorships.map((sub) => {
                  const donor = sub.donante || {};
                  const donorName = donor.nombre_razon_social || 'Padrino ASISCO';
                  const isAnnual = isAnnualSponsorship(sub);
                  const donorTxCount = donations.filter(
                    (d) =>
                      d.suscripcion_id === sub.id || d.donante_id === sub.donante_id
                  ).length;

                  return (
                    <tr key={sub.id}>
                      <th>
                        <div className="asisco-donors-table__donor-cell">
                          <div className="asisco-donors-table__avatar">
                            {getInitials(donorName)}
                          </div>
                          <div className="asisco-donors-table__donor-info">
                            <span className="asisco-donors-table__name">{donorName}</span>
                            <span className="asisco-donors-table__email">
                              {donor.tipo_documento || 'CC'} {donor.numero_documento || ''} ·{' '}
                              {donor.correo || ''}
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
                            {isAnnual ? '/año' : '/mes'}
                          </span>
                        </div>
                      </td>
                      <td>Día {sub.dia_cobro}</td>
                      <td className="asisco-donors-table__date">
                        {formatDate(sub.fecha_inicio)}
                      </td>
                      <td>
                        <Badge variant="padrino">
                          {donorTxCount || (sub.donations?.length ?? 0)} cobro(s)
                        </Badge>
                      </td>
                      <td>
                        <div className="asisco-donors-card__select-wrap">
                          <select
                            aria-label={`Estado de suscripción de ${donorName}`}
                            className="asisco-donors-card__select"
                            value={sub.estado}
                            onChange={(e) =>
                              onUpdateSponsorshipStatus?.(sub.id, e.target.value)
                            }
                          >
                            <option value="ACTIVA">Activa</option>
                            <option value="PAUSADA">Pausada</option>
                            <option value="CANCELADA">Cancelada</option>
                          </select>
                          <span className="asisco-donors-card__select-icon" aria-hidden="true">
                            <ChevronDownIcon size={14} />
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="asisco-donors-table__actions">
                          <Button
                            variant="subtle"
                            size="sm"
                            onClick={() => setSelectedSponsorshipForHistory(sub)}
                          >
                            Historial BD
                          </Button>
                          <Button
                            variant="link"
                            size="sm"
                            icon={<ChatBubbleIcon size={14} />}
                            onClick={() =>
                              onOpenContactModal({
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
      </section>

      {selectedSponsorshipForHistory && (
        <SponsorshipHistoryModal
          sponsorship={selectedSponsorshipForHistory}
          allDonations={donations}
          onClose={() => setSelectedSponsorshipForHistory(null)}
          onIssueCertificate={onIssueCertificateFromDonor}
        />
      )}
    </div>
  );
};

export default SponsorshipsPage;
