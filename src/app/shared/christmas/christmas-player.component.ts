import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ChristmasMusicService } from '../../core/services/christmas-music.service';
import { daysToChristmasEve } from '../../core/utils/season';

/** Botón flotante con la música navideña de fondo y la cuenta regresiva a Nochebuena. */
@Component({
  selector: 'app-christmas-player',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (open()) {
      <section class="panel" role="dialog" aria-label="Música navideña">
        <header class="panel__head">
          <strong>🎄 Navidad con BTS</strong>
          <button class="icon" (click)="open.set(false)" aria-label="Cerrar">✕</button>
        </header>
        <p class="panel__count">{{ countdown() }}</p>
        <a class="panel__tracker" routerLink="/christmas-tracker" (click)="open.set(false)">🗺️ Abrir el BTS Christmas Tracker →</a>
        <a class="panel__tracker" routerLink="/arbol-de-deseos" (click)="open.set(false)">✨ Colgar un deseo en el árbol ARMY →</a>

        <div class="now">
          <img [src]="music.current().cover" alt="" />
          <div class="now__info">
            <b>{{ music.current().title }}</b>
            <small>{{ music.current().artist }}</small>
            <em>{{ music.current().note }}</em>
          </div>
          <div class="now__ctrl">
            <button class="icon icon--main" (click)="music.toggle()" [attr.aria-label]="music.playing() ? 'Pausar' : 'Reproducir'">
              {{ music.playing() ? '⏸' : '▶' }}
            </button>
            <button class="icon" (click)="music.next()" aria-label="Siguiente">⏭</button>
          </div>
        </div>

        <ol class="list">
          @for (s of music.songs; track s.title) {
            <li [class.on]="s === music.current()">
              @if (s.preview) {
                <button (click)="music.playSong(s)">
                  <span class="list__n">{{ s === music.current() && music.playing() ? '♪' : $index + 1 }}</span>
                  <span class="list__t"><b>{{ s.title }}</b><small>{{ s.artist }}</small></span>
                </button>
              } @else {
                <a [href]="s.link" target="_blank" rel="noopener noreferrer" [title]="s.note">
                  <span class="list__n">{{ $index + 1 }}</span>
                  <span class="list__t"><b>{{ s.title }}</b><small>{{ s.artist }} · YouTube ↗</small></span>
                </a>
              }
            </li>
          }
        </ol>
        <p class="panel__foot">
          Avances de 30 s ·
          <a [href]="music.current().link" target="_blank" rel="noopener noreferrer">escúchala completa ↗</a>
        </p>
      </section>
    }

    <button
      class="fab"
      [class.fab--on]="music.playing()"
      (click)="togglePanel()"
      [attr.aria-label]="'Música navideña' + (music.playing() ? ': sonando ' + music.current().title : '')"
    >
      <span class="fab__tree">🎄</span>
      @if (music.playing()) {
        <span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>
      } @else {
        <span class="fab__label">Música</span>
      }
    </button>
  `,
  styles: [
    `
      :host {
        position: fixed;
        left: 1rem;
        bottom: 1rem;
        z-index: 70;
        font-family: 'Nunito', sans-serif;
        color: #21152f;
      }
      button { font: inherit; cursor: pointer; }

      .fab {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        padding: 0.55rem 1rem 0.55rem 0.7rem;
        border: 2px solid #fff;
        border-radius: 999px;
        color: #fff;
        font-weight: 700;
        background: linear-gradient(135deg, #c1121f, #e63946);
        box-shadow: 0 8px 22px rgba(193, 18, 31, 0.4);
        transition: transform 0.2s;
      }
      .fab:hover { transform: translateY(-2px) scale(1.03); }
      .fab--on { background: linear-gradient(135deg, #1b4332, #2d6a4f); box-shadow: 0 8px 22px rgba(27, 67, 50, 0.45); }
      .fab__tree { font-size: 1.35rem; line-height: 1; }
      .fab--on .fab__tree { animation: wiggle 1.2s ease-in-out infinite; }

      .eq { display: flex; align-items: flex-end; gap: 3px; height: 16px; }
      .eq i { width: 4px; background: #ffd166; border-radius: 2px; animation: eq 0.9s ease-in-out infinite; }
      .eq i:nth-child(2) { animation-delay: 0.2s; }
      .eq i:nth-child(3) { animation-delay: 0.4s; }

      @keyframes eq { 0%, 100% { height: 4px; } 50% { height: 16px; } }
      @keyframes wiggle { 0%, 100% { transform: rotate(-8deg); } 50% { transform: rotate(8deg); } }

      .panel {
        position: absolute;
        left: 0;
        bottom: calc(100% + 0.7rem);
        width: min(330px, calc(100vw - 2rem));
        max-height: calc(100vh - 140px);
        overflow-y: auto;
        padding: 1rem;
        border-radius: 22px;
        background: rgba(255, 247, 255, 0.96);
        border: 3px solid #fff;
        box-shadow: 0 16px 40px rgba(45, 27, 78, 0.35);
        animation: pop 0.25s ease-out;
      }
      @keyframes pop { from { opacity: 0; transform: translateY(10px) scale(0.97); } }

      .panel__head { display: flex; justify-content: space-between; align-items: center; font-family: 'Fredoka', sans-serif; font-size: 1.1rem; }
      .panel__count { margin: 0.25rem 0 0.8rem; font-size: 0.9rem; font-weight: 700; color: #c1121f; }
      .panel__tracker {
        display: block;
        margin: -0.4rem 0 0.8rem;
        padding: 0.5rem 0.7rem;
        border-radius: 12px;
        font-size: 0.85rem;
        font-weight: 700;
        color: #fff;
        background: linear-gradient(135deg, #2a1a63, #6c3acd);
      }
      .panel__tracker:hover { filter: brightness(1.15); }
      .panel__foot { margin-top: 0.6rem; font-size: 0.78rem; color: rgba(33, 21, 47, 0.7); }
      .panel__foot a { font-weight: 700; }

      .icon { width: 34px; height: 34px; border: none; border-radius: 50%; background: rgba(108, 58, 205, 0.1); color: #21152f; }
      .icon:hover { background: rgba(108, 58, 205, 0.2); }
      .icon--main { width: 42px; height: 42px; color: #fff; background: #2d6a4f; }
      .icon--main:hover { background: #1b4332; }

      .now {
        display: grid;
        grid-template-columns: 58px 1fr auto;
        gap: 0.7rem;
        align-items: center;
        padding: 0.6rem;
        border-radius: 16px;
        background: linear-gradient(135deg, rgba(230, 57, 70, 0.12), rgba(45, 106, 79, 0.12));
      }
      .now img { width: 58px; height: 58px; border-radius: 12px; object-fit: cover; }
      .now__info { display: flex; flex-direction: column; min-width: 0; line-height: 1.25; }
      .now__info b { font-family: 'Fredoka', sans-serif; }
      .now__info small { color: #6c3acd; font-weight: 700; }
      .now__info em { font-size: 0.75rem; color: rgba(33, 21, 47, 0.7); }
      .now__ctrl { display: flex; gap: 0.3rem; align-items: center; }

      .list { list-style: none; margin-top: 0.7rem; display: grid; gap: 0.2rem; }
      .list button, .list a {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        width: 100%;
        padding: 0.4rem 0.5rem;
        border: none;
        border-radius: 12px;
        background: none;
        color: inherit;
        text-align: left;
      }
      .list button:hover, .list a:hover { background: rgba(108, 58, 205, 0.08); }
      .list li.on button { background: rgba(45, 106, 79, 0.12); }
      .list__n { width: 1.4rem; text-align: center; font-weight: 700; color: #c1121f; }
      .list__t { display: flex; flex-direction: column; line-height: 1.2; }
      .list__t small { color: rgba(33, 21, 47, 0.65); }

      @media (prefers-reduced-motion: reduce) {
        .fab--on .fab__tree, .eq i, .panel { animation: none; }
      }
    `,
  ],
})
export class ChristmasPlayerComponent implements OnInit {
  music = inject(ChristmasMusicService);
  open = signal(false);

  countdown = computed(() => {
    const d = daysToChristmasEve();
    if (d > 1) return `⏳ Faltan ${d} días para Nochebuena`;
    if (d === 1) return '⏳ ¡Mañana es Nochebuena!';
    if (d === 0) return '🌟 ¡Hoy es Nochebuena!';
    if (d === -1) return '🎅 ¡Feliz Navidad, ARMY!';
    if (d >= -7) return '✨ ¡Feliz fin de año!';
    return '🎆 ¡Feliz Año Nuevo!';
  });

  ngOnInit() {
    this.music.startOnFirstGesture();
  }

  togglePanel() { this.open.set(!this.open()); }

  @HostListener('document:keydown.escape')
  close() { this.open.set(false); }
}
