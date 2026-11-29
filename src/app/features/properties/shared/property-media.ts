import { PropertyCard } from '../property.service';

/**
 * Miniatura pública de un tour Matterport a partir de su URL de modelo
 * (…/show/?m=MODELID). Matterport expone un endpoint público de thumbnail.
 * Devuelve null si la URL no es de Matterport o no trae el id del modelo.
 */
export function matterportThumb(embedUrl: string | null | undefined): string | null {
  if (!embedUrl) return null;
  try {
    const u = new URL(embedUrl);
    if (!u.hostname.endsWith('matterport.com')) return null;
    const id = u.searchParams.get('m');
    return id
      ? `https://my.matterport.com/api/v1/player/models/${id}/thumb?width=720&dimensions=1x1`
      : null;
  } catch {
    return null;
  }
}

/** Rutas de las fotos de una propiedad, en orden de galería (la primera es la portada). */
export function photoPaths(p: Pick<PropertyCard, 'property_media'>): string[] {
  return (p.property_media ?? [])
    .filter((m) => m.media_type === 'photo' && m.storage_path)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((m) => m.storage_path as string);
}

/** URL embebida del recorrido 3D, si existe. */
export function tourEmbed(p: Pick<PropertyCard, 'property_media'>): string | null {
  return (p.property_media ?? []).find((m) => m.media_type === 'tour_3d')?.embed_url ?? null;
}

/** Habitaciones medidas en el escaneo 3D (0 = todavía sin escanear). */
export function measuredRooms(p: Pick<PropertyCard, 'property_dimensions'>): number {
  return p.property_dimensions?.length ?? 0;
}

/** ¿Pasó por el escaneo 3D? Recorrido o habitaciones medidas: el diferenciador. */
export function isScanned(p: Pick<PropertyCard, 'property_media' | 'property_dimensions'>): boolean {
  return tourEmbed(p) != null || measuredRooms(p) > 0;
}
