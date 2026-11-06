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
    <FloatingDonationButton />
  </>
);

const App = () => (
  <BrowserRouter>
    <ScrollToTop />
    <Routes>
      <Route path="/admin/*" element={<AdminDashboardApp />} />
      <Route path="/*" element={<PublicLayout />} />
    </Routes>
  </BrowserRouter>
);

export default App;
