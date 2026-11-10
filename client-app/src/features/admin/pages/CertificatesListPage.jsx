import React, { useCallback, useEffect, useMemo, useState } from "react";
import Button from "../../../components/ui/Button.jsx";
import FilterPills from "../../../components/ui/FilterPills.jsx";
import { HeartIcon, PlusIcon } from "../../../components/ui/Icons.jsx";
import KpiCard from "../../../components/ui/KpiCard.jsx";
import Pagination from "../../../components/ui/Pagination.jsx";
import SearchInput from "../../../components/ui/SearchInput.jsx";
import CertificatesTable from "../../certificates/components/CertificatesTable.jsx";
import { CERTIFICATE_FILTER_TABS } from "../../certificates/data/certificatesMock.js";
import "../../certificates/pages/CertificatesListPage.css";
import { normalizeCertificateRecord } from "../hooks/useAdminDashboard.js";
import { usePaginatedResource } from "../hooks/usePaginatedResource.js";
import {
  fetchCertificatesPage,
  fetchCertificatesStats,
} from "../services/adminApi.js";

/**
 * Vista de Certificados de Donación (/admin/certificados).
 * Implementa paginación en backend vía usePaginatedResource con deduplicar=true,
 * normalización de cada registro recibido y cálculo de métricas agregadas vía fetchCertificatesStats.
 */
const CertificatesListPage = ({
  certificates: fallbackCertificates = [],
  isLoading: externalLoading = false,
  onSelectCertificateToIssue,
  onSignCertificate,
  onDeleteCertificate,
  onNewCertificate,
  onGenerateAnnualPadrinos,
}) => {
  const [activeFilter, setActiveFilter] = useState("todos");
  const [searchQuery, setSearchQuery] = useState("");

  // Filtros pasados al servidor con deduplicación SQL en backend
  const filters = useMemo(() => {
    const f = { deduplicar: true };
    if (activeFilter === "expedido") {
      f.firmado_por_contador = true;
    } else if (activeFilter === "en-firma") {
      f.firmado_por_contador = false;
    }
    if (searchQuery.trim()) {
      f.search = searchQuery.trim();
    }
    return f;
  }, [activeFilter, searchQuery]);

  const {
    data: rawCertificatesData,
    page,
    limit,
    total,
    totalPages,
    setPage,
    setLimit,
    isLoading: isResourceLoading,
    refetch,
  } = usePaginatedResource(fetchCertificatesPage, {
    initialLimit: 20,
    filters,
  });

  // Métricas agregadas de certificados desde /certificates/stats
  const [stats, setStats] = useState({
    total: 0,
    porEmitir: 0,
    enFirma: 0,
    expedidos: 0,
    ultimoConsecutivo: `001-${new Date().getFullYear()}`,
  });

  const loadStats = useCallback(async () => {
    try {
      const res = await fetchCertificatesStats({ deduplicar: true });
      const s = res?.data || res || {};
      const expedidos = Number(s.firmados_contador || 0);
      const totalCount = Number(s.total || 0);
      const enFirma = Math.max(0, totalCount - expedidos);
      setStats({
        total: totalCount,
        porEmitir: 0,
        enFirma,
        expedidos,
        ultimoConsecutivo:
          s.ultimo_consecutivo ||
          `${String(totalCount || 1).padStart(3, "0")}-${new Date().getFullYear()}`,
      });
    } catch {
      if (
        Array.isArray(fallbackCertificates) &&
        fallbackCertificates.length > 0
      ) {
        const expedidos = fallbackCertificates.filter((c) =>
          Boolean(c.firmado_por_contador || c.firmado_revisor_fiscal),
        ).length;
        setStats({
          total: fallbackCertificates.length,
          porEmitir: fallbackCertificates.filter(
            (c) => c.estado === "por-emitir",
          ).length,
          enFirma: fallbackCertificates.length - expedidos,
          expedidos,
          ultimoConsecutivo: `00${fallbackCertificates.length}-${new Date().getFullYear()}`,
        });
      }
    }
  }, [fallbackCertificates]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  // Aplicar normalización UI por cada slice paginado
  const displayedCertificates = useMemo(() => {
    if (Array.isArray(rawCertificatesData) && rawCertificatesData.length > 0) {
      return rawCertificatesData.map(normalizeCertificateRecord);
    }
    if (
      rawCertificatesData?.length === 0 &&
      total === 0 &&
      fallbackCertificates.length > 0
    ) {
      return fallbackCertificates.map(normalizeCertificateRecord);
    }
    return [];
  }, [rawCertificatesData, total, fallbackCertificates]);

  const isLoading = isResourceLoading || externalLoading;

  const handleSign = async (cert) => {
    await onSignCertificate?.(cert);
    refetch();
    loadStats();
  };

  const handleDelete = async (cert) => {
    await onDeleteCertificate?.(cert);
    refetch();
    loadStats();
  };

  return (
    <div className="asisco-certs-page">
      {/* Encabezado con llamados a la acción */}
      <header className="asisco-certs-page__header">
        <div className="asisco-certs-page__title-group">
          <h1 className="asisco-certs-page__title">Certificados de donación</h1>
          <p className="asisco-certs-page__subtitle">
            Los expide y firma digitalmente el Revisor Fiscal según la Ley 1819
            de 2016 (DonationCertificate).
          </p>
        </div>

        <div className="asisco-certs-page__cta-group">
          {/* <Button
            variant="outline"
            icon={<HeartIcon size={17} />}
            onClick={onGenerateAnnualPadrinos}
          >
            Anuales de padrinos
          </Button>
          <Button
            variant="primary"
            icon={<PlusIcon size={17} />}
            onClick={onNewCertificate}
          >
            Nuevo certificado
          </Button> */}
        </div>
      </header>

      {/* Tarjetas de métricas KPI dinámicas desde /certificates/stats */}
      <section
        className="asisco-certs-page__kpis"
        aria-label="Resumen de certificados"
      >
        <KpiCard
          value={String(stats.porEmitir)}
          label="Por emitir"
          tone="amber"
        />
        <KpiCard
          value={String(stats.enFirma)}
          label="Pendientes de firma del Revisor Fiscal"
          tone="primary"
        />
        <KpiCard
          value={String(stats.expedidos)}
          label={`Firmados y expedidos en ${new Date().getFullYear()}`}
          tone="teal"
        />
        <KpiCard
          value={stats.ultimoConsecutivo}
          label="Último consecutivo"
          tone="default"
        />
      </section>

      {/* Barra de filtros y búsqueda con debounce */}
      <section className="asisco-certs-page__toolbar">
        <FilterPills
          options={CERTIFICATE_FILTER_TABS}
          activeValue={activeFilter}
          onChange={setActiveFilter}
        />
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Buscar donante, documento o consecutivo..."
        />
      </section>

      {/* Tabla de certificados */}
      <section className="asisco-certs-page__table-section">
        <CertificatesTable
          certificates={displayedCertificates}
          isLoading={isLoading}
          onActionClick={onSelectCertificateToIssue}
          onSignCertificate={handleSign}
          onDeleteCertificate={handleDelete}
        />

        {/* Paginación en servidor */}
        <Pagination
          page={page}
          limit={limit}
          total={total}
          totalPages={totalPages}
          onPageChange={setPage}
          onLimitChange={setLimit}
        />
      </section>
    </div>
  );
};

export default CertificatesListPage;
