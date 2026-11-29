import { Injectable } from '@angular/core';
import { NativeDateAdapter } from '@angular/material/core';

/**
 * NativeDateAdapter que lee AAAA-MM-JJ como fecha LOCAL.
 *
 * fr-CA y en-CA escriben las fechas así (2026-11-30), y el adaptador nativo las
 * pasa a Date.parse(), que las toma como medianoche UTC: en Montréal (UTC-5)
 * una fecha tecleada caería el día anterior. Las elegidas en el calendario no
 * tienen el problema; las escritas a mano, sí.
 *
 * Solo lo importa material.routes.ts: traer @angular/material/core desde otro
 * sitio lo metería en el paquete inicial.
 */
@Injectable()
export class LocalDateAdapter extends NativeDateAdapter {
  /**
   * El campo de fecha se escribe siempre AAAA-MM-JJ, en los tres idiomas: es
   * el formato oficial en Canadá, el de fr-CA y en-CA, y el único que parse()
   * entiende sin ambigüedad (es-CA mostraría 30/11/2026). El resto de formatos
   * (calendario, etiquetas accesibles) siguen el idioma activo.
   */
  override format(date: Date, displayFormat: object): string {
    const f = displayFormat as Intl.DateTimeFormatOptions;
    if (f.year === 'numeric' && f.month === 'numeric' && f.day === 'numeric' && Object.keys(f).length === 3) {
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    }
    return super.format(date, displayFormat);
  }

  override parse(value: unknown, parseFormat?: unknown): Date | null {
    if (typeof value === 'string') {
      const m = /^\s*(\d{4})-(\d{1,2})-(\d{1,2})\s*$/.exec(value);
      if (m) {
        const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
        // 2026-02-31 no existe: Date lo desbordaría a marzo.
        return d.getMonth() === Number(m[2]) - 1 ? d : this.invalid();
      }
    }
    return super.parse(value, parseFormat);
  }
}
