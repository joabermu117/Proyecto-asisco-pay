// client-app/src/features/auth/pages/DonorAuthPage.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { isUserAdmin, isUserRevisorFiscal } from '../constants/roles.js';
import { lookupDonor } from '../services/authApi.js';
import styles from './DonorAuthPage.module.css';
import {
  LockIcon,
  ShieldIcon,
  CheckCircleIcon,
  HeartIcon,
  ArrowLeftIcon,
} from '../../../components/ui/Icons.jsx';

const VALID_DOC_TYPES = [
  { value: 'CC', label: 'Cédula de Ciudadanía (CC)' },
  { value: 'CE', label: 'Cédula de Extranjería (CE)' },
  { value: 'NIT', label: 'NIT / Empresa' },
  { value: 'PP', label: 'Pasaporte' },
  { value: 'TI', label: 'Tarjeta de Identidad' },
  { value: 'DNI', label: 'DNI Extranjero' },
];

const getDefaultRouteByRole = (loggedUser) => {
  if (isUserAdmin(loggedUser)) return '/admin/inicio';
  if (isUserRevisorFiscal(loggedUser)) return '/admin/certificados';
  return '/mi-cuenta';
};

export const DonorAuthPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { login, register, isAuthenticated, user } = useAuth();

  // Redireccionar si ya está autenticado
  useEffect(() => {
    if (isAuthenticated) {
      const from = location.state?.from?.pathname || getDefaultRouteByRole(user);
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, user, navigate, location]);

  // Tab activo: 'login' | 'activate'
  const initialMode =
    searchParams.get('mode') === 'activate' || searchParams.get('tab') === 'activar'
      ? 'activate'
      : 'login';
  const [activeTab, setActiveTab] = useState(initialMode);

  // Estados de Formulario de Login
  const [loginEmail, setLoginEmail] = useState(searchParams.get('email') || '');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Estados de Activación / Registro Asistido
  const [lookupDocType, setLookupDocType] = useState(
    searchParams.get('docType')?.toUpperCase() || 'CC'
  );
  const [lookupDoc, setLookupDoc] = useState(searchParams.get('doc') || '');
  const [lookupEmail, setLookupEmail] = useState(searchParams.get('email') || '');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [foundDonor, setFoundDonor] = useState(null);

  // Datos para creación de contraseña y activación
  const [regName, setRegName] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regCity, setRegCity] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState('');
  const [regSuccess, setRegSuccess] = useState('');

  // Auto-búsqueda si vienen parámetros en la URL
  useEffect(() => {
    const docParam = searchParams.get('doc');
    const emailParam = searchParams.get('email');
    const docTypeParam = searchParams.get('docType') || 'CC';

    if (activeTab === 'activate' && (docParam || emailParam)) {
      handleLookup({
        documento: docParam,
        tipo_documento: docTypeParam,
        email: emailParam,
      });
    }
  }, []);

  // Manejo de cambio de tab
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setLoginError('');
    setLookupError('');
    setRegError('');
    const nextParams = new URLSearchParams(searchParams);
    if (tab === 'activate') {
      nextParams.set('mode', 'activate');
    } else {
      nextParams.delete('mode');
    }
    setSearchParams(nextParams, { replace: true });
  };

  // 1. Envío de Iniciar Sesión
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');

    if (!loginEmail.trim() || !loginPassword) {
      setLoginError('Por favor ingresa tu correo o identificador y tu contraseña');
      return;
    }

    setLoginLoading(true);
    try {
      const result = await login(loginEmail, loginPassword);
      const target =
        location.state?.from?.pathname || getDefaultRouteByRole(result?.user);
      navigate(target, { replace: true });
    } catch (err) {
      const msg =
        err?.message ||
        'Credenciales incorrectas. Verifica tu correo y contraseña o activa tu cuenta si aún no tienes clave.';
      setLoginError(msg);
    } finally {
      setLoginLoading(false);
    }
  };

  // 2. Búsqueda de donante para activación
  const handleLookup = async (directParams) => {
    setLookupError('');
    setFoundDonor(null);

    const doc = directParams?.documento !== undefined ? directParams.documento : lookupDoc;
    const docType = directParams?.tipo_documento !== undefined ? directParams.tipo_documento : lookupDocType;
    const email = directParams?.email !== undefined ? directParams.email : lookupEmail;

    if (!doc.trim() && !email.trim()) {
      setLookupError('Ingresa tu número de documento o tu correo electrónico para buscar tus datos.');
      return;
    }

    setLookupLoading(true);
    try {
      const result = await lookupDonor({
        documento: doc.trim() || undefined,
        tipo_documento: doc.trim() ? docType : undefined,
        email: email.trim() || undefined,
      });

      if (!result) {
        setLookupError(
          'No encontramos un donante registrado con esos datos. Puedes verificar el número de documento o correo, o ingresar con una nueva cuenta.'
        );
        return;
      }

      setFoundDonor(result);
      setRegName(result.nombre_razon_social || '');
      setLookupEmail(result.correo || '');
      setLookupDoc(result.numero_documento || '');
      setLookupDocType(result.tipo_documento || 'CC');
      setRegPhone(result.celular || '');
      setRegCity(result.ciudad || 'Manizales');

      if (result.hasSecurityAccount) {
        setLookupError(
          `¡Hola ${result.nombre_razon_social}! Tu cuenta ya está activada en ASISCO. Por favor ingresa tu contraseña en la pestaña "Iniciar Sesión".`
        );
      }
    } catch (err) {
      setLookupError(err?.message || 'Error al consultar datos del donante. Inténtalo nuevamente.');
    } finally {
      setLookupLoading(false);
    }
  };

  // Validación de contraseña en tiempo real
  const passCriteria = {
    length: regPassword.length >= 8,
    hasUpper: /[A-Z]/.test(regPassword),
    hasLower: /[a-z]/.test(regPassword),
    hasNumber: /\d/.test(regPassword),
    hasSpecial: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(regPassword),
  };
  const isPasswordValid = Object.values(passCriteria).every(Boolean);

  // 3. Envío de Activación / Creación de Cuenta
  const handleActivateSubmit = async (e) => {
    e.preventDefault();
    setRegError('');
    setRegSuccess('');

    if (!regName.trim()) {
      setRegError('El nombre o razón social es obligatorio');
      return;
    }
    if (!lookupEmail.trim()) {
      setRegError('El correo electrónico es obligatorio');
      return;
    }
    if (!lookupDoc.trim()) {
      setRegError('El número de documento es obligatorio');
      return;
    }
    if (!isPasswordValid) {
      setRegError(
        'La contraseña debe tener mínimo 8 caracteres e incluir mayúsculas, minúsculas, números y un carácter especial.'
      );
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setRegError('Las contraseñas no coinciden. Por favor verifícalas.');
      return;
    }
    if (!acceptedTerms) {
      setRegError('Debes aceptar los términos y condiciones y el tratamiento de datos personales para continuar.');
      return;
    }

    setRegLoading(true);
    try {
      const payload = {
        nombre: regName.trim(),
        email: lookupEmail.trim().toLowerCase(),
        tipo_documento: lookupDocType,
        numero_documento: lookupDoc.trim(),
        tipo_persona: foundDonor?.tipo_persona || (lookupDocType === 'NIT' ? 'JURIDICA' : 'NATURAL'),
        celular: regPhone.trim() || undefined,
        ciudad: regCity.trim() || undefined,
      };

      await register(payload, regPassword);
      setRegSuccess('¡Cuenta activada con éxito! Redireccionando a tu portal...');
      setTimeout(() => {
        navigate('/mi-cuenta', { replace: true });
      }, 900);
    } catch (err) {
      setRegError(err?.message || 'Error al activar tu cuenta. Inténtalo nuevamente.');
    } finally {
      setRegLoading(false);
    }
  };

  return (
    <div className={styles.pageContainer}>
      <div className={styles.authCard}>
        {/* Encabezado */}
        <div className={styles.cardHeader}>
          <div className={styles.headerIcon}>
            <ShieldIcon size={26} strokeWidth={2} />
          </div>
          <h1 className={styles.cardTitle}>Portal del Donante</h1>
          <p className={styles.cardSubtitle}>
            Gestiona tus donaciones, consulta y descarga certificados tributarios y autogestiona tu
            Plan Padrino.
          </p>
        </div>

        {/* Pestañas */}
        <div className={styles.tabsNav} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'login'}
            className={`${styles.tabBtn} ${activeTab === 'login' ? styles.tabBtnActive : ''}`}
            onClick={() => handleTabChange('login')}
          >
            <LockIcon size={16} /> Iniciar Sesión
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'activate'}
            className={`${styles.tabBtn} ${activeTab === 'activate' ? styles.tabBtnActive : ''}`}
            onClick={() => handleTabChange('activate')}
          >
            <HeartIcon size={16} /> Activar Cuenta
          </button>
        </div>

        {/* ===================== TAB 1: INICIAR SESIÓN ===================== */}
        {activeTab === 'login' && (
          <div className={styles.cardBody}>
            {loginError && (
              <div className={styles.alertError} role="alert">
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} noValidate>
              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="login-email">
                  Correo electrónico o identificador
                </label>
                <div className={styles.inputWrapper}>
                  <input
                    id="login-email"
                    type="email"
                    className={styles.input}
                    placeholder="ejemplo@correo.com"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    required
                    autoComplete="username"
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="login-password">
                  Contraseña
                </label>
                <div className={styles.inputWrapper}>
                  <input
                    id="login-password"
                    type={showLoginPassword ? 'text' : 'password'}
                    className={styles.input}
                    placeholder="Tu contraseña registrada"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className={styles.togglePassBtn}
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={showLoginPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  >
                    {showLoginPassword ? 'Ocultar' : 'Ver'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className={styles.submitBtn}
                disabled={loginLoading}
                id="btn-login-submit"
              >
                {loginLoading ? 'Iniciando sesión...' : 'Ingresar a mi cuenta'}
              </button>
            </form>
          </div>
        )}

        {/* ===================== TAB 2: ACTIVAR CUENTA ===================== */}
        {activeTab === 'activate' && (
          <div className={styles.cardBody}>
            {lookupError && (
              <div className={styles.alertError} role="alert">
                <span>{lookupError}</span>
              </div>
            )}
            {regError && (
              <div className={styles.alertError} role="alert">
                <span>{regError}</span>
              </div>
            )}
            {regSuccess && (
              <div className={styles.alertSuccess} role="status">
                <CheckCircleIcon size={18} />
                <span>{regSuccess}</span>
              </div>
            )}

            {/* Paso 1: Búsqueda del Donante si no se ha encontrado */}
            {!foundDonor && (
              <div>
                <p className={styles.cardSubtitle} style={{ marginBottom: '18px' }}>
                  Si ya realizaste donaciones previas o apoyas el Plan Padrino, busca tu registro por
                  documento o correo para activar tu contraseña.
                </p>

                <div className={styles.formGroup}>
                  <label className={styles.label}>Tipo de documento</label>
                  <select
                    className={styles.select}
                    value={lookupDocType}
                    onChange={(e) => setLookupDocType(e.target.value)}
                  >
                    {VALID_DOC_TYPES.map((dt) => (
                      <option key={dt.value} value={dt.value}>
                        {dt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="lookup-doc">
                    Número de documento
                  </label>
                  <input
                    id="lookup-doc"
                    type="text"
                    className={styles.input}
                    placeholder="Ej. 1053829104"
                    value={lookupDoc}
                    onChange={(e) => setLookupDoc(e.target.value)}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="lookup-email">
                    O por correo electrónico
                  </label>
                  <input
                    id="lookup-email"
                    type="email"
                    className={styles.input}
                    placeholder="donante@ejemplo.com"
                    value={lookupEmail}
                    onChange={(e) => setLookupEmail(e.target.value)}
                  />
                </div>

                <button
                  type="button"
                  className={styles.submitBtn}
                  disabled={lookupLoading}
                  onClick={() => handleLookup()}
                  id="btn-lookup-donor"
                >
                  {lookupLoading ? 'Consultando datos...' : 'Buscar mis datos de donante'}
                </button>
              </div>
            )}

            {/* Paso 2: Si ya fue encontrado el donante */}
            {foundDonor && (
              <div>
                <div className={styles.foundCard}>
                  <div className={styles.foundHeader}>
                    <span className={styles.foundName}>{foundDonor.nombre_razon_social}</span>
                    <span className={styles.foundBadge}>
                      {foundDonor.tipo_documento} {foundDonor.numero_documento}
                    </span>
                  </div>
                  <div className={styles.foundDetail}>
                    Correo: {foundDonor.correo}
                    {foundDonor.isReturningDonor && ' · Donante recurrente verificado'}
                    {foundDonor.hasActiveSponsorship && ' · Suscriptor Plan Padrino'}
                  </div>
                </div>

                {foundDonor.hasSecurityAccount ? (
                  <div>
                    <button
                      type="button"
                      className={styles.submitBtn}
                      onClick={() => {
                        setLoginEmail(foundDonor.correo);
                        handleTabChange('login');
                      }}
                    >
                      Ir a Iniciar Sesión con mi contraseña
                    </button>
                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      onClick={() => setFoundDonor(null)}
                    >
                      Buscar con otro documento
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleActivateSubmit} noValidate>
                    <div className={styles.formGroup}>
                      <label className={styles.label} htmlFor="reg-name">
                        Nombre completo o Razón social
                      </label>
                      <input
                        id="reg-name"
                        type="text"
                        className={styles.input}
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        required
                      />
                    </div>

                    <div className={styles.gridRow}>
                      <div className={styles.formGroup}>
                        <label className={styles.label} htmlFor="reg-phone">
                          Teléfono celular
                        </label>
                        <input
                          id="reg-phone"
                          type="tel"
                          className={styles.input}
                          placeholder="Ej. 3001234567"
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.label} htmlFor="reg-city">
                          Ciudad
                        </label>
                        <input
                          id="reg-city"
                          type="text"
                          className={styles.input}
                          placeholder="Ej. Manizales"
                          value={regCity}
                          onChange={(e) => setRegCity(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.label} htmlFor="reg-password">
                        Crea tu contraseña de acceso
                      </label>
                      <div className={styles.inputWrapper}>
                        <input
                          id="reg-password"
                          type={showRegPassword ? 'text' : 'password'}
                          className={`${styles.input} ${
                            regPassword && !isPasswordValid ? styles.inputError : ''
                          }`}
                          placeholder="Mínimo 8 caracteres"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          required
                          autoComplete="new-password"
                        />
                        <button
                          type="button"
                          className={styles.togglePassBtn}
                          onClick={() => setShowRegPassword((prev) => !prev)}
                        >
                          {showRegPassword ? 'Ocultar' : 'Ver'}
                        </button>
                      </div>

                      {/* Reglas de contraseña */}
                      <div className={styles.passRules}>
                        <div className={styles.passRulesTitle}>Requisitos de seguridad:</div>
                        <div
                          className={`${styles.ruleItem} ${
                            passCriteria.length ? styles.ruleValid : ''
                          }`}
                        >
                          {passCriteria.length ? '✓' : '•'} Al menos 8 caracteres
                        </div>
                        <div
                          className={`${styles.ruleItem} ${
                            passCriteria.hasUpper ? styles.ruleValid : ''
                          }`}
                        >
                          {passCriteria.hasUpper ? '✓' : '•'} Una letra mayúscula
                        </div>
                        <div
                          className={`${styles.ruleItem} ${
                            passCriteria.hasLower ? styles.ruleValid : ''
                          }`}
                        >
                          {passCriteria.hasLower ? '✓' : '•'} Una letra minúscula
                        </div>
                        <div
                          className={`${styles.ruleItem} ${
                            passCriteria.hasNumber ? styles.ruleValid : ''
                          }`}
                        >
                          {passCriteria.hasNumber ? '✓' : '•'} Al menos un número
                        </div>
                        <div
                          className={`${styles.ruleItem} ${
                            passCriteria.hasSpecial ? styles.ruleValid : ''
                          }`}
                        >
                          {passCriteria.hasSpecial ? '✓' : '•'} Un carácter especial (!@#$%^&*)
                        </div>
                      </div>
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.label} htmlFor="reg-confirm">
                        Confirmar contraseña
                      </label>
                      <input
                        id="reg-confirm"
                        type={showRegPassword ? 'text' : 'password'}
                        className={styles.input}
                        placeholder="Repite tu contraseña"
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        required
                        autoComplete="new-password"
                      />
                    </div>

                    <div className={styles.checkboxGroup}>
                      <input
                        id="reg-terms"
                        type="checkbox"
                        className={styles.checkbox}
                        checked={acceptedTerms}
                        onChange={(e) => setAcceptedTerms(e.target.checked)}
                        required
                      />
                      <label htmlFor="reg-terms" className={styles.checkboxLabel}>
                        Acepto los términos y autorizo el tratamiento de mis datos personales
                        conforme a la política de privacidad de la Fundación ASISCO.
                      </label>
                    </div>

                    <button
                      type="submit"
                      className={styles.submitBtn}
                      disabled={regLoading || !isPasswordValid || !acceptedTerms}
                      id="btn-activate-submit"
                    >
                      {regLoading ? 'Activando cuenta...' : 'Activar mi cuenta e ingresar'}
                    </button>

                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      onClick={() => setFoundDonor(null)}
                    >
                      Buscar con otro documento
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}

        {/* Pie de tarjeta con accesos */}
        <div className={styles.cardFooter}>
          {activeTab === 'login' ? (
            <span>
              ¿Primera vez o tienes aportes anteriores?{' '}
              <button
                type="button"
                className={styles.footerLink}
                onClick={() => handleTabChange('activate')}
              >
                Activa tu cuenta aquí
              </button>
            </span>
          ) : (
            <span>
              ¿Ya tienes contraseña creada?{' '}
              <button
                type="button"
                className={styles.footerLink}
                onClick={() => handleTabChange('login')}
              >
                Inicia sesión aquí
              </button>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default DonorAuthPage;
