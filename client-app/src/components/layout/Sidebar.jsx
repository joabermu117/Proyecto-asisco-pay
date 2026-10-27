import React from 'react';
import AsiscoLogo from '../ui/AsiscoLogo.jsx';
import {
  HomeIcon,
  DollarIcon,
  GiftIcon,
  UsersIcon,
  HeartIcon,
  CertificateIcon,
  SettingsIcon,
} from '../ui/Icons.jsx';
import './Sidebar.css';

export const SIDEBAR_ITEMS = [
  { id: 'inicio', label: 'Inicio', icon: HomeIcon },
  { id: 'donaciones', label: 'Donaciones', icon: DollarIcon },
  { id: 'especie', label: 'En especie', icon: GiftIcon, badge: 2 },
  { id: 'voluntariado', label: 'Voluntariado', icon: UsersIcon, badge: 2 },
  { id: 'padrinos', label: 'Padrinos', icon: HeartIcon },
  { id: 'certificados', label: 'Certificados', icon: CertificateIcon },
  { id: 'configuracion', label: 'Configuración', icon: SettingsIcon },
];

const Sidebar = ({ activeItem, onSelectItem }) => {
  return (
    <aside className="asisco-sidebar" aria-label="Menú administrativo principal">
      <div className="asisco-sidebar__brand" onClick={() => onSelectItem('donaciones')}>
        <AsiscoLogo size="md" />
      </div>

      <nav className="asisco-sidebar__nav">
        <ul className="asisco-sidebar__list">
          {SIDEBAR_ITEMS.map((item) => {
            const IconComponent = item.icon;
            const isActive = activeItem === item.id;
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
                  {item.badge && (
                    <span className="asisco-sidebar__badge">{item.badge}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="asisco-sidebar__footer">
        <div className="asisco-sidebar__org-card">
          <span className="asisco-sidebar__org-tag">ESAL · Ley 1819</span>
          <p className="asisco-sidebar__org-name">ASISCO Manizales</p>
          <p className="asisco-sidebar__org-nit">NIT 830.500.388-9</p>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
