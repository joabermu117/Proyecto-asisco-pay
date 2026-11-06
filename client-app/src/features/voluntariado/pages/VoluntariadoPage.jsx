import React from 'react';
import s from '../../../styles/pageShared.module.css';
import {
  HeartIcon,
  PenToolIcon,
  BarChartIcon,
  MonitorIcon,
} from '../../../components/ui/Icons.jsx';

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
                <Icon size={24} strokeWidth={1.8} />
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
