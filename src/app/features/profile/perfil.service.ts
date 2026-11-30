import { Injectable, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { Profile } from '../../core/models/database.types';
import { SupabaseService } from '../../core/supabase/supabase.service';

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

  private uid(): string {
    const id = this.auth.session()?.user?.id;
    if (!id) throw new Error('Session expired');
    return id;
  }

  async guardarDatos(d: DatosPerfil): Promise<void> {
    await this.actualizar({ ...d });
  }

  /**
   * Sube la foto nueva con un nombre único, la fija en el perfil y borra la
   * anterior. Si el perfil no se actualiza, se borra la recién subida: ni
   * huérfanos ni un perfil apuntando a un archivo que no existe.
   */
  async cambiarFoto(jpeg: Blob): Promise<void> {
    const id = this.uid();
    const anterior = this.auth.profile()?.avatar_path ?? null;
    const ruta = `${id}/${crypto.randomUUID()}.jpg`;
    const bucket = this.sb.storage.from('avatars');

    const { error } = await bucket.upload(ruta, jpeg, {
      contentType: 'image/jpeg',
      upsert: false,
      // El nombre no se reutiliza nunca: puede quedarse en caché un año.
      cacheControl: '31536000',
    });
    if (error) throw error;

    try {
      await this.actualizar({ avatar_path: ruta });
    } catch (e) {
      await bucket.remove([ruta]);
      throw e;
    }
    // Silencioso: si falla, queda un archivo suelto en su carpeta, no un error visible.
    if (anterior) await bucket.remove([anterior]);
  }

  /** Vuelve a las iniciales: primero el perfil, después el archivo. */
  async quitarFoto(): Promise<void> {
    const anterior = this.auth.profile()?.avatar_path ?? null;
    if (!anterior) return;
    await this.actualizar({ avatar_path: null });
    await this.sb.storage.from('avatars').remove([anterior]);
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

/**
 * Recorta la imagen a un cuadrado centrado y la reduce a `lado` px como JPEG.
 * Respeta la orientación EXIF de las fotos de móvil. El fondo de las imágenes
 * con transparencia es el crema de la carta (un JPEG no tiene alfa).
 */
export async function recortarAvatar(archivo: File, lado: number): Promise<Blob> {
  const bmp = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  try {
    const s = Math.min(bmp.width, bmp.height);
    const out = Math.min(lado, s);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = out;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--cream').trim() || 'white';
    ctx.fillRect(0, 0, out, out);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, out, out);
    return await new Promise<Blob>((ok, ko) =>
      canvas.toBlob((b) => (b ? ok(b) : ko(new Error('JPEG encoding failed'))), 'image/jpeg', 0.86),
    );
  } finally {
    bmp.close();
  }
}
