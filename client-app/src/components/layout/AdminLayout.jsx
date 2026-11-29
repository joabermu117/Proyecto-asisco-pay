import React, { useEffect, useState } from 'react';
import Sidebar from './Sidebar.jsx';
import './AdminLayout.css';

const SIDEBAR_STORAGE_KEY = 'asisco_admin_sidebar_collapsed';

const AdminLayout = ({
  activeNav,
  onSelectNav,
  badges,
  notification,
  onDismissNotification,
  children,
}) => {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignorar errores de almacenamiento en modo privado
      }
      return next;
    });
  };

  const toastMessage =
    typeof notification === 'string' ? notification : notification?.message || '';
  const toastType =
    typeof notification === 'object' && notification?.type === 'error'
      ? 'error'
      : 'success';

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => {
      onDismissNotification?.();
    }, 4500);
    return () => clearTimeout(timer);
  }, [toastMessage, notification, onDismissNotification]);

  return (
    <div
      className={`asisco-admin-layout ${
        isSidebarCollapsed ? 'asisco-admin-layout--sidebar-collapsed' : ''
      }`}
    >
      <Sidebar
        activeItem={activeNav}
        onSelectItem={onSelectNav}
        badges={badges}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
      />
      <div className="asisco-admin-layout__content-wrapper">
        {toastMessage && (
          <div
            className={`asisco-toast asisco-toast--${toastType}`}
            role={toastType === 'error' ? 'alert' : 'status'}
            aria-live="polite"
          >
            <div className="asisco-toast__body">
              <span className="asisco-toast__dot" />
              <span>{toastMessage}</span>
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
