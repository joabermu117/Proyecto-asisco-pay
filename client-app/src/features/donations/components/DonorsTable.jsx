import React, { useMemo, useState } from 'react';
import Badge from '../../../components/ui/Badge.jsx';
import Button from '../../../components/ui/Button.jsx';
import SearchInput from '../../../components/ui/SearchInput.jsx';
import {
  ChatBubbleIcon,
  CheckCircleIcon,
  ChevronDownIcon,
} from '../../../components/ui/Icons.jsx';
import './DonorsTable.css';

const getInitials = (name = '') =>
  String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'DA';

const DonorsTable = ({
  donors = [],
  initialTypeFilter = 'todos',
  onMessageDonor,
  onIssueCertificate,
  onIssueCertificateForDonor,
  onApproveDonation,
  onDeleteDonation,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState(initialTypeFilter);
  const [statusFilter, setStatusFilter] = useState('todos');

  const handleCertify = onIssueCertificate || onIssueCertificateForDonor;

  const normalizedRows = useMemo(() => {
    return donors.map((donor) => {
      const nombre =
        donor.donor?.nombre_completo || donor.nombre || 'Donante Anónimo';
      const correo = donor.donor?.email || donor.correo || '';
      const documento =
        donor.donor?.num_documento || donor.documento || '';
      const isPadrino =
        donor.tipo_donacion === 'RECURRENTE_PADRINO' ||
        donor.tipo === 'padrino' ||
        donor.tipoBadge === 'padrino';
      const tipoKey = isPadrino ? 'padrino' : 'unica';
      const tipoLabel = isPadrino ? 'Padrino' : 'Donación única';

      const isApproved =
        donor.estado_pago === 'APROBADA' || donor.estado === 'activo';
      const estadoKey = isApproved ? 'activo' : 'pendiente';
      const estadoLabel =
        donor.estado_pago || donor.estadoLabel || (isApproved ? 'APROBADA' : 'PENDIENTE');

      const montoNum = Number(donor.monto || 0);
      const montoDisplay =
        donor.montoFormateado ||
        donor.montoFormatted ||
        `$ ${montoNum.toLocaleString('es-CO')}`;

      return {
        ...donor,
        nombre,
        correo,
        documento,
        iniciales: donor.iniciales || getInitials(nombre),
        tipoKey,
        tipoLabel,
        estadoKey,
        estadoLabel,
        isApproved,
        montoNum,
        montoDisplay,
      };
    });
  }, [donors]);

  const filteredDonors = useMemo(() => {
    return normalizedRows.filter((donor) => {
      const matchesType =
        typeFilter === 'todos' || donor.tipoKey === typeFilter;
      const matchesStatus =
        statusFilter === 'todos' || donor.estadoKey === statusFilter;
      const q = search.trim().toLowerCase();
      if (!q) return matchesType && matchesStatus;

      const matchesSearch =
        donor.nombre.toLowerCase().includes(q) ||
        donor.correo.toLowerCase().includes(q) ||
        donor.documento.toLowerCase().includes(q);

      return matchesType && matchesStatus && matchesSearch;
    });
  }, [normalizedRows, search, typeFilter, statusFilter]);

  const totalAmount = useMemo(() => {
    return filteredDonors.reduce((acc, item) => acc + (item.montoNum || 0), 0);
  }, [filteredDonors]);

  return (
    <section
      className="asisco-donors-card"
      aria-labelledby="asisco-donations-table-heading"
    >
      {/* Cabecera de la tabla con buscador y selectores */}
      <div className="asisco-donors-card__header">
        <div className="asisco-donors-card__title-block">
          <h2
            id="asisco-donations-table-heading"
            className="asisco-donors-card__title"
          >
            Transacciones Monetarias y Recurrentes
          </h2>
          <p className="asisco-donors-card__subtitle">
            {filteredDonors.length} transacciones · Total listado: ${' '}
            {totalAmount.toLocaleString('es-CO')}
          </p>
        </div>

        <div className="asisco-donors-card__controls">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Buscar por donante, correo o documento..."
          />

          <div className="asisco-donors-card__select-wrap">
            <select
              aria-label="Filtrar por modalidad de donación"
              className="asisco-donors-card__select"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="todos">Todas las modalidades</option>
              <option value="unica">Donación única (MONETARIA)</option>
              <option value="padrino">
                Padrino recurrente (RECURRENTE_PADRINO)
              </option>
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
              aria-label="Filtrar por estado de pago"
              className="asisco-donors-card__select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="todos">Todos los estados</option>
              <option value="activo">Aprobadas</option>
              <option value="pendiente">Pendientes</option>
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

      {/* Tabla responsiva con región desplazable accesible */}
      <div
        className="asisco-donors-table-wrapper"
        tabIndex={0}
        role="region"
        aria-labelledby="asisco-donations-table-heading"
      >
        <table className="asisco-donors-table">
          <thead>
            <tr>
              <th scope="col">DONANTE</th>
              <th scope="col">MONTO Y MÉTODO</th>
              <th scope="col">FECHA</th>
              <th scope="col">MODALIDAD</th>
              <th scope="col">ESTADO PAGO</th>
              <th scope="col">ACCIÓN</th>
            </tr>
          </thead>
          <tbody>
            {filteredDonors.length === 0 ? (
              <tr>
                <td colSpan={6} className="asisco-donors-table__empty">
                  No se encontraron transacciones monetarias para los criterios
                  seleccionados.
                </td>
              </tr>
            ) : (
              filteredDonors.map((donor) => (
                <tr key={donor.id}>
                  <th scope="row">
                    <div className="asisco-donors-table__donor-cell">
                      <div
                        className="asisco-donors-table__avatar"
                        aria-hidden="true"
                      >
                        {donor.iniciales}
                      </div>
                      <div className="asisco-donors-table__donor-info">
                        <span className="asisco-donors-table__name">
                          {donor.nombre}
                        </span>
                        <span className="asisco-donors-table__email">
                          {donor.correo || donor.documentoMasked}
                        </span>
                      </div>
                    </div>
                  </th>
                  <td>
                    <div className="asisco-donors-table__amount-cell">
                      <span className="asisco-donors-table__amount">
                        {donor.montoDisplay}
                      </span>
                      <span className="asisco-donors-table__freq">
                        {donor.medioPago || donor.frecuencia || 'Wompi'}
                      </span>
                    </div>
                  </td>
                  <td className="asisco-donors-table__date">{donor.fecha}</td>
                  <td>
                    <Badge variant={donor.tipoKey}>{donor.tipoLabel}</Badge>
                  </td>
                  <td>
                    <Badge variant={donor.estadoKey} showDot>
                      {donor.estadoLabel}
                    </Badge>
                  </td>
                  <td>
                    <div className="asisco-donors-table__actions-group">
                      {!donor.isApproved && onApproveDonation && (
                        <Button
                          variant="outline"
                          size="sm"
                          icon={<CheckCircleIcon size={14} />}
                          onClick={() => onApproveDonation(donor)}
                        >
                          Aprobar
                        </Button>
                      )}
                      {onMessageDonor && (
                        <Button
                          variant="subtle"
                          size="sm"
                          icon={<ChatBubbleIcon size={14} />}
                          onClick={() => onMessageDonor(donor)}
                        >
                          Mensaje
                        </Button>
                      )}
                      {handleCertify && (
                        <Button
                          variant="link"
                          size="sm"
                          onClick={() => handleCertify(donor)}
                        >
                          Certificar
                        </Button>
                      )}
                      {onDeleteDonation && donor.dbId && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onDeleteDonation(donor)}
                        >
                          Eliminar
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};

export default DonorsTable;
