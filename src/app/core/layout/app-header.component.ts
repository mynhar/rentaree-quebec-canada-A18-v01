import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AuthService } from '../auth/auth.service';
import { LanguageSwitcherComponent } from '../i18n/language-switcher.component';

/**
 * Barra superior compartida de la app autenticada. Se usa en todas las pantallas
 * tras el login (listado, ficha, formulario, escáner, admin) para que las opciones
 * de navegación estén siempre disponibles. Las opciones por rol (Escáner, Admin)
 * se muestran según `auth.role()`; la seguridad real la imponen los guards + RLS.
 */
@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, TranslocoDirective, LanguageSwitcherComponent],
  template: `
    <header class="appbar" *transloco="let t">
      <a routerLink="/quebec-city" class="mark">
        Rentaree<span class="mark__tick" aria-hidden="true"></span>
      </a>

      <div class="appbar__right">
        @if (auth.isAuthenticated()) {
          <a routerLink="/quebec-city" routerLinkActive="on"
            [routerLinkActiveOptions]="{ exact: true }" class="navlink">{{ t('nav.properties') }}</a>
        }
        <app-language-switcher />
        @if (auth.isAuthenticated()) {
          @if (auth.role() === 'escaner' || auth.role() === 'administrador') {
            <a routerLink="/escaner" routerLinkActive="on" class="navlink">{{ t('nav.scans') }}</a>
          }
          @if (auth.role() === 'administrador') {
            <a routerLink="/admin" routerLinkActive="on" class="navlink">{{ t('nav.admin') }}</a>
          }
          <a routerLink="/quebec-city/nueva" class="btn btn--primary btn--sm">{{ t('nav.newProperty') }}</a>
          <span class="user">{{ auth.profile()?.first_name }} {{ auth.profile()?.last_name }}</span>
          <button class="btn btn--ghost btn--sm" (click)="salir()">{{ t('nav.signOut') }}</button>
        }
      </div>
    </header>
  `,
  styles: [`
    .appbar {
      position: sticky; top: 0; z-index: var(--z-sticky);
      display: flex; align-items: center; gap: var(--space-md);
      padding: var(--space-sm) var(--space-lg);
      background: color-mix(in srgb, var(--surface) 88%, transparent);
      backdrop-filter: blur(12px) saturate(140%);
      border-bottom: 1px solid var(--line);
    }
    /* .mark / .mark__tick viven en styles.css (primitiva compartida). */
    .mark { flex: none; }

    /* Una sola fila que se desplaza en horizontal si no cabe. Antes hacía
       flex-wrap y a 375px la cabecera ocupaba tres líneas de viewport. */
    .appbar__right {
      margin-left: auto;
      display: flex; align-items: center; gap: var(--space-md);
      min-width: 0; overflow-x: auto; scrollbar-width: none;
      padding-block: 2px;
    }
    .appbar__right::-webkit-scrollbar { display: none; }
    .appbar__right > * { flex: none; }

    .navlink {
      position: relative;
      display: inline-flex; align-items: center; min-height: 36px;
      font-size: var(--text-sm); font-weight: 600; color: var(--ink-2);
      border-bottom: 2px solid transparent; white-space: nowrap;
      transition: color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out);
    }
    .navlink::after {
      content: ''; position: absolute; inset: 50% 0 auto 0;
      height: var(--touch); transform: translateY(-50%);
    }
    .navlink:hover { color: var(--ink); }
    .navlink.on { color: var(--ink); border-bottom-color: var(--accent); }
    .user { font-size: var(--text-sm); color: var(--ink-2); white-space: nowrap; }

    @media (max-width: 860px) {
      .appbar { padding: var(--space-sm) var(--space-md); gap: var(--space-sm); }
      .appbar__right { gap: var(--space-sm); }
      .user { display: none; }
    }
  `],
})
export class AppHeaderComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  async salir(): Promise<void> {
    await this.auth.signOut();
    void this.router.navigate(['/']);
  }
}
