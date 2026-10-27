import React from 'react';
import { Link } from 'react-router-dom';
import s from '../../../styles/pageShared.module.css';

/* ---- Íconos de áreas de voluntariado ---- */
const HeartIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
  </svg>
);
const PenToolIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 19l7-7 3 3-7 7-3-3z" />
    <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
    <path d="M2 2l7.586 7.586" />
    <circle cx="11" cy="11" r="2" />
  </svg>
);
const BarChartIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </svg>
);
const MonitorIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
    <line x1="8" y1="21" x2="16" y2="21" />
    <line x1="12" y1="17" x2="12" y2="21" />
  </svg>
);

const VOLUNTEER_AREAS = [
  {
    id: 'salud',
    Icon: HeartIcon,
    title: 'Terapias y salud',
    desc: 'Fisioterapia, fonoaudiología, psicología o terapia ocupacional. Acompañas a los beneficiarios y orientas a sus familias.',
  },
  {
    id: 'talleres',
    Icon: PenToolIcon,
    title: 'Talleres y educación',
    desc: 'Arte, música, danza, lectura o matemáticas funcionales. Diseñas y facilitas actividades adaptadas al grupo.',
  },
  {
    id: 'admin',
    Icon: BarChartIcon,
    title: 'Contabilidad y administración',
    desc: 'Apoyo en gestión financiera, elaboración de informes o procesos administrativos de la fundación.',
  },
  {
    id: 'diseno',
    Icon: MonitorIcon,
    title: 'Diseño y comunicación',
    desc: 'Creación de piezas gráficas, manejo de redes sociales, fotografía o redacción para visibilizar la labor de ASISCO.',
  },
];

const STEPS = [
  {
    n: '1',
    title: 'Cuéntanos tu perfil',
    desc: 'Escríbenos indicando tu profesión, disponibilidad de tiempo y el área donde te gustaría colaborar.',
  },
  {
    n: '2',
    title: 'Conocemos la fundación',
    desc: 'Agendamos un encuentro (virtual o presencial) para presentarte el equipo, los beneficiarios y las actividades.',
  },
  {
    n: '3',
    title: 'Empezamos a trabajar',
    desc: 'Acordamos un plan de trabajo y comienzas a acompañar los programas en el horario convenido.',
  },
];

/**
 * Página de Voluntariado (/voluntariado).
 */
const VoluntariadoPage = () => (
  <>
    {/* Hero */}
    <div className={s.pageHero}>
      <div className={s.pageHeroContainer}>
        <span className={s.heroBadge}>VOLUNTARIADO</span>
        <h1 className={s.heroTitle}>
          Tu tiempo es{' '}
          <span className={s.heroHighlight}>la donación más valiosa.</span>
        </h1>
        <p className={s.heroDescription}>
          En ASISCO cada profesión suma. Terapeutas, artistas, educadores, contadores y
          diseñadores han transformado vidas con su tiempo y talento en Manizales.
        </p>
      </div>
    </div>

    {/* Áreas */}
    <div className={s.section}>
      <div className={s.container}>
        <h2 className={s.sectionTitle}>¿En qué puedes aportar?</h2>
        <div className={s.grid2}>
          {VOLUNTEER_AREAS.map(({ id, Icon, title, desc }) => (
            <article key={id} className={s.card}>
              <div className={s.cardIconWrapper} aria-hidden="true">
                <Icon />
              </div>
              <h3 className={s.cardTitle}>{title}</h3>
              <p className={s.cardDesc}>{desc}</p>
            </article>
          ))}
        </div>
      </div>
    </div>

    {/* Cómo unirte */}
    <div className={s.sectionAlt}>
      <div className={s.container}>
        <h2 className={s.sectionTitle}>¿Cómo me uno?</h2>
        <div className={s.stepsList}>
          {STEPS.map(({ n, title, desc }) => (
            <div key={n} className={s.step}>
              <span className={s.stepNumber}>{n}</span>
              <div>
                <p className={s.stepTitle}>{title}</p>
                <p className={s.stepDesc}>{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>

    {/* CTA */}
    <div className={s.ctaBanner}>
      <div className={s.container}>
        <h2 className={s.ctaBannerTitle}>¿Te sumas?</h2>
        <p className={s.ctaBannerDesc}>
          Escríbenos y comenzamos el proceso para que hagas parte de la familia ASISCO.
        </p>
        <a
          href="mailto:asisco.triunfos@gmail.com?subject=Quiero ser voluntario en ASISCO"
          className={s.ctaBtn}
        >
          Escribir a la fundación →
        </a>
      </div>
    </div>
  </>
);

export default VoluntariadoPage;
