import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';

/**
 * Exige sesión activa; si no la hay, redirige a /auth con la ruta pedida en
 * ?volver=, para que tras entrar el usuario siga donde iba (publicar, editar).
 */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.whenReady();

  return auth.isAuthenticated()
    ? true
    : router.createUrlTree(['/auth'], { queryParams: { volver: state.url } });
};
