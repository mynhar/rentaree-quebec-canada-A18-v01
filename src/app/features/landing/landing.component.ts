import { Component, HostListener, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { LanguageSwitcherComponent } from '../../core/i18n/language-switcher.component';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink, TranslocoDirective, LanguageSwitcherComponent],
  template: `
    <div class="lp" *transloco="let t">
      <a class="skip" href="#contenu">{{ t('landing.skip') }}</a>

      <header class="nav" [class.is-scrolled]="scrolled()">
        <div class="nav__inner">
          <a routerLink="/" class="mark">
            Rentaree<span class="mark__tick" aria-hidden="true"></span>
          </a>
          <nav class="nav__center">
            <a href="#incluye" class="nav__link">{{ t('landing.includes.nav') }}</a>
            <a href="#steps" class="nav__link">{{ t('landing.steps.title') }}</a>
            <a href="#escaneo" class="nav__link">{{ t('landing.scan.eyebrow') }}</a>
          </nav>
          <div class="nav__right">
            <app-language-switcher />
            <a routerLink="/auth" class="btn btn--primary btn--sm">{{ t('landing.signIn') }}</a>
          </div>
        </div>
      </header>

      <main id="contenu">
        <!-- Hero. La prueba del diferenciador es el propio vídeo del escaneo:
             antes esta columna llevaba un plano dibujado (decorativo) y el vídeo
             quedaba enterrado en una sección aparte más abajo. -->
        <section class="hero">
          <div class="hero__text">
            <p class="mono-label hero__eyebrow">{{ t('landing.hero.eyebrow') }}</p>
            <h1>{{ t('landing.hero.title1') }} {{ t('landing.hero.title2') }}</h1>
            <p class="lead">{{ t('landing.hero.lead') }}</p>
            <div class="hero__cta">
              <a routerLink="/auth" class="btn btn--primary">{{ t('landing.hero.ctaExplore') }}</a>
              <a href="#escaneo" class="btn btn--ghost">{{ t('landing.hero.ctaScan') }}</a>
            </div>
            <ul class="proof">
              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="m3 7 9 5 9-5"/><path d="M12 12v10"/>
                </svg>
                {{ t('landing.hero.proofTour') }}
              </li>
              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 12h18"/><path d="M3 8v8"/><path d="M21 8v8"/>
                  <path d="M8 10v4"/><path d="M13 10v4"/><path d="M18 10v4"/>
                </svg>
                {{ t('landing.hero.proofDims') }}
              </li>
              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>
                </svg>
                {{ t('landing.hero.proofPlaces') }}
              </li>
            </ul>
          </div>

          <figure class="demo">
            <!-- La reproducción automática se desactiva si el sistema pide menos
                 movimiento (WCAG 2.3.3); los controles quedan siempre. -->
            <video class="demo__video" src="videos/short-intro-480p.mp4"
              [autoplay]="!reduceMotion()" [loop]="!reduceMotion()"
              muted playsinline controls preload="metadata"
              [attr.aria-label]="t('landing.video.title')"></video>
            <figcaption class="demo__cap">
              <span class="badge badge--trust">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="m3 7 9 5 9-5"/><path d="M12 12v10"/>
                </svg>
                {{ t('landing.badge') }}
              </span>
              <span>{{ t('landing.video.caption') }}</span>
            </figcaption>
          </figure>
        </section>

        <!-- Qué trae cada anuncio. Sustituye a la tira de tres anuncios
             inventados que enlazaban a /auth: aquello simulaba inventario real
             y no explicaba nada. Aquí es donde aparece el azul --trust, el mismo
             que marca el recorrido 3D en el listado. -->
        <section id="incluye" class="includes">
          <div class="section-head">
            <p class="mono-label">{{ t('landing.includes.eyebrow') }}</p>
            <h2>{{ t('landing.includes.title') }}</h2>
            <p class="lead">{{ t('landing.includes.lead') }}</p>
          </div>
          <ul class="includes__grid">
            <li class="feat">
              <span class="feat__ico" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                  stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 8a2 2 0 0 1 2-2h2l1.5-2h7L17 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>
                  <circle cx="12" cy="13" r="3.5"/>
                </svg>
              </span>
              <h3>{{ t('landing.includes.photos.k') }}</h3>
              <p>{{ t('landing.includes.photos.v') }}</p>
            </li>
            <li class="feat feat--trust">
              <span class="feat__ico" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                  stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="m3 7 9 5 9-5"/><path d="M12 12v10"/>
                </svg>
              </span>
              <h3>{{ t('landing.includes.tour.k') }}</h3>
              <p>{{ t('landing.includes.tour.v') }}</p>
            </li>
            <li class="feat feat--trust">
              <span class="feat__ico" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                  stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 12h18"/><path d="M3 8v8"/><path d="M21 8v8"/>
                  <path d="M8 10v4"/><path d="M13 10v4"/><path d="M18 10v4"/>
                </svg>
              </span>
              <h3>{{ t('landing.includes.dims.k') }}</h3>
              <p>{{ t('landing.includes.dims.v') }}</p>
            </li>
          </ul>
        </section>

        <!-- Cómo funciona -->
        <section id="steps" class="steps">
          <div class="section-head">
            <p class="mono-label">01 — 03</p>
            <h2>{{ t('landing.steps.title') }}</h2>
          </div>
          <ol class="steps__grid">
            <li class="step">
              <span class="step__n">01</span>
              <h3>{{ t('landing.steps.one.title') }}</h3>
              <p>{{ t('landing.steps.one.text') }}</p>
            </li>
            <li class="step">
              <span class="step__n">02</span>
              <h3>{{ t('landing.steps.two.title') }}</h3>
              <p>{{ t('landing.steps.two.text') }}</p>
            </li>
            <li class="step">
              <span class="step__n">03</span>
              <h3>{{ t('landing.steps.three.title') }}</h3>
              <p>{{ t('landing.steps.three.text') }}</p>
            </li>
          </ol>
          <p class="mono-label types__title">{{ t('landing.types.title') }}</p>
          <div class="types">
            @for (type of types; track type) {
              <span class="tag">{{ t('property.types.' + type) }}</span>
            }
          </div>
        </section>

        <!-- Banda oscura: servicio de escaneo 3D (propietarios). El plano
             dibujado vive aquí, donde ilustra lo que se vende, y no en el hero. -->
        <section id="escaneo" class="scan">
          <div class="scan__inner">
            <div class="scan__text">
              <p class="mono-label scan__eyebrow">{{ t('landing.scan.eyebrow') }}</p>
              <h2>{{ t('landing.scan.title1') }} {{ t('landing.scan.title2') }}</h2>
              <p class="lead">{{ t('landing.scan.lead') }}</p>
              <a routerLink="/auth" class="btn btn--primary">{{ t('landing.scan.cta') }}</a>
            </div>

            <figure class="plan-card" aria-hidden="true">
              <figcaption class="plan-card__bar">
                <span class="mono-label plan-card__name">{{ t('landing.scan.plan.k') }}</span>
                <span class="plan-card__chip">{{ t('landing.badge') }}</span>
              </figcaption>
              <div class="plan-card__stage">
                <svg viewBox="0 0 360 264" fill="none" class="plan">
                  <rect class="wall" x="20" y="24" width="320" height="196"/>
                  <line class="wall" x1="196" y1="24" x2="196" y2="140"/>
                  <line class="wall" x1="196" y1="140" x2="340" y2="140"/>
                  <line class="wall" x1="20" y1="140" x2="120" y2="140"/>
                  <line class="wall" x1="120" y1="140" x2="120" y2="220"/>
                  <line class="wall" x1="196" y1="176" x2="196" y2="220"/>
                  <path class="door" d="M196 176 A30 30 0 0 1 226 206"/>
                  <text class="rlbl" x="100" y="88">{{ t('landing.plan.salon') }}</text>
                  <text class="rlbl" x="264" y="88">{{ t('landing.plan.cuisine') }}</text>
                  <text class="rlbl" x="66" y="188">{{ t('landing.plan.chambre') }}</text>
                  <text class="rlbl" x="268" y="188">{{ t('landing.plan.bureau') }}</text>
                  <line class="tick" x1="20" y1="240" x2="340" y2="240"/>
                  <line class="tick" x1="20" y1="235" x2="20" y2="245"/>
                  <line class="tick" x1="340" y1="235" x2="340" y2="245"/>
                </svg>
              </div>
              <div class="plan-card__read">
                <span class="mono-label">{{ t('landing.scan.dims.k') }}</span>
                <span class="plan-card__val">{{ t('landing.plan.width') }}</span>
              </div>
            </figure>
          </div>

          <ul class="specs">
            <li>
              <span class="specs__k">{{ t('landing.scan.tour.k') }}</span>
              <span class="specs__v">{{ t('landing.scan.tour.v') }}</span>
            </li>
            <li>
              <span class="specs__k">{{ t('landing.scan.plan.k') }}</span>
              <span class="specs__v">{{ t('landing.scan.plan.v') }}</span>
            </li>
            <li>
              <span class="specs__k">{{ t('landing.scan.dims.k') }}</span>
              <span class="specs__v">{{ t('landing.scan.dims.v') }}</span>
            </li>
          </ul>
        </section>

        <!-- Testimonios -->
        <section class="quotes">
          <div class="section-head">
            <p class="mono-label">Québec</p>
            <h2>{{ t('landing.quotes.title') }}</h2>
          </div>
          <div class="quotes__grid">
            @for (q of quotes; track q) {
              <figure class="quote">
                <blockquote>{{ t('landing.quotes.' + q + '.text') }}</blockquote>
                <figcaption>
                  {{ t('landing.quotes.' + q + '.name') }}
                  <span>{{ t('landing.quotes.' + q + '.place') }}</span>
                </figcaption>
              </figure>
            }
          </div>
        </section>
      </main>

      <footer class="foot">
        <h2 class="foot__line">{{ t('landing.cta.title') }}</h2>
        <a routerLink="/auth" class="btn btn--primary">{{ t('landing.cta.button') }}</a>
        <div class="foot__meta">
          <span class="mark">Rentaree<span class="mark__tick" aria-hidden="true"></span></span>
          <span class="foot__note">{{ t('landing.footer.note') }}</span>
        </div>
      </footer>
    </div>
  `,
  styles: [`
    .lp { color: var(--ink); }
    section { scroll-margin-top: 80px; }
    .nav__inner, .hero, .includes, .steps, .scan__inner, .specs, .quotes, .foot {
      max-width: var(--page-max); margin-inline: auto;
    }
    .hero, .includes, .steps, .scan__inner, .quotes { padding: var(--space-3xl) var(--page-gutter); }

    /* — Nav — */
    .nav {
      position: sticky; top: 0; z-index: var(--z-sticky);
      background: transparent; border-bottom: 1px solid transparent;
      transition: background var(--dur) var(--ease-out), border-color var(--dur) var(--ease-out);
    }
    .nav.is-scrolled {
      background: color-mix(in srgb, var(--paper) 82%, transparent);
      backdrop-filter: blur(14px) saturate(150%); border-bottom-color: var(--line);
    }
    .nav__inner {
      display: grid; grid-template-columns: auto 1fr auto; align-items: center;
      gap: var(--space-md); min-height: 64px; padding-inline: var(--page-gutter);
    }
    /* Una fila con desplazamiento horizontal en lugar de ocultarse en móvil:
       antes, por debajo de 900px los enlaces de sección desaparecían sin
       sustituto y no había forma de llegar a "escaneo 3D" salvo scroll a ciegas. */
    .nav__center {
      justify-self: center; display: flex; gap: var(--space-lg);
      min-width: 0; overflow-x: auto; scrollbar-width: none;
    }
    .nav__center::-webkit-scrollbar { display: none; }
    .nav__link {
      position: relative; flex: none;
      display: inline-flex; align-items: center; min-height: 36px;
      color: var(--ink-2); font-size: var(--text-sm); font-weight: 500; white-space: nowrap;
      border-bottom: 1px solid transparent;
      transition: color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out);
    }
    .nav__link::after {
      content: ''; position: absolute; inset: 50% 0 auto 0;
      height: var(--touch); transform: translateY(-50%);
    }
    .nav__link:hover { color: var(--ink); border-bottom-color: var(--accent); }
    .nav__right { justify-self: end; display: flex; align-items: center; gap: var(--space-md); }

    /* — Hero — */
    .hero { display: grid; grid-template-columns: 1fr 1.1fr; gap: var(--space-2xl); align-items: center; }
    .hero__eyebrow, .scan__eyebrow { color: var(--accent); margin: 0 0 var(--space-md); }
    .hero h1 { font-size: var(--text-display); max-width: 15ch; }
    .lead {
      color: var(--ink-2); font-size: var(--text-lg); line-height: 1.55; max-width: 52ch;
      margin: var(--space-lg) 0 var(--space-xl);
    }
    .hero__cta { display: flex; gap: var(--space-md); flex-wrap: wrap; }

    /* Marcadores de confianza: afirmaciones verificables, sin cifras inventadas. */
    .proof {
      list-style: none; margin: var(--space-xl) 0 0; padding: 0;
      display: flex; flex-wrap: wrap; gap: var(--space-sm) var(--space-lg);
    }
    .proof li {
      display: flex; align-items: center; gap: var(--space-sm);
      font-size: var(--text-sm); color: var(--ink-3);
    }
    .proof svg { width: 16px; height: 16px; flex: none; color: var(--trust); }

    /* — Demostración del escaneo (la prueba, en el hero) — */
    .demo { margin: 0; }
    .demo__video {
      width: 100%; height: auto; display: block;
      background: var(--graphite);
      border: 1px solid var(--line-2); border-radius: var(--radius-lg);
      box-shadow: var(--shadow-lift);
    }
    .demo__cap {
      display: flex; align-items: center; gap: var(--space-md); flex-wrap: wrap;
      margin-top: var(--space-md); font-size: var(--text-sm); color: var(--ink-3);
    }

    /* — Qué incluye cada anuncio — */
    .section-head { display: flex; flex-direction: column; margin-bottom: var(--space-xl); }
    .section-head .mono-label { margin: 0 0 var(--space-sm); }
    .section-head h2 { font-size: var(--text-3xl); }
    .section-head .lead { margin-bottom: 0; }

    .includes__grid, .steps__grid, .quotes__grid {
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-lg);
    }
    .includes__grid { list-style: none; margin: 0; padding: 0; }
    .feat {
      background: var(--surface); border: 1px solid var(--line);
      border-radius: var(--radius-lg); padding: var(--space-lg);
    }
    .feat__ico {
      display: inline-flex; align-items: center; justify-content: center;
      width: 44px; height: 44px; border-radius: var(--radius);
      background: var(--surface-2); color: var(--ink-2); margin-bottom: var(--space-md);
    }
    .feat__ico svg { width: 22px; height: 22px; }
    /* El azul de confianza solo en las dos tarjetas que son el diferenciador. */
    .feat--trust { border-color: color-mix(in srgb, var(--trust) 35%, var(--line)); }
    .feat--trust .feat__ico { background: var(--trust-050); color: var(--trust); }
    .feat h3 { font-size: var(--text-xl); margin: 0 0 var(--space-sm); }
    .feat p { margin: 0; color: var(--ink-2); font-size: var(--text-sm); }

    /* — Cómo funciona — */
    .steps__grid { list-style: none; margin: 0 0 var(--space-2xl); padding: 0; gap: var(--space-xl); }
    .step { border-top: 2px solid var(--line-2); padding-top: var(--space-md); }
    .step__n { font-family: var(--font-mono); font-size: var(--text-sm); color: var(--accent); }
    .step h3 { font-size: var(--text-xl); margin: var(--space-md) 0 6px; }
    .step p { color: var(--ink-2); margin: 0; }
    .types__title { margin: 0 0 var(--space-md); }
    .types { display: flex; flex-wrap: wrap; gap: var(--space-sm); }

    /* — Banda oscura (escaneo) — */
    .scan { background: var(--graphite); color: var(--on-graphite); }
    .scan__inner {
      display: grid; grid-template-columns: 1.05fr 0.95fr;
      gap: var(--space-2xl); align-items: center; padding-bottom: var(--space-xl);
    }
    .scan h2 { color: var(--on-graphite); font-size: var(--text-3xl); max-width: 16ch; }
    .scan .lead { color: var(--on-graphite-2); max-width: 44ch; }
    .scan__eyebrow { color: var(--accent); }

    .plan-card {
      margin: 0; background: var(--graphite-2); color: var(--on-graphite);
      border: 1px solid var(--graphite-line); border-radius: var(--radius-lg);
      overflow: hidden; box-shadow: var(--shadow-lift);
    }
    .plan-card__bar, .plan-card__read {
      display: flex; align-items: center; justify-content: space-between;
      padding: 12px 16px;
    }
    .plan-card__bar { border-bottom: 1px solid var(--graphite-line); }
    .plan-card__read { border-top: 1px solid var(--graphite-line); }
    .plan-card__name { color: var(--on-graphite-2); }
    .plan-card__chip {
      font-family: var(--font-mono); font-size: var(--text-xs); letter-spacing: .06em;
      text-transform: uppercase; color: var(--accent-ink); background: var(--accent);
      padding: 3px 9px; border-radius: var(--radius-pill);
    }
    .plan-card__stage { padding: var(--space-lg) var(--space-xl); color: var(--on-graphite-2); }
    .plan { width: 100%; height: auto; display: block; }
    .plan .wall { stroke: var(--on-graphite); stroke-width: 1.5; }
    .plan .door { stroke: var(--accent); stroke-width: 1.5; }
    .plan .tick { stroke: var(--on-graphite-2); stroke-width: 1; }
    .plan .rlbl { font-family: var(--font-mono); font-size: 11px; fill: var(--on-graphite-2); text-anchor: middle; }
    .plan-card__val { font-family: var(--font-mono); font-size: var(--text-sm); color: var(--on-graphite); }

    .specs {
      list-style: none; margin: 0; padding: 0 var(--page-gutter) var(--space-3xl);
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-lg);
    }
    .specs li { border-top: 1px solid var(--graphite-line); padding-top: var(--space-md); }
    .specs__k { display: block; font-weight: 600; color: var(--on-graphite); }
    .specs__v { display: block; margin-top: 4px; color: var(--on-graphite-2); font-size: var(--text-sm); }

    /* — Testimonios — */
    .quote {
      margin: 0; padding: var(--space-lg); background: var(--surface);
      border: 1px solid var(--line); border-radius: var(--radius-lg);
      transition: border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out);
    }
    .quote:hover { border-color: var(--line-2); box-shadow: var(--shadow); }
    .quote blockquote { margin: 0 0 var(--space-md); font-size: var(--text-lg); line-height: 1.5; color: var(--ink); }
    .quote figcaption {
      font-size: var(--text-sm); font-weight: 600; color: var(--ink);
      display: flex; flex-direction: column; gap: 2px;
    }
    .quote figcaption span {
      font-weight: 400; color: var(--ink-3);
      font-family: var(--font-mono); font-size: var(--text-xs);
    }

    /* — Cierre — */
    .foot { padding: var(--space-3xl) var(--page-gutter) var(--space-2xl); }
    .foot__line { font-size: var(--text-display-s); line-height: 1.05; max-width: 20ch; margin: 0 0 var(--space-xl); }
    .foot__meta {
      display: flex; align-items: center; justify-content: space-between;
      flex-wrap: wrap; gap: var(--space-md);
      margin-top: var(--space-2xl); padding-top: var(--space-lg); border-top: 1px solid var(--line);
    }
    .foot__note { color: var(--ink-3); font-size: var(--text-sm); }

    /* — Responsive — */
    @media (max-width: 1000px) {
      .includes__grid, .steps__grid, .quotes__grid, .specs { grid-template-columns: 1fr 1fr; }
    }
    @media (max-width: 820px) {
      /* El vídeo baja del hero: en móvil la propuesta de valor debe leerse
         primero. (El plano decorativo hacía justo lo contrario con order:-1.) */
      .hero, .scan__inner { grid-template-columns: 1fr; gap: var(--space-xl); }
      .hero h1 { max-width: none; }
      .plan-card { max-width: 460px; }
      .includes__grid, .steps__grid, .quotes__grid, .specs { grid-template-columns: 1fr; }
      .nav__inner { grid-template-columns: auto auto; row-gap: var(--space-sm); padding-block: var(--space-sm); }
      .nav__center { grid-column: 1 / -1; justify-self: start; }
    }
  `],
})
export class LandingComponent {
  /** Tipos que se muestran como etiquetas (comparten claves con property.types). */
  readonly types = ['cuarto', 'casa', 'apartamento', 'edificio', 'comercial', 'condominio'];
  readonly quotes = ['one', 'two', 'three'];

  /** Frost del nav al hacer scroll. */
  readonly scrolled = signal(false);

  /**
   * Un vídeo en bucle automático es movimiento no solicitado: si el sistema
   * pide reducirlo, se sirve pausado y con controles (WCAG 2.3.3 / 2.2.2).
   * El CSS no puede quitar `autoplay`, por eso se decide aquí.
   */
  readonly reduceMotion = signal(
    typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  @HostListener('window:scroll')
  onScroll(): void {
    this.scrolled.set(window.scrollY > 24);
  }
}
