import React, { useCallback, useEffect, useState } from 'react';
import Button from '../../../components/ui/Button.jsx';
import Pagination from '../../../components/ui/Pagination.jsx';
import { usePaginatedResource } from '../hooks/usePaginatedResource.js';
import {
  fetchInitiativesPage,
  fetchInitiativesStats,
  createInitiativeApi,
  updateInitiativeApi,
  deleteInitiativeApi,
} from '../services/adminApi.js';
import '../../certificates/pages/SignersConfigPage.css';
import './InitiativesPage.css';

const ESTADOS = ['BORRADOR', 'ACTIVA', 'FINALIZADA', 'CANCELADA'];

const EMPTY_FORM = {
  titulo: '',
  objetivo: '',
  meta_monto: '',
  fecha_inicio: '',
  fecha_fin: '',
  estado: 'ACTIVA',
};

const toDateInput = (iso) => (iso ? String(iso).slice(0, 10) : '');

const formatCop = (val) => `$ ${Number(val || 0).toLocaleString('es-CO')}`;

/**
 * Pestaña administrativa de Iniciativas de recaudo.
 * Las iniciativas ACTIVAS definen la meta y el avance que se muestran en la página principal.
 * Utiliza paginación en el servidor mediante usePaginatedResource y agrega KPIs vía fetchInitiativesStats.
 */
const InitiativesPage = ({
  initiatives: fallbackInitiatives = [],
  loading: externalLoading = false,
  onSaveInitiative,
  onChangeInitiativeStatus,
  onDeleteInitiative,
}) => {
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  // Recurso paginado desde ms-donations (PostgreSQL)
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
  } = usePaginatedResource(fetchInitiativesPage, {
    initialLimit: 20,
  });

  // Métricas agregadas en backend
  const [stats, setStats] = useState({
    iniciativas_activas: 0,
    meta_total: 0,
    total_recaudado: 0,
    total: 0,
  });

  const loadStats = useCallback(async () => {
    try {
      const res = await fetchInitiativesStats();
      const s = res?.data || res || {};
      setStats({
        iniciativas_activas: Number(s.iniciativas_activas || 0),
        meta_total: Number(s.meta_total || 0),
        total_recaudado: Number(s.total_recaudado || 0),
        total: Number(s.total || 0),
      });
    } catch {
      // Si falla endpoint de stats, calcular desde prop fallback
      if (Array.isArray(fallbackInitiatives) && fallbackInitiatives.length > 0) {
        const activas = fallbackInitiatives.filter((i) => i.estado === 'ACTIVA');
        setStats({
          iniciativas_activas: activas.length,
          meta_total: activas.reduce((acc, i) => acc + Number(i.meta_monto || 0), 0),
          total_recaudado: activas.reduce((acc, i) => acc + Number(i.monto_recaudado || 0), 0),
          total: fallbackInitiatives.length,
        });
      }
    }
  }, [fallbackInitiatives]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const displayedInitiatives =
    Array.isArray(paginatedData) && paginatedData.length > 0
      ? paginatedData
      : (paginatedData?.length === 0 && total === 0 && fallbackInitiatives.length > 0
          ? fallbackInitiatives
          : paginatedData || []);

  const isLoading = isResourceLoading || externalLoading;

  const setField = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const handleEdit = (init) => {
    setEditingId(init.id);
    setForm({
      titulo: init.titulo || '',
      objetivo: init.objetivo || '',
      meta_monto: String(init.meta_monto ?? ''),
      fecha_inicio: toDateInput(init.fecha_inicio),
      fecha_fin: toDateInput(init.fecha_fin),
      estado: init.estado || 'BORRADOR',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      titulo: form.titulo.trim(),
      objetivo: form.objetivo.trim(),
      meta_monto: Number(form.meta_monto),
      fecha_inicio: form.fecha_inicio,
      fecha_fin: form.fecha_fin || null,
      estado: form.estado,
    };

    let ok = false;
    if (onSaveInitiative) {
      ok = await onSaveInitiative(payload, editingId);
    } else {
      try {
        if (editingId) {
          await updateInitiativeApi(editingId, payload);
        } else {
          await createInitiativeApi(payload);
        }
        ok = true;
      } catch (err) {
        console.error('Error al guardar iniciativa:', err);
      }
    }

    setSaving(false);
    if (ok !== false) {
      resetForm();
      refetch();
      loadStats();
    }
  };

  const handleStatusChange = async (initId, nextEstado) => {
    if (onChangeInitiativeStatus) {
      await onChangeInitiativeStatus(initId, nextEstado);
    } else {
      try {
        await updateInitiativeApi(initId, { estado: nextEstado });
      } catch (err) {
        console.error('Error al cambiar estado de iniciativa:', err);
      }
    }
    refetch();
    loadStats();
  };

  const handleDelete = async (init) => {
    if (window.confirm(`¿Eliminar la iniciativa "${init.titulo}"? Esta acción no se puede deshacer.`)) {
      if (onDeleteInitiative) {
        await onDeleteInitiative(init.id);
      } else {
        try {
          await deleteInitiativeApi(init.id);
        } catch (err) {
          console.error('Error al eliminar iniciativa:', err);
        }
      }
      refetch();
      loadStats();
    }
  };

  return (
    <div className="asisco-config-page asisco-initiatives-page">
      <header className="asisco-config-page__header">
        <h1 className="asisco-config-page__title">Iniciativas de Recaudo</h1>
        <p className="asisco-config-page__subtitle">
          Configura las campañas de recaudo. La meta y el avance público de la página principal se
          calculan con las iniciativas en estado <strong>Activa</strong>.
        </p>
      </header>

      {/* Métricas KPI desde endpoint de agregación */}
      <div className="asisco-initiatives-page__kpis">
        <div className="asisco-initiatives-page__kpi">
          <span>Iniciativas activas</span>
          <strong>{stats.iniciativas_activas}</strong>
        </div>
        <div className="asisco-initiatives-page__kpi">
          <span>Meta total activa</span>
          <strong>{formatCop(stats.meta_total)}</strong>
        </div>
        <div className="asisco-initiatives-page__kpi">
          <span>Recaudado</span>
          <strong>{formatCop(stats.total_recaudado)}</strong>
        </div>
      </div>

      <form className="asisco-config-page__card" onSubmit={handleSubmit}>
        <h2 className="asisco-config-page__section-title">
          {editingId ? 'Editar iniciativa' : 'Nueva iniciativa'}
        </h2>
        <div className="asisco-config-page__grid">
          <div className="asisco-config-page__field">
            <label className="asisco-config-page__label" htmlFor="init-titulo">Título</label>
            <input
              id="init-titulo"
              className="asisco-config-page__input"
              value={form.titulo}
              onChange={setField('titulo')}
              minLength={3}
              required
            />
          </div>
          <div className="asisco-config-page__field">
            <label className="asisco-config-page__label" htmlFor="init-meta">Meta de recaudo (COP)</label>
            <input
              id="init-meta"
              type="number"
              min={1}
              step={1000}
              className="asisco-config-page__input"
              value={form.meta_monto}
              onChange={setField('meta_monto')}
              required
            />
          </div>
          <div className="asisco-config-page__field">
            <label className="asisco-config-page__label" htmlFor="init-inicio">Fecha de inicio</label>
            <input
              id="init-inicio"
              type="date"
              className="asisco-config-page__input"
              value={form.fecha_inicio}
              onChange={setField('fecha_inicio')}
              required
            />
          </div>
          <div className="asisco-config-page__field">
            <label className="asisco-config-page__label" htmlFor="init-fin">Fecha de fin (opcional)</label>
            <input
              id="init-fin"
              type="date"
              className="asisco-config-page__input"
              value={form.fecha_fin}
              onChange={setField('fecha_fin')}
            />
          </div>
          <div className="asisco-config-page__field">
            <label className="asisco-config-page__label" htmlFor="init-estado">Estado</label>
            <select
              id="init-estado"
              className="asisco-config-page__input"
              value={form.estado}
              onChange={setField('estado')}
            >
              {ESTADOS.map((s) => (
                <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="asisco-config-page__field">
          <label className="asisco-config-page__label" htmlFor="init-objetivo">Objetivo</label>
          <textarea
            id="init-objetivo"
            className="asisco-config-page__input"
            rows={3}
            value={form.objetivo}
            onChange={setField('objetivo')}
            required
          />
        </div>
        <div className="asisco-config-page__actions">
          <Button type="submit" variant="primary" disabled={saving}>
            {editingId ? 'Guardar cambios' : 'Crear iniciativa'}
          </Button>
          {editingId && (
            <Button type="button" variant="outline" onClick={resetForm}>
              Cancelar edición
            </Button>
          )}
        </div>
      </form>

      <div className="asisco-config-page__card">
        <h2 className="asisco-config-page__section-title">Iniciativas registradas</h2>
        {isLoading && displayedInitiatives.length === 0 ? (
          <p>Cargando iniciativas…</p>
        ) : displayedInitiatives.length === 0 ? (
          <p>Aún no hay iniciativas. Crea la primera con el formulario superior.</p>
        ) : (
          <>
            <div className="asisco-initiatives-page__table-wrap">
              <table className="asisco-initiatives-page__table">
                <thead>
                  <tr>
                    <th>Iniciativa</th>
                    <th>Meta</th>
                    <th>Recaudado</th>
                    <th>Avance</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedInitiatives.map((init) => (
                    <tr key={init.id}>
                      <td>
                        <strong>{init.titulo}</strong>
                        <small>{toDateInput(init.fecha_inicio)}{init.fecha_fin ? ` → ${toDateInput(init.fecha_fin)}` : ''}</small>
                      </td>
                      <td>{formatCop(init.meta_monto)}</td>
                      <td>{formatCop(init.monto_recaudado)}</td>
                      <td>
                        <div className="asisco-initiatives-page__bar" aria-label={`${init.porcentaje_recaudado}%`}>
                          <div style={{ width: `${init.porcentaje_recaudado}%` }} />
                        </div>
                        <small>{init.porcentaje_recaudado}%</small>
                      </td>
                      <td>
                        <select
                          className="asisco-config-page__input"
                          value={init.estado}
                          onChange={(e) => handleStatusChange(init.id, e.target.value)}
                          aria-label={`Estado de ${init.titulo}`}
                        >
                          {ESTADOS.map((s) => (
                            <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>
                          ))}
                        </select>
                      </td>
                      <td className="asisco-initiatives-page__actions">
                        <Button type="button" variant="outline" size="sm" onClick={() => handleEdit(init)}>
                          Editar
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => handleDelete(init)}>
                          Eliminar
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Componente reutilizable y accesible de paginación */}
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
      </div>
    </div>
  );
};

export default InitiativesPage;
