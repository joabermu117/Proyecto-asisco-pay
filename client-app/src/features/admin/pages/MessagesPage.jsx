import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import Badge from '../../../components/ui/Badge.jsx';
import Button from '../../../components/ui/Button.jsx';
import FilterPills from '../../../components/ui/FilterPills.jsx';
import KpiCard from '../../../components/ui/KpiCard.jsx';
import Pagination from '../../../components/ui/Pagination.jsx';
import SearchInput from '../../../components/ui/SearchInput.jsx';
import {
  CheckCircleIcon,
  PlusIcon,
} from '../../../components/ui/Icons.jsx';
import { NativeModalDialog } from '../../donations/components/DonorActionModals.jsx';
import { usePaginatedResource } from '../hooks/usePaginatedResource.js';
import {
  fetchMessagesPage,
  fetchMessagesStats,
  fetchDonorsPage,
} from '../services/adminApi.js';
import './MessagesPage.css';
import '../../donations/components/DonorsTable.css';

const CHANNEL_FILTER_TABS = [
  { value: 'todos', label: 'Todos los canales' },
  { value: 'EMAIL', label: 'Correo' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'SMS', label: 'SMS' },
];

const STATUS_FILTER_TABS = [
  { value: 'todos', label: 'Todos los estados' },
  { value: 'ENVIADO', label: 'Enviados' },
  { value: 'PENDIENTE', label: 'Pendientes' },
  { value: 'FALLIDO', label: 'Fallidos' },
];

const CHANNEL_LABELS = {
  EMAIL: 'Correo',
  WHATSAPP: 'WhatsApp',
  SMS: 'SMS',
};

const STATUS_LABELS = {
  ENVIADO: 'Enviado',
  PENDIENTE: 'Pendiente',
  FALLIDO: 'Fallido',
};

/**
 * Vista de Mensajes y Comunicaciones (/admin/mensajes).
 * Bitácora de comunicaciones y agradecimientos con los donantes.
 */
const MessagesPage = ({
  messages: fallbackMessages = [],
  donors: propDonors = [],
  loading: externalLoading = false,
  onSendMessage,
  onUpdateMessageStatus,
  onDeleteMessage,
  onNotify,
}) => {
  const detailTitleId = useId();
  const composeTitleId = useId();

  const [channelFilter, setChannelFilter] = useState('todos');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [searchQuery, setSearchQuery] = useState('');

  // Filtros pasados al hook de paginación del servidor
  const filters = useMemo(() => {
    const f = {};
    if (channelFilter !== 'todos') f.tipo_canal = channelFilter;
    if (statusFilter !== 'todos') f.estado_envio = statusFilter;
    if (searchQuery.trim()) f.search = searchQuery.trim();
    return f;
  }, [channelFilter, statusFilter, searchQuery]);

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
  } = usePaginatedResource(fetchMessagesPage, {
    initialLimit: 20,
    filters,
  });

  // Métricas KPI cargadas desde endpoint dedicado /contributor-messages/stats
  const [stats, setStats] = useState({
    total: 0,
    enviados: 0,
    pendientes: 0,
    fallidos: 0,
  });

  const loadStats = useCallback(async () => {
    try {
      const res = await fetchMessagesStats();
      const s = res?.data || res || {};
      setStats({
        total: Number(s.total ?? 0),
        enviados: Number(s.enviados ?? s.por_estado_envio?.ENVIADO ?? 0),
        pendientes: Number(s.pendientes ?? s.por_estado_envio?.PENDIENTE ?? 0),
        fallidos: Number(s.fallidos ?? s.por_estado_envio?.FALLIDO ?? 0),
      });
    } catch {
      if (Array.isArray(fallbackMessages) && fallbackMessages.length > 0) {
        setStats({
          total: fallbackMessages.length,
          enviados: fallbackMessages.filter((m) => m.estado_envio === 'ENVIADO').length,
          pendientes: fallbackMessages.filter((m) => m.estado_envio === 'PENDIENTE').length,
          fallidos: fallbackMessages.filter((m) => m.estado_envio === 'FALLIDO').length,
        });
      }
    }
  }, [fallbackMessages]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  // Lista de donantes para selector del modal de redacción
  const [availableDonors, setAvailableDonors] = useState(propDonors);
  useEffect(() => {
    if (propDonors && propDonors.length > 0) {
      setAvailableDonors(propDonors);
    } else {
      fetchDonorsPage({ limit: 50 })
        .then((res) => {
          const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
          if (list.length > 0) setAvailableDonors(list);
        })
        .catch(() => {});
    }
  }, [propDonors]);

  // Modal de detalle de mensaje
  const [selectedMessage, setSelectedMessage] = useState(null);

  // Modal de redactar nuevo mensaje
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [composeDonorId, setComposeDonorId] = useState('');
  const [composeCanal, setComposeCanal] = useState('EMAIL');
  const [composeAsunto, setComposeAsunto] = useState(
    'Agradecimiento y reporte de impacto — ASISCO'
  );
  const [composeCuerpo, setComposeCuerpo] = useState('');

  const displayedMessages =
    Array.isArray(paginatedData) && paginatedData.length > 0
      ? paginatedData
      : (paginatedData?.length === 0 && total === 0 && fallbackMessages.length > 0
          ? fallbackMessages
          : paginatedData || []);

  const isLoading = isResourceLoading || externalLoading;

  const handleOpenCompose = () => {
    const defaultDonor = availableDonors[0];
    const defaultId = defaultDonor ? String(defaultDonor.id) : '';
    const defaultName =
      defaultDonor?.nombre_razon_social ||
      defaultDonor?.nombre_completo ||
      defaultDonor?.nombre ||
      'benefactor';

    setComposeDonorId(defaultId);
    setComposeCanal('EMAIL');
    setComposeAsunto('Agradecimiento y reporte de impacto — ASISCO');
    setComposeCuerpo(
      defaultDonor
        ? `Hola ${defaultName},\n\nDesde la Asociación de Interés Social Comunitario ASISCO queremos agradecerte profundamente por tu apoyo solidario. Tu contribución transforma vidas en nuestra comunidad en Manizales.\n\nCon gratitud,\nEquipo ASISCO`
        : ''
    );
    setIsComposeOpen(true);
  };

  const handleSubmitCompose = async (e) => {
    e.preventDefault();
    if (!composeDonorId) {
      onNotify?.('Selecciona un donante destinatario.');
      return;
    }
    const targetDonor = availableDonors.find(
      (d) => String(d.id) === String(composeDonorId)
    );
    await onSendMessage?.({
      donor: targetDonor,
      donante_id: composeDonorId,
      tipo_canal: composeCanal,
      asunto: composeAsunto,
      cuerpo: composeCuerpo,
    });
    setIsComposeOpen(false);
    refetch();
    loadStats();
  };

  const handleStatusUpdate = async (msgId, nextStatus) => {
    await onUpdateMessageStatus?.(msgId, nextStatus);
    refetch();
    loadStats();
  };

  const handleDelete = async (msgId) => {
    if (window.confirm('¿Eliminar este mensaje de la bitácora?')) {
      await onDeleteMessage?.(msgId);
      refetch();
      loadStats();
    }
  };

  const getStatusBadgeVariant = (status) => {
    if (status === 'ENVIADO') return 'enviado';
    if (status === 'FALLIDO') return 'por-emitir';
    return 'en-firma';
  };

  return (
    <div className="asisco-messages-page">
      {/* Encabezado */}
      <header className="asisco-messages-page__header">
        <div>
          <h1 className="asisco-certs-page__title">
            Mensajes y Comunicaciones
          </h1>
          <p className="asisco-certs-page__subtitle">
            Bitácora de comunicaciones y agradecimientos enviados a los donantes
            de la Fundación ASISCO UP.
          </p>
        </div>

        <div className="asisco-messages-page__header-actions">
          <Button
            variant="primary"
            icon={<PlusIcon size={16} />}
            onClick={handleOpenCompose}
          >
            Nuevo mensaje a donante
          </Button>
        </div>
      </header>

      {/* KPIs de mensajería */}
      <section
        className="asisco-messages-page__kpi-grid"
        aria-label="Métricas de mensajería"
      >
        <KpiCard
          value={String(stats.total)}
          label="Total mensajes registrados"
          sublabel="Historial de comunicaciones"
          tone="primary"
        />
        <KpiCard
          value={String(stats.enviados)}
          label="Enviados con éxito"
          sublabel="Entregados a los donantes"
          tone="teal"
        />
        <KpiCard
          value={String(stats.pendientes)}
          label="Pendientes"
          sublabel="En espera de envío"
          tone="amber"
        />
        <KpiCard
          value={String(stats.fallidos)}
          label="Fallidos / Reintentar"
          sublabel="Requieren revisión o reenvío"
          tone="default"
        />
      </section>

      {/* Barra de filtros y búsqueda */}
      <section className="asisco-certs-page__toolbar">
        <div className="asisco-messages-page__filters">
          <FilterPills
            options={CHANNEL_FILTER_TABS}
            activeValue={channelFilter}
            onChange={setChannelFilter}
          />
          <FilterPills
            options={STATUS_FILTER_TABS}
            activeValue={statusFilter}
            onChange={setStatusFilter}
          />
        </div>
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Buscar por donante, asunto o contenido..."
        />
      </section>

      {/* Tabla de mensajes */}
      {isLoading && displayedMessages.length === 0 ? (
        <div className="asisco-donors-table__empty">
          <p>Cargando bitácora de comunicaciones...</p>
        </div>
      ) : displayedMessages.length === 0 ? (
        <div className="asisco-donors-table__empty">
          <p>
            No se encontraron mensajes en la bitácora con los filtros
            seleccionados.
          </p>
        </div>
      ) : (
        <>
          <div
            className="asisco-donors-table-wrapper"
            tabIndex={0}
            role="region"
            aria-label="Bitácora de mensajes a donantes"
          >
            <table className="asisco-donors-table">
              <thead>
                <tr>
                  <th scope="col">DESTINATARIO</th>
                  <th scope="col">CANAL</th>
                  <th scope="col">ASUNTO Y VISTA PREVIA</th>
                  <th scope="col">FECHA ENVÍO</th>
                  <th scope="col">ESTADO</th>
                  <th scope="col" aria-label="Acciones">
                    ACCIONES
                  </th>
                </tr>
              </thead>
              <tbody>
                {displayedMessages.map((msg) => {
                  const donorObj = msg.donante || msg.donor || {};
                  const donorName =
                    donorObj.nombre_razon_social ||
                    donorObj.nombre_completo ||
                    `Donante`;
                  const donorContact =
                    msg.tipo_canal === 'EMAIL'
                      ? donorObj.correo || donorObj.email || 'Sin correo'
                      : donorObj.celular ||
                        donorObj.telefono ||
                        donorObj.correo ||
                        'Sin contacto';
                  const bodyText = msg.cuerpo || msg.mensaje || '';
                  const dateVal = msg.fecha_envio || msg.createdAt;
                  const fechaStr = dateVal
                    ? new Date(dateVal).toLocaleString('es-CO', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'Pendiente';

                  return (
                    <tr key={msg.id}>
                      <th scope="row">
                        <div className="asisco-donors-table__donor-info">
                          <span className="asisco-donors-table__name">
                            {donorName}
                          </span>
                          <span className="asisco-donors-table__email">
                            {donorContact}
                          </span>
                        </div>
                      </th>

                      <td>
                        <Badge variant="padrino">
                          {CHANNEL_LABELS[msg.tipo_canal] || msg.tipo_canal}
                        </Badge>
                      </td>

                      <td className="asisco-messages-page__subject-cell">
                        <span className="asisco-messages-page__subject">
                          {msg.asunto}
                        </span>
                        <span className="asisco-messages-page__snippet">
                          {bodyText.length > 75
                            ? `${bodyText.slice(0, 75)}...`
                            : bodyText}
                        </span>
                      </td>

                      <td className="asisco-donors-table__date">{fechaStr}</td>

                      <td>
                        <Badge
                          variant={getStatusBadgeVariant(msg.estado_envio)}
                        >
                          {STATUS_LABELS[msg.estado_envio] || msg.estado_envio}
                        </Badge>
                      </td>

                      <td>
                        <div className="asisco-donors-table__actions">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedMessage(msg)}
                          >
                            Ver
                          </Button>

                          {msg.estado_envio !== 'ENVIADO' && (
                            <Button
                              variant="subtle"
                              size="sm"
                              icon={<CheckCircleIcon size={15} />}
                              onClick={() =>
                                handleStatusUpdate(msg.id, 'ENVIADO')
                              }
                            >
                              Marcar enviado
                            </Button>
                          )}

                          {onDeleteMessage && (
                            <Button
                              variant="link"
                              size="sm"
                              onClick={() => handleDelete(msg.id)}
                            >
                              Eliminar
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Componente accesible de paginación */}
          <Pagination
            page={page}
            limit={limit}
            total={total}
            totalPages={totalPages}
            onPageChange={setPage}
            onLimitChange={setLimit}
          />
        </>
      )}

      {/* Modal para ver el detalle completo de un mensaje */}
      {selectedMessage && (
        <NativeModalDialog
          titleId={detailTitleId}
          onClose={() => setSelectedMessage(null)}
        >
          <header className="asisco-modal__header">
            <div>
              <h3 id={detailTitleId} className="asisco-modal__title">
                {selectedMessage.asunto}
              </h3>
              <p className="asisco-modal__subtitle">
                Destinatario:{' '}
                {selectedMessage.donante?.nombre_razon_social ||
                  selectedMessage.donor?.nombre_completo ||
                  'Donante'}{' '}
                · Canal:{' '}
                {CHANNEL_LABELS[selectedMessage.tipo_canal] ||
                  selectedMessage.tipo_canal}
              </p>
            </div>
            <button
              type="button"
              className="asisco-modal__close"
              onClick={() => setSelectedMessage(null)}
              aria-label="Cerrar detalle de mensaje"
            >
              ✕
            </button>
          </header>

          <div className="asisco-modal__form">
            <div className="asisco-message-detail">
              <div className="asisco-message-detail__meta">
                <Badge
                  variant={getStatusBadgeVariant(selectedMessage.estado_envio)}
                >
                  Estado:{' '}
                  {STATUS_LABELS[selectedMessage.estado_envio] ||
                    selectedMessage.estado_envio}
                </Badge>
                <span className="asisco-message-detail__date">
                  {selectedMessage.fecha_envio || selectedMessage.createdAt
                    ? new Date(
                        selectedMessage.fecha_envio || selectedMessage.createdAt
                      ).toLocaleString('es-CO')
                    : 'Pendiente de envío'}
                </span>
              </div>

              <div className="asisco-message-detail__body">
                {selectedMessage.cuerpo || selectedMessage.mensaje}
              </div>
            </div>

            <footer className="asisco-modal__footer">
              {selectedMessage.estado_envio !== 'ENVIADO' && (
                <Button
                  variant="outline"
                  onClick={() => {
                    handleStatusUpdate(selectedMessage.id, 'ENVIADO');
                    setSelectedMessage(null);
                  }}
                >
                  Marcar como enviado
                </Button>
              )}
              <Button
                variant="primary"
                onClick={() => setSelectedMessage(null)}
              >
                Cerrar
              </Button>
            </footer>
          </div>
        </NativeModalDialog>
      )}

      {/* Modal para redactar un nuevo mensaje */}
      {isComposeOpen && (
        <NativeModalDialog
          titleId={composeTitleId}
          onClose={() => setIsComposeOpen(false)}
        >
          <header className="asisco-modal__header">
            <div>
              <h3 id={composeTitleId} className="asisco-modal__title">
                Nuevo mensaje a donante
              </h3>
              <p className="asisco-modal__subtitle">
                Envía y registra una comunicación directa para el donante
              </p>
            </div>
            <button
              type="button"
              className="asisco-modal__close"
              onClick={() => setIsComposeOpen(false)}
              aria-label="Cerrar redacción de mensaje"
            >
              ✕
            </button>
          </header>

          <form className="asisco-modal__form" onSubmit={handleSubmitCompose}>
            <div className="asisco-modal__row">
              <div className="asisco-modal__field">
                <label className="asisco-modal__label" htmlFor="compose-donor">
                  Donante destinatario *
                </label>
                <select
                  id="compose-donor"
                  className="asisco-modal__select"
                  value={composeDonorId}
                  onChange={(e) => {
                    const newId = e.target.value;
                    setComposeDonorId(newId);
                    const found = availableDonors.find(
                      (d) => String(d.id) === String(newId)
                    );
                    if (found) {
                      const name =
                        found.nombre_razon_social ||
                        found.nombre_completo ||
                        found.nombre;
                      setComposeCuerpo(
                        `Hola ${name},\n\nDesde la Asociación de Interés Social Comunitario ASISCO queremos agradecerte profundamente por tu apoyo solidario. Tu contribución transforma vidas en nuestra comunidad en Manizales.\n\nCon gratitud,\nEquipo ASISCO`
                      );
                    }
                  }}
                  required
                >
                  <option value="">Selecciona un donante...</option>
                  {availableDonors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre_razon_social || d.nombre_completo || d.nombre} (
                      {d.correo || d.numero_documento})
                    </option>
                  ))}
                </select>
              </div>

              <div className="asisco-modal__field">
                <label
                  className="asisco-modal__label"
                  htmlFor="compose-channel"
                >
                  Canal de envío
                </label>
                <select
                  id="compose-channel"
                  className="asisco-modal__select"
                  value={composeCanal}
                  onChange={(e) => setComposeCanal(e.target.value)}
                >
                  <option value="EMAIL">Correo electrónico</option>
                  <option value="WHATSAPP">WhatsApp institucional</option>
                  <option value="SMS">Mensaje de texto (SMS)</option>
                </select>
              </div>
            </div>

            <div className="asisco-modal__field">
              <label className="asisco-modal__label" htmlFor="compose-subject">
                Asunto *
              </label>
              <input
                id="compose-subject"
                type="text"
                className="asisco-modal__input"
                value={composeAsunto}
                onChange={(e) => setComposeAsunto(e.target.value)}
                required
              />
            </div>

            <div className="asisco-modal__field">
              <label className="asisco-modal__label" htmlFor="compose-body">
                Mensaje *
              </label>
              <textarea
                id="compose-body"
                rows={5}
                className="asisco-modal__textarea"
                value={composeCuerpo}
                onChange={(e) => setComposeCuerpo(e.target.value)}
                required
              />
            </div>

            <footer className="asisco-modal__footer">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsComposeOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" variant="primary">
                Registrar y enviar mensaje
              </Button>
            </footer>
          </form>
        </NativeModalDialog>
      )}
    </div>
  );
};

export default MessagesPage;
