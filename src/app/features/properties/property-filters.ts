import { PropertyType } from '../../core/models/database.types';

export interface PropertyFilters {
  text: string;              // ciudad, dirección o barrio
  types: PropertyType[];
  priceMin: number | null;
  priceMax: number | null;
  onlyMine: boolean;         // solo las propiedades del usuario
  /**
   * Solo propiedades con recorrido 3D o habitaciones medidas. Se aplica en el
   * cliente sobre las filas ya cargadas (es un filtro de interfaz sobre una
   * tabla relacionada, no una regla de autorización: de eso sigue ocupándose RLS).
   */
  onlyScanned: boolean;
}

export const EMPTY_FILTERS: PropertyFilters = {
  text: '',
  types: [],
  priceMin: null,
  priceMax: null,
  onlyMine: false,
  onlyScanned: false,
};
