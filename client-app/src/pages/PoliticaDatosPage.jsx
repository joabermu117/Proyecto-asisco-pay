import React from 'react';
import { Link } from 'react-router-dom';
import { CONTACT_INFO } from '../constants/siteConfig.js';
import { ORGANIZATION_INFO } from '../features/donations/constants/donationOptions.js';

const sectionStyle = {
  marginBottom: '24px',
};

const headingStyle = {
  fontSize: '1.15rem',
  fontWeight: 800,
  color: 'var(--color-primary, #1d635b)',
  marginBottom: '8px',
};

const paragraphStyle = {
  color: 'var(--color-text-medium, #374151)',
  fontSize: '0.96rem',
  lineHeight: 1.7,
  margin: '0 0 10px',
};

const listStyle = {
  paddingLeft: '20px',
  color: 'var(--color-text-medium, #374151)',
  fontSize: '0.95rem',
  lineHeight: 1.7,
  margin: '8px 0 0',
};

const PoliticaDatosPage = () => {
  return (
    <main
      style={{
        backgroundColor: 'var(--color-bg-section, #f5f9f8)',
        padding: '48px 16px 64px',
        minHeight: '70vh',
      }}
    >
      <div
        style={{
          maxWidth: '820px',
          margin: '0 auto',
          backgroundColor: '#ffffff',
          borderRadius: '18px',
          padding: '36px 28px',
          boxShadow: '0 6px 24px rgba(17, 24, 39, 0.06)',
          border: '1px solid var(--color-border-light, #e5e7eb)',
        }}
      >
        <span
          style={{
            display: 'inline-block',
            padding: '4px 12px',
            borderRadius: '9999px',
            backgroundColor: '#e8f4f2',
            color: 'var(--color-primary, #1d635b)',
            fontSize: '0.76rem',
            fontWeight: 800,
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
            marginBottom: '12px',
          }}
        >
          Ley 1581 de 2012 · Protección de datos
        </span>

        <h1
          style={{
            fontSize: 'clamp(1.6rem, 3vw, 2.2rem)',
            fontWeight: 800,
            color: 'var(--color-text-dark, #111827)',
            margin: '0 0 12px',
            lineHeight: 1.2,
          }}
        >
          Política de Tratamiento de Datos Personales
        </h1>

        <p style={{ ...paragraphStyle, marginBottom: '28px' }}>
          En la <strong>Fundación ASISCO UP</strong> ({ORGANIZATION_INFO.fullName}) valoramos tu
          confianza y protegemos la privacidad de tus datos personales conforme a la{' '}
          <strong>Ley 1581 de 2012</strong>, el Decreto 1377 de 2013 y las demás normas vigentes en
          Colombia sobre Habeas Data.
        </p>

        <section style={sectionStyle}>
          <h2 style={headingStyle}>1. Responsable del tratamiento</h2>
          <p style={paragraphStyle}>
            <strong>Razón social:</strong> {ORGANIZATION_INFO.fullName} (Fundación ASISCO UP)
            <br />
            <strong>NIT:</strong> {ORGANIZATION_INFO.nit}
            <br />
            <strong>Dirección:</strong> {CONTACT_INFO.address}
            <br />
            <strong>Correo electrónico:</strong> {CONTACT_INFO.email}
            <br />
            <strong>Teléfonos:</strong> {CONTACT_INFO.phones.join(' · ')}
          </p>
        </section>

        <section style={sectionStyle}>
          <h2 style={headingStyle}>2. Finalidades del tratamiento</h2>
          <p style={paragraphStyle}>
            Los datos personales suministrados por donantes, padrinos, voluntarios y aliados se
            utilizan exclusivamente para:
          </p>
          <ul style={listStyle}>
            <li>Gestionar y confirmar donaciones monetarias, en especie y vinculaciones al Plan Padrino.</li>
            <li>Expedir comprobantes de pago y certificados tributarios de donación firmados por el revisor fiscal.</li>
            <li>Coordinar la logística de entrega o recogida de donaciones en especie y jornadas de voluntariado.</li>
            <li>Enviar informes de impacto, recordatorios voluntarios de aporte y comunicaciones institucionales relacionadas con la Fundación.</li>
            <li>Cumplir obligaciones contables, fiscales y legales ante las autoridades competentes.</li>
          </ul>
        </section>

        <section style={sectionStyle}>
          <h2 style={headingStyle}>3. Seguridad de pagos e información</h2>
          <p style={paragraphStyle}>
            Los pagos en línea se procesan directamente a través de la pasarela certificada Wompi.
            La Fundación ASISCO UP no almacena ni tiene acceso a los números completos, códigos de
            seguridad ni claves de tus tarjetas o cuentas bancarias.
          </p>
        </section>

        <section style={sectionStyle}>
          <h2 style={headingStyle}>4. Derechos de los titulares</h2>
          <p style={paragraphStyle}>
            Como titular de tus datos personales, en cualquier momento puedes ejercer tus derechos a:
          </p>
          <ul style={listStyle}>
            <li>Conocer, actualizar y rectificar los datos personales registrados en la Fundación.</li>
            <li>Solicitar prueba de la autorización otorgada para el tratamiento de tus datos.</li>
            <li>Ser informado sobre el uso que se le ha dado a tu información.</li>
            <li>Revocar la autorización o solicitar la supresión de tus datos cuando no exista un deber legal o contable de conservarlos.</li>
          </ul>
        </section>

        <section style={sectionStyle}>
          <h2 style={headingStyle}>5. Canales de atención para consultas y reclamos</h2>
          <p style={paragraphStyle}>
            Para ejercer tus derechos de consulta, actualización, rectificación o supresión de
            datos, puedes escribirnos al correo{' '}
            <a
              href={`mailto:${CONTACT_INFO.email}`}
              style={{ color: 'var(--color-primary, #1d635b)', fontWeight: 700 }}
            >
              {CONTACT_INFO.email}
            </a>{' '}
            o acercarte a nuestra sede en {CONTACT_INFO.address}.
          </p>
        </section>

        <div
          style={{
            marginTop: '32px',
            paddingTop: '20px',
            borderTop: '1px solid var(--color-border-light, #e5e7eb)',
            display: 'flex',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '10px 22px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-primary, #1d635b)',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.94rem',
              textDecoration: 'none',
            }}
          >
            Volver al inicio
          </Link>
          <Link
            to="/donar"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '10px 22px',
              borderRadius: '10px',
              border: '1.5px solid var(--color-primary, #1d635b)',
              color: 'var(--color-primary, #1d635b)',
              fontWeight: 700,
              fontSize: '0.94rem',
              textDecoration: 'none',
            }}
          >
            Hacer una donación
          </Link>
        </div>
      </div>
    </main>
  );
};

export default PoliticaDatosPage;
