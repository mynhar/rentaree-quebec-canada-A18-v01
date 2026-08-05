import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AuthService } from '../../../core/auth/auth.service';
import { PropertyService, PropertyCard, PropertyDetail, canEditProperty } from '../property.service';
import { ScanService, ScanVisit } from '../../scanning/scan.service';
import { AppHeaderComponent } from '../../../core/layout/app-header.component';
import { PropertyMapComponent } from '../quebec-city/property-map.component';
import { PropertyCardComponent } from '../shared/property-card.component';
import { SafeTourUrlPipe } from '../../../core/util/safe-url.pipe';
import { propertyTypeKey } from '../../../core/config/constants';
import { buildAddress, formatCAD, formatDateTime } from '../../../core/util/format';

type Tab = 'fotos' | 'tour' | 'plano';

@Component({
  selector: 'app-property-detail',
  standalone: true,
  imports: [
    RouterLink,
    SafeTourUrlPipe,
    TranslocoDirective,
    AppHeaderComponent,
    PropertyMapComponent,
    PropertyCardComponent,
  ],
  template: `
    <ng-container *transloco="let tr">
    <app-header />

    @if (loading()) {
      <p class="state">{{ tr('property.detail.loading') }}</p>
    } @else if (!property()) {
      <div class="state">
        <p class="state__title">{{ tr('property.detail.notFoundTitle') }}</p>
        <a routerLink="/quebec-city">{{ tr('property.detail.notFoundBack') }}</a>
      </div>
    } @else {
      @let p = property()!;

      <main class="wrap">
        <!-- Encabezado -->
        <section class="head">
          <div>
            <p class="exp">{{ p.expediente }}</p>
            <h1>{{ p.title || tr(typeKey()) }}</h1>
            <p class="addr">{{ address() }}@if (p.neighbourhood) { · {{ p.neighbourhood }} }</p>
          </div>
          <div class="price">
            <span class="price__v">{{ price() }}</span>
            <span class="price__u">{{ tr('property.perMonth') }}</span>
            @if (canEdit()) {
              <a class="btn btn--ghost btn--sm edit" [routerLink]="['/propiedad', p.id, 'editar']">
                {{ tr('property.detail.edit') }}
              </a>
            }
          </div>
        </section>

        <!-- Datos rápidos. La superficie no se teclea: es la suma de las
             habitaciones medidas en el escaneo, así que cuando existen se marca
             como medida en lugar de presentarla como un dato declarado más. -->
        <section class="facts">
          <div class="fact">
            <span class="fact__k">{{ tr('property.detail.facts.type') }}</span>
            <span class="fact__v">{{ tr(typeKey()) }}</span>
          </div>
          <div class="fact" [class.fact--measured]="measuredRooms() > 0">
            <span class="fact__k">
              {{ tr('property.detail.facts.area') }}
              @if (measuredRooms() > 0) {
                <span class="fact__tag">{{ tr('property.detail.facts.measured') }}</span>
              }
            </span>
            <span class="fact__v">{{ p.area != null ? p.area + ' ' + p.area_unit : '—' }}</span>
          </div>
          <div class="fact">
            <span class="fact__k">{{ tr('property.detail.facts.bedrooms') }}</span>
            <span class="fact__v">{{ p.bedrooms ?? '—' }}</span>
          </div>
          <div class="fact">
            <span class="fact__k">{{ tr('property.detail.facts.bathrooms') }}</span>
            <span class="fact__v">{{ p.bathrooms ?? '—' }}</span>
          </div>
        </section>

        <!-- Visor: fotos / recorrido 3D / plano -->
        <section class="viewer">
          <div class="seg">
            <button [class.is-on]="tab() ==='fotos'" (click)="tab.set('fotos')"
              [disabled]="photos().length === 0">
              {{ tr('property.detail.tabs.photos') }}
              @if (photos().length) { <span class="n">{{ photos().length }}</span> }
            </button>
            <!-- El recorrido 3D es el diferenciador: se señala con el mismo azul
                 --trust que lo marca en el listado, no como una pestaña más. -->
            <button class="seg__trust" [class.is-on]="tab() ==='tour'" (click)="tab.set('tour')"
              [disabled]="!tourUrl()">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="m3 7 9 5 9-5"/><path d="M12 12v10"/>
              </svg>
              {{ tr('property.detail.tabs.tour') }}
            </button>
            <button [class.is-on]="tab() ==='plano'" (click)="tab.set('plano')" [disabled]="!planUrl()">
              {{ tr('property.detail.tabs.plan') }}
            </button>
          </div>

          <div class="stage">
            @switch (tab()) {
              @case ('tour') {
                @if (tourUrl(); as tour) {
                  <iframe [src]="tour | safeTourUrl" [title]="tr('property.detail.tourTitle')"
                    allow="xr-spatial-tracking; fullscreen" allowfullscreen loading="lazy"></iframe>
                }
              }
              @case ('plano') {
                @if (planUrl(); as pl) {
                  <img [src]="pl" [alt]="tr('property.detail.planAlt')" class="plan" />
                }
              }
              @default {
                @if (photos().length) {
                  <img [src]="photos()[photoIndex()]" [alt]="tr('property.detail.photoAlt')" class="photo" />
                  @if (photos().length > 1) {
                    <button class="nav nav--prev scrim" (click)="prevPhoto()"
                      [attr.aria-label]="tr('property.detail.prevPhoto')">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="m15 18-6-6 6-6"/>
                      </svg>
                    </button>
                    <button class="nav nav--next scrim" (click)="nextPhoto()"
                      [attr.aria-label]="tr('property.detail.nextPhoto')">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="m9 18 6-6-6-6"/>
                      </svg>
                    </button>
                    <span class="counter scrim">{{ photoIndex() + 1 }} / {{ photos().length }}</span>
                  }
                } @else {
                  <div class="empty">
                    <svg viewBox="0 0 200 140" fill="none" aria-hidden="true">
                      <rect x="20" y="20" width="160" height="100" stroke="currentColor" stroke-width="1.5"/>
                      <line x1="110" y1="20" x2="110" y2="74" stroke="currentColor" stroke-width="1.5"/>
                      <line x1="110" y1="74" x2="180" y2="74" stroke="currentColor" stroke-width="1.5"/>
                    </svg>
                    <p>{{ tr('property.detail.noScan') }}</p>
                  </div>
                }
              }
            }
          </div>

          <!-- Tira de miniaturas: con 12 fotos las flechas obligan a pasarlas
               de una en una sin saber qué viene. -->
          @if (tab() === 'fotos' && photos().length > 1) {
            <div class="rail" role="tablist" [attr.aria-label]="tr('property.detail.tabs.photos')">
              @for (src of photos(); track src; let i = $index) {
                <button type="button" class="rail__i" role="tab"
                  [class.is-on]="i === photoIndex()" [attr.aria-selected]="i === photoIndex()"
                  (click)="photoIndex.set(i)"
                  [attr.aria-label]="tr('property.detail.goToPhoto', { n: i + 1 })">
                  <img [src]="src" alt="" loading="lazy" />
                </button>
              }
            </div>
          }
        </section>

        <div class="cols">
          <div>
            <!-- Dimensiones (del escaneo 3D) -->
            <section class="block">
              <div class="block__head">
                <h2>
                  {{ tr('property.detail.dimensions.title') }}
                  @if (measuredRooms(); as n) {
                    <span class="badge badge--trust">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M3 12h18"/><path d="M3 8v8"/><path d="M21 8v8"/>
                        <path d="M8 10v4"/><path d="M13 10v4"/><path d="M18 10v4"/>
                      </svg>
                      {{ tr(n === 1 ? 'property.card.measuredOne' : 'property.card.measured', { count: n }) }}
                    </span>
                  }
                </h2>
                <p>{{ tr('property.detail.dimensions.lead') }}</p>
              </div>
              @if (p.property_dimensions.length) {
                <table class="table dims">
                  <thead>
                    <tr>
                      <th>{{ tr('property.detail.dimensions.room') }}</th>
                      <th>{{ tr('property.detail.dimensions.width') }}</th>
                      <th>{{ tr('property.detail.dimensions.length') }}</th>
                      <th>{{ tr('property.detail.dimensions.area') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (d of p.property_dimensions; track d.id) {
                      <tr>
                        <td class="room">{{ d.room_name }}</td>
                        <td>{{ d.width != null ? d.width + ' ' + d.unit : '—' }}</td>
                        <td>{{ d.length != null ? d.length + ' ' + d.unit : '—' }}</td>
                        <td>{{ d.area != null ? d.area + ' ' + d.unit + '²' : '—' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              } @else {
                <p class="muted">{{ tr('property.detail.dimensions.empty') }}</p>
              }
            </section>

            @if (p.description) {
              <section class="block">
                <div class="block__head"><h2>{{ tr('property.detail.description') }}</h2></div>
                <p class="desc">{{ p.description }}</p>
              </section>
            }
          </div>

          <div class="side">
            <!-- Visita de escaneo (fecha/hora + escáner). RLS decide si se ve. -->
            @if (visit(); as v) {
              <section class="visit-card">
                <p class="visit-card__k">{{ tr('property.detail.visit.title') }}</p>
                <dl class="vlist">
                  <dt>{{ tr('property.detail.visit.date') }}</dt>
                  <dd>{{ v.scheduled_at ? whenVisit(v.scheduled_at) : tr('property.detail.visit.pendingDate') }}</dd>
                  <dt>{{ tr('property.detail.visit.scanner') }}</dt>
                  <dd>{{ v.scanner ? v.scanner.first_name + ' ' + v.scanner.last_name : tr('property.detail.visit.pendingScanner') }}</dd>
                  <dt>{{ tr('property.detail.visit.status') }}</dt>
                  <dd><span class="vstatus" [attr.data-s]="v.status">{{ tr('scan.status.' + v.status) }}</span></dd>
                </dl>
              </section>
            }

            <!-- Contacto -->
            <aside class="contact">
              <p class="contact__k">{{ tr('property.detail.contact.title') }}</p>
              <p class="contact__name">{{ p.contact_first_name }} {{ p.contact_last_name }}</p>
              <a class="btn btn--primary btn--block" [href]="'tel:' + p.contact_phone">
                {{ p.contact_phone }}
              </a>
              <a class="btn btn--ghost btn--block" [href]="'mailto:' + p.contact_email">
                {{ tr('property.detail.contact.email') }}
              </a>
              <p class="contact__note">
                {{ tr('property.detail.contact.note', { expediente: p.expediente }) }}
              </p>
            </aside>
          </div>
        </div>

        <!-- Ubicación: dirección + mapa (ampliable y a pantalla completa) -->
        <section class="block">
          <div class="block__head"><h2>{{ tr('property.detail.location.title') }}</h2></div>
          <p class="loc-addr">{{ address() }}@if (p.neighbourhood) { · {{ p.neighbourhood }} }</p>
          @if (p.latitude != null && p.longitude != null) {
            <div class="loc-map" [class.loc-map--big]="mapBig()">
              <button type="button" class="btn btn--ghost btn--sm scrim loc-map__btn"
                (click)="mapBig.set(!mapBig())">
                {{ mapBig() ? tr('property.detail.location.reduce') : tr('property.detail.location.enlarge') }}
              </button>
              <app-property-map
                [properties]="mapProps()"
                [center]="{ lat: p.latitude, lng: p.longitude }"
                [selectedId]="p.id"
                [fullscreen]="true" />
            </div>
          }
        </section>

        <!-- Propiedades cercanas disponibles (vista de tarjetas, de 6 en 6) -->
        @if (nearby().length) {
          <section class="block">
            <div class="block__head"><h2>{{ tr('property.detail.nearby.title') }}</h2></div>
            <div class="near-grid">
              @for (n of nearbyVisible(); track n.id) {
                <div class="near-item" (click)="open(n.id)">
                  <app-property-card [property]="n" layout="grid" />
                </div>
              }
            </div>
            @if (hasMoreNearby()) {
              <div class="near-more">
                <button type="button" class="btn btn--ghost" (click)="showMoreNearby()">
                  {{ tr('property.detail.nearby.more') }}
                </button>
              </div>
            }
          </section>
        }
      </main>

      <!-- En móvil la tarjeta de contacto deja de ser sticky y cae al final de
           una página muy larga: el teléfono queda a varios scrolls de distancia.
           Esta barra lo mantiene siempre a mano (solo <900px, ver CSS). -->
      <div class="callbar">
        <div class="callbar__price">
          <span class="callbar__v">{{ price() }}</span>
          <span class="callbar__u">{{ tr('property.perMonth') }}</span>
        </div>
        <a class="btn btn--primary" [href]="'tel:' + p.contact_phone">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2 4.2 2 2 0 0 1 4 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.8 2Z"/>
          </svg>
          {{ tr('property.detail.contact.call') }}
        </a>
      </div>
    }
    </ng-container>
  `,
  styles: [`
    :host { display: block; min-height: 100dvh; }

    .state { padding: var(--space-2xl) var(--page-gutter); text-align: center; color: var(--ink-3); }
    .state__title {
      font-family: var(--font-display); font-weight: 700; font-size: var(--text-lg);
      color: var(--ink); margin: 0 0 var(--space-xs);
    }

    /* Medida de lectura: por debajo de --page-max a propósito. La descripción y
       la tabla de dimensiones se vuelven ilegibles a 1200px de ancho. */
    .wrap { max-width: 1080px; margin: 0 auto; padding: var(--space-xl) var(--page-gutter) var(--space-3xl); }

    .head { display: flex; justify-content: space-between; align-items: flex-start; gap: var(--space-lg); }
    .exp {
      font-family: var(--font-mono); font-size: var(--text-xs); color: var(--accent);
      margin: 0 0 var(--space-sm); letter-spacing: .06em; text-transform: uppercase;
    }
    h1 { font-size: var(--text-3xl); margin: 0; }
    .addr { color: var(--ink-2); font-size: var(--text-base); margin: 6px 0 0; }
    .price { text-align: right; white-space: nowrap; }
    .price__v { font-family: var(--font-mono); font-size: var(--text-2xl); font-weight: 700; color: var(--ink); }
    .price__u { color: var(--ink-3); font-size: var(--text-sm); }
    .edit { display: inline-flex; margin-top: var(--space-sm); }

    .facts {
      display: grid; grid-template-columns: repeat(4, 1fr); gap: 1px;
      background: var(--line); border: 1px solid var(--line);
      border-radius: var(--radius-lg); overflow: hidden; margin: var(--space-lg) 0;
    }
    .fact { background: var(--surface); padding: var(--space-md); display: flex; flex-direction: column; gap: var(--space-xs); }
    .fact__k { display: flex; align-items: center; gap: var(--space-sm); flex-wrap: wrap; font-size: var(--text-sm); color: var(--ink-3); }
    .fact__v { font-family: var(--font-mono); font-size: var(--text-base); color: var(--ink); }
    .fact--measured { background: var(--trust-050); }
    .fact--measured .fact__v { color: var(--trust); }
    .fact__tag {
      font-family: var(--font-mono); font-size: var(--text-xs); letter-spacing: .04em;
      text-transform: uppercase; color: var(--trust);
    }

    /* El segmentado vive en styles.css (.seg): antes estaba duplicado aquí
       con medidas distintas a las del listado. */
    .seg { margin-bottom: var(--space-sm); }
    .n { font-family: var(--font-mono); font-size: var(--text-xs); color: var(--ink-3); }
    .seg__trust svg { width: 15px; height: 15px; }
    .seg__trust:not(:disabled) { color: var(--trust); }
    .seg__trust.is-on { color: var(--trust); box-shadow: var(--shadow), inset 0 0 0 1px var(--trust); }

    .stage { position: relative; aspect-ratio: 16 / 9; background: var(--surface-2); border: 1px solid var(--line); border-radius: var(--radius-lg); overflow: hidden; display: flex; align-items: center; justify-content: center; }
    .stage iframe { width: 100%; height: 100%; border: 0; }
    .photo, .plan { width: 100%; height: 100%; object-fit: cover; }
    .plan { object-fit: contain; background: var(--surface); }
    .empty { text-align: center; color: var(--ink-3); padding: var(--space-md); }
    .empty svg { width: 160px; max-width: 60%; margin-bottom: var(--space-sm); }
    .empty p { margin: 0; font-size: var(--text-sm); }

    /* Tira de miniaturas */
    .rail {
      display: flex; gap: var(--space-sm); margin-top: var(--space-sm);
      overflow-x: auto; padding-bottom: var(--space-xs); scrollbar-width: thin;
    }
    .rail__i {
      flex: none; width: 84px; height: 60px; padding: 0; cursor: pointer;
      background: var(--surface-2); border: 1px solid var(--line);
      border-radius: var(--radius); overflow: hidden;
      transition: border-color var(--dur-fast) var(--ease-out), opacity var(--dur-fast) var(--ease-out);
      opacity: .7;
    }
    .rail__i img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .rail__i:hover { opacity: 1; }
    .rail__i.is-on { opacity: 1; border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent-050); }

    /* 44px reales: antes eran 34px, por debajo del mínimo táctil. */
    .nav {
      position: absolute; top: 50%; transform: translateY(-50%);
      width: var(--touch); height: var(--touch);
      display: flex; align-items: center; justify-content: center;
      border-radius: 50%; border: 1px solid var(--line-2);
      cursor: pointer;
      transition: background var(--dur-fast) var(--ease-out);
    }
    .nav svg { width: 20px; height: 20px; }
    .nav:hover { border-color: var(--ink-3); }
    .nav--prev { left: var(--space-md); } .nav--next { right: var(--space-md); }
    .counter {
      position: absolute; right: var(--space-md); bottom: var(--space-md);
      font-family: var(--font-mono); font-size: var(--text-xs);
      padding: 4px 10px; border-radius: var(--radius-pill);
    }

    .cols {
      display: grid; grid-template-columns: 1fr 300px;
      gap: var(--space-xl); margin-top: var(--space-xl); align-items: start;
    }

    .block { border-top: 1px solid var(--line); padding-top: var(--space-lg); margin-bottom: var(--space-xl); }
    .block__head { margin-bottom: var(--space-md); }
    .block__head h2 {
      font-size: var(--text-xl);
      display: flex; align-items: center; gap: var(--space-md); flex-wrap: wrap;
    }
    .block__head p { margin: var(--space-xs) 0 0; font-size: var(--text-sm); color: var(--ink-3); }
    .muted { color: var(--ink-3); font-size: var(--text-sm); margin: 0; }
    .desc { color: var(--ink-2); font-size: var(--text-base); line-height: 1.65; margin: 0; white-space: pre-line; }

    /* Estructura de tabla en styles.css (.table); aquí solo lo específico. */
    .dims th:first-child, .dims td:first-child { padding-left: 0; }
    .dims th:last-child, .dims td:last-child { padding-right: 0; }
    .dims .room { font-family: var(--font-body); font-size: var(--text-base); color: var(--ink); font-weight: 600; }

    /* La cabecera de la app es sticky (64px): sin ese desplazamiento la tarjeta
       de contacto se pega justo debajo y queda medio tapada al desplazarse. */
    .side { position: sticky; top: 76px; display: flex; flex-direction: column; gap: var(--space-md); }

    /* Panel de visita de escaneo (lo ve el propietario) */
    .visit-card {
      background: var(--graphite); color: var(--on-graphite);
      border-radius: var(--radius-lg); padding: var(--space-lg);
    }
    .visit-card__k {
      font-family: var(--font-mono); font-size: var(--text-xs); letter-spacing: .06em;
      text-transform: uppercase; color: var(--on-graphite-2); margin: 0 0 var(--space-md);
    }
    .vlist { margin: 0; display: grid; grid-template-columns: auto 1fr; gap: var(--space-sm) var(--space-md); align-items: baseline; }
    .vlist dt { font-size: var(--text-sm); color: var(--on-graphite-2); }
    .vlist dd { margin: 0; font-family: var(--font-mono); font-size: var(--text-sm); color: var(--on-graphite); text-align: right; }
    .vstatus {
      font-family: var(--font-mono); font-size: var(--text-xs); letter-spacing: .04em;
      text-transform: uppercase; padding: 2px 8px; border-radius: var(--radius-pill);
      background: var(--graphite-2); color: var(--on-graphite);
    }
    .vstatus[data-s="agendado"] { background: var(--accent); color: var(--accent-ink); }
    /* --ok-ink, no --accent-ink: en tema oscuro --ok es verde claro y necesita
       tinta oscura encima. */
    .vstatus[data-s="completado"] { background: var(--ok); color: var(--ok-ink); }

    .contact { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius-lg); padding: var(--space-lg); }
    .contact__k { font-size: var(--text-sm); color: var(--ink-3); margin: 0 0 var(--space-xs); }
    .contact__name { font-family: var(--font-display); font-weight: 700; font-size: var(--text-lg); color: var(--ink); margin: 0 0 var(--space-md); }
    .contact .btn { margin-bottom: var(--space-sm); text-decoration: none; }
    .contact__note { font-size: var(--text-sm); color: var(--ink-3); margin: var(--space-sm) 0 0; line-height: 1.5; }

    /* Ubicación */
    .loc-addr { color: var(--ink-2); font-size: var(--text-base); margin: 0 0 var(--space-md); }
    .loc-map {
      position: relative; height: 320px;
      border: 1px solid var(--line); border-radius: var(--radius-lg); overflow: hidden;
      transition: height var(--dur) var(--ease-out);
    }
    .loc-map--big { height: 560px; }
    /* Botón flotante sobre el mapa: .btn + .scrim de styles.css; aquí solo su
       posición. Antes era un control propio de 33px, bajo el mínimo táctil. */
    .loc-map__btn { position: absolute; top: var(--space-sm); left: var(--space-sm); z-index: 2; }

    /* Propiedades cercanas */
    .near-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: var(--space-md); }
    .near-item { cursor: pointer; }
    .near-more { display: flex; justify-content: center; margin-top: var(--space-lg); }

    /* Barra de llamada fija (solo móvil) */
    .callbar { display: none; }

    @media (max-width: 900px) {
      .cols { grid-template-columns: 1fr; }
      .side { position: static; }

      .callbar {
        position: fixed; left: 0; right: 0; bottom: 0; z-index: var(--z-sticky);
        display: flex; align-items: center; justify-content: space-between; gap: var(--space-md);
        padding: var(--space-sm) var(--space-md);
        padding-bottom: calc(var(--space-sm) + env(safe-area-inset-bottom));
        background: var(--surface); border-top: 1px solid var(--line);
        box-shadow: 0 -4px 16px -8px rgb(28 25 23 / 0.3);
      }
      .callbar__v { font-family: var(--font-mono); font-size: var(--text-lg); font-weight: 700; color: var(--ink); }
      .callbar__u { color: var(--ink-3); font-size: var(--text-xs); }
      .callbar .btn svg { width: 18px; height: 18px; }
      /* Hueco para que la barra no tape el final de la página. */
      .wrap { padding-bottom: calc(var(--space-3xl) + 72px); }
    }

    @media (max-width: 820px) {
      .facts { grid-template-columns: repeat(2, 1fr); }
      .head { flex-direction: column; }
      .price { text-align: left; }
    }
  `],
})
export class PropertyDetailComponent implements OnInit {
  private readonly svc = inject(PropertyService);
  private readonly scan = inject(ScanService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** Espejo de la política RLS: solo decide si se ve el botón de editar. */
  readonly canEdit = computed(() =>
    canEditProperty(this.property(), this.auth.session()?.user?.id ?? null, this.auth.role()),
  );

  readonly property = signal<PropertyDetail | null>(null);
  readonly loading = signal(true);
  readonly tab = signal<Tab>('fotos');
  readonly photoIndex = signal(0);
  /** Visita de escaneo (fecha/hora + escáner). Null si no hay o no es visible por RLS. */
  readonly visit = signal<ScanVisit | null>(null);

  /** Propiedades cercanas disponibles; se muestran de 6 en 6 con "Mostrar más". */
  readonly nearby = signal<PropertyCard[]>([]);
  readonly nearbyShown = signal(6);
  readonly nearbyVisible = computed(() => this.nearby().slice(0, this.nearbyShown()));
  readonly hasMoreNearby = computed(() => this.nearby().length > this.nearbyShown());

  /** Mapa de ubicación ampliado (alto mayor). */
  readonly mapBig = signal(false);
  /** Array estable de una sola propiedad para el mapa de ubicación. */
  readonly mapProps = computed(() => {
    const p = this.property();
    return p ? [p as PropertyCard] : [];
  });

  readonly photos = computed(() => {
    const p = this.property();
    if (!p) return [] as string[];
    return p.property_media
      .filter((m) => m.media_type === 'photo')
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((m) => this.svc.photoUrl(m.storage_path))
      .filter((u): u is string => !!u);
  });

  /** Recorrido 3D embebido (Matterport). */
  readonly tourUrl = computed(
    () => this.property()?.property_media.find((m) => m.media_type === 'tour_3d')?.embed_url ?? null,
  );

  readonly planUrl = computed(() => {
    const m = this.property()?.property_media.find((x) => x.media_type === 'floor_plan');
    return m ? this.svc.photoUrl(m.storage_path) : null;
  });

  /**
   * Habitaciones medidas en el escaneo 3D. Marca la superficie como medida
   * (es la suma de estas, nunca un valor tecleado) y titula la tabla.
   */
  readonly measuredRooms = computed(() => this.property()?.property_dimensions.length ?? 0);

  readonly price = computed(() => formatCAD(this.property()?.price ?? null));
  readonly address = computed(() => {
    const p = this.property();
    return p ? buildAddress(p) : '';
  });
  /** Clave, no texto: se traduce en la plantilla para seguir al idioma activo. */
  readonly typeKey = computed(() => {
    const type = this.property()?.property_type;
    return type ? propertyTypeKey(type) : '';
  });

  /** Fecha + hora de la visita en el idioma activo. */
  whenVisit(iso: string | null): string {
    return formatDateTime(iso);
  }

  ngOnInit(): void {
    // paramMap emite en la carga inicial y en cada cambio de :id (p. ej. al abrir
    // una propiedad cercana, donde el router reutiliza el componente).
    this.route.paramMap.subscribe((pm) => void this.load(pm.get('id') ?? ''));
  }

  private async load(id: string): Promise<void> {
    // Estado limpio para la nueva propiedad.
    this.loading.set(true);
    this.property.set(null);
    this.visit.set(null);
    this.nearby.set([]);
    this.nearbyShown.set(6);
    this.photoIndex.set(0);
    this.tab.set('fotos');
    this.mapBig.set(false);

    try {
      const p = await this.svc.getById(id);
      this.property.set(p);
      if (p) {
        // Orden de apertura: el recorrido 3D es lo más informativo; si no, fotos;
        // como último recurso, el plano.
        const has = (type: string) => p.property_media.some((m) => m.media_type === type);
        if (has('tour_3d')) {
          this.tab.set('tour');
        } else if (has('photo')) {
          this.tab.set('fotos');
        } else if (has('floor_plan')) {
          this.tab.set('plano');
        }

        // Visita de escaneo del propietario (RLS decide si es visible).
        try {
          this.visit.set(await this.scan.getVisitForProperty(p.id));
        } catch {
          this.visit.set(null);
        }

        // Propiedades cercanas disponibles.
        try {
          this.nearby.set(await this.svc.nearby(p));
        } catch {
          this.nearby.set([]);
        }
      }
    } catch {
      this.property.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  /** Abre otra propiedad (recarga vía el effect sobre `id`). */
  open(id: string): void {
    void this.router.navigate(['/propiedad', id]);
    window.scrollTo({ top: 0 });
  }

  showMoreNearby(): void {
    this.nearbyShown.update((n) => n + 6);
  }

  nextPhoto(): void {
    this.photoIndex.update((i) => (i + 1) % this.photos().length);
  }
  prevPhoto(): void {
    this.photoIndex.update((i) => (i - 1 + this.photos().length) % this.photos().length);
  }
}
