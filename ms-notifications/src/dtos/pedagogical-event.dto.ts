// src/dtos/pedagogical-event.dto.ts

export type PedagogicalEventType =
  | 'EVALUACION_COMPLETADA'
  | 'LOGRO_REGISTRADO'
  | 'SOLICITUD_CONTACTO';

export type SupportLevelType = 'basico' | 'moderado' | 'significativo';

export interface RedFlagItem {
  idPregunta?: number | string;
  enunciado: string;
  nombreArea?: string;
  valorFrecuencia?: number | string;
}

export interface GuidelineStep {
  numeroPaso: number;
  instruccion: string;
  urlApoyoVisual?: string;
}

export interface GuidelineResource {
  nombre: string;
  urlRecurso?: string;
}

export interface RecommendedGuideline {
  idPauta?: number | string;
  titulo: string;
  descripcionEjercicio?: string;
  orientacionPremiacion?: string;
  pasos?: GuidelineStep[];
  recursos?: GuidelineResource[];
}

export interface EvaluacionCompletadaEventDTO {
  evento: 'EVALUACION_COMPLETADA';
  estudiante: {
    idEstudiante?: number | string;
    nombre: string;
    edad?: number;
    diagnostico?: string;
  };
  acudiente: {
    idAcudiente?: number | string;
    nombre: string;
    correo: string;
    telefono?: string;
  };
  resultado: {
    nivelApoyo: SupportLevelType;
    tituloNivel?: string;
    promedioGlobal?: number;
    porcentajeGlobal?: number;
    puntajeTotal?: number;
    puntajeMaximo?: number;
    banderasRojas?: RedFlagItem[];
    recomendacionesProfesionales?: string[];
    pautasRecomendadas?: RecommendedGuideline[];
  };
}

export type AchievementStatusType = 'completado' | 'en_progreso' | 'sugerido';

export interface LogroRegistradoEventDTO {
  evento: 'LOGRO_REGISTRADO';
  estudiante: {
    idEstudiante?: number | string;
    nombre: string;
  };
  acudiente: {
    nombre: string;
    correo: string;
  };
  logro: {
    idLogro?: number | string;
    titulo: string;
    descripcion?: string;
    areaPedagogica: string;
    fecha?: string;
    nota?: number;
    estado: AchievementStatusType;
    mensajeTallerista?: string;
  };
}

export interface SolicitudContactoEventDTO {
  evento: 'SOLICITUD_CONTACTO';
  tipo?: 'NUEVA_SOLICITUD' | 'RESPUESTA_TALLERISTA';
  estudiante?: {
    idEstudiante?: number | string;
    nombre: string;
  };
  acudiente: {
    idAcudiente?: number | string;
    nombre: string;
    correo: string;
    telefono?: string;
  };
  temaConsulta?: string;
  mensaje?: string;
  respuestaTallerista?: string;
  nombreTallerista?: string;
  consulta?: {
    idSolicitud?: number | string;
    temaConsulta?: string;
    mensaje?: string;
    respuestaTallerista?: string;
    nombreTallerista?: string;
  };
}

export type PedagogicalEventDTO =
  | EvaluacionCompletadaEventDTO
  | LogroRegistradoEventDTO
  | SolicitudContactoEventDTO;

export function validatePedagogicalEventPayload(body: any): PedagogicalEventDTO {
  if (!body || typeof body !== 'object') {
    throw new Error('Payload inválido: se esperaba un objeto JSON.');
  }

  const evento = body.evento;
  if (
    evento !== 'EVALUACION_COMPLETADA' &&
    evento !== 'LOGRO_REGISTRADO' &&
    evento !== 'SOLICITUD_CONTACTO'
  ) {
    throw new Error(
      `El campo "evento" debe ser EVALUACION_COMPLETADA, LOGRO_REGISTRADO o SOLICITUD_CONTACTO (recibido: ${String(evento)})`
    );
  }

  if (!body.acudiente || !body.acudiente.correo) {
    throw new Error('El campo "acudiente.correo" es obligatorio.');
  }

  if (evento === 'EVALUACION_COMPLETADA') {
    if (!body.estudiante?.nombre) {
      throw new Error('El campo "estudiante.nombre" es obligatorio para EVALUACION_COMPLETADA.');
    }
    if (!body.resultado?.nivelApoyo) {
      throw new Error('El campo "resultado.nivelApoyo" es obligatorio para EVALUACION_COMPLETADA.');
    }
  }

  if (evento === 'LOGRO_REGISTRADO') {
    if (!body.estudiante?.nombre) {
      throw new Error('El campo "estudiante.nombre" es obligatorio para LOGRO_REGISTRADO.');
    }
    if (!body.logro?.titulo) {
      throw new Error('El campo "logro.titulo" es obligatorio para LOGRO_REGISTRADO.');
    }
  }

  return body as PedagogicalEventDTO;
}
