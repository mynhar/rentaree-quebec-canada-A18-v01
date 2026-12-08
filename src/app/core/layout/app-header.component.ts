import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { AuthService } from '../auth/auth.service';
import { LanguageSwitcherComponent } from '../i18n/language-switcher.component';
import { AvatarComponent } from './avatar.component';
import { BrandComponent } from './brand.component';

/**
 * Barra de la app. No hay "shell": cada pantalla tras el login la importa y la
 * coloca ella misma. Composición de la referencia (marca · modos subrayados ·
 * idioma · acción · usuario).
 *
 * Las pantallas públicas (carte vivante, listado, ficha) la muestran también
 * sin sesión: los dos modos públicos y "Se connecter", que vuelve a la página
 * actual tras entrar (?volver=). La marca lleva entonces a la landing.
 *
 * Móvil primero: por debajo de 760px los modos bajan a una barra inferior fija,
 * al alcance del pulgar, con el inset del indicador de inicio de iOS.
 * Las opciones por rol (Escáner, Admin) se muestran según auth.role(); la
 * seguridad real la imponen los guards + RLS.
 */
@Component({
  selector: 'app-header',
  standalone: true,
  imports: [
    RouterLink, RouterLinkActive, TranslocoDirective,
    MatButtonModule, MatMenuModule,
    LanguageSwitcherComponent, BrandComponent, AvatarComponent,
  ],
  template: `
    <ng-container *transloco="let t">
      <a class="skip" href="#main">{{ t('nav.skip') }}</a>

      <header class="top">
        <app-brand [link]="auth.isAuthenticated() ? '/mapa' : '/'" [tagline]="true" />

        <nav class="modes" [attr.aria-label]="t('nav.main')">
          <a routerLink="/mapa" routerLinkActive="on">
            <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/></svg>
            {{ t('nav.liveMap') }}
          </a>
          <a routerLink="/quebec-city" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }">
            <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg>
            {{ t('nav.properties') }}
          </a>
          @if (isScanner()) {
            <a routerLink="/escaner" routerLinkActive="on">
              <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="m12 7 4.5 2.5v5L12 17l-4.5-2.5v-5z"/></svg>
              {{ t('nav.scans') }}
            </a>
          }
          @if (isAdmin()) {
            <a routerLink="/admin" routerLinkActive="on">
              <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 3 8.2 7 10 4-1.8 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/></svg>
              {{ t('nav.admin') }}
            </a>
          }
        </nav>

        <span class="spacer"></span>

        <app-language-switcher class="langs" />

        @if (auth.isAuthenticated()) {
          <a mat-flat-button routerLink="/quebec-city/nueva" class="new">
            <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
            {{ t('nav.newProperty') }}
          </a>

          <button type="button" class="me" [matMenuTriggerFor]="cuenta" [attr.aria-label]="t('nav.account')">
            <span class="me__txt">
              <b>{{ nombre() }}</b>
              @if (auth.role(); as r) { <small>{{ t('roles.' + r) }}</small> }
            </span>
            <app-avatar class="av" [perfil]="auth.profile()" [size]="36" />
          </button>

          <mat-menu #cuenta="matMenu" xPosition="before" class="menu-cuenta">
            <div class="menu-h" aria-hidden="true">
              <b>{{ nombre() }}</b>
              <span>{{ auth.profile()?.email }}</span>
            </div>
            <a mat-menu-item routerLink="/perfil">{{ t('nav.profile') }}</a>
            <a mat-menu-item routerLink="/quebec-city/nueva">{{ t('nav.newProperty') }}</a>
            <button mat-menu-item type="button" (click)="salir()">{{ t('nav.signOut') }}</button>
          </mat-menu>
        } @else {
          <a mat-flat-button routerLink="/auth" [queryParams]="{ volver: router.url }" class="entrar">{{ t('nav.signIn') }}</a>
        }
      </header>

      <nav class="tabbar" [attr.aria-label]="t('nav.main')">
        <a routerLink="/mapa" routerLinkActive="on">
          <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/></svg>
          <span>{{ t('nav.liveMap') }}</span>
        </a>
        <a routerLink="/quebec-city" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }">
          <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg>
          <span>{{ t('nav.properties') }}</span>
        </a>
        @if (isScanner()) {
          <a routerLink="/escaner" routerLinkActive="on">
            <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="m12 7 4.5 2.5v5L12 17l-4.5-2.5v-5z"/></svg>
            <span>{{ t('nav.scans') }}</span>
          </a>
        }
        @if (isAdmin()) {
          <a routerLink="/admin" routerLinkActive="on">
            <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 3 8.2 7 10 4-1.8 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/></svg>
            <span>{{ t('nav.admin') }}</span>
          </a>
        }
        @if (auth.isAuthenticated()) {
          <a routerLink="/quebec-city/nueva" routerLinkActive="on">
            <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>
            <span>{{ t('nav.publish') }}</span>
          </a>
        } @else {
          <a routerLink="/auth" [queryParams]="{ volver: router.url }">
            <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
            <span>{{ t('nav.signIn') }}</span>
          </a>
        }
      </nav>
    </ng-container>
  `,
  styles: [`
    .top {
      position: sticky; top: 0; z-index: var(--z-top);
      display: flex; align-items: center; gap: 22px;
      min-height: calc(var(--top) + env(safe-area-inset-top, 0px));
      padding: env(safe-area-inset-top, 0px) max(var(--gutter), env(safe-area-inset-right, 0px)) 0 max(var(--gutter), env(safe-area-inset-left, 0px));
      background: color-mix(in srgb, var(--cream) 94%, transparent);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border-bottom: 1px solid var(--line);
    }
    .spacer { flex: 1; }

    /* Modos: subrayado espresso, como "Live map / Back office". */
    .modes { display: flex; align-self: stretch; gap: 24px; }
    .modes a {
      display: flex; align-items: center; gap: 8px; padding: 0 2px;
      font-weight: 600; font-size: 13px; color: var(--ink3); text-decoration: none;
      border-bottom: 1.5px solid transparent; margin-bottom: -1px;
      transition: color var(--dur-fast) ease, border-color var(--dur-fast) ease;
    }
    .modes a.on { color: var(--ink); border-bottom-color: var(--espresso); }
    .modes .i { width: 17px; height: 17px; }

    .new .i { width: 16px; height: 16px; margin-right: 6px; }

    .me {
      display: flex; align-items: center; gap: 11px; min-height: var(--touch);
      padding: 0; border: 0; background: none; cursor: pointer; text-align: right;
    }
    .me__txt b { display: block; font-weight: 600; font-size: 13px; }
    .me__txt small { display: block; font-size: 11px; font-weight: 500; color: var(--ink3); }
    .av { transition: transform var(--dur-press) var(--ease-out); }
    .me:active .av { transform: scale(0.95); }

    @media (hover: hover) and (pointer: fine) {
      .modes a:not(.on):hover { color: var(--ink); }
    }

    /* Barra inferior (solo móvil). */
    .tabbar { display: none; }

    @media (max-width: 759px) {
      .top { gap: 10px; }
      .modes, .new, .me__txt, .entrar { display: none; }
      .tabbar {
        position: fixed; inset: auto 0 0 0; z-index: var(--z-top);
        display: grid; grid-auto-flow: column; grid-auto-columns: 1fr;
        padding: 6px max(8px, env(safe-area-inset-right, 0px)) calc(6px + env(safe-area-inset-bottom, 0px)) max(8px, env(safe-area-inset-left, 0px));
        background: color-mix(in srgb, var(--cream) 96%, transparent);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border-top: 1px solid var(--line);
      }
      .tabbar a {
        display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
        min-height: 52px; border-radius: var(--r-sm);
        font-size: 11px; font-weight: 600; color: var(--ink3); text-decoration: none;
        transition: color var(--dur-fast) ease, transform var(--dur-press) var(--ease-out);
      }
      .tabbar a:active { transform: scale(0.96); }
      .tabbar a.on { color: var(--ink); }
      .tabbar a.on .i { color: var(--bronze); }
      .tabbar .i { width: 22px; height: 22px; }
    }

    .menu-h { display: flex; flex-direction: column; gap: 2px; padding: 12px 16px 10px; border-bottom: 1px solid var(--line); }
    .menu-h b { font-family: var(--serif); font-size: 19px; font-weight: 600; }
    .menu-h span { font-size: var(--fs-xs); color: var(--ink3); }
  `],
})
export class AppHeaderComponent {
  readonly auth = inject(AuthService);
  readonly router = inject(Router);

  readonly isAdmin = computed(() => this.auth.role() === 'administrador');
  readonly isScanner = computed(() => this.auth.role() === 'escaner' || this.isAdmin());

  readonly nombre = computed(() => {
    const p = this.auth.profile();
    return p ? `${p.first_name} ${p.last_name}`.trim() : '';
  });

  async salir(): Promise<void> {
    await this.auth.signOut();
    void this.router.navigate(['/']);
  }
}
