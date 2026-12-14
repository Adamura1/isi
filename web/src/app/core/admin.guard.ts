/**
 * Guard de rute pentru paginile de administrare.
 *
 * ATENTIE: acesta este doar un filtru de interfata. Securitatea reala sta in
 * regulile Firestore si in verificarea `request.auth.token.rol` din Cloud Functions.
 * Un guard din browser poate fi ocolit; regulile de pe server, nu.
 */
import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { AuthService } from './auth.service';

export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  // Asteptam restabilirea sesiunii, ca sa nu decidem pe baza starii initiale (neautentificat).
  await auth.pregatit;

  if (auth.esteAdmin()) return true;
  if (!auth.esteAutentificat()) return router.createUrlTree(['/cont']);
  return router.createUrlTree(['/harta']);
};
