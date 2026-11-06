import React, { useId, useMemo, useState } from 'react';
import Badge from '../../../components/ui/Badge.jsx';
import Button from '../../../components/ui/Button.jsx';
import FilterPills from '../../../components/ui/FilterPills.jsx';
import KpiCard from '../../../components/ui/KpiCard.jsx';
import SearchInput from '../../../components/ui/SearchInput.jsx';
import {
  ChatBubbleIcon,
  CheckCircleIcon,
  MailStepIcon,
  PlusIcon,
  ShieldIcon,
} from '../../../components/ui/Icons.jsx';
import { NativeModalDialog } from '../../donations/components/DonorActionModals.jsx';
import './MessagesPage.css';
import '../../donations/components/DonorsTable.css';

const CHANNEL_FILTER_TABS = [
  { value: 'todos', label: 'Todos los canales' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'SMS', label: 'SMS' },
];

const STATUS_FILTER_TABS = [
  { value: 'todos', label: 'Todos los estados' },
  { value: 'ENVIADO', label: 'Enviados' },
  { value: 'PENDIENTE', label: 'En cola / Pendientes' },
  { value: 'FALLIDO', label: 'Fallidos' },
];

/**
 * Vista de Mensajes y Comunicaciones (/admin/mensajes).
 * Pestaña 1: Bitácora real de ContributorMessage (GET/POST/PATCH/DELETE /api/messages).
 * Pestaña 2: Monitor de Colas (Bull Board) preparado para ms-notifications.
 */
const MessagesPage = ({
  messages = [],
  donors = [],
  loading = false,
  onSendMessage,
  onUpdateMessageStatus,
  onDeleteMessage,
  onNotify,
}) => {
  const detailTitleId = useId();
  const composeTitleId = useId();

  const [activeTab, setActiveTab] = useState('bitacora');
  const [channelFilter, setChannelFilter] = useState('todos');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal de detalle de mensaje
  const [selectedMessage, setSelectedMessage] = useState(null);

  // Modal de redactar nuevo mensaje a cualquier donante
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [composeDonorId, setComposeDonorId] = useState('');
  const [composeCanal, setComposeCanal] = useState('EMAIL');
  const [composeAsunto, setComposeAsunto] = useState(
    'Agradecimiento y reporte de impacto — ASISCO'
  );
  const [composeCuerpo, setComposeCuerpo] = useState('');

  // Configuración del Bull Board de ms-notifications
  const [bullBoardUrl, setBullBoardUrl] = useState(
    'http://localhost:3001/admin/queues'
  );
  const [showEmbeddedIframe, setShowEmbeddedIframe] = useState(false);

  const kpis = useMemo(() => {
    const total = messages.length;
    const enviados = messages.filter((m) => m.estado_envio === 'ENVIADO').length;
    const pendientes = messages.filter(
      (m) => m.estado_envio === 'PENDIENTE'
    ).length;
    const fallidos = messages.filter((m) => m.estado_envio === 'FALLIDO').length;
    return { total, enviados, pendientes, fallidos };
  }, [messages]);

  const filteredMessages = useMemo(() => {
    return messages.filter((msg) => {
      const matchesChannel =
        channelFilter === 'todos' || msg.tipo_canal === channelFilter;
      const matchesStatus =
        statusFilter === 'todos' || msg.estado_envio === statusFilter;

      const query = searchQuery.trim().toLowerCase();
      if (!query) return matchesChannel && matchesStatus;

      const donorObj = msg.donante || msg.donor || {};
      const donorName = (
        donorObj.nombre_razon_social ||
        donorObj.nombre_completo ||
        ''
      ).toLowerCase();
      const donorEmail = (
        donorObj.correo ||
        donorObj.email ||
        ''
      ).toLowerCase();
      const asunto = (msg.asunto || '').toLowerCase();
      const cuerpo = (msg.cuerpo || msg.mensaje || '').toLowerCase();

      return (
        matchesChannel &&
        matchesStatus &&
        (donorName.includes(query) ||
          donorEmail.includes(query) ||
          asunto.includes(query) ||
          cuerpo.includes(query))
      );
    });
  }, [messages, channelFilter, statusFilter, searchQuery]);

  const handleOpenCompose = () => {
    const defaultDonor = donors[0];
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
    const targetDonor = donors.find(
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
            Mensajes y Cola de Notificaciones
          </h1>
          <p className="asisco-certs-page__subtitle">
            Bitácora de comunicaciones con aportantes (ContributorMessage) y
            monitoreo de colas asíncronas (BullMQ / Bull Board).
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

      {/* Selector de pestañas: Bitácora vs Bull Board */}
      <div className="asisco-messages-page__tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bitacora'}
          className={`asisco-messages-page__tab ${
            activeTab === 'bitacora' ? 'is-active' : ''
          }`}
          onClick={() => setActiveTab('bitacora')}
        >
          <ChatBubbleIcon size={16} />
          <span>Bitácora de Comunicaciones (BD)</span>
          <span className="asisco-messages-page__tab-badge">{kpis.total}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bullboard'}
          className={`asisco-messages-page__tab ${
            activeTab === 'bullboard' ? 'is-active' : ''
          }`}
          onClick={() => setActiveTab('bullboard')}
        >
          <ShieldIcon size={16} />
          <span>Monitor de Colas (Bull Board · ms-notifications)</span>
        </button>
      </div>

      {activeTab === 'bitacora' ? (
        <>
          {/* KPIs de mensajería */}
          <section
            className="asisco-messages-page__kpi-grid"
            aria-label="Métricas de mensajería"
          >
            <KpiCard
              value={String(kpis.total)}
              label="Total mensajes registrados"
              sublabel="Histórico en ContributorMessage"
              tone="primary"
            />
            <KpiCard
              value={String(kpis.enviados)}
              label="Enviados con éxito"
              sublabel="Confirmados por el proveedor"
              tone="teal"
            />
            <KpiCard
              value={String(kpis.pendientes)}
              label="En cola / Pendientes"
              sublabel="En espera de despacho asíncrono"
              tone="amber"
            />
            <KpiCard
              value={String(kpis.fallidos)}
              label="Fallidos / Reintentar"
              sublabel="Requieren revisión o reenvío"
              tone="default"
            />
          </section>

          {/* Barra de filtros */}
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
          {loading ? (
            <div className="asisco-donors-table__empty">
              <p>Cargando bitácora de comunicaciones desde la base de datos...</p>
            </div>
          ) : filteredMessages.length === 0 ? (
            <div className="asisco-donors-table__empty">
              <p>
                No se encontraron mensajes en la bitácora con los filtros
                seleccionados.
              </p>
            </div>
          ) : (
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
                  {filteredMessages.map((msg) => {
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
                      : 'En cola';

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
                          <Badge variant="padrino">{msg.tipo_canal}</Badge>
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
                            {msg.estado_envio}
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
                                  onUpdateMessageStatus?.(msg.id, 'ENVIADO')
                                }
                              >
                                Marcar enviado
                              </Button>
                            )}

                            {onDeleteMessage && (
                              <Button
                                variant="link"
                                size="sm"
                                onClick={() => onDeleteMessage(msg.id)}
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
          )}
        </>
      ) : (
        /* Pestaña 2: Monitor de Colas (Bull Board para ms-notifications) */
        <section className="asisco-bullboard-panel">
          <div className="asisco-bullboard-panel__banner">
            <div className="asisco-bullboard-panel__banner-info">
              <span className="asisco-bullboard-panel__badge">
                ARQUITECTURA DE SERVICIO DE NOTIFICACIONES
              </span>
              <h2 className="asisco-bullboard-panel__title">
                Panel de Observabilidad de Colas Asíncronas (Bull Board)
              </h2>
              <p className="asisco-bullboard-panel__desc">
                Este espacio se conecta con el microservicio{' '}
                <code>ms-notifications</code> (NestJS + BullMQ + Redis) mediante{' '}
                <code>@bull-board/nestjs</code> para monitorear trabajos en cola
                (`waiting`, `active`, `completed`, `failed`, `delayed`) y
                ejecutar reintentos manuales de correos y certificados PDF.
              </p>
            </div>

            <div className="asisco-bullboard-panel__controls">
              <label className="asisco-modal__field">
                <span className="asisco-modal__label">
                  Endpoint del Bull Board (ms-notifications)
                </span>
                <div className="asisco-bullboard-panel__url-row">
                  <input
                    type="url"
                    className="asisco-modal__input"
                    value={bullBoardUrl}
                    onChange={(e) => setBullBoardUrl(e.target.value)}
                    placeholder="http://localhost:3001/admin/queues"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowEmbeddedIframe((prev) => !prev)}
                  >
                    {showEmbeddedIframe
                      ? 'Ocultar visor embebido'
                      : 'Previsualizar iframe'}
                  </Button>
                  <a
                    href={bullBoardUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="asisco-bullboard-panel__ext-link"
                  >
                    Abrir en pestaña nueva ↗
                  </a>
                </div>
              </label>
            </div>
          </div>

          {/* Tarjetas de las colas previstas en ms-notifications */}
          <div className="asisco-bullboard-panel__queues-grid">
            <div className="asisco-bullboard-queue-card">
              <div className="asisco-bullboard-queue-card__header">
                <span className="asisco-bullboard-queue-card__name">
                  queue: email-notifications
                </span>
                <Badge variant="enviado">BullMQ Ready</Badge>
              </div>
              <p className="asisco-bullboard-queue-card__desc">
                Despacho asíncrono de correos de bienvenida, confirmación de
                aportes Wompi y mensajes directos a donantes.
              </p>
              <div className="asisco-bullboard-queue-card__metrics">
                <span>
                  Activos: <strong>0</strong>
                </span>
                <span>
                  En espera: <strong>{kpis.pendientes}</strong>
                </span>
                <span>
                  Completados: <strong>{kpis.enviados}</strong>
                </span>
                <span>
                  Fallidos: <strong>{kpis.fallidos}</strong>
                </span>
              </div>
            </div>

            <div className="asisco-bullboard-queue-card">
              <div className="asisco-bullboard-queue-card__header">
                <span className="asisco-bullboard-queue-card__name">
                  queue: certificate-dispatch
                </span>
                <Badge variant="en-firma">PDF + Firma</Badge>
              </div>
              <p className="asisco-bullboard-queue-card__desc">
                Generación de PDF de certificados de donación (Ley 1819) y
                envío automático tras firma del Revisor Fiscal.
              </p>
              <div className="asisco-bullboard-queue-card__metrics">
                <span>Backoff exponencial: 3 reintentos</span>
                <span>Concurrencia: 5 workers</span>
              </div>
            </div>

            <div className="asisco-bullboard-queue-card">
              <div className="asisco-bullboard-queue-card__header">
                <span className="asisco-bullboard-queue-card__name">
                  queue: sponsorship-reminders
                </span>
                <Badge variant="padrino">Cron Mensual</Badge>
              </div>
              <p className="asisco-bullboard-queue-card__desc">
                Recordatorios programados del día de cobro mensual para padrinos
                activos y consolidado anual.
              </p>
              <div className="asisco-bullboard-queue-card__metrics">
                <span>Programación: Diaria 08:00 AM</span>
                <span>Persistencia: Redis AOF</span>
              </div>
            </div>
          </div>

          {showEmbeddedIframe && (
            <div className="asisco-bullboard-panel__iframe-wrap">
              <iframe
                title="Bull Board - Monitor de Colas ms-notifications"
                src={bullBoardUrl}
                className="asisco-bullboard-panel__iframe"
              />
            </div>
          )}
        </section>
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
                · Canal: {selectedMessage.tipo_canal}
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
                  Estado: {selectedMessage.estado_envio}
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
                    onUpdateMessageStatus?.(selectedMessage.id, 'ENVIADO');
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

      {/* Modal para redactar un nuevo mensaje seleccionando cualquier donante */}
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
                Registra y despacha una comunicación en ContributorMessage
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
                    const found = donors.find(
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
                  {donors.map((d) => (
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
                  <option value="EMAIL">Correo electrónico (EMAIL)</option>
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
