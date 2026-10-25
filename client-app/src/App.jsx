import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar/Navbar.jsx';
import DonationLanding from './features/donations/pages/DonationLanding.jsx';

/**
 * Raíz de la aplicación.
 * Configura el router y define las rutas disponibles.
 * Los links del Navbar apuntan a "/" por ahora;
 * se añadirán rutas específicas a medida que se desarrollen las demás páginas.
 */
const App = () => {
  return (
    <BrowserRouter>
      <Navbar />
      <Routes>
        <Route path="/" element={<DonationLanding />} />
        {/* Rutas futuras: /voluntariado, /donar-en-especie, /mis-certificados */}
      </Routes>
    </BrowserRouter>
  );
};

export default App;
