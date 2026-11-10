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
  certificates = [],
  isLoading = false,
  onSelectCertificateToIssue,
  onSignCertificate,
  onDeleteCertificate,
  onNewCertificate,
  onGenerateAnnualPadrinos,
}) => {
  const [activeFilter, setActiveFilter] = useState('todos');
  const [searchQuery, setSearchQuery] = useState('');

  const kpis = useMemo(() => {
    const porEmitir = certificates.filter(
      (c) => c.estado === 'por-emitir'
    ).length;
    const enFirma = certificates.filter(
      (c) =>
        c.estado === 'en-firma' ||
        (!c.firmado_por_contador &&
          !c.firmado_revisor_fiscal &&
          c.estado !== 'por-emitir')
    ).length;
    const expedidos = certificates.filter(
      (c) =>
        Boolean(c.firmado_por_contador || c.firmado_revisor_fiscal) ||
        c.estado === 'expedido' ||
        c.estado === 'enviado'
    ).length;
    const withConsecutivo = certificates.find(
      (c) => c.numero || c.consecutivo_anual
    );
    const ultimoConsecutivo =
      withConsecutivo?.numero ||
      withConsecutivo?.consecutivo_anual ||
      `00${certificates.length}-${new Date().getFullYear()}`;

    return { porEmitir, enFirma, expedidos, ultimoConsecutivo };
  }, [certificates]);

  const filteredCertificates = useMemo(() => {
    return certificates.filter((cert) => {
      const isSigned = Boolean(
        cert.firmado_por_contador ||
          cert.firmado_revisor_fiscal ||
          cert.estado === 'expedido' ||
          cert.estado === 'enviado'
      );

      let matchesTab = true;
      if (activeFilter === 'expedido') {
        matchesTab = isSigned;
      } else if (activeFilter === 'en-firma') {
        matchesTab = !isSigned && cert.estado !== 'por-emitir';
      } else if (activeFilter !== 'todos') {
        matchesTab = cert.estado === activeFilter;
      }

      const query = searchQuery.trim().toLowerCase();
      if (!query) return matchesTab;

      const donante = (cert.donante || '').toLowerCase();
      const docMasked = (cert.documentoMasked || '').toLowerCase();
      const docCompleto = (cert.documentoCompleto || '').toLowerCase();
      const numero = (cert.numero || cert.consecutivo_anual || '').toLowerCase();

      const matchesSearch =
        donante.includes(query) ||
        docMasked.includes(query) ||
        docCompleto.includes(query) ||
        numero.includes(query);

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
            Los expide y firma digitalmente el Revisor Fiscal según la Ley 1819
            de 2016 (DonationCertificate).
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

      {/* Tarjetas de métricas KPI dinámicas */}
      <section
        className="asisco-certs-page__kpis"
        aria-label="Resumen de certificados"
      >
        <KpiCard
          value={String(kpis.porEmitir)}
          label="Por emitir"
          tone="amber"
        />
        <KpiCard
          value={String(kpis.enFirma)}
          label="Pendientes de firma del Revisor Fiscal"
          tone="primary"
        />
        <KpiCard
          value={String(kpis.expedidos)}
          label={`Firmados y expedidos en ${new Date().getFullYear()}`}
          tone="teal"
        />
        <KpiCard
          value={kpis.ultimoConsecutivo}
          label="Último consecutivo"
          tone="default"
        />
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
          placeholder="Buscar donante, documento o consecutivo..."
        />
      </section>

      {/* Tabla de certificados */}
      <section className="asisco-certs-page__table-section">
        <CertificatesTable
          certificates={filteredCertificates}
          isLoading={isLoading}
          onActionClick={onSelectCertificateToIssue}
          onSignCertificate={onSignCertificate}
          onDeleteCertificate={onDeleteCertificate}
        />
      </section>
    </div>
  );
};

export default CertificatesListPage;
