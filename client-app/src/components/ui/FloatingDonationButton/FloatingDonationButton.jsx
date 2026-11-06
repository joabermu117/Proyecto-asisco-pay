import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { HeartIcon, WhatsAppIcon } from '../Icons.jsx';
import { useWhatsAppContact } from '../../../features/donations/services/donationsStorage.js';
import styles from './FloatingDonationButton.module.css';

/**
 * Acciones flotantes en la esquina inferior derecha:
 * 1. Botón redondo de WhatsApp (arriba) que redirige al chat oficial de la fundación.
 * 2. Botón flotante naranja "Donar ahora" (abajo).
 */
const FloatingDonationButton = () => {
  const { pathname } = useLocation();
  const { whatsappLink } = useWhatsAppContact();

  const isDonationFlow = pathname.startsWith('/donar');

  return (
    <div
      className={styles.floatingContainer}
      role="region"
      aria-label="Acciones rápidas de donación y contacto"
    >
      {/* Botón flotante redondo de WhatsApp (encima) */}
      <a
        href={whatsappLink}
        target="_blank"
        rel="noopener noreferrer"
        className={styles.whatsappRoundBtn}
        id="global-floating-whatsapp"
        aria-label="Chatear con la fundación por WhatsApp"
        title="Chatear por WhatsApp"
      >
        <WhatsAppIcon size={30} />
      </a>

      {/* Botón flotante "Donar ahora" (abajo, visible fuera del flujo de donación) */}
      {!isDonationFlow && (
        <Link
          to="/donar"
          className={styles.floatingDonateBtn}
          id="global-floating-donar-ahora"
          aria-label="Donar ahora a la Fundación ASISCO"
        >
          <span className={styles.icon} aria-hidden="true">
            <HeartIcon size={22} strokeWidth={2.4} />
          </span>
          <span className={styles.text}>Donar ahora</span>
        </Link>
      )}
    </div>
  );
};

export default FloatingDonationButton;
