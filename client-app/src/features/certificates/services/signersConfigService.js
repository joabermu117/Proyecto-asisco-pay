import { useEffect, useState } from 'react';
import { fetchSignersConfig } from '../../admin/services/adminApi.js';
import {
  INITIAL_SIGNERS_CONFIG,
  getStoredSignersConfig,
  setSignersConfigCache,
} from '../data/certificatesMock.js';
import { mapDbSignersConfigToFrontend } from '../utils/taxCertificatePdfGenerator.js';

export const EVENT_SIGNERS_CONFIG_UPDATED = 'asisco:signers-config-updated';

/**
 * Descarga la configuración de firmantes (Revisor Fiscal / Representante Legal, con imagen
 * de firma) desde PostgreSQL y actualiza el caché en memoria usado por los PDF y vistas.
 * Es pública para que cualquier usuario (donante, portal, gracias) vea la misma configuración.
 */
export async function refreshSignersConfig() {
  try {
    const row = await fetchSignersConfig();
    if (row && typeof row === 'object') {
      const mapped = mapDbSignersConfigToFrontend(row, INITIAL_SIGNERS_CONFIG);
      setSignersConfigCache(mapped);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent(EVENT_SIGNERS_CONFIG_UPDATED, { detail: mapped })
        );
      }
      return mapped;
    }
  } catch {
    // Sin conexión: se conservan los valores en memoria / iniciales.
  }
  return getStoredSignersConfig();
}

/**
 * Hook que entrega la configuración de firmantes vigente en la base de datos
 * y se actualiza cuando el admin la modifica.
 */
export function useSignersConfig() {
  const [config, setConfig] = useState(() => getStoredSignersConfig());

  useEffect(() => {
    let isMounted = true;
    refreshSignersConfig().then((cfg) => {
      if (isMounted) setConfig(cfg);
    });

    const handleUpdate = (e) => {
      if (e?.detail) setConfig(e.detail);
    };
    window.addEventListener(EVENT_SIGNERS_CONFIG_UPDATED, handleUpdate);
    return () => {
      isMounted = false;
      window.removeEventListener(EVENT_SIGNERS_CONFIG_UPDATED, handleUpdate);
    };
  }, []);

  return config;
}
