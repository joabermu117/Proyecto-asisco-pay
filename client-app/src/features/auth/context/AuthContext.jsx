// client-app/src/features/auth/context/AuthContext.jsx
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  login as apiLogin,
  registerDonor as apiRegisterDonor,
  quickRegisterDonor as apiQuickRegisterDonor,
  getProfile as apiGetProfile,
  cambiarContrasena as apiCambiarContrasena,
  updateMySponsorship as apiUpdateMySponsorship,
} from '../services/authApi.js';
import {
  ROLES,
  userHasAnyRole,
  isUserAdmin,
  isUserRevisorFiscal,
} from '../constants/roles.js';

export const TOKEN_STORAGE_KEY = 'asisco_auth_token';
export const USER_STORAGE_KEY = 'asisco_auth_user';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem(TOKEN_STORAGE_KEY) || null;
    } catch {
      return null;
    }
  });

  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem(USER_STORAGE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const [donor, setDonor] = useState(null);
  const [donations, setDonations] = useState([]);
  const [sponsorships, setSponsorships] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [metrics, setMetrics] = useState({
    totalDonado: 0,
    cantidadDonaciones: 0,
    donacionesAprobadas: 0,
    esPadrinoActivo: false,
    ultimaDonacionFecha: null,
  });
  const [isLoading, setIsLoading] = useState(Boolean(token));

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setDonor(null);
    setDonations([]);
    setSponsorships([]);
    setCertificates([]);
    setMetrics({
      totalDonado: 0,
      cantidadDonaciones: 0,
      donacionesAprobadas: 0,
      esPadrinoActivo: false,
      ultimaDonacionFecha: null,
    });
    try {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const refreshProfile = useCallback(async (overrideToken) => {
    const activeToken = overrideToken || token;
    if (!activeToken) return null;

    try {
      const profileData = await apiGetProfile(activeToken);
      if (profileData) {
        if (profileData.user) {
          setUser(profileData.user);
          try {
            localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profileData.user));
          } catch {
            // ignore
          }
        }
        if (profileData.donor !== undefined) {
          setDonor(profileData.donor);
        }
        if (Array.isArray(profileData.donations)) {
          setDonations(profileData.donations);
        }
        if (Array.isArray(profileData.sponsorships)) {
          setSponsorships(profileData.sponsorships);
        }
        if (Array.isArray(profileData.certificates)) {
          setCertificates(profileData.certificates);
        }
        if (profileData.metrics) {
          setMetrics(profileData.metrics);
        }
      }
      return profileData;
    } catch (err) {
      if (err?.status === 401) {
        logout();
      }
      throw err;
    }
  }, [token, logout]);

  // Auto-hidratación inicial
  useEffect(() => {
    let isMounted = true;

    async function hydrate() {
      if (!token) {
        setIsLoading(false);
        return;
      }

      try {
        await refreshProfile(token);
      } catch {
        // En caso de fallo de red o token inválido
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    hydrate();

    return () => {
      isMounted = false;
    };
  }, []); // Solo al montar

  const login = useCallback(
    async (email, password) => {
      setIsLoading(true);
      try {
        const result = await apiLogin({ email, password });
        const newToken = result?.token;
        const newUser = result?.user;
        const newDonor = result?.donor || null;

        if (!newToken) {
          throw new Error('No pudimos iniciar tu sesión en este momento. Intenta nuevamente.');
        }

        setToken(newToken);
        setUser(newUser);
        setDonor(newDonor);

        try {
          localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
          if (newUser) {
            localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(newUser));
          }
        } catch {
          // ignore
        }

        // Cargar perfil completo en segundo plano
        try {
          await refreshProfile(newToken);
        } catch {
          // Si el perfil detallado falla por latencia, los datos básicos ya están activos
        }

        return result;
      } finally {
        setIsLoading(false);
      }
    },
    [refreshProfile]
  );

  const register = useCallback(
    async (donorData, password) => {
      setIsLoading(true);
      try {
        const payload = {
          ...donorData,
          password,
        };
        const result = await apiRegisterDonor(payload);
        const newToken = result?.token;
        const newUser = result?.user;
        const newDonor = result?.donor || null;

        if (newToken) {
          setToken(newToken);
          setUser(newUser);
          setDonor(newDonor);

          try {
            localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
            if (newUser) {
              localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(newUser));
            }
          } catch {
            // ignore
          }

          try {
            await refreshProfile(newToken);
          } catch {
            // continuar
          }
        }

        return result;
      } finally {
        setIsLoading(false);
      }
    },
    [refreshProfile]
  );

  const quickRegister = useCallback(
    async (donorData) => {
      setIsLoading(true);
      try {
        const result = await apiQuickRegisterDonor(donorData);
        const newToken = result?.token;
        const newUser = result?.user;
        const newDonor = result?.donor || null;

        if (newToken) {
          setToken(newToken);
          setUser(newUser);
          setDonor(newDonor);

          try {
            localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
            if (newUser) {
              localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(newUser));
            }
          } catch {
            // ignore
          }

          try {
            await refreshProfile(newToken);
          } catch {
            // continuar
          }
        }

        return result;
      } finally {
        setIsLoading(false);
      }
    },
    [refreshProfile]
  );

  const changePassword = useCallback(
    async (contrasenaActual, nuevaContrasena) => {
      if (!token) {
        throw new Error('Debe iniciar sesión para cambiar su contraseña');
      }
      return apiCambiarContrasena({ contrasenaActual, nuevaContrasena }, token);
    },
    [token]
  );

  const updateSponsorship = useCallback(
    async (id, data) => {
      if (!token) {
        throw new Error('Debe iniciar sesión para modificar su suscripción');
      }
      const updated = await apiUpdateMySponsorship(id, data, token);
      // Actualizar localmente la lista de suscripciones
      setSponsorships((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ...(updated?.data || updated) } : s))
      );
      // Refrescar perfil completo para sincronizar métricas
      try {
        await refreshProfile(token);
      } catch {
        // ignore
      }
      return updated;
    },
    [token, refreshProfile]
  );

  const hasRole = useCallback(
    (allowedRoles) => userHasAnyRole(user, allowedRoles),
    [user]
  );

  const value = {
    token,
    user,
    donor,
    donations,
    sponsorships,
    certificates,
    metrics,
    isAuthenticated: Boolean(token && user),
    isAdmin: isUserAdmin(user),
    isRevisorFiscal: isUserRevisorFiscal(user),
    hasRole,
    roles: ROLES,
    isLoading,
    login,
    register,
    quickRegister,
    logout,
    changePassword,
    refreshProfile,
    updateSponsorship,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe ser utilizado dentro de un AuthProvider');
  }
  return context;
};

export default AuthContext;
