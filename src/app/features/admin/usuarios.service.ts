import { Injectable, inject } from '@angular/core';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { SupabaseService } from '../../core/supabase/supabase.service';
import { AppLanguage, UserRole } from '../../core/models/database.types';

export interface DatosUsuario {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  role: UserRole;
  language: AppLanguage | null;
}

/** Error de la Edge Function: un código estable (la app lo traduce) y un mensaje de apoyo. */
export class ErrorAdmin extends Error {
  constructor(
    readonly codigo: string,
    mensaje: string | null,
  ) {
    super(mensaje ?? codigo);
  }
}

/**
 * Altas, cambios y bajas lógicas de usuarios. Van por la Edge Function
 * admin-usuarios (supabase/functions/admin-usuarios) porque necesitan la clave
 * service_role, que nunca llega al navegador; la función comprueba que quien
 * llama es un administrador activo. Leer la lista de perfiles sigue siendo una
 * consulta normal (ScanService.listProfiles), acotada por RLS.
 */
@Injectable({ providedIn: 'root' })
export class UsuariosService {
  private readonly sb = inject(SupabaseService).client;

  crear(d: DatosUsuario & { password: string }): Promise<{ id: string }> {
    return this.llamar({ accion: 'crear', ...d });
  }

  /** password vacío o ausente = no se cambia. */
  actualizar(id: string, d: DatosUsuario & { password?: string }): Promise<void> {
    return this.llamar({ accion: 'actualizar', id, ...d });
  }

  desactivar(id: string): Promise<void> {
    return this.llamar({ accion: 'desactivar', id });
  }

  activar(id: string): Promise<void> {
    return this.llamar({ accion: 'activar', id });
  }

  private async llamar<T>(body: Record<string, unknown>): Promise<T> {
    const { data, error } = await this.sb.functions.invoke<T>('admin-usuarios', { body });
    if (!error) return data as T;
    if (error instanceof FunctionsHttpError) {
      const r = (await (error.context as Response).json().catch(() => null)) as
        | { error?: string; message?: string | null }
        | null;
      throw new ErrorAdmin(r?.error ?? 'desconocido', r?.message ?? null);
    }
    throw error;
  }
}
