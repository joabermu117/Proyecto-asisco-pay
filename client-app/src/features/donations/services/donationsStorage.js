import { useState, useEffect, useMemo } from 'react';
import {
  fetchDonations,
  fetchSystemConfig,
  fetchInitiativesSummary,
} from '../../admin/services/adminApi.js';

/**
 * Persistencia: la configuración institucional (WhatsApp, iniciativas/meta de recaudo,
 * firmantes) vive en PostgreSQL vía ms-donations y se consulta siempre desde el backend.
 * Aquí solo se conserva un caché local de donaciones para el modo sin conexión del panel admin.
 */
export const STORAGE_KEY_DONATIONS = 'asisco_donations_data';

export const EVENT_DONATIONS_UPDATED = 'asisco:donations-updated';
export const EVENT_WHATSAPP_UPDATED = 'asisco:whatsapp-updated';
export const EVENT_INITIATIVES_UPDATED = 'asisco:initiatives-updated';

/** Valor de respaldo (solo en memoria) mientras llega la configuración del backend. */
export const DEFAULT_WHATSAPP_NUMBER = '3002675041';
export const DEFAULT_INITIAL_DONATIONS = [
  {
    id: 'don-1',
    donante_id: 'usr-1',
    monto: 100000,
    tipo: 'RECURRENTE_PADRINO',
    referencia: 'ASISCO-PAD-1001',
    medio_pago: 'WOMPI',
    estado_transaccion: 'APROBADA',
    createdAt: '2026-09-20T10:00:00.000Z',
    requiere_certificado: true,
    donante: {
      nombre_razon_social: 'María Fernanda López',
      correo: 'mflopez@gmail.com',
      tipo_documento: 'CC',
      numero_documento: '1053774210',
    },
  },
  {
    id: 'don-2',
    donante_id: 'usr-2',
    monto: 50000,
    tipo: 'RECURRENTE_PADRINO',
    referencia: 'ASISCO-PAD-1002',
    medio_pago: 'WOMPI',
    estado_transaccion: 'APROBADA',
    createdAt: '2026-09-19T14:30:00.000Z',
    requiere_certificado: false,
    donante: {
      nombre_razon_social: 'Carlos Andrés Gómez',
      correo: 'carlos.gomez@empresa.co',
      tipo_documento: 'CC',
      numero_documento: '75091334',
    },
  },
  {
    id: 'don-3',
    donante_id: 'usr-3',
    monto: 30000,
    tipo: 'MONETARIA',
    referencia: 'ASISCO-MON-1003',
    medio_pago: 'PSE',
    estado_transaccion: 'APROBADA',
    createdAt: '2026-09-18T09:15:00.000Z',
    requiere_certificado: true,
    donante: {
      nombre_razon_social: 'Ana Lucía Torres',
      correo: 'aluciat@hotmail.com',
      tipo_documento: 'CC',
      numero_documento: '30312908',
    },
  },
  {
    id: 'don-4',
    donante_id: 'usr-4',
    monto: 200000,
    tipo: 'MONETARIA',
    referencia: 'ASISCO-MON-1004',
    medio_pago: 'TRANSFERENCIA',
    estado_transaccion: 'APROBADA',
    createdAt: '2026-09-17T11:20:00.000Z',
    requiere_certificado: true,
    donante: {
      nombre_razon_social: 'Empresas Grupo TechCo S.A.',
      correo: 'donaciones@techco.com.co',
      tipo_documento: 'NIT',
      numero_documento: '900654321-8',
    },
  },
  {
    id: 'don-5',
    donante_id: 'usr-5',
    monto: 20000,
    tipo: 'RECURRENTE_PADRINO',
    referencia: 'ASISCO-PAD-1005',
    medio_pago: 'WOMPI',
    estado_transaccion: 'PENDIENTE',
    createdAt: '2026-09-16T16:45:00.000Z',
    requiere_certificado: false,
    donante: {
      nombre_razon_social: 'Roberto Silva Peña',
      correo: 'rsilva@outlook.com',
      tipo_documento: 'CC',
      numero_documento: '10245881',
    },
  },
  {
    id: 'don-6',
    donante_id: 'usr-6',
    monto: 50000,
    tipo: 'MONETARIA',
    referencia: 'ASISCO-MON-1006',
    medio_pago: 'NEQUI',
    estado_transaccion: 'APROBADA',
    createdAt: '2026-09-15T08:00:00.000Z',
    requiere_certificado: false,
    donante: {
      nombre_razon_social: 'Diana Castellanos',
      correo: 'dcastellanos@correo.co',
      tipo_documento: 'CC',
      numero_documento: '24331095',
    },
  },
  {
    id: 'don-7',
    donante_id: 'usr-7',
    monto: 60000,
    tipo: 'RECURRENTE_PADRINO',
    referencia: 'ASISCO-PAD-1007',
    medio_pago: 'WOMPI',
    estado_transaccion: 'APROBADA',
    createdAt: '2026-09-14T12:00:00.000Z',
    requiere_certificado: true,
    donante: {
      nombre_razon_social: 'Julián Mauricio Restrepo',
      correo: 'jrestrepo@manizales.co',
      tipo_documento: 'CC',
      numero_documento: '75102445',
    },
  },
  {
    id: 'don-8',
    donante_id: 'usr-8',
    monto: 45000,
    tipo: 'MONETARIA',
    referencia: 'ASISCO-MON-1008',
    medio_pago: 'DAVIPLATA',
    estado_transaccion: 'APROBADA',
    createdAt: '2026-09-12T15:10:00.000Z',
    requiere_certificado: false,
    donante: {
      nombre_razon_social: 'Paola Andrea Aristizábal',
      correo: 'paola.aristizabal@correo.co',
      tipo_documento: 'CC',
      numero_documento: '1053812009',
    },
  },
  {
    id: 'don-9',
    donante_id: 'usr-9',
    monto: 50000,
    tipo: 'MONETARIA',
    referencia: 'ASISCO-MON-1009',
    medio_pago: 'TRANSFERENCIA',
    estado_transaccion: 'APROBADA',
    createdAt: '2026-09-10T17:30:00.000Z',
    requiere_certificado: true,
    donante: {
      nombre_razon_social: 'Fundación Café Solidario',
      correo: 'contacto@cafesolidario.org',
      tipo_documento: 'NIT',
      numero_documento: '890804119-2',
    },
  },
  {
    id: 'don-10',
    donante_id: 'usr-10',
    monto: 40000,
    tipo: 'RECURRENTE_PADRINO',
    referencia: 'ASISCO-PAD-1010',
    medio_pago: 'WOMPI',
    estado_transaccion: 'PENDIENTE',
    createdAt: '2026-09-08T18:00:00.000Z',
    requiere_certificado: false,
    donante: {
      nombre_razon_social: 'Luis Hernando Mejía',
      correo: 'lhmejia@outlook.com',
      tipo_documento: 'CC',
      numero_documento: '15904221',
    },
  },
  {
    id: 'esp-1',
    donante_id: 'usr-ca',
    tipo: 'EN_ESPECIE',
    referencia: 'ESP-2026-001',
    descripcion_especie: '15 colchones ortopédicos clínicos',
    estado_entrega: 'PENDIENTE_RECEPCION',
    estado_transaccion: 'PENDIENTE',
    createdAt: '2026-01-28T10:00:00.000Z',
    donante: {
      nombre_razon_social: 'Comercializadora Andina SAS',
      correo: 'logistica@comercializadoraandina.co',
      tipo_documento: 'NIT',
      numero_documento: '900418112-4',
    },
  },
  {
    id: 'esp-2',
    donante_id: 'usr-de',
    tipo: 'EN_ESPECIE',
    referencia: 'ESP-2026-002',
    descripcion_especie: '20 colchones semi-ortopédicos',
    estado_entrega: 'ENTREGADO_COMUNIDAD',
    estado_transaccion: 'ENTREGADA',
    createdAt: '2026-01-18T10:00:00.000Z',
    donante: {
      nombre_razon_social: 'Distribuciones La Esperanza SAS',
      correo: 'rse@laesperanza.com.co',
      tipo_documento: 'NIT',
      numero_documento: '890801554-1',
    },
  },
];

export function cleanWhatsAppNumber(raw) {
  if (!raw) return '573002675041';
  const digits = String(raw).replace(/\D/g, '');
  if (!digits) return '573002675041';
  if (digits.length === 10) return `57${digits}`;
  return digits;
}

export function formatWhatsAppLink(
  rawNumber,
  defaultMessage = '¡Hola! Quiero información sobre la Fundación ASISCO y cómo apoyar.'
) {
  const clean = cleanWhatsAppNumber(rawNumber);
  const textParam = defaultMessage ? `?text=${encodeURIComponent(defaultMessage)}` : '';
  return `https://wa.me/${clean}${textParam}`;
}

export function getStoredDonations() {
  if (typeof window === 'undefined') return DEFAULT_INITIAL_DONATIONS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DONATIONS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Error reading stored donations:', err);
  }
  return DEFAULT_INITIAL_DONATIONS;
}

export function saveStoredDonations(donations) {
  if (!Array.isArray(donations)) return;
  try {
    localStorage.setItem(STORAGE_KEY_DONATIONS, JSON.stringify(donations));
  } catch (err) {
    console.warn('Error saving donations:', err);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(EVENT_DONATIONS_UPDATED, { detail: donations })
    );
  }
}

export function formatCopCurrency(val) {
  return `$ ${Number(val || 0).toLocaleString('es-CO')}`;
}

/**
 * Número de WhatsApp institucional, leído desde la tabla SystemConfig (PostgreSQL).
 * Se revalida al montar y cuando el admin lo actualiza en la misma sesión.
 */
export function useWhatsAppContact() {
  const [whatsappNumber, setWhatsappNumber] = useState(DEFAULT_WHATSAPP_NUMBER);

  useEffect(() => {
    let isMounted = true;

    fetchSystemConfig()
      .then((cfg) => {
        if (isMounted && cfg && cfg.whatsapp_number) {
          setWhatsappNumber(String(cfg.whatsapp_number).trim());
        }
      })
      .catch(() => {});

    const handleUpdate = (e) => {
      if (e?.detail) setWhatsappNumber(String(e.detail).trim());
    };

    window.addEventListener(EVENT_WHATSAPP_UPDATED, handleUpdate);
    return () => {
      isMounted = false;
      window.removeEventListener(EVENT_WHATSAPP_UPDATED, handleUpdate);
    };
  }, []);

  const whatsappLink = useMemo(() => formatWhatsAppLink(whatsappNumber), [whatsappNumber]);

  return {
    whatsappNumber,
    whatsappLink,
    cleanNumber: cleanWhatsAppNumber(whatsappNumber),
  };
}

/**
 * Progreso de recaudo público: meta y recaudado provienen de las iniciativas ACTIVAS
 * (tabla FundraisingInitiative), agregadas en PostgreSQL por GET /api/initiatives/summary.
 */
export function useFundraisingProgress() {
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const refresh = () => {
      fetchInitiativesSummary()
        .then((data) => {
          if (isMounted && data && typeof data.meta_total === 'number') setSummary(data);
        })
        .catch(() => {})
        .finally(() => {
          if (isMounted) setIsLoading(false);
        });
    };

    refresh();
    window.addEventListener(EVENT_INITIATIVES_UPDATED, refresh);
    return () => {
      isMounted = false;
      window.removeEventListener(EVENT_INITIATIVES_UPDATED, refresh);
    };
  }, []);

  const goal = summary?.meta_total ?? 0;
  const recaudado = summary?.total_recaudado ?? 0;
  const percentage = summary?.porcentaje_avance ?? 0;
  const clampedPercentage = summary?.porcentaje_clamped ?? 0;

  return {
    goal,
    recaudado,
    percentage,
    clampedPercentage,
    formattedGoal: formatCopCurrency(goal),
    formattedRecaudado: formatCopCurrency(recaudado),
    initiatives: summary?.iniciativas ?? [],
    hasActiveInitiatives: (summary?.iniciativas_activas ?? 0) > 0,
    isLoading,
    currentYear: new Date().getFullYear(),
  };
}
