import React, { useId, useMemo, useState } from 'react';
import Badge from '../../../components/ui/Badge.jsx';
import Button from '../../../components/ui/Button.jsx';
import KpiCard from '../../../components/ui/KpiCard.jsx';
import SearchInput from '../../../components/ui/SearchInput.jsx';
import {
  ChatBubbleIcon,
  ChevronDownIcon,
  DollarIcon,
  HeartIcon,
  PlusIcon,
  UsersIcon,
} from '../../../components/ui/Icons.jsx';
import { NativeModalDialog } from '../../donations/components/DonorActionModals.jsx';
import './DonorsDirectoryPage.css';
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
  return String(name).slice(0, 2).toUpperCase() || 'DN';
};

const DonorHistoryModal = ({ donor, onClose, onIssueCertificate }) => {
  const titleId = useId();
  if (!donor) return null;

  const donations = donor.donations || [];
  const certificates = donor.certificates || [];

  return (
    <NativeModalDialog titleId={titleId} wide onClose={onClose}>
      <header className="asisco-modal__header">
        <div>
          <h3 id={titleId} className="asisco-modal__title">
            Historial de Aportes · {donor.nombre_razon_social}
          </h3>
          <p className="asisco-modal__subtitle">
            {donor.tipo_documento} {donor.numero_documento} ·{' '}
            {donor.tipo_persona === 'JURIDICA' ? 'Empresa' : 'Persona Natural'} ·{' '}
            {donor.correo}
          </p>
        </div>
        <button
          type="button"
          className="asisco-modal__close"
          onClick={onClose}
          aria-label="Cerrar historial del donante"
        >
          ✕
        </button>
      </header>

      <div className="asisco-donor-history">
        <div className="asisco-donor-history__summary">
          <div className="asisco-donor-history__stat">
            <span className="asisco-donor-history__stat-label">Total Aprobado</span>
            <strong className="asisco-donor-history__stat-value">
              {formatCop(donor.total_donado)}
            </strong>
          </div>
          <div className="asisco-donor-history__stat">
            <span className="asisco-donor-history__stat-label">Transacciones</span>
            <strong className="asisco-donor-history__stat-value">
              {donor.cantidad_donaciones || donations.length}
            </strong>
          </div>
          <div className="asisco-donor-history__stat">
            <span className="asisco-donor-history__stat-label">Certificados</span>
            <strong className="asisco-donor-history__stat-value">
              {certificates.length}
            </strong>
          </div>
          <div className="asisco-donor-history__stat">
            <span className="asisco-donor-history__stat-label">Ciudad / Contacto</span>
            <strong className="asisco-donor-history__stat-value">
              {donor.ciudad || 'Manizales'} · {donor.celular || 'Sin celular'}
            </strong>
          </div>
        </div>

        <h4 className="asisco-donor-history__section-title">
          Registro Histórico de Donaciones ({donations.length})
        </h4>

        <div
          className="asisco-donors-table-wrapper"
          tabIndex={0}
          role="region"
          aria-label={`Transacciones de ${donor.nombre_razon_social}`}
        >
          <table className="asisco-donors-table">
            <thead>
              <tr>
                <th>REFERENCIA</th>
                <th>TIPO</th>
                <th>VALOR / DETALLE</th>
                <th>FECHA</th>
                <th>ESTADO</th>
                <th>ACCIÓN</th>
              </tr>
            </thead>
            <tbody>
              {donations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="asisco-donors-table__empty">
                    Este donante aún no registra transacciones en la base de datos.
                  </td>
                </tr>
              ) : (
                donations.map((d) => (
                  <tr key={d.id}>
                    <th className="asisco-donors-table__ref">{d.referencia}</th>
                    <td>
                      <Badge
                        variant={
                          d.tipo === 'RECURRENTE_PADRINO'
                            ? 'padrino'
                            : d.tipo === 'EN_ESPECIE'
                            ? 'por-emitir'
                            : 'unica'
                        }
                      >
                        {d.tipo === 'RECURRENTE_PADRINO'
                          ? 'Padrino'
                          : d.tipo === 'EN_ESPECIE'
                          ? 'En Especie'
                          : 'Monetaria'}
                      </Badge>
                    </td>
                    <td>
                      <span className="asisco-donors-table__amount">
                        {d.tipo === 'EN_ESPECIE'
                          ? d.descripcion_especie || 'Bienes donados'
                          : formatCop(d.monto)}
                      </span>
                    </td>
                    <td className="asisco-donors-table__date">{formatDate(d.createdAt)}</td>
                    <td>
                      <Badge
                        variant={
                          d.estado_transaccion === 'APROBADA' ||
                          d.estado_transaccion === 'ENTREGADA'
                            ? 'activo'
                            : d.estado_transaccion === 'PENDIENTE'
                            ? 'pendiente'
                            : 'neutral'
                        }
                        showDot
                      >
                        {d.estado_transaccion}
                      </Badge>
                    </td>
                    <td>
                      <Button
                        variant="link"
                        size="sm"
                        onClick={() => {
                          onClose();
                          onIssueCertificate?.({
                            donacion_id: d.id,
                            donante_id: donor.id,
                            nombre: donor.nombre_razon_social,
                            documento: donor.numero_documento,
                            tipoDocumento: donor.tipo_documento,
                            monto: Number(d.monto || 100000),
                            fecha: formatDate(d.createdAt),
                            esEspecie: d.tipo === 'EN_ESPECIE',
                            descripcionBienes: d.descripcion_especie || '',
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
        <Button variant="primary" onClick={onClose}>
          Cerrar historial
        </Button>
      </footer>
    </NativeModalDialog>
  );
};

const EditDonorModal = ({ donor, onClose, onSave }) => {
  const titleId = useId();
  const [nombre, setNombre] = useState(donor?.nombre_razon_social || '');
  const [correo, setCorreo] = useState(donor?.correo || '');
  const [celular, setCelular] = useState(donor?.celular || '');
  const [ciudad, setCiudad] = useState(donor?.ciudad || 'Manizales');
  const [saving, setSaving] = useState(false);

  if (!donor) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(donor.id, {
        nombre_razon_social: nombre.trim(),
        correo: correo.trim().toLowerCase(),
        celular: celular.trim() || null,
        ciudad: ciudad.trim() || null,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <NativeModalDialog titleId={titleId} onClose={onClose}>
      <header className="asisco-modal__header">
        <div>
          <h3 id={titleId} className="asisco-modal__title">
            Editar perfil del donante
          </h3>
          <p className="asisco-modal__subtitle">
            {donor.tipo_documento} {donor.numero_documento}
          </p>
        </div>
        <button
          type="button"
          className="asisco-modal__close"
          onClick={onClose}
          aria-label="Cerrar edición de donante"
        >
          ✕
        </button>
      </header>

      <form className="asisco-modal__form" onSubmit={handleSubmit}>
        <div className="asisco-modal__field">
          <label className="asisco-modal__label" htmlFor="edit-donor-name">
            Nombre completo o razón social
          </label>
          <input
            id="edit-donor-name"
            type="text"
            className="asisco-modal__input"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            required
          />
        </div>

        <div className="asisco-modal__field">
          <label className="asisco-modal__label" htmlFor="edit-donor-email">
            Correo electrónico
          </label>
          <input
            id="edit-donor-email"
            type="email"
            className="asisco-modal__input"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            required
          />
        </div>

        <div className="asisco-modal__row">
          <div className="asisco-modal__field">
            <label className="asisco-modal__label" htmlFor="edit-donor-phone">
              Celular
            </label>
            <input
              id="edit-donor-phone"
              type="text"
              className="asisco-modal__input"
              value={celular}
              onChange={(e) => setCelular(e.target.value)}
            />
          </div>

          <div className="asisco-modal__field">
            <label className="asisco-modal__label" htmlFor="edit-donor-city">
              Ciudad
            </label>
            <input
              id="edit-donor-city"
              type="text"
              className="asisco-modal__input"
              value={ciudad}
              onChange={(e) => setCiudad(e.target.value)}
            />
          </div>
        </div>

        <footer className="asisco-modal__footer">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Guardando...' : 'Guardar cambios'}
          </Button>
        </footer>
      </form>
    </NativeModalDialog>
  );
};

const DonorsDirectoryPage = ({
  donors = [],
  loading = false,
  onOpenRegisterDonation,
  onOpenContactModal,
  onUpdateDonor,
  onIssueCertificateFromDonor,
}) => {
  const [search, setSearch] = useState('');
  const [personaFilter, setPersonaFilter] = useState('todos');
  const [selectedDonorHistory, setSelectedDonorHistory] = useState(null);
  const [editingDonor, setEditingDonor] = useState(null);

  const stats = useMemo(() => {
    const total = donors.length;
    const empresas = donors.filter((d) => d.tipo_persona === 'JURIDICA').length;
    const naturales = total - empresas;
    const totalAccumulated = donors.reduce(
      (acc, d) => acc + Number(d.total_donado || 0),
      0
    );
    const padrinosCount = donors.filter((d) => d.es_padrino_activo).length;

    return { total, empresas, naturales, totalAccumulated, padrinosCount };
  }, [donors]);

  const filteredDonors = useMemo(() => {
    return donors.filter((donor) => {
      const matchesPersona =
        personaFilter === 'todos' || donor.tipo_persona === personaFilter;
      const q = search.trim().toLowerCase();
      if (!q) return matchesPersona;

      return (
        matchesPersona &&
        ((donor.nombre_razon_social || '').toLowerCase().includes(q) ||
          (donor.correo || '').toLowerCase().includes(q) ||
          (donor.numero_documento || '').toLowerCase().includes(q) ||
          (donor.ciudad || '').toLowerCase().includes(q))
      );
    });
  }, [donors, search, personaFilter]);

  return (
    <div className="asisco-donors-dir-page">
      <header className="asisco-donors-dir-page__header">
        <div>
          <h1 className="asisco-donors-dir-page__title">Directorio de Donantes</h1>
          <p className="asisco-donors-dir-page__subtitle">
            Base de datos consolidada de personas naturales y empresas benefactoras con su
            historial auditable
          </p>
        </div>

        <Button
          variant="primary"
          icon={<PlusIcon size={17} />}
          onClick={onOpenRegisterDonation}
        >
          Registrar donante / aporte
        </Button>
      </header>

      <section className="asisco-donors-dir-page__kpis" aria-label="Resumen de donantes">
        <KpiCard
          value={String(stats.total)}
          label="Total Donantes en BD"
          sublabel="Perfiles únicos registrados"
          tone="primary"
          icon={<UsersIcon size={20} />}
        />
        <KpiCard
          value={String(stats.naturales)}
          label="Personas Naturales"
          sublabel="Ciudadanos y familias aliadas"
          tone="default"
        />
        <KpiCard
          value={String(stats.empresas)}
          label="Empresas (NIT)"
          sublabel="Aliados corporativos ESAL"
          tone="amber"
        />
        <KpiCard
          value={formatCop(stats.totalAccumulated)}
          label="Total Histórico Aprobado"
          sublabel={`${stats.padrinosCount} con Plan Padrino activo`}
          tone="purple"
          icon={<DollarIcon size={20} />}
        />
      </section>

      <section className="asisco-donors-card" aria-labelledby="donors-directory-table-title">
        <div className="asisco-donors-card__header">
          <div className="asisco-donors-card__title-block">
            <h2 id="donors-directory-table-title" className="asisco-donors-card__title">
              Perfiles de Benefactores ({filteredDonors.length})
            </h2>
            <p className="asisco-donors-card__subtitle">
              Consulta datos de contacto, total acumulado y el historial detallado de cada donante
            </p>
          </div>

          <div className="asisco-donors-card__controls">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Buscar por nombre, NIT/CC, correo o ciudad..."
            />

            <div className="asisco-donors-card__select-wrap">
              <select
                aria-label="Filtrar por tipo de persona"
                className="asisco-donors-card__select"
                value={personaFilter}
                onChange={(e) => setPersonaFilter(e.target.value)}
              >
                <option value="todos">Todos (Natural y Empresa)</option>
                <option value="NATURAL">Persona Natural</option>
                <option value="JURIDICA">Persona Jurídica (Empresa)</option>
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
          aria-labelledby="donors-directory-table-title"
        >
          <table className="asisco-donors-table">
            <thead>
              <tr>
                <th>DONANTE / RAZÓN SOCIAL</th>
                <th>IDENTIFICACIÓN</th>
                <th>CONTACTO Y CIUDAD</th>
                <th>TOTAL APORTADO</th>
                <th>HISTORIAL BD</th>
                <th>ÚLTIMO APORTE</th>
                <th>ACCIÓN</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="asisco-donors-table__empty">
                    Cargando directorio de donantes desde PostgreSQL...
                  </td>
                </tr>
              ) : filteredDonors.length === 0 ? (
                <tr>
                  <td colSpan={7} className="asisco-donors-table__empty">
                    No se encontraron donantes para los filtros aplicados.
                  </td>
                </tr>
              ) : (
                filteredDonors.map((donor) => (
                  <tr key={donor.id}>
                    <th>
                      <div className="asisco-donors-table__donor-cell">
                        <div className="asisco-donors-table__avatar">
                          {getInitials(donor.nombre_razon_social)}
                        </div>
                        <div className="asisco-donors-table__donor-info">
                          <span className="asisco-donors-table__name">
                            {donor.nombre_razon_social}
                          </span>
                          <span className="asisco-donors-table__email">
                            {donor.tipo_persona === 'JURIDICA' ? 'Empresa' : 'Persona Natural'}
                            {donor.es_padrino_activo ? ' · Padrino Activo' : ''}
                          </span>
                        </div>
                      </div>
                    </th>
                    <td>
                      <span className="asisco-donors-table__ref">
                        {donor.tipo_documento} {donor.numero_documento}
                      </span>
                    </td>
                    <td>
                      <div className="asisco-donors-table__donor-info">
                        <span className="asisco-donors-table__name">{donor.correo}</span>
                        <span className="asisco-donors-table__email">
                          {donor.celular || 'Sin celular'} · {donor.ciudad || 'Manizales'}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="asisco-donors-table__amount">
                        {formatCop(donor.total_donado)}
                      </span>
                    </td>
                    <td>
                      <Badge variant={donor.donaciones_aprobadas > 0 ? 'activo' : 'neutral'}>
                        {donor.cantidad_donaciones || 0} registro(s)
                      </Badge>
                    </td>
                    <td className="asisco-donors-table__date">
                      {formatDate(donor.ultima_donacion_fecha || donor.createdAt)}
                    </td>
                    <td>
                      <div className="asisco-donors-table__actions">
                        <Button
                          variant="subtle"
                          size="sm"
                          onClick={() => setSelectedDonorHistory(donor)}
                        >
                          Ver historial
                        </Button>
                        <Button
                          variant="subtle"
                          size="sm"
                          onClick={() => setEditingDonor(donor)}
                        >
                          Editar
                        </Button>
                        <Button
                          variant="link"
                          size="sm"
                          icon={<ChatBubbleIcon size={14} />}
                          onClick={() =>
                            onOpenContactModal({
                              id: donor.id,
                              donante_id: donor.id,
                              nombre_razon_social: donor.nombre_razon_social,
                              correo: donor.correo,
                            })
                          }
                        >
                          Mensaje
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedDonorHistory && (
        <DonorHistoryModal
          donor={selectedDonorHistory}
          onClose={() => setSelectedDonorHistory(null)}
          onIssueCertificate={onIssueCertificateFromDonor}
        />
      )}

      {editingDonor && (
        <EditDonorModal
          donor={editingDonor}
          onClose={() => setEditingDonor(null)}
          onSave={onUpdateDonor}
        />
      )}
    </div>
  );
};

export default DonorsDirectoryPage;
