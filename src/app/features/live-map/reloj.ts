import { Injectable, NgZone, OnDestroy, computed, inject, signal } from '@angular/core';

/**
 * Reloj de la carte vivante: la hora de Montréal, la luz del día y el sol.
 *
 * Es el "vivo" del mapa, como el reloj de la referencia: por defecto sigue la
 * hora real; se puede pausar, acelerar (×60, ×300) o arrastrar en la línea del
 * día, y la luz de los edificios en 3D sigue al sol de ese minuto.
 *
 * Se provee en la página (no en root): cada visita al mapa arranca en directo.
 */

/** Zona horaria de Montréal (America/Montreal es un alias de esta). */
export const ZONA_MONTREAL = 'America/Toronto';
const MONTREAL = { lat: 45.5019, lng: -73.5674 };

export type ModoLuz = 'auto' | 'dia' | 'dorada' | 'noche';
export type Fase = 'dia' | 'dorada' | 'noche';
export type Velocidad = 1 | 60 | 300;

export interface Sol {
  /** Minutos del día, hora local de Montréal. */
  salida: number;
  puesta: number;
  mediodia: number;
  /** Acimut (grados desde el norte, en sentido horario) a la salida del sol. */
  acimutSalida: number;
  /** Altura máxima del sol, en grados. */
  alturaMax: number;
}

export const DIA_INICIO = 6 * 60;
export const DIA_FIN = 22 * 60;

/** Minuto del día (0–1439) en Montréal. */
export function minutoMontreal(d = new Date()): number {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_MONTREAL, hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
  }).formatToParts(d);
  const n = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  return n('hour') * 60 + n('minute');
}

/** Desfase de Montréal respecto a UTC en minutos: −300 en invierno, −240 en verano. */
function desfaseMontreal(d: Date): number {
  const nombre = new Intl.DateTimeFormat('en-US', { timeZone: ZONA_MONTREAL, timeZoneName: 'shortOffset' })
    .formatToParts(d)
    .find((x) => x.type === 'timeZoneName')?.value ?? '';
  const m = /GMT([+-]\d+)(?::(\d+))?/.exec(nombre);
  if (!m) return -300;
  const h = Number(m[1]);
  return h * 60 + Math.sign(h) * Number(m[2] ?? 0);
}

/**
 * Salida y puesta del sol en Montréal para una fecha (aproximación de la NOAA,
 * con la refracción de −0,833°). Error de unos pocos minutos: de sobra para
 * pintar la luz de un mapa.
 */
export function solMontreal(d = new Date()): Sol {
  const rad = Math.PI / 180;
  const n = Math.floor((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86_400_000);
  const decl = -23.44 * Math.cos(rad * (360 / 365) * (n + 10));
  const b = rad * (360 / 365) * (n - 81);
  const ecuacion = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const lat = MONTREAL.lat * rad;
  const cosH =
    (Math.sin(-0.833 * rad) - Math.sin(lat) * Math.sin(decl * rad)) /
    (Math.cos(lat) * Math.cos(decl * rad));
  const h = Math.acos(Math.min(1, Math.max(-1, cosH))) / rad;
  const mediodia = 720 - 4 * MONTREAL.lng - ecuacion + desfaseMontreal(d);
  return {
    salida: Math.round(mediodia - 4 * h),
    puesta: Math.round(mediodia + 4 * h),
    mediodia: Math.round(mediodia),
    acimutSalida: Math.acos(Math.sin(decl * rad) / Math.cos(lat)) / rad,
    alturaMax: 90 - MONTREAL.lat + decl,
  };
}

/** Fase de luz de un minuto: dorada la hora que rodea la salida y la puesta. */
export function faseDe(min: number, sol: Sol): Fase {
  if (min < sol.salida - 30 || min > sol.puesta + 30) return 'noche';
  if (min < sol.salida + 60 || min > sol.puesta - 60) return 'dorada';
  return 'dia';
}

/**
 * Posición del sol para la luz de MapLibre: acimut (desde el norte, horario)
 * y ángulo polar (0 = cenit, 90 = horizonte). De noche, una luz baja y fija.
 */
export function posicionSol(min: number, sol: Sol): { acimut: number; polar: number } {
  if (min <= sol.salida || min >= sol.puesta) return { acimut: 200, polar: 80 };
  const t = (min - sol.salida) / (sol.puesta - sol.salida);
  const acimut = sol.acimutSalida + t * (360 - 2 * sol.acimutSalida);
  const altura = sol.alturaMax * Math.sin(Math.PI * t);
  return { acimut, polar: Math.min(85, 90 - altura) };
}

/** "14:30" (o "2:30 p.m.") de un minuto del día, en el idioma dado. */
export function horaDe(min: number, locale: string): string {
  const m = Math.floor(min);
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })
    .format(Date.UTC(2000, 0, 1, Math.floor(m / 60), m % 60));
}

/** "samedi 28 novembre": el día de hoy en Montréal, en el idioma dado. */
export function fechaHoy(locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: ZONA_MONTREAL, weekday: 'long', day: 'numeric', month: 'long',
  }).format(new Date());
}

/** Fecha (AAAA-MM-DD) en Montréal: para saber si algo cae "hoy". */
export const diaMontreal = (d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_MONTREAL }).format(d);

@Injectable()
export class RelojMapa implements OnDestroy {
  /** Minuto mostrado (fraccionario al acelerar). Puede no ser la hora real. */
  readonly minuto = signal(minutoMontreal());
  /** Sigue la hora real de Montréal. Pausar, acelerar o arrastrar lo apaga. */
  readonly enVivo = signal(true);
  readonly reproduciendo = signal(true);
  readonly velocidad = signal<Velocidad>(1);
  readonly modoLuz = signal<ModoLuz>('auto');
  readonly sol = signal(solMontreal());

  readonly fase = computed<Fase>(() => {
    const modo = this.modoLuz();
    return modo === 'auto' ? faseDe(this.minuto(), this.sol()) : modo;
  });

  private dia = diaMontreal();
  private ultimo = Date.now();
  // Fuera de la zona: el reloj avanza cada medio segundo y solo las señales
  // que lee una plantilla deben provocar detección de cambios.
  private readonly timer = inject(NgZone).runOutsideAngular(() =>
    setInterval(() => this.tick(), 500),
  );

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }

  alternar(): void {
    this.enVivo.set(false);
    this.reproduciendo.update((v) => !v);
  }

  fijarVelocidad(v: Velocidad): void {
    if (v === this.velocidad() && !this.enVivo()) return;
    this.enVivo.set(false);
    this.velocidad.set(v);
    this.reproduciendo.set(true);
  }

  /** Arrastre en la línea del día. */
  fijar(minuto: number): void {
    this.enVivo.set(false);
    this.minuto.set(Math.max(0, Math.min(1439, minuto)));
  }

  volverAlDirecto(): void {
    this.enVivo.set(true);
    this.reproduciendo.set(true);
    this.velocidad.set(1);
    this.minuto.set(minutoMontreal());
  }

  ciclarLuz(): void {
    const orden: ModoLuz[] = ['auto', 'dia', 'dorada', 'noche'];
    this.modoLuz.update((m) => orden[(orden.indexOf(m) + 1) % orden.length]);
  }

  private tick(): void {
    const ahora = Date.now();
    const dt = (ahora - this.ultimo) / 1000;
    this.ultimo = ahora;

    const hoy = diaMontreal();
    if (hoy !== this.dia) {
      this.dia = hoy;
      this.sol.set(solMontreal());
    }

    if (this.enVivo()) {
      this.minuto.set(minutoMontreal());
    } else if (this.reproduciendo()) {
      // ×1: un minuto por minuto; ×60: una hora por minuto; ×300: cinco horas.
      this.minuto.update((m) => (m + (dt * this.velocidad()) / 60) % 1440);
    }
  }
}
