import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar/Navbar.jsx';
import Footer from './components/Footer/Footer.jsx';

// Páginas
import DonationLanding    from './features/donations/pages/DonationLanding.jsx';
import DonarPage          from './features/donations/pages/DonarPage.jsx';
import DatosPage          from './features/donations/pages/DatosPage.jsx';
import GraciasPage        from './features/donations/pages/GraciasPage.jsx';
import DonarEnEspeciePage from './features/especie/pages/DonarEnEspeciePage.jsx';
import VoluntariadoPage   from './features/voluntariado/pages/VoluntariadoPage.jsx';
import MisCertificadosPage from './features/certificados/pages/MisCertificadosPage.jsx';
import ImpactoPage        from './features/impacto/pages/ImpactoPage.jsx';

/**
 * Maneja el scroll automático al cambiar de ruta o hacia un ancla (#hash).
 */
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

/**
 * Raíz de la aplicación ASISCO Pay.
 * Navbar y Footer son globales (presentes en todas las vistas).
 *
 * Rutas disponibles:
 *   /                    → Landing principal (hero, donación, impacto, plan padrino, otras formas)
 *   /donar               → Página de donación directa con hero y proceso de certificado
 *   /donar/datos         → Paso 2: Formulario de datos del donante
 *   /donar/gracias       → Paso 3: Confirmación de pago y seguimiento del certificado
 *   /donar-en-especie    → Información para donaciones de bienes y materiales
 *   /voluntariado        → Información y proceso para ser voluntario
 *   /mis-certificados    → Búsqueda y descarga de certificados de donación
 *   /impacto             → Sección de impacto y transparencia
 */
const App = () => {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Navbar />
      <Routes>
        <Route path="/"                 element={<DonationLanding />} />
        <Route path="/donar"            element={<DonarPage />} />
        <Route path="/donar/datos"      element={<DatosPage />} />
        <Route path="/donar/gracias"    element={<GraciasPage />} />
        <Route path="/donar-en-especie" element={<DonarEnEspeciePage />} />
        <Route path="/voluntariado"     element={<VoluntariadoPage />} />
        <Route path="/mis-certificados" element={<MisCertificadosPage />} />
        <Route path="/impacto"          element={<ImpactoPage />} />
      </Routes>
      <Footer />
    </BrowserRouter>
  );
};

export default App;
