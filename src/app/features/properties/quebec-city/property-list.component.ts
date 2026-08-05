import { Component, ElementRef, effect, input, output, viewChildren } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { PropertyCard } from '../property.service';
import { PropertyCardComponent } from '../shared/property-card.component';
import { aparecer } from '../../../core/util/motion';

@Component({
  selector: 'app-property-list',
  standalone: true,
  imports: [PropertyCardComponent, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      @if (loading()) {
        <p class="state">{{ t('property.list.searching') }}</p>
      } @else if (properties().length === 0) {
        <div class="state">
          <p class="state__title">{{ t('property.list.emptyTitle') }}</p>
          <p class="state__sub">{{ t('property.list.emptySub') }}</p>
        </div>
      } @else {
        <div class="grid" [class.grid--cards]="layout() === 'grid'">
          @for (p of properties(); track p.id) {
            <div #card (click)="select.emit(p.id)" (mouseenter)="hover.emit(p.id)">
              <app-property-card [property]="p" [selected]="p.id === selectedId()" [layout]="layout()" />
            </div>
          }
        </div>
      }
    </ng-container>
  `,
  styles: [`
    :host { display: block; }
    .grid { display: grid; gap: var(--space-sm); padding: var(--space-md); }
    .grid--cards {
      grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
      gap: var(--space-md);
    }
    .state { padding: var(--space-2xl) var(--space-lg); text-align: center; color: var(--ink-3); }
    .state__title {
      font-family: var(--font-display); font-weight: 700; font-size: var(--text-lg);
      color: var(--ink); margin: 0 0 var(--space-xs);
    }
    .state__sub { margin: 0; font-size: var(--text-sm); }

    @media (max-width: 520px) {
      .grid--cards { grid-template-columns: 1fr; }
    }
  `],
})
export class PropertyListComponent {
  readonly properties = input.required<PropertyCard[]>();
  readonly selectedId = input<string | null>(null);
  readonly loading = input<boolean>(false);
  /** 'list' = filas compactas; 'grid' = cuadrícula de tarjetas. */
  readonly layout = input<'list' | 'grid'>('list');

  readonly select = output<string>();
  readonly hover = output<string>();

  private readonly cards = viewChildren<ElementRef<HTMLElement>>('card');

  constructor() {
    // Al aplicar un filtro la lista se sustituye en silencio: el contador dice
    // "31 resultados" pero nada indica que las tarjetas son otras. Una entrada
    // escalonada breve lo hace legible. Solo las primeras: escalonar cincuenta
    // convertiría la señal en una espera. `aparecer` no hace nada si el sistema
    // pide movimiento reducido, y entonces `motion` ni se descarga.
    effect(() => {
      const els = this.cards().map((r) => r.nativeElement);
      if (els.length) void aparecer(els.slice(0, 10), { escalonado: 0.03 });
    });
  }
}
