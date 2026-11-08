// src/dtos/initiative.dto.ts
import type { InitiativeStatus } from './common.dto.js';

export interface CreateInitiativeDTO {
  titulo: string;
  objetivo: string;
  meta_monto: number;
  fecha_inicio: string | Date;
  fecha_fin?: string | Date | null | undefined;
  estado?: InitiativeStatus | undefined;
}

export interface UpdateInitiativeDTO {
  titulo?: string | undefined;
  objetivo?: string | undefined;
  meta_monto?: number | undefined;
  fecha_inicio?: string | Date | undefined;
  fecha_fin?: string | Date | null | undefined;
  estado?: InitiativeStatus | undefined;
}

export interface InitiativeSummary {
  id: string;
  titulo: string;
  objetivo: string;
  meta_monto: number;
  monto_recaudado: number;
  porcentaje_recaudado: number;
  fecha_inicio: string;
  fecha_fin: string | null;
  estado: InitiativeStatus | string;
  donaciones_count: number;
  reportes_count: number;
}

export interface InitiativeEvidencePhoto {
  id: string;
  url_foto: string;
  caption?: string | null | undefined;
}

export interface InitiativeEvidence {
  id: string;
  descripcion: string;
  fecha_registro: string;
  photos: InitiativeEvidencePhoto[];
}

export interface InitiativeImpactReport {
  id: string;
  titulo: string;
  resumen: string;
  fecha_publicacion: string;
  evidences: InitiativeEvidence[];
}

export interface InitiativeDetail {
  id: string;
  titulo: string;
  objetivo: string;
  meta_monto: number;
  monto_recaudado: number;
  porcentaje_recaudado: number;
  fecha_inicio: string;
  fecha_fin: string | null;
  estado: InitiativeStatus | string;
  impactReports: InitiativeImpactReport[];
}

/** Resumen agregado de las iniciativas activas (meta anual visible en la página principal). */
export interface InitiativeProgressSummary {
  meta_total: number;
  total_recaudado: number;
  porcentaje_avance: number;
  porcentaje_clamped: number;
  iniciativas_activas: number;
  iniciativas: InitiativeSummary[];
}
