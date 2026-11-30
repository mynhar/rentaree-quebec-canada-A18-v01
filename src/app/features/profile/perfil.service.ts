import { Injectable, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { Profile } from '../../core/models/database.types';
import { SupabaseService } from '../../core/supabase/supabase.service';
import { FotosPerfilService } from '../../core/util/fotos-perfil.service';

export interface DatosPerfil {
  first_name: string;
  last_name: string;
  phone: string;
}

/**
 * El usuario edita su propio perfil: datos, foto y contraseña.
 *
 * Todo va directo a Supabase con la sesión del usuario; lo autoriza la base:
 * profiles_update deja tocar solo la propia fila, protect_role_change impide
 * cambiar rol, activo o correo, y las políticas avatars_* limitan Storage a la
 * carpeta <id del usuario>/. Tras cada escritura se publica la fila devuelta en
 * auth.profile, así la cabecera y la pantalla se actualizan sin recargar.
 */
@Injectable({ providedIn: 'root' })
export class PerfilService {
  private readonly sb = inject(SupabaseService).client;
  private readonly auth = inject(AuthService);
  private readonly fotos = inject(FotosPerfilService);

  private uid(): string {
    const id = this.auth.session()?.user?.id;
    if (!id) throw new Error('Session expired');
    return id;
  }

  async guardarDatos(d: DatosPerfil): Promise<void> {
    await this.actualizar({ ...d });
  }

  /** Foto nueva: la sube, la fija en el perfil y borra la anterior (FotosPerfilService). */
  async cambiarFoto(jpeg: Blob): Promise<void> {
    this.auth.profile.set(await this.fotos.cambiar(this.uid(), jpeg));
  }

  /** Vuelve a la foto de Google o a las iniciales. */
  async quitarFoto(): Promise<void> {
    this.auth.profile.set(await this.fotos.quitar(this.uid()));
  }

  /** True si la cuenta tiene contraseña propia; false si solo entra con Google. */
  tienePassword(): boolean {
    const meta = this.auth.session()?.user?.app_metadata;
    const proveedores = Array.isArray(meta?.providers) ? meta.providers : [meta?.provider];
    return proveedores.includes('email');
  }

  /**
   * Cambia (o, con Google, define) la contraseña.
   *
   * Con contraseña previa se comprueba la actual iniciando sesión con ella: así
   * quien encuentre la sesión abierta no puede cambiarla. Además se envía como
   * current_password, que Auth valida por su cuenta si el proyecto tiene activado
   * «Require current password when changing password».
   */
  async cambiarPassword(nueva: string, actual: string | null): Promise<void> {
    if (actual !== null) {
      const email = this.auth.session()?.user?.email ?? '';
      const { error } = await this.sb.auth.signInWithPassword({ email, password: actual });
      if (error) throw error;
    }
    const { error } = await this.sb.auth.updateUser(
      actual !== null ? { password: nueva, current_password: actual } : { password: nueva },
    );
    if (error) throw error;
  }

  private async actualizar(cambios: Partial<Profile>): Promise<void> {
    const { data, error } = await this.sb
      .from('profiles')
      .update(cambios)
      .eq('id', this.uid())
      .select()
      .single();
    if (error) throw error;
    this.auth.profile.set(data as Profile);
  }
}
