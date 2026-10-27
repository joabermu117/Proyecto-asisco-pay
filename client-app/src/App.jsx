import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';

import Navbar from './components/Navbar/Navbar.jsx';
import Footer from './components/Footer/Footer.jsx';

import AdminLayout from './components/layout/AdminLayout.jsx';
import CertificatesListPage from './features/certificates/pages/CertificatesListPage.jsx';
import IssueCertificatePage from './features/certificates/pages/IssueCertificatePage.jsx';
import SignersConfigPage from './features/certificates/pages/SignersConfigPage.jsx';
import DonationsDashboardPage from './features/donations/pages/DonationsDashboardPage.jsx';

import {
  INITIAL_CERTIFICATES,
  INITIAL_SIGNERS_CONFIG,
} from './features/certificates/data/certificatesMock.js';

import { INITIAL_MONETARY_DONORS } from './features/donations/data/donationsMock.js';
import { formatCopCurrency } from './features/certificates/utils/numberToSpanishWords.js';

import DonationLanding from './features/donations/pages/DonationLanding.jsx';
import DonarPage from './features/donations/pages/DonarPage.jsx';
import DatosPage from './features/donations/pages/DatosPage.jsx';
import GraciasPage from './features/donations/pages/GraciasPage.jsx';
import DonarEnEspeciePage from './features/especie/pages/DonarEnEspeciePage.jsx';
import VoluntariadoPage from './features/voluntariado/pages/VoluntariadoPage.jsx';
import MisCertificadosPage from './features/certificados/pages/MisCertificadosPage.jsx';
import ImpactoPage from './features/impacto/pages/ImpactoPage.jsx';

import './styles/variables.css';
import './App.css';

const ScrollToTop = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const element = document.querySelector(hash);

      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname, hash]);

  return null;
};

const PublicLayout = () => (
  <>
    <Navbar />
    <Routes>
      <Route path="/" element={<DonationLanding />} />
      <Route path="/donar" element={<DonarPage />} />
      <Route path="/donar/datos" element={<DatosPage />} />
      <Route path="/donar/gracias" element={<GraciasPage />} />
      <Route path="/donar-en-especie" element={<DonarEnEspeciePage />} />
      <Route path="/voluntariado" element={<VoluntariadoPage />} />
      <Route path="/mis-certificados" element={<MisCertificadosPage />} />
      <Route path="/impacto" element={<ImpactoPage />} />
    </Routes>
    <Footer />
  </>
);

const AdminApp = () => {
  const [activeNav, setActiveNav] = useState('certificados');
  const [certSubView, setCertSubView] = useState('list');
  const [selectedCertificate, setSelectedCertificate] = useState(
    INITIAL_CERTIFICATES[2]
  );

  const [donationCategoryTab, setDonationCategoryTab] = useState('monetarias');
  const [donorTypeFilter, setDonorTypeFilter] = useState('todos');

  const [certificates, setCertificates] = useState(INITIAL_CERTIFICATES);
  const [donors, setDonors] = useState(INITIAL_MONETARY_DONORS);
  const [signersConfig, setSignersConfig] = useState(INITIAL_SIGNERS_CONFIG);
  const [notification, setNotification] = useState(null);

  const showToast = (message) => {
    setNotification(message);
  };

  const handleSidebarNavigation = (itemId) => {
    setActiveNav(itemId);

    if (itemId === 'certificados') {
      setCertSubView('list');
    } else if (itemId === 'donaciones' || itemId === 'inicio') {
      setDonationCategoryTab('monetarias');
      setDonorTypeFilter('todos');
    } else if (itemId === 'especie') {
      setDonationCategoryTab('especie');
    } else if (itemId === 'voluntariado') {
      setDonationCategoryTab('servicios');
    } else if (itemId === 'padrinos') {
      setDonationCategoryTab('monetarias');
      setDonorTypeFilter('padrino');
    }
  };

  const handleCertificateAction = (cert) => {
    if (cert.accionPrincipal === 'Enviar') {
      setCertificates((previous) =>
        previous.map((item) =>
          item.id === cert.id
            ? {
                ...item,
                estado: 'enviado',
                estadoLabel: 'Enviado',
                accionPrincipal: 'Ver',
              }
            : item
        )
      );

      showToast(
        `Certificado ${cert.numero} enviado por correo electrónico a ${cert.donante}.`
      );
      return;
    }

    setSelectedCertificate(cert);
    setCertSubView('issue');
  };

  const handleOpenNewCertificate = () => {
    const defaultCertificate =
      certificates.find((cert) => cert.id === 'cert-3') ||
      INITIAL_CERTIFICATES[2];

    setSelectedCertificate(defaultCertificate);
    setCertSubView('issue');
  };

  const handleSendToSignature = (updatedForm) => {
    setCertificates((previous) =>
      previous.map((item) => {
        if (item.id !== updatedForm.id) return item;

        return {
          ...item,
          numero: updatedForm.consecutivoAsignar,
          tipo: updatedForm.tipo,
          valorNumerico: updatedForm.valorNumerico,
          valorOBienes:
            updatedForm.tipo === 'Especie' && updatedForm.descripcionBienes
              ? updatedForm.descripcionBienes
              : formatCopCurrency(updatedForm.valorNumerico),
          descripcionBienes: updatedForm.descripcionBienes,
          cuentaId: updatedForm.cuentaId,
          periodo: updatedForm.periodo,
          estado: 'en-firma',
          estadoLabel: 'En firma',
          accionPrincipal: 'Ver',
        };
      })
    );

    setCertSubView('list');
    showToast(
      `Certificado ${updatedForm.consecutivoAsignar} (${updatedForm.donante}) enviado a firma del revisor fiscal.`
    );
  };

  const handleSaveDraft = (updatedForm) => {
    showToast(
      `Borrador del certificado de ${updatedForm.donante} guardado correctamente.`
    );
  };

  const handleIssueFromDonorRow = (donor) => {
    const customCertificate = {
      id: `cert-don-${donor.id || Date.now()}`,
      numero: null,
      consecutivoAsignar: '013-2026',
      donante: donor.nombre,
      tipoDocumento: donor.tipoDocumento || 'CC',
      documentoCompleto: donor.documento || '75.084.221',
      tipo: donor.esEspecie ? 'Especie' : 'Dinero',
      valorNumerico: donor.monto || 1200000,
      valorOBienes: formatCopCurrency(donor.monto || 1200000),
      descripcionBienes: donor.descripcionBienes || '',
      cuentaId: 'davivienda-corriente',
      periodo: '2025',
      fechaDonacion: donor.fecha || '14 de marzo de 2025',
      codigoVerificacion: 'ASC-013-2026-7F3K',
    };

    setSelectedCertificate(customCertificate);
    setActiveNav('certificados');
    setCertSubView('issue');
  };

  const renderMainContent = () => {
    if (activeNav === 'certificados') {
      if (certSubView === 'issue') {
        return (
          <IssueCertificatePage
            key={selectedCertificate?.id}
            initialCertificate={selectedCertificate}
            signersConfig={signersConfig}
            onBack={() => setCertSubView('list')}
            onSendToSignature={handleSendToSignature}
            onSaveDraft={handleSaveDraft}
          />
        );
      }

      return (
        <CertificatesListPage
          certificates={certificates}
          onSelectCertificateToIssue={handleCertificateAction}
          onNewCertificate={handleOpenNewCertificate}
          onGenerateAnnualPadrinos={() =>
            showToast(
              'Lote de certificados anuales de padrinos preparado para revisión fiscal.'
            )
          }
        />
      );
    }

    if (activeNav === 'configuracion') {
      return (
        <SignersConfigPage
          signersConfig={signersConfig}
          onSaveSignersConfig={(updatedConfig) => {
            setSignersConfig(updatedConfig);
            showToast('Configuración de firmantes actualizada exitosamente.');
          }}
        />
      );
    }

    return (
      <DonationsDashboardPage
        activeCategoryTab={donationCategoryTab}
        onChangeCategoryTab={(tabId) => {
          setDonationCategoryTab(tabId);

          if (tabId === 'especie') {
            setActiveNav('especie');
          } else if (tabId === 'servicios') {
            setActiveNav('voluntariado');
          } else {
            setActiveNav('donaciones');
          }
        }}
        donors={donors}
        onAddDonor={(newDonor) =>
          setDonors((previous) => [newDonor, ...previous])
        }
        onNavigateToCertificates={() => {
          setActiveNav('certificados');
          setCertSubView('list');
        }}
        onIssueCertificateFromDonor={handleIssueFromDonorRow}
        onNotify={showToast}
        initialDonorTypeFilter={donorTypeFilter}
      />
    );
  };

  return (
    <AdminLayout
      activeNav={activeNav}
      onSelectNav={handleSidebarNavigation}
      notification={notification}
      onDismissNotification={() => setNotification(null)}
    >
      {renderMainContent()}
    </AdminLayout>
  );
};

const App = () => (
  <BrowserRouter>
    <ScrollToTop />
    <Routes>
      <Route path="/admin/*" element={<AdminApp />} />
      <Route path="/*" element={<PublicLayout />} />
    </Routes>
  </BrowserRouter>
);

export default App;