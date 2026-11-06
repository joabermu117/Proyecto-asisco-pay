import { useState, useEffect, useMemo } from 'react';
import { fetchDonations } from '../../admin/services/adminApi.js';

export const STORAGE_KEY_ANNUAL_GOAL = 'asisco_annual_goal_target';
export const STORAGE_KEY_DONATIONS = 'asisco_donations_data';
export const STORAGE_KEY_SIGNERS = 'asisco_signers_config';
export const STORAGE_KEY_WHATSAPP = 'asisco_whatsapp_number';

export const EVENT_GOAL_UPDATED = 'asisco:annual-goal-updated';
export const EVENT_DONATIONS_UPDATED = 'asisco:donations-updated';
export const EVENT_WHATSAPP_UPDATED = 'asisco:whatsapp-updated';

export const DEFAULT_ANNUAL_GOAL = 60000000;
export const DEFAULT_WHATSAPP_NUMBER = '3104567890';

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

export function getStoredAnnualGoal() {
  if (typeof window === 'undefined') return DEFAULT_ANNUAL_GOAL;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ANNUAL_GOAL);
    if (raw !== null && !isNaN(Number(raw)) && Number(raw) > 0) {
      return Number(raw);
    }
  } catch (err) {
    console.warn('Error reading stored annual goal:', err);
  }
  return DEFAULT_ANNUAL_GOAL;
}

export function saveStoredAnnualGoal(amount) {
  const numeric = Number(amount);
  if (isNaN(numeric) || numeric <= 0) return;
  try {
    localStorage.setItem(STORAGE_KEY_ANNUAL_GOAL, String(numeric));
  } catch (err) {
    console.warn('Error saving annual goal:', err);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(EVENT_GOAL_UPDATED, { detail: numeric })
    );
  }
}

export function cleanWhatsAppNumber(raw) {
  if (!raw) return '573104567890';
  const digits = String(raw).replace(/\D/g, '');
  if (!digits) return '573104567890';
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

export function getStoredWhatsApp() {
  if (typeof window === 'undefined') return DEFAULT_WHATSAPP_NUMBER;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_WHATSAPP);
    if (raw && raw.trim()) {
      return raw.trim();
    }
  } catch (err) {
    console.warn('Error reading stored whatsapp:', err);
  }
  return DEFAULT_WHATSAPP_NUMBER;
}

export function saveStoredWhatsApp(number) {
  if (!number) return;
  const str = String(number).trim();
  try {
    localStorage.setItem(STORAGE_KEY_WHATSAPP, str);
  } catch (err) {
    console.warn('Error saving whatsapp:', err);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(EVENT_WHATSAPP_UPDATED, { detail: str })
    );
  }
}

export function useWhatsAppContact() {
  const [whatsappNumber, setWhatsappNumber] = useState(() => getStoredWhatsApp());

  useEffect(() => {
    const handleUpdate = (e) => {
      if (e?.detail) {
        setWhatsappNumber(String(e.detail).trim());
      } else {
        setWhatsappNumber(getStoredWhatsApp());
      }
    };

    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY_WHATSAPP) {
        setWhatsappNumber(getStoredWhatsApp());
      }
    };

    window.addEventListener(EVENT_WHATSAPP_UPDATED, handleUpdate);
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener(EVENT_WHATSAPP_UPDATED, handleUpdate);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const whatsappLink = useMemo(() => formatWhatsAppLink(whatsappNumber), [whatsappNumber]);

  return {
    whatsappNumber,
    whatsappLink,
    cleanNumber: cleanWhatsAppNumber(whatsappNumber),
  };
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

export function calculateTotalRecaudado(donations = []) {
  if (!Array.isArray(donations)) return 0;
  return donations
    .filter((d) => {
      const status = String(d.estado_transaccion || d.estado || '').toUpperCase();
      return (
        status === 'APROBADA' ||
        status === 'ENTREGADA' ||
        status === 'ACTIVO' ||
        status === 'ACTIVA' ||
        (!d.estado_transaccion && !d.estado && Number(d.monto) > 0)
      );
    })
    .reduce((sum, d) => {
      const amount = Number(d.monto || d.cuota_mensual || 0);
      return sum + (isNaN(amount) ? 0 : amount);
    }, 0);
}

export function formatCopCurrency(val) {
  return `$ ${Number(val || 0).toLocaleString('es-CO')}`;
}

/**
 * Hook reutilizable para obtener y sincronizar la Meta Anual de Recaudación
 * y el total real recaudado según las donaciones recibidas.
 */
export function useAnnualGoal() {
  const [goal, setGoal] = useState(() => getStoredAnnualGoal());
  const [donations, setDonations] = useState(() => getStoredDonations());
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const refreshData = async () => {
      setIsLoading(true);
      try {
        const remote = await fetchDonations().catch(() => null);
        if (isMounted && Array.isArray(remote) && remote.length > 0) {
          setDonations(remote);
          saveStoredDonations(remote);
        } else if (isMounted) {
          setDonations(getStoredDonations());
        }
      } catch {
        if (isMounted) {
          setDonations(getStoredDonations());
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    refreshData();

    const handleGoalUpdate = (e) => {
      if (e?.detail) {
        setGoal(Number(e.detail));
      } else {
        setGoal(getStoredAnnualGoal());
      }
    };

    const handleDonationsUpdate = (e) => {
      if (Array.isArray(e?.detail)) {
        setDonations(e.detail);
      } else {
        setDonations(getStoredDonations());
      }
    };

    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY_ANNUAL_GOAL) {
        setGoal(getStoredAnnualGoal());
      } else if (e.key === STORAGE_KEY_DONATIONS) {
        setDonations(getStoredDonations());
      }
    };

    window.addEventListener(EVENT_GOAL_UPDATED, handleGoalUpdate);
    window.addEventListener(EVENT_DONATIONS_UPDATED, handleDonationsUpdate);
    window.addEventListener('storage', handleStorage);

    return () => {
      isMounted = false;
      window.removeEventListener(EVENT_GOAL_UPDATED, handleGoalUpdate);
      window.removeEventListener(EVENT_DONATIONS_UPDATED, handleDonationsUpdate);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const recaudado = useMemo(() => calculateTotalRecaudado(donations), [donations]);

  const percentage = useMemo(() => {
    if (!goal || goal <= 0) return 0;
    return Math.round((recaudado / goal) * 100);
  }, [recaudado, goal]);

  const clampedPercentage = useMemo(() => {
    return Math.min(100, Math.max(0, percentage));
  }, [percentage]);

  return {
    goal,
    recaudado,
    percentage,
    clampedPercentage,
    formattedGoal: formatCopCurrency(goal),
    formattedRecaudado: formatCopCurrency(recaudado),
    isLoading,
    currentYear: new Date().getFullYear(),
  };
}
