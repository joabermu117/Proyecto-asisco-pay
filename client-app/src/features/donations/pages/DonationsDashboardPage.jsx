import React, { useState } from 'react';
import Badge from '../../../components/ui/Badge.jsx';
import Button from '../../../components/ui/Button.jsx';
import KpiCard from '../../../components/ui/KpiCard.jsx';
import {
  CertificateIcon,
  DollarIcon,
  HeartIcon,
  LockIcon,
  PlusIcon,
  TargetIcon,
  UsersIcon,
} from '../../../components/ui/Icons.jsx';
import DonationCategoryTabs from '../components/DonationCategoryTabs.jsx';
import AnnualGoalProgress from '../components/AnnualGoalProgress.jsx';
import DonorsTable from '../components/DonorsTable.jsx';
import {
  ContactDonorModal,
  RegisterDonationModal,
} from '../components/DonorActionModals.jsx';
import {
  ANNUAL_GOAL_DATA,
  DONATIONS_KPIS,
  INITIAL_INKIND_DONATIONS,
  INITIAL_SERVICES_OFFERED,
} from '../data/donationsMock.js';
import './DonationsDashboardPage.css';

const KPI_ICONS = {
  dollar: <DollarIcon size={20} />,
  users: <UsersIcon size={20} />,
  heart: <HeartIcon size={20} />,
  target: <TargetIcon size={20} />,
};

const DonationsDashboardPage = ({
  activeCategoryTab = 'monetarias',
  onChangeCategoryTab,
  donors,
  onAddDonor,
  onNavigateToCertificates,
  onIssueCertificateFromDonor,
  onNotify,
  initialDonorTypeFilter = 'todos',
}) => {
  const [selectedDonorForMessage, setSelectedDonorForMessage] = useState(null);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);

  return (
    <div className="asisco-donations-page">
      {/* Encabezado administrativo con llamados a la acción */}
      <header className="asisco-donations-page__header">
        <div className="asisco-donations-page__title-group">
          <div className="asisco-donations-page__badge-row">
            <span className="asisco-donations-page__private-pill">
              <LockIcon size={13} />
              <span>Panel Privado</span>
            </span>
          </div>
          <h1 className="asisco-donations-page__title">Dashboard Administrativo</h1>
          <p className="asisco-donations-page__subtitle">
            Asociación de Interés Social Comunitario · Actualizado 25 de octubre de 2026
          </p>
        </div>

        <div className="asisco-donations-page__cta-group">
          <Button
            variant="outline"
            icon={<CertificateIcon size={17} />}
            onClick={onNavigateToCertificates}
          >
            Certificados de donación
          </Button>
          <Button
            variant="primary"
            icon={<PlusIcon size={17} />}
            onClick={() => setIsRegisterModalOpen(true)}
          >
            Registrar donación
          </Button>
        </div>
      </header>

      {/* Pestañas de categorías (Donaciones Monetarias, En Especie, Servicios Ofrecidos) */}
      <DonationCategoryTabs
        activeTab={activeCategoryTab}
        onChangeTab={onChangeCategoryTab}
      />

      {/* Indicadores clave (KPIs) */}
      <section
        className="asisco-donations-page__kpis"
        aria-label="Indicadores de impacto y recaudación"
      >
        {DONATIONS_KPIS.map((kpi) => (
          <KpiCard
            key={kpi.id}
            value={kpi.value}
            label={kpi.label}
            sublabel={kpi.sublabel}
            tone={kpi.tone}
            icon={KPI_ICONS[kpi.iconType]}
          />
        ))}
      </section>

      {/* Barra de Progreso Meta Anual */}
      <AnnualGoalProgress goalData={ANNUAL_GOAL_DATA} />

      {/* Contenido dinámico según la pestaña activa */}
      {activeCategoryTab === 'monetarias' && (
        <DonorsTable
          key={initialDonorTypeFilter}
          donors={donors}
          initialTypeFilter={initialDonorTypeFilter}
          onMessageDonor={(donor) => setSelectedDonorForMessage(donor)}
          onIssueCertificateForDonor={onIssueCertificateFromDonor}
        />
      )}

      {activeCategoryTab === 'especie' && (
        <section className="asisco-donors-card" aria-label="Donaciones en Especie">
          <div className="asisco-donors-card__header">
            <div className="asisco-donors-card__title-block">
              <h2 className="asisco-donors-card__title">Donaciones en Especie Registradas</h2>
              <p className="asisco-donors-card__subtitle">
                2 donaciones en especie · Avalúo total: $ 10.500.000
              </p>
            </div>
          </div>
          <div className="asisco-donors-table-wrapper">
            <table className="asisco-donors-table">
              <thead>
                <tr>
                  <th>DONANTE</th>
                  <th>BIENES RECIBIDOS</th>
                  <th>AVALÚO COMERCIAL</th>
                  <th>FECHA</th>
                  <th>ESTADO</th>
                  <th>ACCIÓN</th>
                </tr>
              </thead>
              <tbody>
                {INITIAL_INKIND_DONATIONS.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="asisco-donors-table__donor-cell">
                        <div className="asisco-donors-table__avatar">
                          {item.iniciales}
                        </div>
                        <div className="asisco-donors-table__donor-info">
                          <span className="asisco-donors-table__name">{item.donante}</span>
                          <span className="asisco-donors-table__email">{item.documento}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <strong>{item.bienes}</strong>
                    </td>
                    <td>
                      <span className="asisco-donors-table__amount">{item.avaluo}</span>
                    </td>
                    <td className="asisco-donors-table__date">{item.fecha}</td>
                    <td>
                      <Badge variant={item.estado}>{item.estadoLabel}</Badge>
                    </td>
                    <td>
                      <Button
                        variant="link"
                        size="sm"
                        onClick={() =>
                          onIssueCertificateFromDonor({
                            nombre: item.donante,
                            documento: '900.418.112-4',
                            tipoDocumento: 'NIT',
                            monto: item.avaluoNumerico,
                            fecha: item.fecha,
                            esEspecie: true,
                            descripcionBienes: item.bienes,
                          })
                        }
                      >
                        Emitir certificado
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeCategoryTab === 'servicios' && (
        <section className="asisco-donors-card" aria-label="Servicios y Voluntariado">
          <div className="asisco-donors-card__header">
            <div className="asisco-donors-card__title-block">
              <h2 className="asisco-donors-card__title">
                Servicios Profesionales y Voluntariado Ofrecido
              </h2>
              <p className="asisco-donors-card__subtitle">
                2 profesionales vinculados a los programas de apoyo integral
              </p>
            </div>
          </div>
          <div className="asisco-donors-table-wrapper">
            <table className="asisco-donors-table">
              <thead>
                <tr>
                  <th>PROFESIONAL / VOLUNTARIO</th>
                  <th>ESPECIALIDAD / PROGRAMA</th>
                  <th>TIEMPO DONADO</th>
                  <th>FECHA</th>
                  <th>ESTADO</th>
                  <th>ACCIÓN</th>
                </tr>
              </thead>
              <tbody>
                {INITIAL_SERVICES_OFFERED.map((srv) => (
                  <tr key={srv.id}>
                    <td>
                      <div className="asisco-donors-table__donor-cell">
                        <div className="asisco-donors-table__avatar">{srv.iniciales}</div>
                        <div className="asisco-donors-table__donor-info">
                          <span className="asisco-donors-table__name">
                            {srv.profesional}
                          </span>
                          <span className="asisco-donors-table__email">{srv.correo}</span>
                        </div>
                      </div>
                    </td>
                    <td>{srv.especialidad}</td>
                    <td>
                      <span className="asisco-donors-table__amount">
                        {srv.disponibilidad}
                      </span>
                    </td>
                    <td className="asisco-donors-table__date">{srv.fecha}</td>
                    <td>
                      <Badge variant={srv.estado} showDot>
                        {srv.estadoLabel}
                      </Badge>
                    </td>
                    <td>
                      <Button
                        variant="subtle"
                        size="sm"
                        onClick={() =>
                          setSelectedDonorForMessage({
                            nombre: srv.profesional,
                            correo: srv.correo,
                            montoFormateado: srv.disponibilidad,
                            estado: srv.estado,
                          })
                        }
                      >
                        Contactar
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Modal de contacto a donante */}
      {selectedDonorForMessage && (
        <ContactDonorModal
          donor={selectedDonorForMessage}
          onClose={() => setSelectedDonorForMessage(null)}
          onSend={({ donor }) => {
            setSelectedDonorForMessage(null);
            onNotify(`Mensaje enviado correctamente a ${donor.nombre} (${donor.correo}).`);
          }}
        />
      )}

      {/* Modal para registrar nueva donación */}
      {isRegisterModalOpen && (
        <RegisterDonationModal
          onClose={() => setIsRegisterModalOpen(false)}
          onRegister={(newDonor) => {
            onAddDonor(newDonor);
            setIsRegisterModalOpen(false);
            onNotify(`Donación de ${newDonor.nombre} registrada exitosamente.`);
          }}
        />
      )}
    </div>
  );
};

export default DonationsDashboardPage;
