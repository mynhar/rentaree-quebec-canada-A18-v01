import { Component, ElementRef, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { ScanService, ScanRequestFull } from '../scanning/scan.service';
import { scanStatusKey } from '../scanning/scanner-dashboard.component';
import { AppHeaderComponent } from '../../core/layout/app-header.component';
import { Profile, UserRole, ScanStatus } from '../../core/models/database.types';
import { buildAddress } from '../../core/util/format';
import { errorMessage } from '../../core/util/errors';
import { aparecer } from '../../core/util/motion';

const ROLES: UserRole[] = ['cliente', 'escaner', 'administrador'];

type Tab = 'escaneos' | 'usuarios';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [FormsModule, RouterLink, AppHeaderComponent, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
    <app-header />

    <main class="wrap">
      <!-- Pestañas de verdad: antes eran dos botones sueltos, sin relación
           anunciada con el panel que muestran. -->
      <div class="seg" role="tablist" [attr.aria-label]="t('admin.title')"
        (keydown.arrowleft)="otraPestana()" (keydown.arrowright)="otraPestana()">
        <!-- tabindex móvil: el tabulador entra en la pestaña activa; entre
             pestañas se navega con las flechas (patrón WAI-ARIA). -->
        <button #tabEscaneos role="tab" id="tab-escaneos" aria-controls="panel-escaneos"
          [class.is-on]="tab() === 'escaneos'" [attr.aria-selected]="tab() === 'escaneos'"
          [attr.tabindex]="tab() === 'escaneos' ? 0 : -1"
          (click)="tab.set('escaneos')">
          {{ t('admin.tabs.scans') }}
        </button>
        <button #tabUsuarios role="tab" id="tab-usuarios" aria-controls="panel-usuarios"
          [class.is-on]="tab() === 'usuarios'" [attr.aria-selected]="tab() === 'usuarios'"
          [attr.tabindex]="tab() === 'usuarios' ? 0 : -1"
          (click)="tab.set('usuarios')">
          {{ t('admin.tabs.users') }}
        </button>
      </div>

      <div role="alert">
        @if (errorKey() || errorText(); as _) {
          <p class="msg msg--error">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
              aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>
            @if (errorKey(); as key) { {{ t(key) }} } @else { {{ errorText() }} }
          </p>
        }
      </div>
      <!-- Asignar técnico o cambiar un rol se guarda al instante y sin ningún
           acuse: sin esta región, el administrador no sabe si surtió efecto. -->
      <p class="msg msg--ok" role="status">
        @if (okKey(); as k) {
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m4 12 5 5L20 6"/>
          </svg>
          {{ t(k) }}
        }
      </p>

      @if (tab() === 'escaneos') {
        <section #panel id="panel-escaneos" role="tabpanel" aria-labelledby="tab-escaneos">
          <h1>{{ t('admin.scans.title') }}</h1>
          <p class="lead">{{ t('admin.scans.lead') }}</p>

          @if (loading()) {
            <p class="state">{{ t('common.loading') }}</p>
          } @else if (requests().length === 0) {
            <p class="state">{{ t('admin.scans.empty') }}</p>
          } @else {
            <!-- La tabla desborda en móvil: para poder recorrerla con el teclado
                 la zona de scroll tiene que ser enfocable (WCAG 2.1.1). -->
            <div class="scroller" tabindex="0" role="region"
              [attr.aria-label]="t('admin.scans.title')">
              <table class="table">
                <thead>
                  <tr>
                    <th>{{ t('admin.scans.expediente') }}</th>
                    <th>{{ t('admin.scans.property') }}</th>
                    <th>{{ t('admin.scans.status') }}</th>
                    <th>{{ t('admin.scans.scanner') }}</th>
                    <th>{{ t('admin.scans.schedule') }}</th>
                    <th><span class="sr-only">{{ t('admin.scans.view') }}</span></th>
                  </tr>
                </thead>
                <tbody>
                  @for (r of requests(); track r.id) {
                    <tr>
                      <td class="acc">{{ r.properties.expediente }}</td>
                      <td class="strong">{{ addr(r) }}</td>
                      <td>
                        <span class="badge" [class.badge--ok]="r.status === 'completado'"
                          [class.badge--muted]="r.status !== 'completado'">{{ t(statusKey(r.status)) }}</span>
                      </td>
                      <td>
                        <!-- Cada control repetido necesita su propia etiqueta: sin
                             ella el lector anuncia seis «lista desplegable» iguales. -->
                        <select class="input input--sm" [ngModel]="r.scanner_id ?? ''"
                          (ngModelChange)="assign(r, $event)"
                          [attr.aria-label]="t('admin.scans.scannerFor', { exp: r.properties.expediente })">
                          <option value="">{{ t('admin.scans.unassigned') }}</option>
                          @for (s of scanners(); track s.id) {
                            <option [value]="s.id">{{ s.first_name }} {{ s.last_name }}</option>
                          }
                        </select>
                      </td>
                      <td>
                        <input class="input input--sm date" type="datetime-local"
                          [value]="toLocalInput(r.scheduled_at)"
                          (change)="schedule(r, $any($event.target).value)"
                          [attr.aria-label]="t('admin.scans.scheduleFor', { exp: r.properties.expediente })" />
                      </td>
                      <td>
                        <a class="btn btn--ghost btn--sm" [routerLink]="['/propiedad', r.property_id]">
                          {{ t('admin.scans.view') }}
                        </a>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      } @else {
        <section #panel id="panel-usuarios" role="tabpanel" aria-labelledby="tab-usuarios">
          <h1>{{ t('admin.users.title') }}</h1>
          <p class="lead">{{ t('admin.users.lead') }}</p>

          @if (loading()) {
            <p class="state">{{ t('common.loading') }}</p>
          } @else {
            <div class="scroller" tabindex="0" role="region"
              [attr.aria-label]="t('admin.users.title')">
              <table class="table">
                <thead>
                  <tr>
                    <th>{{ t('admin.users.name') }}</th>
                    <th>{{ t('admin.users.email') }}</th>
                    <th>{{ t('admin.users.phone') }}</th>
                    <th>{{ t('admin.users.role') }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (p of profiles(); track p.id) {
                    <tr>
                      <td class="strong">{{ p.first_name }} {{ p.last_name }}</td>
                      <td class="muted">{{ p.email }}</td>
                      <td>{{ p.phone || '—' }}</td>
                      <td>
                        <select class="input input--sm" [ngModel]="p.role"
                          (ngModelChange)="changeRole(p, $event)"
                          [attr.aria-label]="t('admin.users.roleFor', { name: p.first_name + ' ' + p.last_name })">
                          @for (role of roles; track role) {
                            <option [value]="role">{{ t('roles.' + role) }}</option>
                          }
                        </select>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      }
    </main>
    </ng-container>
  `,
  styles: [`
    /* .seg, .table, .badge, .input y .btn son primitivas de styles.css: aquí solo
       se posiciona y se ajusta la densidad propia de una pantalla de gestión. */
    :host { display: block; min-height: 100dvh; }
    .wrap { max-width: 1040px; margin: 0 auto; padding: var(--space-xl) var(--page-gutter) var(--space-4xl); }
    .seg { margin-bottom: var(--space-xl); }

    h1 { font-size: var(--text-2xl); margin-bottom: 5px; }
    .lead { color: var(--ink-2); font-size: var(--text-base); margin: 0 0 var(--space-lg); }
    .state { padding: var(--space-2xl) 0; text-align: center; color: var(--ink-3); }

    .scroller { overflow-x: auto; background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius-lg); }
    .scroller:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .table th { padding: 12px 14px; background: var(--surface-2); border-bottom: 1px solid var(--line-2); white-space: nowrap; }
    .table td { padding: 10px 14px; font-family: var(--font-body); font-size: var(--text-sm); vertical-align: middle; }
    /* El expediente es un dato medido: monoespaciada, como el precio y las cotas. */
    .acc { font-family: var(--font-mono); font-size: var(--text-sm); color: var(--accent); white-space: nowrap; }
    .strong { font-weight: 600; color: var(--ink); }
    .muted { color: var(--ink-2); }

    .input--sm { min-height: 38px; padding: 7px 10px; font-size: var(--text-sm); width: auto; min-width: 170px; }
    .date { min-width: 210px; font-family: var(--font-mono); }

    .msg { margin-bottom: var(--space-md); }
  `],
})
export class AdminComponent implements OnInit {
  private readonly svc = inject(ScanService);

  readonly roles = ROLES;
  readonly tab = signal<Tab>('escaneos');
  readonly requests = signal<ScanRequestFull[]>([]);
  readonly profiles = signal<Profile[]>([]);
  readonly loading = signal(true);

  // Claves de traducción; el texto crudo solo para errores de Supabase sin clave.
  readonly errorKey = signal<string | null>(null);
  readonly errorText = signal<string | null>(null);
  /** Acuse de la última acción (guardan al instante, sin botón de confirmar). */
  readonly okKey = signal<string | null>(null);

  readonly scanners = computed(() =>
    this.profiles().filter((p) => p.role === 'escaner' || p.role === 'administrador'),
  );

  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly btnEscaneos = viewChild<ElementRef<HTMLButtonElement>>('tabEscaneos');
  private readonly btnUsuarios = viewChild<ElementRef<HTMLButtonElement>>('tabUsuarios');

  constructor() {
    // Al cambiar de pestaña el panel se destruye y se recrea: la entrada corta
    // deja claro que lo que hay debajo es contenido nuevo, no la misma tabla.
    effect(() => {
      const el = this.panel()?.nativeElement;
      if (el) void aparecer(el, { desplazamiento: 6 });
    });
  }

  async ngOnInit(): Promise<void> {
    this.loading.set(true);
    try {
      const [reqs, profs] = await Promise.all([
        this.svc.listRequests(),
        this.svc.listProfiles(),
      ]);
      this.requests.set(reqs);
      this.profiles.set(profs);
    } catch (e) {
      this.showError(e, 'admin.errors.load');
    } finally {
      this.loading.set(false);
    }
  }

  statusKey(s: ScanStatus): string {
    return scanStatusKey(s);
  }

  /**
   * Solo hay dos pestañas, así que izquierda y derecha hacen lo mismo: cambiar.
   * Con role="tablist" las flechas son lo que se espera; sin ellas el patrón
   * queda a medias (se anuncia como pestañas pero no se maneja como tales).
   * El foco tiene que seguir a la pestaña activa, o se queda en la que ya no lo está.
   */
  otraPestana(): void {
    const destino: Tab = this.tab() === 'escaneos' ? 'usuarios' : 'escaneos';
    this.tab.set(destino);
    const btn = destino === 'escaneos' ? this.btnEscaneos() : this.btnUsuarios();
    btn?.nativeElement.focus();
  }

  addr(r: ScanRequestFull): string {
    return buildAddress(r.properties);
  }

  async assign(r: ScanRequestFull, scannerId: string): Promise<void> {
    this.clearError();
    try {
      await this.svc.assignScanner(r.id, r.property_id, scannerId || null);
      this.requests.set(await this.svc.listRequests());
      this.okKey.set('admin.saved.assign');
    } catch (e) {
      this.showError(e, 'admin.errors.assign');
    }
  }

  /** Agenda la fecha/hora de la visita a partir del <input datetime-local>. */
  async schedule(r: ScanRequestFull, value: string): Promise<void> {
    this.clearError();
    const iso = value ? new Date(value).toISOString() : null;
    try {
      await this.svc.schedule(r.id, iso);
      this.requests.set(await this.svc.listRequests());
      this.okKey.set('admin.saved.schedule');
    } catch (e) {
      this.showError(e, 'admin.errors.schedule');
    }
  }

  /** ISO (UTC) -> valor local "YYYY-MM-DDTHH:mm" para el input datetime-local. */
  toLocalInput(iso: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  async changeRole(p: Profile, role: UserRole): Promise<void> {
    this.clearError();
    try {
      await this.svc.setRole(p.id, role);
      this.profiles.set(await this.svc.listProfiles());
      this.okKey.set('admin.saved.role');
    } catch (e) {
      this.showError(e, 'admin.errors.role');
    }
  }

  /** Con mensaje de Supabase se muestra tal cual; sin él, la clave genérica. */
  private showError(e: unknown, fallbackKey: string): void {
    const raw = errorMessage(e, '');
    this.errorKey.set(raw ? null : fallbackKey);
    this.errorText.set(raw || null);
  }

  private clearError(): void {
    this.errorKey.set(null);
    this.errorText.set(null);
    this.okKey.set(null);
  }
}
