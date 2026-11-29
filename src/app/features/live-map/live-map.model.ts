import { Punto } from './live-map.component';

/** Acceso rápido a una ciudad del panel (como "La agence" o "Le village" en la referencia). */
export interface AccesoCiudad {
  nombre: string;
  cantidad: number;
  centro: Punto;
  /** Tecla de atajo (primera letra libre), o null si choca con otra. */
  tecla: string | null;
}

/** Visita de escaneo situada en el reloj del día. */
export interface VisitaDia {
  id: string;
  propertyId: string;
  /** Minuto del día (hora de Montréal). */
  minuto: number;
  hora: string;
  direccion: string;
  estado: 'agendado' | 'completado';
}

/** Teclas que ya usa la carte vivante: una ciudad no puede quedarse con ellas. */
export const TECLAS_RESERVADAS = new Set(['o', 'z', 'x', 'q', 'e', 't', 'n']);
