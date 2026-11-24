/**
 * Configuración global del sitio: contacto, footer y tarjetas de otras formas de ayudar.
 */

export const CONTACT_INFO = {
  address: 'Calle 58 #23 a 30, Manizales, Caldas',
  phones: ['300 267 50 41', '891 69 88'],
  email: 'asisco.triunfos@gmail.com',
  website: 'www.asiscoup.org',
  social: '@asiscoup',
};

export const FOOTER_LINKS = {
  donantes: [
    { label: 'Donar',                           to: '/donar' },
    { label: 'Plan Padrino',                    to: '/#plan-padrino' },
    { label: 'Mis certificados',                to: '/mis-certificados' },
    { label: 'Política de tratamiento de datos', to: '/politica-datos' },
  ],
};

/**
 * Tarjetas para la sección "Otras formas de ayudar".
 */
export const OTRAS_FORMAS_CARDS = [
  {
    id: 'especie',
    icon: 'gift',
    title: 'Donar materiales',
    description:
      'Ropa, útiles escolares, alimentos o equipos. También recibe certificado de donación.',
    ctaLabel: 'Ofrecer una donación',
    to: '/donar-en-especie',
  },
  {
    id: 'voluntariado',
    icon: 'people',
    title: 'Donar servicios',
    description:
      'Tu tiempo y tu profesión cuentan: terapias, talleres, contabilidad o diseño.',
    ctaLabel: 'Ofrecer una donación',
    to: '/voluntariado',
  },
];
