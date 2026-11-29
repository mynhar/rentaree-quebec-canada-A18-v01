---
name: angular-material-ui
description: Usar al crear o modificar interfaces gráficas en Angular 18+ con Angular Material: componentes standalone, signals, control flow nuevo, theming M3, formularios tipados.
---

# Angular 18+ con Angular Material

Guía para construir interfaces en Angular con Angular Material (Material Design 3). Responder en el idioma del usuario.

## Versión de referencia: Angular 18.2 (Node 22)
El entorno del usuario es Angular CLI 18.2.x con Node 22.0.0 (compatible). En 18.2 NO existen: `mat.theme()`, `linkedSignal`, `resource`/`rxResource`/`httpResource`, ni zoneless estable. No usarlos salvo que el proyecto esté en 19+. Si `ng version` muestra `<error>` en los paquetes, se ejecutó fuera del proyecto o faltan `node_modules` (`npm install`).

Madurez de APIs en 18.2: control flow (`@if/@for/@switch`) y `@defer` son estables; `input()`, `model()`, `signal()`, `computed()` son estables; `output()`, `viewChild()`/`contentChild()` y `effect()` son developer preview (usables, pueden cambiar).

## Antes de empezar
1. Revisar `package.json` y `angular.json`: versión de Angular, si ya existe `@angular/material` y `@angular/cdk`, SCSS o CSS.
2. Si falta Material: `ng add @angular/material` (elegir tema y animaciones).
3. Respetar la estructura y convenciones existentes del proyecto.

## Reglas de código
- **Standalone siempre**: en 18 hay que escribir `standalone: true` explícitamente (es el valor por defecto solo desde v19); sin NgModules. Bootstrap con `bootstrapApplication` y `app.config.ts`.
- **Signals** para el estado: `signal()`, `computed()`, `effect()` solo para efectos secundarios. Usar `input()`, `input.required()`, `output()`, `model()` en vez de `@Input/@Output`. `viewChild()`/`contentChild()` en vez de decoradores.
- **Control flow nuevo**: `@if`, `@for (x of xs; track x.id)`, `@switch`, `@defer`. Nunca `*ngIf`/`*ngFor` en código nuevo. `track` es obligatorio y debe ser un id estable.
- `changeDetection: ChangeDetectionStrategy.OnPush` en todos los componentes. En 18 mantener zone.js con `provideZoneChangeDetection({ eventCoalescing: true })`; zoneless (`provideExperimentalZonelessChangeDetection`) es experimental.
- **DI con `inject()`** en lugar de constructor. Servicios con `providedIn: 'root'`.
- **HTTP**: `provideHttpClient(withFetch(), withInterceptors([...]))`; interceptores funcionales. Para estado derivado de peticiones en 18 usar `toSignal()` con `HttpClient`.
- **Rutas**: `loadComponent` / `loadChildren` (lazy), guards y resolvers funcionales, `withComponentInputBinding()` para recibir params como inputs.
- **Formularios**: Reactive Forms tipados (`FormBuilder.nonNullable`), `Validators`, mensajes con `<mat-error>`. Sin `any`.
- TypeScript estricto, plantillas con tipos estrictos.

## Angular Material (18.2)
- Tema M3 con `mat.define-theme()` y `mat.all-component-themes()` en `styles.scss` (paletas como `mat.$azure-palette`, `mat.$violet-palette`); definir color primario/terciario, tipografía y densidad en un solo lugar. Soporte claro/oscuro con `color-scheme`. (`mat.theme()` es de v19+.)
- Usar tokens del sistema (`--mat-sys-primary`, `--mat-sys-surface`, etc.) en CSS propio en vez de colores fijos.
- Componentes frecuentes: `mat-toolbar`, `mat-sidenav-container`, `mat-nav-list`, `mat-card`, `mat-table` (+ `MatSort`, `MatPaginator`), `mat-form-field` (appearance `outline`), `mat-dialog`, `mat-snack-bar`, `mat-tabs`, `mat-stepper`, `mat-chips`, `mat-datepicker`, `mat-icon` (Material Symbols), `mat-progress-bar/spinner`.
- `MatDialog` con componentes standalone; devolver resultados con `dialogRef.close(value)` y leerlos con `afterClosed()`.
- Iconos: `<mat-icon>` con nombre de Material Symbols; no mezclar librerías de iconos.
- Accesibilidad: `aria-label` en botones de solo icono, etiquetas en campos, foco visible, contraste AA, navegación por teclado. Usar utilidades de `@angular/cdk/a11y`.
- Responsive: `BreakpointObserver` del CDK (exponerlo como signal con `toSignal`) y CSS grid/flex; sidenav `over` en móvil y `side` en escritorio.

## Estructura sugerida
```
src/app/
  core/        # servicios singleton, interceptores, guards, layout shell
  shared/      # componentes, pipes y directivas reutilizables
  features/
    <feature>/
      pages/        # componentes enrutados
      components/   # presentacionales
      data/         # servicios y modelos
      <feature>.routes.ts
```
Separar componentes contenedores (con estado, inyectan servicios) de presentacionales (solo `input()`/`output()`).

## Diseño visual
Aunque se use Material, evitar el aspecto genérico: jerarquía tipográfica clara, espaciado consistente (escala de 4/8 px), un color de acento deliberado, estados vacíos/carga/error diseñados (`@defer` con `@placeholder`/`@loading`, skeletons), y animaciones sobrias. Personalizar el tema en vez de dejar los valores por defecto.

## Flujo de trabajo
1. Generar con `ng generate component` cuando haya CLI disponible.
2. Escribir la plantilla con control flow nuevo y componentes Material.
3. Verificar: `ng build` sin errores/warnings y `ng test` si hay pruebas; si hay navegador disponible, `ng serve` y revisar visualmente en ancho móvil y escritorio.
4. Pruebas: TestBed con componentes standalone, `ComponentHarness` de Material (`MatButtonHarness`, `MatTableHarness`, ...) en vez de selectores CSS frágiles.

## Errores comunes a evitar
- Olvidar importar el módulo Material en `imports` del componente.
- Olvidar `standalone: true` en Angular 18.
- `@for` sin `track`.
- Suscripciones manuales sin cancelar: usar `async`, `toSignal` o `takeUntilDestroyed()`.
- Mutar signals de objetos/arrays en lugar de `update()` inmutable.
- Estilos que penetran componentes Material con `::ng-deep`; preferir tokens `--mat-*` y los mixins `mat.*-overrides`.
- Usar APIs obsoletas de Material (temas M2, `mat-legacy-*`) o de versiones posteriores a la instalada.
