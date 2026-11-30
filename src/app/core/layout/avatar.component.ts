import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Profile } from '../models/database.types';
import { SupabaseService } from '../supabase/supabase.service';

/** Lo mínimo de un perfil que hace falta para dibujar su avatar. */
export type PerfilAvatar = Pick<Profile, 'first_name' | 'last_name' | 'avatar_path'>;

/**
 * Foto de perfil en un círculo o, sin foto, las iniciales sobre espresso.
 *
 * Es decorativo (aria-hidden): quien lo coloca pone siempre el nombre al lado en
 * texto. Si la imagen no carga (archivo borrado, red), vuelve a las iniciales.
 * La ruta cambia con cada foto nueva (nombre único), así que la caché del
 * navegador nunca muestra la anterior.
 */
@Component({
  selector: 'app-avatar',
  standalone: true,
  host: {
    'aria-hidden': 'true',
    '[style.--av]': 'size() + "px"',
  },
  template: `
    @if (url() && !fallo()) {
      <img [src]="url()" alt="" decoding="async" (error)="fallo.set(true)" />
    } @else {
      {{ iniciales() }}
    }
  `,
  styles: [`
    :host {
      display: inline-grid; place-items: center; flex: none;
      width: var(--av); height: var(--av); border-radius: 50%; overflow: hidden;
      background: var(--espresso); color: var(--cream);
      font-weight: 700; font-size: calc(var(--av) * 0.34); line-height: 1; letter-spacing: 0.02em;
      user-select: none; -webkit-user-select: none;
    }
    img { display: block; width: 100%; height: 100%; object-fit: cover; }
  `],
})
export class AvatarComponent {
  private readonly sb = inject(SupabaseService).client;

  readonly perfil = input<PerfilAvatar | null | undefined>(null);
  /** Diámetro en px. */
  readonly size = input(36);

  readonly fallo = signal(false);

  readonly url = computed(() => {
    const ruta = this.perfil()?.avatar_path;
    return ruta ? this.sb.storage.from('avatars').getPublicUrl(ruta).data.publicUrl : null;
  });

  readonly iniciales = computed(() => {
    const p = this.perfil();
    const ini = `${p?.first_name?.trim()[0] ?? ''}${p?.last_name?.trim()[0] ?? ''}`.toUpperCase();
    return ini || '·';
  });

  constructor() {
    // Una foto nueva merece un intento nuevo aunque la anterior fallara.
    effect(() => {
      this.url();
      this.fallo.set(false);
    }, { allowSignalWrites: true });
  }
}
