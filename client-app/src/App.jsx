import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';

import Navbar from './components/Navbar/Navbar.jsx';
import Footer from './components/Footer/Footer.jsx';
import FloatingDonationButton from './components/ui/FloatingDonationButton/FloatingDonationButton.jsx';

import AdminDashboardApp from './features/admin/pages/AdminDashboardApp.jsx';
import DonationLanding from './features/donations/pages/DonationLanding.jsx';
import DonarPage from './features/donations/pages/DonarPage.jsx';
import DatosPage from './features/donations/pages/DatosPage.jsx';
import GraciasPage from './features/donations/pages/GraciasPage.jsx';
import DonarEnEspeciePage from './features/especie/pages/DonarEnEspeciePage.jsx';
import VoluntariadoPage from './features/voluntariado/pages/VoluntariadoPage.jsx';
import MisCertificadosPage from './features/certificates/pages/MisCertificadosPage.jsx';
import ImpactoPage from './features/impacto/pages/ImpactoPage.jsx';
import DonorAuthPage from './features/auth/pages/DonorAuthPage.jsx';
import DonorPortalPage from './features/donor-portal/pages/DonorPortalPage.jsx';
import PoliticaDatosPage from './pages/PoliticaDatosPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import { AuthProvider } from './features/auth/context/AuthContext.jsx';
import { refreshSignersConfig } from './features/certificates/services/signersConfigService.js';
import RoleGuard from './features/auth/components/RoleGuard.jsx';
import { ROLES } from './features/auth/constants/roles.js';

import './styles/variables.css';
import './App.css';

/**
 * Hidrata desde PostgreSQL la configuración institucional de firmantes (Revisor Fiscal,
 * Representante Legal) para que todos los usuarios usen la misma, sin depender de localStorage.
 */
const InstitutionalConfigSync = () => {
  useEffect(() => {
    refreshSignersConfig();
  }, []);

  return null;
};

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
      <Route path="/politica-datos" element={<PoliticaDatosPage />} />
      <Route path="/iniciar-sesion" element={<DonorAuthPage />} />
      <Route path="/mi-cuenta" element={<DonorPortalPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    <Footer />
    <FloatingDonationButton />
  </>
);

const App = () => (
  <BrowserRouter>
    <AuthProvider>
      <InstitutionalConfigSync />
      <ScrollToTop />
      <Routes>
        <Route
          path="/admin/*"
          element={
            <RoleGuard allowedRoles={[ROLES.ADMIN, ROLES.REVISOR_FISCAL]}>
              <AdminDashboardApp />
            </RoleGuard>
          }
        />
        <Route path="/*" element={<PublicLayout />} />
      </Routes>
    </AuthProvider>
  </BrowserRouter>
);

export default App;
