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
import { useAdminDashboard } from '../hooks/useAdminDashboard.js';

/**
 * Contenedor principal del Panel Administrativo (/admin/*).
 * Orquesta las rutas anidadas reales y los modales globales a través de useAdminDashboard.
 */
const AdminDashboardApp = () => {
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
    annualGoalTarget,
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
    handleSaveAnnualGoal,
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
        <Route index element={<Navigate to="inicio" replace />} />

        <Route
          path="inicio"
          element={
            <AdminHomePage
              donations={donations}
              donors={donors}
              sponsorships={sponsorships}
              certificates={certificates}
              messages={messages}
              evidences={evidences}
              annualGoalTarget={annualGoalTarget}
              loading={isLoading}
              onNavigate={handleSidebarNavigation}
              onOpenRegisterDonation={() => setIsGlobalRegisterModalOpen(true)}
            />
          }
        />

        <Route
          path="donaciones"
          element={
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
          }
        />

        <Route
          path="donantes"
          element={
            <DonorsDirectoryPage
              donors={donors}
              loading={isLoading}
              onOpenRegisterDonation={() => setIsGlobalRegisterModalOpen(true)}
              onOpenContactModal={(donor) => setContactModalDonor(donor)}
              onUpdateDonor={handleUpdateDonor}
              onIssueCertificateFromDonor={handleIssueFromDonorRow}
            />
          }
        />

        <Route
          path="padrinos"
          element={
            <SponsorshipsPage
              sponsorships={sponsorships}
              donations={donations}
              loading={isLoading}
              onOpenRegisterDonation={() => setIsGlobalRegisterModalOpen(true)}
              onOpenContactModal={(donor) => setContactModalDonor(donor)}
              onUpdateSponsorshipStatus={handleChangeSponsorshipStatus}
              onIssueCertificateFromDonor={handleIssueFromDonorRow}
            />
          }
        />

        <Route
          path="evidencias"
          element={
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
          }
        />

        <Route
          path="mensajes"
          element={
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
          }
        />

        <Route
          path="certificados"
          element={
            <CertificatesListPage
              certificates={certificates}
              isLoading={isLoading}
              onSelectCertificateToIssue={handleCertificateAction}
              onSignCertificate={handleSignCertificate}
              onDeleteCertificate={handleDeleteCertificate}
              onNewCertificate={handleOpenNewCertificate}
              onGenerateAnnualPadrinos={handleGenerateAnnualPadrinos}
            />
          }
        />

        <Route
          path="certificados/emitir"
          element={
            <IssueCertificatePage
              key={selectedCertificate?.id}
              initialCertificate={selectedCertificate}
              signersConfig={signersConfig}
              onBack={() => navigate('/admin/certificados')}
              onSendToSignature={handleSendToSignature}
              onSaveDraft={handleSaveDraft}
            />
          }
        />

        <Route
          path="configuracion"
          element={
            <SignersConfigPage
              signersConfig={signersConfig}
              annualGoalTarget={annualGoalTarget}
              onSaveSignersConfig={handleSaveSignersConfig}
              onSaveAnnualGoal={handleSaveAnnualGoal}
            />
          }
        />

        <Route path="*" element={<Navigate to="inicio" replace />} />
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
