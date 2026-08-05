import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { PropertyService, PropertyCard } from '../property.service';
import { PropertyFilters, EMPTY_FILTERS } from '../property-filters';
import { PROPERTY_TYPES, DEFAULT_MAP_CENTER } from '../../../core/config/constants';
import { PropertyType } from '../../../core/models/database.types';
import { PropertyListComponent } from './property-list.component';
import { PropertyMapComponent } from './property-map.component';
import { TranslocoDirective } from '@jsverse/transloco';
import { AppHeaderComponent } from '../../../core/layout/app-header.component';

/**
 * Dos modos, no cuatro. En ≥1024px "lista" se compone automáticamente con el
 * mapa al lado (lo que antes era "split"); en móvil es una cuadrícula de
 * tarjetas. Así el usuario elige *qué* quiere ver, no *cómo* maquetarlo.
 */
type ViewMode = 'lista' | 'mapa';
type SortMode = 'relevantes' | 'recientes' | 'precio-asc' | 'precio-desc';

/** Distancia aproximada en km (haversine). Infinity si falta alguna coordenada. */
function distanceKm(
  lat1: number,
  lng1: number,
  lat2: number | null,
  lng2: number | null,
): number {
  if (lat2 == null || lng2 == null) return Infinity;
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

@Component({
  selector: 'app-quebec-city',
  standalone: true,
  imports: [
    RouterLink,
    PropertyListComponent,
    PropertyMapComponent,
    TranslocoDirective,
    AppHeaderComponent,
  ],
  template: `
    <ng-container *transloco="let tr">
    <app-header />

    @if (auth.needsProfileCompletion()) {
      <div class="notice">
        {{ tr('property.notice.completePhone') }}
        <a routerLink="/completar-perfil">{{ tr('property.notice.completeNow') }}</a>
      </div>
    }

    <!-- Fila 1: la búsqueda es la acción primaria del patrón marketplace, así que
         ocupa el ancho y no compite con seis controles del mismo peso. -->
    <div class="searchbar">
      <div class="search">
        <svg class="search__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>
        </svg>
        <input class="input" type="search" [placeholder]="tr('property.search.placeholder')"
          [value]="filters().text" (input)="onText($any($event.target).value)" />
      </div>

      <div class="seg">
        <button [class.is-on]="mode() === 'lista'" (click)="mode.set('lista')"
          [attr.aria-pressed]="mode() === 'lista'">{{ tr('property.view.list') }}</button>
        <button [class.is-on]="mode() === 'mapa'" (click)="mode.set('mapa')"
          [attr.aria-pressed]="mode() === 'mapa'">{{ tr('property.view.map') }}</button>
      </div>
    </div>

    <!-- Fila 2: refinado. Secundario de forma explícita. -->
    <div class="refine">
      <button class="chip" [class.is-on]="filtersOpen()" (click)="filtersOpen.set(!filtersOpen())"
        [attr.aria-expanded]="filtersOpen()" aria-controls="panel-filtros">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" aria-hidden="true">
          <path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/>
        </svg>
        {{ tr('property.filters.button') }}
        @if (activeFilterCount() > 0) { <span class="chip__count">{{ activeFilterCount() }}</span> }
      </button>

      <!-- El diferenciador también como filtro: es lo que trae al usuario aquí. -->
      <button class="chip" [class.is-on]="filters().onlyScanned" (click)="toggleScanned()"
        [attr.aria-pressed]="filters().onlyScanned">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="m3 7 9 5 9-5"/><path d="M12 12v10"/>
        </svg>
        {{ tr('property.filters.scanned') }}
      </button>

      @if (auth.isAuthenticated()) {
        <button class="chip" [class.is-on]="filters().onlyMine"
          (click)="onMine(!filters().onlyMine)" [attr.aria-pressed]="filters().onlyMine">
          {{ tr('property.filters.mine') }}
        </button>
      }

      <select class="input sort" [value]="sort()"
        (change)="sort.set($any($event.target).value)"
        [attr.aria-label]="tr('property.sort.label')">
        <option value="relevantes">{{ tr('property.sort.relevant') }}</option>
        <option value="recientes">{{ tr('property.sort.recent') }}</option>
        <option value="precio-asc">{{ tr('property.sort.priceAsc') }}</option>
        <option value="precio-desc">{{ tr('property.sort.priceDesc') }}</option>
      </select>

      <span class="results" aria-live="polite">
        {{ loading() ? '…' : tr('property.results', { count: visibleProperties().length }) }}
      </span>
    </div>

    @if (filtersOpen()) {
      <div class="filters" id="panel-filtros">
        <div class="filters__group">
          <span class="filters__label">{{ tr('property.filters.type') }}</span>
          <div class="types">
            @for (type of types; track type.value) {
              <button class="chip" [class.is-on]="filters().types.includes(type.value)"
                [attr.aria-pressed]="filters().types.includes(type.value)"
                (click)="toggleType(type.value)">{{ tr(type.labelKey) }}</button>
            }
          </div>
        </div>
        <div class="filters__group">
          <span class="filters__label">{{ tr('property.filters.price') }}</span>
          <div class="price">
            <input class="input" type="number" min="0" [placeholder]="tr('property.filters.min')"
              [value]="filters().priceMin ?? ''" (input)="onPrice('min', $any($event.target).value)" />
            <span aria-hidden="true">—</span>
            <input class="input" type="number" min="0" [placeholder]="tr('property.filters.max')"
              [value]="filters().priceMax ?? ''" (input)="onPrice('max', $any($event.target).value)" />
          </div>
        </div>
        <button class="btn btn--ghost btn--sm clear" (click)="clearFilters()">
          {{ tr('property.filters.clear') }}
        </button>
      </div>
    }

    <!-- Dos modos en lugar de cuatro. En pantalla ancha "lista" ya es lista+mapa,
         así que el antiguo "split" deja de ser una opción que el usuario tenga
         que entender (y que en móvil no hacía nada). -->
    <div class="content" [class.content--split]="showList() && showMap()">
      @if (showList()) {
        <div class="scroll">
          <app-property-list [layout]="wide() ? 'list' : 'grid'" [properties]="visibleProperties()"
            [selectedId]="selectedId()" [loading]="loading()" (select)="onSelect($event)" />
        </div>
      }
      @if (showMap()) {
        <app-property-map [properties]="visibleProperties()" [center]="center()"
          [selectedId]="selectedId()" (markerSelect)="onSelect($event)" />
      }
    </div>
    </ng-container>
  `,
  styles: [`
    :host { display: flex; flex-direction: column; height: 100dvh; }

    .notice {
      background: var(--warn-050); color: var(--warn);
      padding: 12px var(--space-lg); font-size: var(--text-sm);
      border-bottom: 1px solid var(--line);
    }
    .notice a { color: var(--warn); text-decoration: underline; margin-left: var(--space-xs); }

    /* — Fila 1: búsqueda dominante — */
    .searchbar {
      display: flex; align-items: center; gap: var(--space-md);
      padding: var(--space-md) var(--space-lg) var(--space-sm);
    }
    .search { position: relative; flex: 1 1 auto; min-width: 0; }
    .search .input { padding-left: 44px; }
    .search__icon {
      position: absolute; left: 14px; top: 50%; transform: translateY(-50%);
      width: 18px; height: 18px; color: var(--ink-3); pointer-events: none;
    }

    /* — Fila 2: refinado, explícitamente secundario — */
    .refine {
      display: flex; align-items: center; gap: var(--space-sm); flex-wrap: wrap;
      padding: 0 var(--space-lg) var(--space-md);
      border-bottom: 1px solid var(--line);
    }
    .results {
      font-family: var(--font-mono); font-size: var(--text-sm); color: var(--ink-3);
      margin-left: var(--space-sm);
    }
    .sort {
      margin-left: auto; width: auto; min-height: 36px;
      padding: 7px 34px 7px 14px; font-size: var(--text-sm);
      appearance: none; cursor: pointer;
      background-image: linear-gradient(45deg, transparent 50%, var(--ink-3) 50%),
                        linear-gradient(135deg, var(--ink-3) 50%, transparent 50%);
      background-position: calc(100% - 18px) 50%, calc(100% - 13px) 50%;
      background-size: 5px 5px, 5px 5px; background-repeat: no-repeat;
    }

    .filters {
      display: flex; align-items: flex-end; gap: var(--space-xl); flex-wrap: wrap;
      padding: var(--space-md) var(--space-lg);
      border-bottom: 1px solid var(--line); background: var(--surface-2);
    }
    .filters__label {
      display: block; font-size: var(--text-sm); font-weight: 600;
      color: var(--ink); margin-bottom: var(--space-sm);
    }
    .types { display: flex; flex-wrap: wrap; gap: var(--space-sm); }
    .price { display: flex; align-items: center; gap: var(--space-sm); }
    .price .input { width: 110px; }
    .price span { color: var(--ink-3); }
    .clear { margin-left: auto; align-self: center; }

    .content { flex: 1; min-height: 0; }
    .content .scroll { height: 100%; overflow: auto; }
    .content--split { display: grid; grid-template-columns: minmax(400px, 1fr) 1.2fr; }
    .content--split .scroll { border-right: 1px solid var(--line); }

    @media (max-width: 1023px) {
      .searchbar { flex-wrap: wrap; }
      .seg { width: 100%; }
      .seg button { flex: 1; justify-content: center; }
    }
    @media (max-width: 720px) {
      .searchbar { padding: var(--space-md) var(--space-md) var(--space-sm); }
      .refine { padding: 0 var(--space-md) var(--space-md); }
      .filters { padding: var(--space-md); gap: var(--space-lg); }
      .filters__group { width: 100%; }
      .results { width: 100%; margin: var(--space-xs) 0 0; }
      .sort { margin-left: 0; flex: 1 1 140px; }
      .price .input { flex: 1; width: auto; }
      .clear { margin-left: 0; width: 100%; }
    }
  `],
})
export class QuebecCityComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly svc = inject(PropertyService);

  readonly types = PROPERTY_TYPES;

  readonly mode = signal<ViewMode>('lista');
  /** ≥1024px: hay sitio para lista y mapa a la vez. */
  readonly wide = signal(false);
  readonly filtersOpen = signal(false);
  readonly filters = signal<PropertyFilters>({ ...EMPTY_FILTERS });
  readonly properties = signal<PropertyCard[]>([]);
  readonly loading = signal(false);
  readonly selectedId = signal<string | null>(null);
  readonly center = signal<{ lat: number; lng: number }>(DEFAULT_MAP_CENTER);
  /** True cuando la geolocalización del usuario tuvo éxito (define "relevantes"). */
  readonly userLocated = signal(false);

  /** Orden del listado (la consulta llega por 'created_at' desc = recientes). */
  readonly sort = signal<SortMode>('relevantes');
  readonly sortedProperties = computed(() => {
    const rows = [...this.properties()]; // copia: Array.sort muta
    switch (this.sort()) {
      case 'recientes':
        return rows; // ya vienen por fecha desc
      case 'precio-asc':
        return rows.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
      case 'precio-desc':
        return rows.sort((a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity));
      case 'relevantes':
      default: {
        // Relevancia = cercanía al usuario (su zona/barrio). Sin geolocalización,
        // se queda como "más recientes" (el orden en que ya vienen).
        if (!this.userLocated()) return rows;
        const c = this.center();
        return rows.sort(
          (a, b) =>
            distanceKm(c.lat, c.lng, a.latitude, a.longitude) -
            distanceKm(c.lat, c.lng, b.latitude, b.longitude),
        );
      }
    }
  });

  /**
   * Filtro "solo escaneadas" aplicado en el cliente: las dimensiones y los
   * medios llegan como tablas relacionadas y las filas ya están cargadas y
   * acotadas por RLS. No es filtrado de autorización, que sigue en la base.
   */
  readonly visibleProperties = computed(() => {
    const rows = this.sortedProperties();
    if (!this.filters().onlyScanned) return rows;
    return rows.filter(
      (p) =>
        (p.property_dimensions?.length ?? 0) > 0 ||
        (p.property_media ?? []).some((m) => m.media_type === 'tour_3d'),
    );
  });

  readonly showList = computed(() => this.mode() === 'lista');
  readonly showMap = computed(() => this.mode() === 'mapa' || this.wide());

  private timer: ReturnType<typeof setTimeout> | undefined;
  private mq: MediaQueryList | undefined;
  private onMq = (e: MediaQueryListEvent) => this.wide.set(e.matches);

  ngOnInit(): void {
    void this.load();
    this.locateUser();
    // El mapa solo se instancia si de verdad cabe: crear una instancia de
    // MapLibre para ocultarla con display:none sería tirar memoria en móvil.
    this.mq = window.matchMedia('(min-width: 1024px)');
    this.wide.set(this.mq.matches);
    this.mq.addEventListener('change', this.onMq);
  }

  ngOnDestroy(): void {
    this.mq?.removeEventListener('change', this.onMq);
    clearTimeout(this.timer);
  }

  activeFilterCount(): number {
    const f = this.filters();
    return (
      f.types.length +
      (f.priceMin != null ? 1 : 0) +
      (f.priceMax != null ? 1 : 0)
    );
  }

  toggleScanned(): void {
    this.filters.update((f) => ({ ...f, onlyScanned: !f.onlyScanned }));
  }

  // --- Cambios de filtro ---
  onText(text: string): void {
    this.filters.update((f) => ({ ...f, text }));
    this.schedule();
  }
  onMine(onlyMine: boolean): void {
    this.filters.update((f) => ({ ...f, onlyMine }));
    void this.load();
  }
  toggleType(type: PropertyType): void {
    this.filters.update((f) => ({
      ...f,
      types: f.types.includes(type) ? f.types.filter((t) => t !== type) : [...f.types, type],
    }));
    void this.load();
  }
  onPrice(which: 'min' | 'max', raw: string): void {
    const value = raw === '' ? null : Number(raw);
    this.filters.update((f) => ({ ...f, [which === 'min' ? 'priceMin' : 'priceMax']: value }));
    this.schedule();
  }
  clearFilters(): void {
    this.filters.set({ ...EMPTY_FILTERS });
    void this.load();
  }

  onSelect(id: string): void {
    this.selectedId.set(id);
  }

  // --- Datos ---
  private schedule(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.load(), 300);
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const userId = this.auth.session()?.user?.id ?? null;
      this.properties.set(await this.svc.search(this.filters(), userId));
    } catch {
      this.properties.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  private locateUser(): void {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.center.set({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        this.userLocated.set(true);
      },
      () => {},
      { enableHighAccuracy: false, timeout: 5000 },
    );
  }
}
