import React from 'react';
import s from '../../../styles/pageShared.module.css';
import {
  ShirtIcon,
  BookIcon,
  BoxIcon,
  MonitorIcon,
} from '../../../components/ui/Icons.jsx';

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
                <Icon size={24} strokeWidth={1.8} />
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
          href="mailto:asisco.triunfos@gmail.com?subject=Donación en especie"
          className={s.ctaBtn}
        >
          Escribir a la fundación →
        </a>
      </div>
    </div>
  </>
);

export default DonarEnEspeciePage;
