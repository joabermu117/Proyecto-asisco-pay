import React from 'react';
import HeroSection from '../components/HeroSection/HeroSection.jsx';
import DonationSection from '../components/DonationSection/DonationSection.jsx';

/**
 * Página principal de la landing de donaciones.
 * Ensambla las secciones Hero y Donación en orden.
 */
const DonationLanding = () => {
  return (
    <main>
      <HeroSection />
      <DonationSection />
    </main>
  );
};

export default DonationLanding;
