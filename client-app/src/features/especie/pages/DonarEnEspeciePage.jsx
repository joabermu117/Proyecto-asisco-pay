import React from 'react';
import { Link } from 'react-router-dom';
import s from '../../../styles/pageShared.module.css';

/* ---- Íconos ---- */
const ShirtIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20.38 3.46L16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.57a1 1 0 0 0 .99.86H6v10c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V10h2.15a1 1 0 0 0 .99-.86l.58-3.57a2 2 0 0 0-1.34-2.23z" />
  </svg>
);
const BookIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
  </svg>
);
const BoxIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
    <line x1="12" y1="22.08" x2="12" y2="12" />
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

const ACCEPTED_ITEMS = [
  {
    id: 'ropa',
    Icon: ShirtIcon,
    title: 'Ropa y calzado',
    desc: 'Prendas en buen estado para niños, jóvenes y adultos. Se entrega directamente a las familias beneficiadas.',
  },
  {
    id: 'utiles',
    Icon: BookIcon,
    title: 'Útiles escolares',
    desc: 'Cuadernos, colores, lápices, carpetas y material para los talleres pedagógicos y de arte.',
  },
  {
    id: 'alimentos',
    Icon: BoxIcon,
    title: 'Alimentos no perecederos',
    desc: 'Granos, enlatados y productos de larga duración para los refrigerios del programa.',
  },
  {
    id: 'equipos',
    Icon: MonitorIcon,
    title: 'Equipos y materiales',
    desc: 'Computadores, material didáctico, instrumentos musicales o implementos de deporte adaptado.',
  },
];

const STEPS = [
  {
    n: '1',
    title: 'Escríbenos o llámanos',
    desc: 'Cuéntanos qué tienes disponible para donar. Te orientamos sobre lo que la fundación necesita en este momento.',
  },
  {
    n: '2',
    title: 'Coordinamos la entrega',
    desc: 'Acordamos el lugar y horario. Puedes traerla a nuestra sede o, para donaciones grandes, coordinamos recogida.',
  },
  {
    n: '3',
    title: 'Recibes tu certificado',
    desc: 'Firmado por el revisor fiscal, con descripción de lo entregado. Válido para declaración de renta.',
  },
];

/**
 * Página "Donar en especie" (/donar-en-especie).
 * Explica qué acepta ASISCO, el proceso de entrega y el certificado.
 */
const DonarEnEspeciePage = () => (
  <>
    {/* Hero */}
    <div className={s.pageHero}>
      <div className={s.pageHeroContainer}>
        <span className={s.heroBadge}>DONACIÓN EN ESPECIE</span>
        <h1 className={s.heroTitle}>
          Tu donación llega{' '}
          <span className={s.heroHighlight}>directo a quien la necesita.</span>
        </h1>
        <p className={s.heroDescription}>
          Ropa, útiles, alimentos o equipos en buen estado — cada artículo mejora la calidad de
          vida de las personas con síndrome de Down y sus familias en Manizales.
        </p>
      </div>
    </div>

    {/* Qué aceptamos */}
    <div className={s.section}>
      <div className={s.container}>
        <h2 className={s.sectionTitle}>¿Qué recibimos?</h2>
        <div className={s.grid2}>
          {ACCEPTED_ITEMS.map(({ id, Icon, title, desc }) => (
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

    {/* Cómo donar */}
    <div className={s.sectionAlt}>
      <div className={s.container}>
        <h2 className={s.sectionTitle}>¿Cómo lo hago?</h2>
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
        <h2 className={s.ctaBannerTitle}>¿Listo para donar en especie?</h2>
        <p className={s.ctaBannerDesc}>
          Escríbenos y coordinamos todo para recibir tu aporte.
        </p>
        <a
          href={`mailto:asisco.triunfos@gmail.com?subject=Donación en especie`}
          className={s.ctaBtn}
        >
          Escribir a la fundación →
        </a>
      </div>
    </div>
  </>
);

export default DonarEnEspeciePage;
