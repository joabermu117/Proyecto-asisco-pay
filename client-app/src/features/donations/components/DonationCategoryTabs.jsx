import React from 'react';
import { DollarIcon, GiftIcon, UsersIcon } from '../../../components/ui/Icons.jsx';
import './DonationCategoryTabs.css';

const DonationCategoryTabs = ({ activeTab, onChangeTab, counts = {} }) => {
  const tabs = [
    {
      id: 'monetarias',
      label: 'Donaciones Monetarias',
      icon: DollarIcon,
      badge: counts.monetarias ?? null,
      badgeClass: 'asisco-donation-tab__badge--teal',
    },
    {
      id: 'especie',
      label: 'Donaciones en Especie',
      icon: GiftIcon,
      badge: counts.especie ?? null,
      badgeClass: 'asisco-donation-tab__badge--amber',
    },
    {
      id: 'servicios',
      label: 'Voluntariado y Servicios',
      icon: UsersIcon,
      badge: counts.servicios ?? 2,
      badgeClass: 'asisco-donation-tab__badge--teal',
    },
  ];

  return (
    <div className="asisco-donation-tabs" role="tablist" aria-label="Categorías de donación">
      {tabs.map((tab) => {
        const IconComponent = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`asisco-donation-tab ${
              isActive ? 'asisco-donation-tab--active' : ''
            }`}
            onClick={() => onChangeTab(tab.id)}
          >
            <span className="asisco-donation-tab__icon">
              <IconComponent size={18} />
            </span>
            <span>{tab.label}</span>
            {tab.badge !== null && tab.badge !== undefined && (
              <span className={`asisco-donation-tab__badge ${tab.badgeClass}`}>
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default DonationCategoryTabs;
