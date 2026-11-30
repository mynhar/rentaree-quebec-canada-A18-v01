import { Component, ElementRef, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoDirective } from '@jsverse/transloco';
import { AppLanguage, Profile, UserRole } from '../../core/models/database.types';
import { formatDate } from '../../core/util/format';
import { errorMessage } from '../../core/util/errors';
import { DatosUsuario, ErrorAdmin, UsuariosService } from './usuarios.service';

export type ModoUsuario = 'ver' | 'editar' | 'crear';

export interface UserDialogData {
  /** null al crear. */
  perfil: Profile | null;
  modo: ModoUsuario;
  /** id del administrador que abre el diálogo: su propio rol y acceso no se tocan. */
  yo: string | null;
}

/** undefined = cerrado sin cambios. */
export type UserDialogResult = 'creado' | 'guardado' | 'desactivado' | 'activado';

const ROLES: UserRole[] = ['cliente', 'escaner', 'administrador'];
const IDIOMAS: AppLanguage[] = ['fr', 'en', 'es'];
const TELEFONO = /^[0-9+\-()\s]{7,}$/;
/** Sin caracteres que se confunden al dictarlos (0/O, 1/l/I). */
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

/** Códigos de la Edge Function (y de Auth) con texto propio. */
const ERRORES: Record<string, string> = {
  email_exists: 'admin.user.errors.emailExists',
  user_already_exists: 'admin.user.errors.emailExists',
  weak_password: 'admin.user.errors.weakPassword',
  prohibido: 'admin.user.errors.forbidden',
  no_autenticado: 'admin.user.errors.forbidden',
  propio_rol: 'admin.user.errors.selfRole',
  propia_cuenta: 'admin.user.errors.selfDeactivate',
  datos_invalidos: 'admin.user.errors.invalid',
  no_encontrado: 'admin.user.errors.notFound',
};

/** Contraseña temporal de 14 caracteres con mayúscula, minúscula y dígito. */
function generarPassword(): string {
  for (;;) {
    const bytes = crypto.getRandomValues(new Uint32Array(14));
    const p = Array.from(bytes, (n) => ALFABETO[n % ALFABETO.length]).join('');
    if (/[A-Z]/.test(p) && /[a-z]/.test(p) && /[0-9]/.test(p)) return p;
  }
}

/**
 * Ficha de un usuario para el administrador: consultarla, modificarla, crear
 * una nueva y desactivar o reactivar el acceso. Las escrituras van por la Edge
 * Function (UsuariosService). Es un guardado largo: los errores se quedan
 * dentro del diálogo, en una región role=alert que existe siempre; el éxito
 * cierra el diálogo y la pantalla lo confirma con una notificación.
 */
@Component({
  selector: 'app-user-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <h2 mat-dialog-title>{{ t(titulo()) }}</h2>

      <mat-dialog-content>
        @if (modo() === 'ver' && perfil; as p) {
          <div class="who">
            <span class="av" aria-hidden="true">{{ iniciales(p) }}</span>
            <div class="who__t">
              <p class="who__n">{{ p.first_name }} {{ p.last_name }}</p>
              <span [class]="p.active ? 'chip chip--ok' : 'chip chip--bad'">
                {{ t(p.active ? 'admin.users.active' : 'admin.users.inactive') }}
              </span>
            </div>
          </div>
          <dl class="dl">
            <div><dt>{{ t('auth.fields.email') }}</dt><dd>{{ p.email }}</dd></div>
            <div><dt>{{ t('auth.fields.phone') }}</dt><dd class="tnum">{{ p.phone || '—' }}</dd></div>
            <div><dt>{{ t('admin.users.role') }}</dt><dd>{{ t('roles.' + p.role) }}</dd></div>
            <div><dt>{{ t('admin.user.language') }}</dt>
              <dd>{{ p.language ? t('common.languages.' + p.language) : t('admin.user.languageNone') }}</dd></div>
            <div><dt>{{ t('admin.user.memberSince') }}</dt><dd class="tnum">{{ fecha(p.created_at) }}</dd></div>
          </dl>
          @if (esYo()) {
            <p class="note">{{ t('admin.user.selfNote') }}</p>
          }
          @if (confirmando()) {
            <p class="confirm" tabindex="-1" data-foco>
              {{ t(p.active ? 'admin.user.confirmDeactivate' : 'admin.user.confirmActivate', { name: p.first_name + ' ' + p.last_name }) }}
            </p>
          }
        } @else {
          <form id="user-form" class="grid" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
            <mat-form-field>
              <mat-label>{{ t('auth.fields.firstName') }}</mat-label>
              <input matInput formControlName="first_name" autocomplete="off" data-foco />
              <mat-error>{{ t('auth.hints.required') }}</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>{{ t('auth.fields.lastName') }}</mat-label>
              <input matInput formControlName="last_name" autocomplete="off" />
              <mat-error>{{ t('auth.hints.required') }}</mat-error>
            </mat-form-field>
            <mat-form-field class="full">
              <mat-label>{{ t('auth.fields.email') }}</mat-label>
              <input matInput type="email" inputmode="email" formControlName="email" autocomplete="off"
                autocapitalize="none" spellcheck="false" />
              @if (modo() === 'editar') { <mat-hint>{{ t('admin.user.emailHint') }}</mat-hint> }
              <mat-error>{{ t(form.controls.email.hasError('required') ? 'auth.hints.required' : 'auth.hints.email') }}</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>{{ t('auth.fields.phone') }}</mat-label>
              <input matInput type="tel" inputmode="tel" formControlName="phone" autocomplete="off" />
              <mat-error>{{ t('auth.hints.phone') }}</mat-error>
            </mat-form-field>
            <!-- null es «sin definir»: para mat-select es vacío, así que la etiqueta
                 flota siempre y el vacío se lee en el placeholder. -->
            <mat-form-field floatLabel="always">
              <mat-label>{{ t('admin.user.language') }}</mat-label>
              <mat-select formControlName="language" [placeholder]="t('admin.user.languageNone')">
                <mat-option [value]="null">{{ t('admin.user.languageNone') }}</mat-option>
                @for (l of idiomas; track l) {
                  <mat-option [value]="l">{{ t('common.languages.' + l) }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <mat-form-field class="full">
              <mat-label>{{ t('admin.users.role') }}</mat-label>
              <mat-select formControlName="role">
                @for (r of roles; track r) {
                  <mat-option [value]="r">{{ t('roles.' + r) }}</mat-option>
                }
              </mat-select>
              @if (esYo()) { <mat-hint>{{ t('admin.users.selfNote') }}</mat-hint> }
            </mat-form-field>

            <mat-form-field class="full">
              <mat-label>{{ t(modo() === 'crear' ? 'admin.user.password' : 'admin.user.passwordNew') }}</mat-label>
              <input matInput [type]="verPass() ? 'text' : 'password'" formControlName="password"
                autocomplete="new-password" autocapitalize="none" spellcheck="false" class="tnum" />
              <button mat-icon-button matSuffix type="button" (click)="verPass.set(!verPass())"
                [attr.aria-label]="t('auth.fields.showPassword')" [attr.aria-pressed]="verPass()">
                <svg class="i" viewBox="0 0 24 24" aria-hidden="true">
                  @if (verPass()) {
                    <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A9.7 9.7 0 0 1 12 5c5 0 9 4.5 10 7a12.4 12.4 0 0 1-3.2 4.3M6.1 6.1C3.9 7.6 2.5 9.8 2 12c1 2.5 5 7 10 7 1.6 0 3.1-.5 4.4-1.2"/>
                  } @else {
                    <path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12Z"/><circle cx="12" cy="12" r="3"/>
                  }
                </svg>
              </button>
              <mat-hint>{{ t(modo() === 'crear' ? 'admin.user.passwordHint' : 'admin.user.passwordKeep') }}</mat-hint>
              <mat-error>{{ t(form.controls.password.hasError('required') ? 'auth.hints.required' : 'auth.hints.passwordMin') }}</mat-error>
            </mat-form-field>
            <div class="pw full">
              <button mat-stroked-button type="button" (click)="generar()">{{ t('admin.user.generate') }}</button>
              <button mat-button type="button" (click)="copiar()" [disabled]="!form.controls.password.value">
                {{ t('admin.user.copy') }}
              </button>
            </div>
          </form>
        }

        <!-- Regiones vivas: existen siempre; solo cambia su contenido. -->
        <div class="msg msg--error" role="alert">@if (errorKey(); as k) { {{ t(k) }} } @else if (errorText()) { {{ errorText() }} }</div>
        <div class="msg msg--ok" role="status">@if (avisoKey(); as k) { {{ t(k) }} }</div>
      </mat-dialog-content>

      <mat-dialog-actions>
        @if (modo() === 'ver' && perfil; as p) {
          @if (confirmando()) {
            <button mat-button type="button" (click)="confirmando.set(false)" [disabled]="ocupado()">{{ t('common.cancel') }}</button>
            <button mat-flat-button type="button" (click)="cambiarAcceso()" [disabled]="ocupado()">
              {{ ocupado() ? t('common.saving') : t(p.active ? 'admin.user.deactivate' : 'admin.user.activate') }}
            </button>
          } @else {
            @if (!esYo()) {
              <button mat-button type="button" class="acc" [class.acc--off]="p.active" (click)="pedirConfirmacion()">
                {{ t(p.active ? 'admin.user.deactivate' : 'admin.user.activate') }}
              </button>
            }
            <button mat-button type="button" mat-dialog-close>{{ t('common.close') }}</button>
            <button mat-flat-button type="button" (click)="editar()">{{ t('admin.user.edit') }}</button>
          }
        } @else {
          <button mat-button type="button" (click)="cancelar()" [disabled]="ocupado()">{{ t('common.cancel') }}</button>
          <button mat-flat-button type="submit" form="user-form" [disabled]="ocupado()">
            {{ ocupado() ? t('common.saving') : t(modo() === 'crear' ? 'admin.user.create' : 'admin.user.save') }}
          </button>
        }
      </mat-dialog-actions>
    </ng-container>
  `,
  styles: [`
    .who { display: flex; align-items: center; gap: var(--s3); margin-bottom: var(--s4); }
    .av {
      display: grid; place-items: center; width: 48px; height: 48px; flex: none; border-radius: 50%;
      background: var(--espresso); color: var(--cream); font-weight: 700; letter-spacing: 0.04em;
    }
    .who__t { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2); min-width: 0; }
    .who__n { font-family: var(--serif); font-size: var(--fs-h2); font-weight: 600; line-height: 1.1; margin-right: var(--s1); }

    .dl { display: grid; gap: 0; margin: 0; border-top: 1px solid var(--line); }
    .dl div { display: flex; justify-content: space-between; gap: var(--s4); padding: 10px 0; border-bottom: 1px solid var(--line); }
    .dl dt { color: var(--ink3); font-size: var(--fs-sm); }
    .dl dd { margin: 0; color: var(--ink); font-weight: 600; text-align: right; overflow-wrap: anywhere; }
    .note { margin-top: var(--s3); font-size: var(--fs-sm); color: var(--ink3); }
    .confirm {
      margin-top: var(--s4); padding: var(--s3) var(--s4); border-radius: var(--r);
      background: var(--linen); color: var(--ink); font-weight: 600; outline: none;
    }

    /* Los campos tienen subíndice dinámico (material.routes): la separación la
       da la rejilla, con aire para la etiqueta flotante del contorno. */
    .grid { display: grid; gap: var(--s4) var(--s3); padding-top: var(--s2); }
    .pw { display: flex; gap: var(--s2); margin-top: calc(-1 * var(--s2)); }
    .i { width: 20px; height: 20px; }
    .msg { margin-top: var(--s3); }

    .acc { margin-right: auto; }
    .acc--off { color: var(--terra-ink); }

    @media (min-width: 480px) {
      .grid { grid-template-columns: 1fr 1fr; align-items: start; }
      .full { grid-column: 1 / -1; }
    }
  `],
})
export class UserDialogComponent {
  readonly data = inject<UserDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<UserDialogComponent, UserDialogResult>);
  private readonly svc = inject(UsuariosService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  readonly roles = ROLES;
  readonly idiomas = IDIOMAS;
  readonly perfil = this.data.perfil;

  readonly modo = signal<ModoUsuario>(this.data.modo);
  readonly ocupado = signal(false);
  readonly confirmando = signal(false);
  readonly verPass = signal(false);
  readonly errorKey = signal<string | null>(null);
  readonly errorText = signal<string | null>(null);
  readonly avisoKey = signal<string | null>(null);

  readonly esYo = computed(() => !!this.perfil && this.perfil.id === this.data.yo);
  readonly titulo = computed(() =>
    this.modo() === 'crear' ? 'admin.user.titleNew' : this.modo() === 'editar' ? 'admin.user.titleEdit' : 'admin.user.titleView',
  );

  readonly form = inject(FormBuilder).nonNullable.group({
    first_name: [this.perfil?.first_name ?? '', Validators.required],
    last_name: [this.perfil?.last_name ?? '', Validators.required],
    email: [this.perfil?.email ?? '', [Validators.required, Validators.email]],
    phone: [this.perfil?.phone ?? '', Validators.pattern(TELEFONO)],
    language: [(this.perfil?.language ?? null) as AppLanguage | null],
    role: [this.perfil?.role ?? ('cliente' as UserRole)],
    // Obligatoria al crear; al editar, vacía = no se cambia.
    password: ['', this.data.modo === 'crear' ? [Validators.required, Validators.minLength(8)] : Validators.minLength(8)],
  });

  constructor() {
    // El propio rol no se cambia: un administrador degradado se quedaría fuera.
    if (this.esYo()) this.form.controls.role.disable();
  }

  iniciales(p: Profile): string {
    return `${p.first_name.charAt(0)}${p.last_name.charAt(0)}`.toUpperCase() || '·';
  }

  fecha(iso: string): string {
    return formatDate(iso);
  }

  editar(): void {
    this.limpiar();
    this.modo.set('editar');
    this.enfocar();
  }

  /** Cancelar una edición vuelve a la ficha; cancelar un alta cierra. */
  cancelar(): void {
    if (this.modo() === 'crear' || this.data.modo === 'editar') {
      this.ref.close();
      return;
    }
    this.limpiar();
    this.modo.set('ver');
  }

  pedirConfirmacion(): void {
    this.limpiar();
    this.confirmando.set(true);
    this.enfocar();
  }

  generar(): void {
    this.form.controls.password.setValue(generarPassword());
    this.form.controls.password.markAsTouched();
    this.verPass.set(true);
  }

  async copiar(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.form.controls.password.value);
      this.avisoKey.set('admin.user.copied');
    } catch {
      this.errorKey.set('common.genericError');
    }
  }

  async guardar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.host.querySelector<HTMLElement>('input.ng-invalid')?.focus();
      return;
    }
    // getRawValue: el rol propio va deshabilitado y .value lo omitiría.
    const v = this.form.getRawValue();
    const datos: DatosUsuario = {
      first_name: v.first_name.trim(),
      last_name: v.last_name.trim(),
      email: v.email.trim().toLowerCase(),
      phone: v.phone.trim(),
      role: v.role,
      language: v.language,
    };
    await this.ejecutar(async () => {
      if (this.modo() === 'crear') {
        await this.svc.crear({ ...datos, password: v.password });
        this.ref.close('creado');
      } else {
        await this.svc.actualizar(this.perfil!.id, { ...datos, password: v.password || undefined });
        this.ref.close('guardado');
      }
    }, 'admin.user.errors.save');
  }

  async cambiarAcceso(): Promise<void> {
    const p = this.perfil!;
    await this.ejecutar(async () => {
      if (p.active) {
        await this.svc.desactivar(p.id);
        this.ref.close('desactivado');
      } else {
        await this.svc.activar(p.id);
        this.ref.close('activado');
      }
    }, 'admin.user.errors.status');
  }

  private async ejecutar(fn: () => Promise<void>, fallbackKey: string): Promise<void> {
    this.limpiar();
    this.ocupado.set(true);
    this.ref.disableClose = true;
    try {
      await fn();
    } catch (e) {
      const key = e instanceof ErrorAdmin ? ERRORES[e.codigo] : undefined;
      const raw = e instanceof ErrorAdmin ? null : errorMessage(e, '');
      this.errorKey.set(key ?? (raw ? null : fallbackKey));
      this.errorText.set(key ? null : raw || null);
    } finally {
      this.ocupado.set(false);
      this.ref.disableClose = false;
    }
  }

  private limpiar(): void {
    this.errorKey.set(null);
    this.errorText.set(null);
    this.avisoKey.set(null);
  }

  /** Al cambiar de modo desaparece el botón que tenía el foco: se lleva a lo nuevo. */
  private enfocar(): void {
    afterNextRender(() => this.host.querySelector<HTMLElement>('[data-foco]')?.focus(), {
      injector: this.injector,
    });
  }
}
