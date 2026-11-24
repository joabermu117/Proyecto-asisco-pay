import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout from '../../../components/layout/AdminLayout.jsx';
import CertificatesListPage from '../../certificates/pages/CertificatesListPage.jsx';
import IssueCertificatePage from '../../certificates/pages/IssueCertificatePage.jsx';
import SignersConfigPage from '../../certificates/pages/SignersConfigPage.jsx';
import DonationsDashboardPage from '../../donations/pages/DonationsDashboardPage.jsx';
import {
  ContactDonorModal,
  RegisterDonationModal,
} from '../../donations/components/DonorActionModals.jsx';
import AdminHomePage from './AdminHomePage.jsx';
import DonorsDirectoryPage from './DonorsDirectoryPage.jsx';
import SponsorshipsPage from './SponsorshipsPage.jsx';
import EvidencesPage from './EvidencesPage.jsx';
import MessagesPage from './MessagesPage.jsx';
import InitiativesPage from './InitiativesPage.jsx';
import { useAdminDashboard } from '../hooks/useAdminDashboard.js';
import RoleGuard from '../../auth/components/RoleGuard.jsx';
import { ROLES } from '../../auth/constants/roles.js';
import { useAuth } from '../../auth/context/AuthContext.jsx';

/**
 * Contenedor principal del Panel Administrativo (/admin/*).
 * Orquesta las rutas anidadas reales y los modales globales a través de useAdminDashboard.
 */
const AdminDashboardApp = () => {
  const { isAdmin, isRevisorFiscal } = useAuth();
  const defaultAdminPath = !isAdmin && isRevisorFiscal ? 'certificados' : 'inicio';
  const {
    activeNav,
    selectedCertificate,
    donationCategoryTab,
    donations,
    donors,
    sponsorships,
    certificates,
    messages,
    evidences,
    isLoading,
    signersConfig,
    initiatives,
    whatsappNumber,
    notification,
    contactModalDonor,
    isGlobalRegisterModalOpen,
    navigate,
    setContactModalDonor,
    setIsGlobalRegisterModalOpen,
    showToast,
    dismissNotification,
    handleSidebarNavigation,
    handleChangeCategoryTab,
    handleRegisterDonation,
    handleApproveDonation,
    handleUpdateDeliveryStatus,
    handleDeleteDonation,
    handleUpdateDonor,
    handleChangeSponsorshipStatus,
    handleCertificateAction,
    handleOpenNewCertificate,
    handleSignCertificate,
    handleDeleteCertificate,
    handleSendToSignature,
    handleSaveDraft,
    handleIssueFromDonorRow,
    handleCreateEvidence,
    handleUpdateEvidence,
    handleDeleteEvidence,
    handleSendMessage,
    handleUpdateMessageStatus,
    handleDeleteMessage,
    handleSaveSignersConfig,
    handleSaveWhatsApp,
    handleSaveInitiative,
    handleChangeInitiativeStatus,
    handleDeleteInitiative,
    handleGenerateAnnualPadrinos,
  } = useAdminDashboard();

  return (
    <AdminLayout
      activeNav={activeNav}
      onSelectNav={handleSidebarNavigation}
      notification={notification}
      onDismissNotification={dismissNotification}
    >
      <Routes>
        <Route index element={<Navigate to={defaultAdminPath} replace />} />

        <Route
          path="inicio"
          element={
            <RoleGuard allowedRoles={[ROLES.ADMIN]}>
              <AdminHomePage
                donations={donations}
                donors={donors}
                sponsorships={sponsorships}
                certificates={certificates}
                messages={messages}
                evidences={evidences}
                loading={isLoading}
                onNavigate={handleSidebarNavigation}
                onOpenRegisterDonation={() => setIsGlobalRegisterModalOpen(true)}
              />
            </RoleGuard>
          }
        />

        <Route
          path="donaciones"
          element={
            <RoleGuard allowedRoles={[ROLES.ADMIN]}>
              <DonationsDashboardPage
                activeCategoryTab={donationCategoryTab}
                onChangeCategoryTab={handleChangeCategoryTab}
                donations={donations}
                messages={messages}
                loading={isLoading}
                onOpenRegisterModal={() => setIsGlobalRegisterModalOpen(true)}
                onOpenContactModal={(donor) => setContactModalDonor(donor)}
                onNavigateToCertificates={() =>
                  handleSidebarNavigation('certificados')
                }
                onIssueCertificateFromDonor={handleIssueFromDonorRow}
                onApproveDonation={handleApproveDonation}
                onUpdateInKindDelivery={handleUpdateDeliveryStatus}
                onDeleteDonation={handleDeleteDonation}
              />
            </RoleGuard>
          }
        />

        <Route
          path="donantes"
          element={
            <RoleGuard allowedRoles={[ROLES.ADMIN]}>
              <DonorsDirectoryPage
                donors={donors}
                loading={isLoading}
                onOpenRegisterDonation={() => setIsGlobalRegisterModalOpen(true)}
                onOpenContactModal={(donor) => setContactModalDonor(donor)}
                onUpdateDonor={handleUpdateDonor}
                onIssueCertificateFromDonor={handleIssueFromDonorRow}
              />
            </RoleGuard>
          }
        />

        <Route
          path="padrinos"
          element={
            <RoleGuard allowedRoles={[ROLES.ADMIN]}>
              <SponsorshipsPage
                sponsorships={sponsorships}
                donations={donations}
                loading={isLoading}
                onOpenRegisterDonation={() => setIsGlobalRegisterModalOpen(true)}
                onOpenContactModal={(donor) => setContactModalDonor(donor)}
                onUpdateSponsorshipStatus={handleChangeSponsorshipStatus}
                onIssueCertificateFromDonor={handleIssueFromDonorRow}
              />
            </RoleGuard>
          }
        />

        <Route
          path="evidencias"
          element={
            <RoleGuard allowedRoles={[ROLES.ADMIN]}>
              <EvidencesPage
                evidences={evidences}
                donors={donors}
                loading={isLoading}
                onCreateEvidence={handleCreateEvidence}
                onUpdateEvidence={handleUpdateEvidence}
                onDeleteEvidence={handleDeleteEvidence}
                onSendMessage={handleSendMessage}
                onNotify={showToast}
              />
            </RoleGuard>
          }
        />

        <Route
          path="mensajes"
          element={
            <RoleGuard allowedRoles={[ROLES.ADMIN]}>
              <MessagesPage
                messages={messages}
                donors={donors}
                evidences={evidences}
                loading={isLoading}
                onSendMessage={handleSendMessage}
                onUpdateMessageStatus={handleUpdateMessageStatus}
                onDeleteMessage={handleDeleteMessage}
                onNotify={showToast}
              />
            </RoleGuard>
          }
        />

        <Route
          path="certificados"
          element={
            <RoleGuard allowedRoles={[ROLES.ADMIN, ROLES.REVISOR_FISCAL]}>
              <CertificatesListPage
                certificates={certificates}
                isLoading={isLoading}
                onSelectCertificateToIssue={handleCertificateAction}
                onSignCertificate={handleSignCertificate}
                onDeleteCertificate={handleDeleteCertificate}
                onNewCertificate={handleOpenNewCertificate}
                onGenerateAnnualPadrinos={handleGenerateAnnualPadrinos}
              />
            </RoleGuard>
          }
        />

        <Route
          path="certificados/emitir"
          element={
            <RoleGuard allowedRoles={[ROLES.REVISOR_FISCAL]}>
              <IssueCertificatePage
                key={selectedCertificate?.id}
                initialCertificate={selectedCertificate}
                signersConfig={signersConfig}
                onBack={() => navigate('/admin/certificados')}
                onSendToSignature={handleSendToSignature}
                onSaveDraft={handleSaveDraft}
              />
            </RoleGuard>
          }
        />

        <Route
          path="iniciativas"
          element={
            <RoleGuard allowedRoles={[ROLES.ADMIN]}>
              <InitiativesPage
                initiatives={initiatives}
                loading={isLoading}
                onSaveInitiative={handleSaveInitiative}
                onChangeInitiativeStatus={handleChangeInitiativeStatus}
                onDeleteInitiative={handleDeleteInitiative}
              />
            </RoleGuard>
          }
        />
        <Route
          path="configuracion"
          element={
            <RoleGuard allowedRoles={[ROLES.ADMIN, ROLES.REVISOR_FISCAL]}>
              <SignersConfigPage
                signersConfig={signersConfig}
                whatsappNumber={whatsappNumber}
                onSaveSignersConfig={handleSaveSignersConfig}
                onSaveWhatsApp={handleSaveWhatsApp}
              />
            </RoleGuard>
          }
        />

        <Route path="*" element={<Navigate to={defaultAdminPath} replace />} />
      </Routes>

      {/* Modal global de mensaje directo desde cualquier vista */}
      {contactModalDonor && (
        <ContactDonorModal
          donor={contactModalDonor}
          onClose={() => setContactModalDonor(null)}
          onSend={handleSendMessage}
        />
      )}

      {/* Modal global para registrar una nueva donación desde cualquier vista */}
      {isGlobalRegisterModalOpen && (
        <RegisterDonationModal
          onClose={() => setIsGlobalRegisterModalOpen(false)}
          onRegister={handleRegisterDonation}
        />
      )}
    </AdminLayout>
  );
};

export default AdminDashboardApp;
