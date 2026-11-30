// Edge Function admin-usuarios (Deno, desplegada en Supabase).
//
// Operaciones de administración de usuarios que necesitan la clave
// service_role, que nunca puede ir al navegador:
//   - crear     un usuario con contraseña temporal (correo ya confirmado),
//   - actualizar sus datos, su correo de acceso o su contraseña,
//   - desactivar (perfil inactivo + ban en Auth) y activar.
//
// No confía en el cliente: valida el JWT contra Auth, exige que quien llama sea
// administrador ACTIVO y valida cada dato. La desactivación tiene dos capas:
// el ban impide iniciar sesión y renovar el token; profiles.active hace que RLS
// (políticas restrictivas) le niegue todo dato aunque su token siga vivo.
//
// Fuente de verdad de este archivo: el repositorio. Se despliega con la
// herramienta deploy_edge_function de Supabase (verify_jwt = true).

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

type Rol = 'cliente' | 'escaner' | 'administrador';
const ROLES: readonly Rol[] = ['cliente', 'escaner', 'administrador'];
const IDIOMAS: readonly string[] = ['fr', 'en', 'es'];
/** ~100 años: desactivado hasta que un administrador lo reactive. */
const BAN = '876000h';
const MIN_PASSWORD = 8;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type Cuerpo = Record<string, unknown>;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });

/** Error con un código estable que la app traduce; message solo como apoyo. */
const fallo = (codigo: string, status: number, mensaje?: string) =>
  json({ error: codigo, message: mensaje ?? null }, status);

const texto = (v: unknown, max = 120): string | null =>
  typeof v === 'string' ? v.trim().slice(0, max) : null;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Datos {
  first_name: string;
  last_name: string;
  phone: string;
  role: Rol;
  language: string | null;
}

function leerDatos(b: Cuerpo): Datos | null {
  const first_name = texto(b['first_name']);
  const last_name = texto(b['last_name']);
  const phone = texto(b['phone'], 40) ?? '';
  const role = b['role'] as Rol;
  const language = b['language'] == null || b['language'] === '' ? null : texto(b['language'], 5);
  if (!first_name || !last_name || !ROLES.includes(role)) return null;
  if (language !== null && !IDIOMAS.includes(language)) return null;
  return { first_name, last_name, phone, role, language };
}

function leerEmail(v: unknown): string | null {
  const email = texto(v, 254)?.toLowerCase() ?? null;
  return email && EMAIL.test(email) ? email : null;
}

function leerId(v: unknown): string | null {
  const id = texto(v, 36);
  return id && UUID.test(id) ? id : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return fallo('metodo_no_permitido', 405);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  // 1. Quién llama: el JWT se valida contra Auth (no se decodifica a ciegas).
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: quien, error: errQuien } = await admin.auth.getUser(jwt);
  if (errQuien || !quien.user) return fallo('no_autenticado', 401);
  const yo = quien.user.id;

  // 2. Solo un administrador activo.
  const { data: perfil } = await admin.from('profiles').select('role, active').eq('id', yo).single();
  if (!perfil || perfil.role !== 'administrador' || !perfil.active) return fallo('prohibido', 403);

  let b: Cuerpo;
  try {
    b = await req.json();
  } catch {
    return fallo('datos_invalidos', 400);
  }

  switch (b['accion']) {
    case 'crear':
      return crear(admin, b);
    case 'actualizar':
      return actualizar(admin, b, yo);
    case 'desactivar':
      return desactivar(admin, b, yo);
    case 'activar':
      return activar(admin, b);
    default:
      return fallo('accion_desconocida', 400);
  }
});

async function crear(admin: SupabaseClient, b: Cuerpo): Promise<Response> {
  const d = leerDatos(b);
  const email = leerEmail(b['email']);
  const password = typeof b['password'] === 'string' ? b['password'] : '';
  if (!d || !email) return fallo('datos_invalidos', 400);
  if (password.length < MIN_PASSWORD) return fallo('weak_password', 400);

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { first_name: d.first_name, last_name: d.last_name, phone: d.phone },
  });
  if (error || !data.user) return fallo(error?.code ?? 'crear_fallo', error?.status ?? 500, error?.message);

  // El trigger handle_new_user ya creó el perfil como «cliente»: se completa.
  const { error: e2 } = await admin.from('profiles').update({ ...d, email }).eq('id', data.user.id);
  if (e2) {
    // No dejar un usuario a medias (sin rol ni datos).
    await admin.auth.admin.deleteUser(data.user.id);
    return fallo('crear_fallo', 500, e2.message);
  }
  return json({ ok: true, id: data.user.id }, 201);
}

async function actualizar(admin: SupabaseClient, b: Cuerpo, yo: string): Promise<Response> {
  const id = leerId(b['id']);
  const d = leerDatos(b);
  if (!id || !d) return fallo('datos_invalidos', 400);

  const { data: actual } = await admin.from('profiles').select('email, role').eq('id', id).single();
  if (!actual) return fallo('no_encontrado', 404);
  // Un administrador que se degradara se quedaría fuera de la administración.
  if (id === yo && d.role !== actual.role) return fallo('propio_rol', 400);

  const email = b['email'] == null ? actual.email : leerEmail(b['email']);
  if (!email) return fallo('datos_invalidos', 400);
  const password = typeof b['password'] === 'string' && b['password'] !== '' ? b['password'] : null;
  if (password !== null && password.length < MIN_PASSWORD) return fallo('weak_password', 400);

  // Primero Auth (correo/contraseña), después el perfil: si Auth falla no queda
  // un perfil con un correo que no sirve para entrar.
  const cambios: { email?: string; email_confirm?: boolean; password?: string } = {};
  if (email !== actual.email) Object.assign(cambios, { email, email_confirm: true });
  if (password) cambios.password = password;
  if (Object.keys(cambios).length) {
    const { error } = await admin.auth.admin.updateUserById(id, cambios);
    if (error) return fallo(error.code ?? 'actualizar_fallo', error.status ?? 500, error.message);
  }

  const { error } = await admin.from('profiles').update({ ...d, email }).eq('id', id);
  if (error) return fallo('actualizar_fallo', 500, error.message);
  return json({ ok: true });
}

async function desactivar(admin: SupabaseClient, b: Cuerpo, yo: string): Promise<Response> {
  const id = leerId(b['id']);
  if (!id) return fallo('datos_invalidos', 400);
  if (id === yo) return fallo('propia_cuenta', 400);

  // Primero el perfil: RLS le niega todo en el acto. Después el ban de Auth,
  // que impide iniciar sesión y renovar el token. Si el ban fallara, el usuario
  // seguiría bloqueado por RLS (el fallo deja el lado seguro).
  const { data, error } = await admin.from('profiles').update({ active: false }).eq('id', id).select('id');
  if (error) return fallo('desactivar_fallo', 500, error.message);
  if (!data?.length) return fallo('no_encontrado', 404);

  const { error: e2 } = await admin.auth.admin.updateUserById(id, { ban_duration: BAN });
  if (e2) return fallo('ban_fallo', 500, e2.message);
  return json({ ok: true });
}

async function activar(admin: SupabaseClient, b: Cuerpo): Promise<Response> {
  const id = leerId(b['id']);
  if (!id) return fallo('datos_invalidos', 400);

  // Orden inverso: si el perfil fallara, el usuario podría entrar en Auth pero
  // RLS lo seguiría bloqueando (otra vez el lado seguro).
  const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: 'none' });
  if (error) return fallo(error.code ?? 'activar_fallo', error.status ?? 500, error.message);

  const { data, error: e2 } = await admin.from('profiles').update({ active: true }).eq('id', id).select('id');
  if (e2) return fallo('activar_fallo', 500, e2.message);
  if (!data?.length) return fallo('no_encontrado', 404);
  return json({ ok: true });
}
