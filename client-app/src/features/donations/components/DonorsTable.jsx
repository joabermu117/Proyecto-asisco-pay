import React, { useMemo, useState } from 'react';
import Badge from '../../../components/ui/Badge.jsx';
import Button from '../../../components/ui/Button.jsx';
import SearchInput from '../../../components/ui/SearchInput.jsx';
import { ChatBubbleIcon, ChevronDownIcon } from '../../../components/ui/Icons.jsx';
import './DonorsTable.css';

const DonorsTable = ({
  donors = [],
  initialTypeFilter = 'todos',
  onMessageDonor,
  onIssueCertificateForDonor,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState(initialTypeFilter);
  const [statusFilter, setStatusFilter] = useState('todos');

  const filteredDonors = useMemo(() => {
    return donors.filter((donor) => {
      const matchesType = typeFilter === 'todos' || donor.tipo === typeFilter;
      const matchesStatus = statusFilter === 'todos' || donor.estado === statusFilter;
      const q = search.trim().toLowerCase();
      if (!q) return matchesType && matchesStatus;

      const matchesSearch =
        donor.nombre.toLowerCase().includes(q) ||
        donor.correo.toLowerCase().includes(q) ||
        (donor.documento && donor.documento.toLowerCase().includes(q));

      return matchesType && matchesStatus && matchesSearch;
    });
  }, [donors, search, typeFilter, statusFilter]);

  const totalAmount = useMemo(() => {
    return filteredDonors.reduce((acc, item) => acc + (item.monto || 0), 0);
  }, [filteredDonors]);

  return (
    <section className="asisco-donors-card" aria-label="Donantes Registrados">
      {/* Cabecera de la tabla con buscador y selectores */}
      <div className="asisco-donors-card__header">
        <div className="asisco-donors-card__title-block">
          <h2 className="asisco-donors-card__title">Donantes Registrados</h2>
          <p className="asisco-donors-card__subtitle">
            {filteredDonors.length} donantes · Total: $ {totalAmount.toLocaleString('es-CO')}
          </p>
        </div>

        <div className="asisco-donors-card__controls">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Buscar donante..."
          />

          <div className="asisco-donors-card__select-wrap">
            <select
              aria-label="Filtrar por tipo de donante"
              className="asisco-donors-card__select"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="todos">Todos (Tipo)</option>
              <option value="padrino">Padrino</option>
              <option value="bono">Bono</option>
              <option value="unica">Única</option>
            </select>
            <span className="asisco-donors-card__select-icon" aria-hidden="true">
              <ChevronDownIcon size={15} />
            </span>
          </div>

          <div className="asisco-donors-card__select-wrap">
            <select
              aria-label="Filtrar por estado"
              className="asisco-donors-card__select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="todos">Todos (Estado)</option>
              <option value="activo">Activo</option>
              <option value="pendiente">Pendiente</option>
            </select>
            <span className="asisco-donors-card__select-icon" aria-hidden="true">
              <ChevronDownIcon size={15} />
            </span>
          </div>
        </div>
      </div>

      {/* Tabla */}
      <div className="asisco-donors-table-wrapper">
        <table className="asisco-donors-table">
          <thead>
            <tr>
              <th>DONANTE</th>
              <th>MONTO</th>
              <th>FECHA</th>
              <th>TIPO</th>
              <th>ESTADO</th>
              <th>ACCIÓN</th>
            </tr>
          </thead>
          <tbody>
            {filteredDonors.length === 0 ? (
              <tr>
                <td colSpan={6} className="asisco-donors-table__empty">
                  No se encontraron donantes para los criterios seleccionados.
                </td>
              </tr>
            ) : (
              filteredDonors.map((donor) => (
                <tr key={donor.id}>
                  <td>
                    <div className="asisco-donors-table__donor-cell">
                      <div className="asisco-donors-table__avatar" aria-hidden="true">
                        {donor.iniciales}
                      </div>
                      <div className="asisco-donors-table__donor-info">
                        <span className="asisco-donors-table__name">{donor.nombre}</span>
                        <span className="asisco-donors-table__email">{donor.correo}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="asisco-donors-table__amount-cell">
                      <span className="asisco-donors-table__amount">
                        {donor.montoFormateado}
                      </span>
                      {donor.frecuencia && (
                        <span className="asisco-donors-table__freq">
                          {donor.frecuencia}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="asisco-donors-table__date">{donor.fecha}</td>
                  <td>
                    <Badge variant={donor.tipo}>{donor.tipoLabel}</Badge>
                  </td>
                  <td>
                    <Badge variant={donor.estado} showDot>
                      {donor.estadoLabel}
                    </Badge>
                  </td>
                  <td>
                    <div className="asisco-donors-table__actions">
                      <Button
                        variant="subtle"
                        size="sm"
                        icon={<ChatBubbleIcon size={14} />}
                        onClick={() => onMessageDonor(donor)}
                      >
                        Mensaje
                      </Button>
                      <Button
                        variant="link"
                        size="sm"
                        onClick={() => onIssueCertificateForDonor(donor)}
                      >
                        Certificar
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
  );
};

export default DonorsTable;
