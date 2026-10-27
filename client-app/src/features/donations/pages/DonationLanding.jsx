import React from 'react';
import HeroSection from '../components/HeroSection/HeroSection.jsx';
import DonationSection from '../components/DonationSection/DonationSection.jsx';
import ImpactoSection from '../components/ImpactoSection/ImpactoSection.jsx';
import PlanPadrinoSection from '../components/PlanPadrinoSection/PlanPadrinoSection.jsx';
import OtrasFormasSection from '../components/OtrasFormasSection/OtrasFormasSection.jsx';

/**
 * Página principal de la landing de donaciones.
 * Ensambla todas las secciones en el orden definido por el diseño:
 *   1. Hero — llamado a la acción principal
 *   2. Donación — formulario interactivo y beneficios
 *   3. Impacto y Transparencia — logros, áreas de inversión y meta 2026
 *   4. Plan Padrino — propuesta de donación mensual
 *   5. Otras formas — especie y voluntariado
 */
const DonationLanding = () => {
  return (
    <main>
      <HeroSection />
      <DonationSection />
      <ImpactoSection />
      <PlanPadrinoSection />
      <OtrasFormasSection />
    </main>
  );
};

export default DonationLanding;
