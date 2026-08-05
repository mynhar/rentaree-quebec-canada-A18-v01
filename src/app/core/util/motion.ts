/**
 * Acceso perezoso a `motion`.
 *
 * Dos razones para no importarla directamente en los componentes:
 *
 * 1. **Accesibilidad.** Quien pide movimiento reducido (WCAG 2.3.3) no debe ver
 *    la animación *ni* descargar la librería. El bloque `prefers-reduced-motion`
 *    de styles.css neutraliza CSS, pero no puede tocar una animación de JS: hay
 *    que decidirlo aquí.
 * 2. **Peso.** El `import()` dinámico deja `motion` en su propio chunk, fuera del
 *    paquete inicial (que ya va justo de presupuesto).
 *
 * Regla de uso: anima solo `opacity` y `transform`. Cualquier otra propiedad
 * provoca layout en cada fotograma.
 */

type AnimateFn = (typeof import('motion'))['animate'];

let pending: Promise<AnimateFn> | null = null;

/** Preferencia del sistema. Se lee en cada llamada: el usuario puede cambiarla. */
export function prefiereMenosMovimiento(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Devuelve `animate` o `null` si no se debe animar. Nunca lanza: una animación
 * que falla no puede romper la pantalla que decora.
 */
export async function cargarAnimate(): Promise<AnimateFn | null> {
  if (prefiereMenosMovimiento()) return null;
  try {
    pending ??= import('motion').then((m) => m.animate);
    return await pending;
  } catch {
    pending = null;
    return null;
  }
}

/** Duraciones y curva compartidas: el movimiento debe sentirse igual en toda la app. */
export const MOTION = {
  /** Micro-interacción (150–300 ms es el rango que se percibe instantáneo pero legible). */
  rapido: 0.2,
  /** Entrada de contenido nuevo. */
  entrada: 0.28,
  /** Misma curva que `--ease-out` de styles.css. */
  ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
} as const;

/**
 * Entrada estándar: aparece desplazándose unos píxeles hacia arriba.
 * `elementos` puede ser un elemento o una lista; el escalonado es opcional.
 */
export async function aparecer(
  elementos: Element | Element[] | NodeListOf<Element>,
  opciones: { escalonado?: number; desplazamiento?: number } = {},
): Promise<void> {
  const animate = await cargarAnimate();
  if (!animate) return;

  const lista = elementos instanceof Element ? [elementos] : Array.from(elementos);
  if (!lista.length) return;

  const { escalonado = 0, desplazamiento = 8 } = opciones;
  lista.forEach((el, i) => {
    animate(
      el,
      { opacity: [0, 1], transform: [`translateY(${desplazamiento}px)`, 'none'] },
      { duration: MOTION.entrada, ease: MOTION.ease, delay: i * escalonado },
    );
  });
}
