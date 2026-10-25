import React, { useMemo, useState } from 'react';
import Button from '../../../components/ui/Button.jsx';
import KpiCard from '../../../components/ui/KpiCard.jsx';
import FilterPills from '../../../components/ui/FilterPills.jsx';
import SearchInput from '../../../components/ui/SearchInput.jsx';
import { HeartIcon, PlusIcon } from '../../../components/ui/Icons.jsx';
import CertificatesTable from '../components/CertificatesTable.jsx';
import { CERTIFICATE_FILTER_TABS } from '../data/certificatesMock.js';
import './CertificatesListPage.css';

const CertificatesListPage = ({
  certificates,
  onSelectCertificateToIssue,
  onNewCertificate,
  onGenerateAnnualPadrinos,
}) => {
  const [activeFilter, setActiveFilter] = useState('todos');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCertificates = useMemo(() => {
    return certificates.filter((cert) => {
      const matchesTab = activeFilter === 'todos' || cert.estado === activeFilter;
      const query = searchQuery.trim().toLowerCase();
      if (!query) return matchesTab;

      const matchesSearch =
        cert.donante.toLowerCase().includes(query) ||
        cert.documentoMasked.toLowerCase().includes(query) ||
        cert.documentoCompleto.toLowerCase().includes(query) ||
        (cert.numero && cert.numero.toLowerCase().includes(query));

      return matchesTab && matchesSearch;
    });
  }, [certificates, activeFilter, searchQuery]);

  return (
    <div className="asisco-certs-page">
      {/* Encabezado con llamados a la acción */}
      <header className="asisco-certs-page__header">
        <div className="asisco-certs-page__title-group">
          <h1 className="asisco-certs-page__title">Certificados de donación</h1>
          <p className="asisco-certs-page__subtitle">
            Los expide el revisor fiscal según la Ley 1819 de 2016.
          </p>
        </div>

        <div className="asisco-certs-page__cta-group">
          <Button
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
          </Button>
        </div>
      </header>

      {/* Tarjetas de métricas KPI */}
      <section className="asisco-certs-page__kpis" aria-label="Resumen de certificados">
        <KpiCard value="5" label="Por emitir" tone="amber" />
        <KpiCard value="2" label="En firma del revisor fiscal" tone="primary" />
        <KpiCard value="12" label="Expedidos en 2026" tone="default" />
        <KpiCard value="012-2026" label="Último consecutivo" tone="default" />
      </section>

      {/* Barra de filtros y búsqueda */}
      <section className="asisco-certs-page__toolbar">
        <FilterPills
          options={CERTIFICATE_FILTER_TABS}
          activeValue={activeFilter}
          onChange={setActiveFilter}
        />
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Buscar donante o documento"
        />
      </section>

      {/* Tabla de certificados */}
      <section className="asisco-certs-page__table-section">
        <CertificatesTable
          certificates={filteredCertificates}
          onActionClick={onSelectCertificateToIssue}
        />
      </section>
    </div>
  );
};

export default CertificatesListPage;
