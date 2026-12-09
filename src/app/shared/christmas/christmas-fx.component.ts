import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Pseudoaleatorio fijo: los copos quedan distribuidos igual en cada carga, sin saltos */
const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const SNOW = ['❄', '❅', '❆', '•', '•', '•'];
const GIFTS = ['🎁', '🎀', '🔔', '⭐', '🎄', '🍬', '🧦', '☃️', '🎅', '💜'];
const BULBS = ['#e63946', '#ffd166', '#2a9d8f', '#b69aef', '#f0c6e9'];

/** Nieve, adornos que caen y guirnalda de luces. Solo se monta en temporada navideña. */
@Component({
  selector: 'app-christmas-fx',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="lights" aria-hidden="true">
      <svg class="lights__wire" viewBox="0 0 100 10" preserveAspectRatio="none">
        <path [attr.d]="wire" />
      </svg>
      @for (b of bulbs; track $index) {
        <span
          class="lights__bulb"
          [style.left.%]="b.left"
          [style.top.px]="b.top"
          [style.--c]="b.color"
          [style.animation-delay.s]="b.delay"
        ></span>
      }
    </div>

    <div class="sky" aria-hidden="true">
      @for (f of flakes; track $index) {
        <span
          class="fall"
          [style.left.%]="f.left"
          [style.animation-duration.s]="f.duration"
          [style.animation-delay.s]="f.delay"
        >
          <span
            class="sway"
            [class.sway--gift]="f.gift"
            [style.font-size.px]="f.size"
            [style.opacity]="f.opacity"
            [style.animation-duration.s]="f.sway"
          >{{ f.symbol }}</span>
        </span>
      }
    </div>
  `,
  styles: [
    `
      :host { pointer-events: none; }

      .sky {
        position: fixed;
        inset: 0;
        z-index: 0;
        overflow: hidden;
      }
      .fall {
        position: absolute;
        top: -60px;
        animation: fall linear infinite;
        will-change: transform;
      }
      .sway {
        display: inline-block;
        color: #fff;
        text-shadow: 0 0 6px rgba(255, 255, 255, 0.8);
        animation: sway ease-in-out infinite alternate;
      }
      .sway--gift { text-shadow: none; filter: drop-shadow(0 3px 4px rgba(45, 27, 78, 0.25)); }

      @keyframes fall {
        to { transform: translateY(calc(100vh + 80px)); }
      }
      @keyframes sway {
        from { transform: translateX(-18px) rotate(-15deg); }
        to { transform: translateX(18px) rotate(15deg); }
      }

      .lights {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: 26px;
        z-index: 60;
      }
      .lights__wire {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
      }
      .lights__wire path {
        fill: none;
        stroke: #2d6a4f;
        vector-effect: non-scaling-stroke;
        stroke-width: 2px;
      }
      .lights__bulb {
        position: absolute;
        width: 9px;
        height: 14px;
        margin-left: -4.5px;
        border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
        background: var(--c);
        box-shadow: 0 0 10px 2px var(--c);
        animation: blink 1.6s ease-in-out infinite;
      }
      .lights__bulb::before {
        content: '';
        position: absolute;
        top: -4px;
        left: 2px;
        width: 5px;
        height: 5px;
        border-radius: 1px;
        background: #4a4a4a;
      }
      @keyframes blink {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.35; box-shadow: none; }
      }

      @media (max-width: 700px) {
        .fall:nth-child(2n) { display: none; } /* la mitad de copos en celular */
      }
      @media (prefers-reduced-motion: reduce) {
        .sky { display: none; }
        .lights__bulb { animation: none; }
      }
    `,
  ],
})
export class ChristmasFxComponent {
  flakes = Array.from({ length: 46 }, (_, i) => {
    const gift = i % 4 === 0;
    return {
      gift,
      symbol: gift ? GIFTS[(i / 4) % GIFTS.length] : SNOW[i % SNOW.length],
      left: rand(i, 1) * 100,
      size: gift ? 20 + rand(i, 2) * 14 : 8 + rand(i, 2) * 14,
      opacity: gift ? 0.9 : 0.55 + rand(i, 3) * 0.45,
      duration: (gift ? 14 : 10) + rand(i, 4) * 12,
      delay: -rand(i, 5) * 22, // negativo: al cargar ya hay copos a media caída
      sway: 2.5 + rand(i, 6) * 3,
    };
  });

  // Cable: 10 guirnaldas colgantes (curvas de 2 a 9 en un alto de 10 unidades = 26 px)
  private readonly swags = 10;
  wire = 'M0 2 ' + Array.from({ length: this.swags }, (_, k) => `Q${k * 10 + 5} 9 ${k * 10 + 10} 2`).join(' ');

  // 3 bombillos por guirnalda, puestos sobre la curva
  bulbs = Array.from({ length: this.swags * 3 }, (_, i) => {
    const k = Math.floor(i / 3);
    const t = ((i % 3) + 1) / 4;
    const y = (1 - t) ** 2 * 2 + 2 * t * (1 - t) * 9 + t ** 2 * 2; // curva cuadrática
    return {
      left: k * 10 + t * 10,
      top: y * 2.6 - 3,
      color: BULBS[i % BULBS.length],
      delay: (i % 3) * 0.5,
    };
  });
}
