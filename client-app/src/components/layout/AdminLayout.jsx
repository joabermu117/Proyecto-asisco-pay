import React from 'react';
import Sidebar from './Sidebar.jsx';
import './AdminLayout.css';

const AdminLayout = ({
  activeNav,
  onSelectNav,
  badges,
  notification,
  onDismissNotification,
  children,
}) => {
  return (
    <div className="asisco-admin-layout">
      <Sidebar activeItem={activeNav} onSelectItem={onSelectNav} badges={badges} />
      <div className="asisco-admin-layout__content-wrapper">
        {notification && (
          <div className="asisco-toast" role="status" aria-live="polite">
            <div className="asisco-toast__body">
              <span className="asisco-toast__dot" />
              <span>{notification}</span>
            </div>
            <button
              type="button"
              className="asisco-toast__close"
              onClick={onDismissNotification}
              aria-label="Cerrar notificación"
            >
              ✕
            </button>
          </div>
        )}
        <main className="asisco-admin-layout__main">{children}</main>
      </div>
    </div>
  );
};

export default AdminLayout;
