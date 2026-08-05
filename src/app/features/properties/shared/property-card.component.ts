import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AuthService } from '../../../core/auth/auth.service';
import { PropertyCard, PropertyService, canEditProperty } from '../property.service';
import { propertyTypeKey } from '../../../core/config/constants';
import { buildAddress, formatCAD } from '../../../core/util/format';

/**
 * Miniatura pública de un tour Matterport a partir de su URL de modelo
 * (…/show/?m=MODELID). Matterport expone un endpoint público de thumbnail.
 * Devuelve null si la URL no es de Matterport o no trae el id del modelo.
 */
function matterportThumb(embedUrl: string | null | undefined): string | null {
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

@Component({
  selector: 'app-property-card',
  standalone: true,
  imports: [RouterLink, TranslocoDirective],
  template: `
    <article class="card" [class.card--sel]="selected()"
      [class.card--grid]="layout() === 'grid'" *transloco="let t">
      <div class="thumb">
        @if (thumb()) {
          <img [src]="thumb()" loading="lazy"
            [alt]="t('property.card.photoAlt', { type: t(typeKey()), address: address() })" />
        } @else {
          <svg viewBox="0 0 120 90" fill="none" aria-hidden="true" class="thumb__plan">
            <rect x="12" y="12" width="96" height="66" stroke="currentColor" stroke-width="1.5"/>
            <line x1="66" y1="12" x2="66" y2="48" stroke="currentColor" stroke-width="1.5"/>
            <line x1="66" y1="48" x2="108" y2="48" stroke="currentColor" stroke-width="1.5"/>
          </svg>
        }

        <!-- El diferenciador, visible ya en el listado: sin esto Rentaree se
             ve igual que cualquier portal inmobiliario. -->
        @if (hasTour()) {
          <span class="badge badge--trust thumb__badge">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
              stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="m3 7 9 5 9-5"/><path d="M12 12v10"/>
            </svg>
            {{ t('property.card.badge3d') }}
          </span>
        }

        <span class="price scrim">{{ price() }}<span>{{ t('property.perMonth') }}</span></span>
      </div>
      <div class="body">
        <div class="row1">
          <span class="type">{{ t(typeKey()) }}</span>
          @if (property().area != null) {
            <span class="area">{{ property().area }} {{ property().area_unit }}</span>
          }
        </div>
        <p class="addr">{{ address() }}</p>
        <div class="meta">
          @if (property().bedrooms != null) {
            <span>{{ property().bedrooms }} {{ t('property.card.bedroomsShort') }}</span>
          }
          @if (property().bathrooms != null) {
            <span>{{ property().bathrooms }} {{ t('property.card.bathroomsShort') }}</span>
          }
          @if (property().neighbourhood) { <span>{{ property().neighbourhood }}</span> }
        </div>

        @if (measuredRooms(); as n) {
          <p class="measured">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
              stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M3 12h18"/><path d="M3 8v8"/><path d="M21 8v8"/>
              <path d="M8 10v4"/><path d="M13 10v4"/><path d="M18 10v4"/>
            </svg>
            {{ t(n === 1 ? 'property.card.measuredOne' : 'property.card.measured', { count: n }) }}
          </p>
        }

        <div class="links">
          <a class="see" [routerLink]="['/propiedad', property().id]" (click)="$event.stopPropagation()">
            {{ t('property.card.see') }}
          </a>
          @if (canEdit()) {
            <a class="see see--edit" [routerLink]="['/propiedad', property().id, 'editar']"
              (click)="$event.stopPropagation()">
              {{ t('property.card.edit') }}
            </a>
          }
        </div>
      </div>
    </article>
  `,
  styles: [`
    .card {
      display: grid;
      grid-template-columns: 132px 1fr;
      gap: var(--space-md);
      padding: var(--space-sm);
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: var(--radius-lg);
      cursor: pointer;
      transition: border-color var(--dur-fast) var(--ease-out),
                  box-shadow var(--dur-fast) var(--ease-out);
    }
    .card:hover { border-color: var(--line-strong); box-shadow: var(--shadow); }
    .card--sel { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-050); }

    /* Vista de tarjetas: vertical, foto grande arriba */
    .card--grid { grid-template-columns: 1fr; gap: 0; }
    .card--grid .thumb { aspect-ratio: 16 / 10; }
    .card--grid .thumb__plan { width: 45%; }
    .card--grid .body { padding: var(--space-md) var(--space-sm) var(--space-sm); }

    .thumb {
      position: relative;
      aspect-ratio: 4 / 3;
      background: var(--surface-2);
      border-radius: var(--radius);
      overflow: hidden;
      display: flex; align-items: center; justify-content: center;
    }
    .thumb img { width: 100%; height: 100%; object-fit: cover; }
    .thumb__plan { width: 70%; color: var(--line-2); }
    .thumb__badge { position: absolute; top: var(--space-sm); left: var(--space-sm); }
    .price {
      position: absolute; left: var(--space-sm); bottom: var(--space-sm);
      font-family: var(--font-mono); font-size: var(--text-sm); font-weight: 600;
      padding: 4px 9px; border-radius: var(--radius);
    }
    .price span { font-weight: 400; opacity: .7; font-size: var(--text-xs); }

    .body { min-width: 0; padding: var(--space-xs) var(--space-xs) var(--space-xs) 0; }
    .row1 { display: flex; justify-content: space-between; align-items: baseline; gap: var(--space-sm); }
    .type { font-weight: 600; font-size: var(--text-base); color: var(--ink); }
    .area { font-family: var(--font-mono); font-size: var(--text-sm); color: var(--ink-3); }
    .addr {
      margin: var(--space-xs) 0 var(--space-sm); font-size: var(--text-sm); color: var(--ink-2);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .meta {
      display: flex; flex-wrap: wrap; gap: var(--space-xs) var(--space-md);
      font-size: var(--text-sm); color: var(--ink-3);
    }
    .measured {
      display: flex; align-items: center; gap: 6px;
      margin: var(--space-sm) 0 0;
      font-family: var(--font-mono); font-size: var(--text-xs);
      color: var(--trust);
    }
    .measured svg { width: 14px; height: 14px; flex: none; }

    .links { display: flex; gap: var(--space-md); }
    .see {
      display: inline-flex; align-items: center; min-height: 36px;
      margin-top: var(--space-xs); font-size: var(--text-sm); font-weight: 600; color: var(--accent);
    }
    .see--edit { color: var(--ink-2); }
    .see--edit:hover { color: var(--ink); }

    @media (max-width: 520px) {
      .card { grid-template-columns: 104px 1fr; gap: var(--space-sm); }
      .thumb__badge { top: 4px; left: 4px; }
    }
  `],
})
export class PropertyCardComponent {
  private readonly svc = inject(PropertyService);
  private readonly auth = inject(AuthService);

  readonly property = input.required<PropertyCard>();
  readonly selected = input<boolean>(false);
  /** 'list' = tarjeta horizontal compacta; 'grid' = tarjeta vertical con foto grande. */
  readonly layout = input<'list' | 'grid'>('list');

  /** Espejo de la política RLS: solo decide si se ve el enlace de editar. */
  readonly canEdit = computed(() =>
    canEditProperty(this.property(), this.auth.session()?.user?.id ?? null, this.auth.role()),
  );

  readonly photo = computed(() => {
    const media = (this.property().property_media ?? [])
      .filter((m) => m.media_type === 'photo')
      .sort((a, b) => a.sort_order - b.sort_order);
    return media.length ? this.svc.photoUrl(media[0].storage_path) : null;
  });

  /** URL embebida del recorrido 3D (Matterport), si existe. */
  readonly tourEmbed = computed(
    () => (this.property().property_media ?? []).find((m) => m.media_type === 'tour_3d')?.embed_url ?? null,
  );

  /**
   * Imagen de la tarjeta: la foto de la propiedad si la hay; si no, la miniatura
   * pública del tour 3D de Matterport; si tampoco, null (se dibuja el plano).
   */
  readonly thumb = computed(() => this.photo() ?? matterportThumb(this.tourEmbed()));

  /** ¿Tiene recorrido 3D? Es media parte del diferenciador. */
  readonly hasTour = computed(() => this.tourEmbed() != null);

  /**
   * Habitaciones medidas en el escaneo 3D (0 = no escaneada todavía).
   * La otra media parte del diferenciador: "dimensiones reales, no estimadas".
   */
  readonly measuredRooms = computed(() => this.property().property_dimensions?.length ?? 0);

  readonly price = computed(() => formatCAD(this.property().price));
  readonly address = computed(() => buildAddress(this.property()));
  /** Clave, no texto: traducirlo aquí lo congelaría en el idioma actual. */
  readonly typeKey = computed(() => propertyTypeKey(this.property().property_type));
}
