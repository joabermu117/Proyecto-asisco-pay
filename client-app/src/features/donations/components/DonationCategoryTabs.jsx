import React from 'react';
import { DollarIcon, GiftIcon, UsersIcon } from '../../../components/ui/Icons.jsx';
import './DonationCategoryTabs.css';

const TABS = [
  {
    id: 'monetarias',
    label: 'Donaciones Monetarias',
    icon: DollarIcon,
    badge: null,
  },
  {
    id: 'especie',
    label: 'Donaciones en Especie',
    icon: GiftIcon,
    badge: 2,
  },
  {
    id: 'servicios',
    label: 'Servicios Ofrecidos',
    icon: UsersIcon,
    badge: 2,
  },
];

const DonationCategoryTabs = ({ activeTab, onChangeTab }) => {
  return (
    <div className="asisco-donation-tabs" role="tablist" aria-label="Categorías de donación">
      {TABS.map((tab) => {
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
            {tab.badge !== null && (
              <span
                className={`asisco-donation-tab__badge ${
                  tab.id === 'especie'
                    ? 'asisco-donation-tab__badge--amber'
                    : 'asisco-donation-tab__badge--teal'
                }`}
              >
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
