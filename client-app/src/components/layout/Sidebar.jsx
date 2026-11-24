import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AsiscoLogo from '../ui/AsiscoLogo.jsx';
import {
  HomeIcon,
  DollarIcon,
  UsersIcon,
  HeartIcon,
  CameraIcon,
  ChatBubbleIcon,
  CertificateIcon,
  TargetIcon,
  SettingsIcon,
} from '../ui/Icons.jsx';
import { useAuth } from '../../features/auth/context/AuthContext.jsx';
import {
  isUserAdmin,
  isUserRevisorFiscal,
} from '../../features/auth/constants/roles.js';
import './Sidebar.css';

export const SIDEBAR_ITEMS = [
  { id: 'inicio', path: '/admin/inicio', label: 'Inicio', icon: HomeIcon },
  { id: 'donaciones', path: '/admin/donaciones', label: 'Donaciones', icon: DollarIcon },
  { id: 'donantes', path: '/admin/donantes', label: 'Donantes', icon: UsersIcon },
  { id: 'padrinos', path: '/admin/padrinos', label: 'Padrinos', icon: HeartIcon },
  { id: 'evidencias', path: '/admin/evidencias', label: 'Evidencias', icon: CameraIcon },
  { id: 'mensajes', path: '/admin/mensajes', label: 'Mensajes', icon: ChatBubbleIcon },
  { id: 'certificados', path: '/admin/certificados', label: 'Certificados', icon: CertificateIcon },
  { id: 'iniciativas', path: '/admin/iniciativas', label: 'Iniciativas', icon: TargetIcon },
];

const Sidebar = ({ activeItem, onSelectItem, badges = {} }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const isAdmin = isUserAdmin(user);
  const isRevisor = isUserRevisorFiscal(user);
  const isOnlyRevisor = !isAdmin && isRevisor;

  const visibleItems = isOnlyRevisor
    ? SIDEBAR_ITEMS.filter((item) => item.id === 'certificados')
    : SIDEBAR_ITEMS;

  const brandTarget = isOnlyRevisor ? 'certificados' : 'inicio';
  const isConfigActive = activeItem === 'configuracion';
  const displayName =
    user?.nombre || user?.name || user?.correo || user?.email || 'Usuario';
  const roleLabel = isOnlyRevisor ? 'Revisoría Fiscal' : 'Administración';

  const handleLogout = () => {
    logout();
    navigate('/iniciar-sesion');
  };

  return (
    <aside className="asisco-sidebar" aria-label="Menú administrativo principal">
      <div
        className="asisco-sidebar__brand"
        onClick={() => onSelectItem(brandTarget)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectItem(brandTarget);
          }
        }}
        aria-label={
          isOnlyRevisor
            ? 'Ir a certificados de donación'
            : 'Ir al inicio del panel administrativo'
        }
      >
        <AsiscoLogo size="md" />
      </div>

      <nav className="asisco-sidebar__nav">
        <ul className="asisco-sidebar__list">
          {visibleItems.map((item) => {
            const IconComponent = item.icon;
            const isActive = activeItem === item.id;
            const badgeCount = badges[item.id];
            return (
              <li key={item.id} className="asisco-sidebar__item">
                <button
                  type="button"
                  className={`asisco-sidebar__link ${
                    isActive ? 'asisco-sidebar__link--active' : ''
                  }`}
                  onClick={() => onSelectItem(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <span className="asisco-sidebar__icon">
                    <IconComponent size={20} />
                  </span>
                  <span className="asisco-sidebar__label">{item.label}</span>
                  {badgeCount > 0 && (
                    <span className="asisco-sidebar__badge">{badgeCount}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="asisco-sidebar__footer">
        <button
          type="button"
          className={`asisco-sidebar__config-btn ${
            isConfigActive ? 'asisco-sidebar__config-btn--active' : ''
          }`}
          onClick={() => onSelectItem('configuracion')}
          aria-current={isConfigActive ? 'page' : undefined}
        >
          <span className="asisco-sidebar__icon">
            <SettingsIcon size={18} />
          </span>
          <span className="asisco-sidebar__label">
            {isOnlyRevisor ? 'Mi Firma' : 'Configuración'}
          </span>
        </button>

        <div className="asisco-sidebar__user-card">
          <p className="asisco-sidebar__user-name" title={displayName}>
            {displayName}
          </p>
          <span className="asisco-sidebar__user-role">{roleLabel}</span>
          <div className="asisco-sidebar__utility-links">
            <Link to="/" className="asisco-sidebar__public-link">
              Ir al sitio público
            </Link>
            <button
              type="button"
              className="asisco-sidebar__logout-btn"
              onClick={handleLogout}
            >
              Cerrar sesión
            </button>
          </div>
        </div>

        <div className="asisco-sidebar__org-card">
          <span className="asisco-sidebar__org-tag">ESAL · Ley 1819</span>
          <p className="asisco-sidebar__org-name">Fundación ASISCO UP</p>
          <p className="asisco-sidebar__org-nit">NIT 830.500.388-9</p>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
