import { Injectable, computed, signal } from '@angular/core';
import { isChristmasSeason } from '../utils/season';

export interface XmasSong {
  title: string;
  artist: string;
  note: string;
  cover: string;
  /** Avance de 30 s de iTunes; null si la canción no está en tiendas */
  preview: string | null;
  /** Para escucharla completa */
  link: string;
}

const yt = (q: string) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);

export const XMAS_SONGS: XmasSong[] = [
  {
    title: 'Christmas Love',
    artist: 'Jimin',
    note: 'Alegre, tierna y con ambiente de Navidad',
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music116/v4/6c/71/c2/6c71c267-1f21-03ae-69da-491d83f826f4/195497916955_Cover.jpg/200x200bb.jpg',
    preview: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/7e/aa/e9/7eaae94c-6428-d03b-9e0f-10427dbfec5d/mzaf_16359797997251971066.plus.aac.p.m4a',
    link: yt('Jimin Christmas Love'),
  },
  {
    title: 'Snow Flower',
    artist: 'V ft. Peakboy',
    note: 'Muy acogedora, perfecta para diciembre',
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/01/0d/b9/010db95c-23f5-0b87-8d56-9ef533627247/196922587597_Cover.jpg/200x200bb.jpg',
    preview: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/b1/b9/2c/b1b92c42-eaf8-164b-2512-d352384b3bca/mzaf_7874949935290899428.plus.aac.p.m4a',
    link: yt('V Snow Flower feat Peakboy'),
  },
  {
    title: 'Christmas Tree',
    artist: 'V',
    note: 'Romántica y tranquila',
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/23/73/8a/23738adc-2583-d271-0940-c0fb31278b65/191953153988.jpg/200x200bb.jpg',
    preview: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/cc/78/ba/cc78ba17-01aa-8632-05c9-12e1b98b97b4/mzaf_8428273251773549270.plus.aac.p.m4a',
    link: yt('V Christmas Tree'),
  },
  {
    title: 'White Christmas',
    artist: 'V ft. Bing Crosby',
    note: 'Un clásico navideño reinterpretado',
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/82/fe/98/82fe980d-fda2-9183-2738-c7203a671ee8/198704260193_Cover.jpg/200x200bb.jpg',
    preview: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/f9/db/ca/f9dbcad9-0eab-ddaa-c51e-ea3a576b44b3/mzaf_2785936759888886827.plus.aac.p.m4a',
    link: yt('V Bing Crosby White Christmas'),
  },
  {
    title: 'Christmas Day',
    artist: 'Jimin y Jungkook',
    note: 'Cover de 2013, no está en tiendas: escúchala en YouTube',
    cover: '',
    preview: null,
    link: yt('Jimin Jungkook Christmas Day cover BTS'),
  },
  {
    title: 'Winter Ahead',
    artist: 'V y Park Hyo Shin',
    note: 'Bonus invernal ❄️',
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/9b/7a/b8/9b7ab83b-c635-42fa-a3d3-f8ede6e5920e/198704250583_Cover.jpg/200x200bb.jpg',
    preview: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/2b/3e/8f/2b3e8f3d-0482-2c08-e9ad-bd01ed56ed3e/mzaf_11471855653735578705.plus.aac.p.m4a',
    link: yt('V Park Hyo Shin Winter Ahead'),
  },
];

const OFF_KEY = 'navidad-musica-apagada';

/**
 * Música navideña de fondo. Vive en el servicio (no en un componente) para que
 * siga sonando al cambiar de página. Los navegadores no dejan sonar audio hasta
 * que la persona toca la página, así que arranca con el primer toque o tecla.
 */
@Injectable({ providedIn: 'root' })
export class ChristmasMusicService {
  readonly active = isChristmasSeason();
  readonly songs = XMAS_SONGS;
  private readonly playable = XMAS_SONGS.filter((s) => s.preview);

  private audio: HTMLAudioElement | null = null;
  index = signal(0);
  playing = signal(false);
  current = computed(() => this.playable[this.index()]);

  /** Arranca sola con el primer gesto, salvo que la persona la haya apagado antes */
  startOnFirstGesture() {
    if (!this.active || this.userTurnedOff()) return;
    const start = () => {
      window.removeEventListener('pointerdown', start, true);
      window.removeEventListener('keydown', start, true);
      if (!this.playing()) this.play();
    };
    window.addEventListener('pointerdown', start, true);
    window.addEventListener('keydown', start, true);
  }

  toggle() {
    if (this.playing()) {
      this.pause();
      this.remember(false);
    } else {
      this.play();
      this.remember(true);
    }
  }

  next() {
    this.index.update((i) => (i + 1) % this.playable.length);
    this.play();
  }

  playSong(song: XmasSong) {
    const i = this.playable.indexOf(song);
    if (i < 0) return;
    this.index.set(i);
    this.play();
    this.remember(true);
  }

  /** Otras partes del sitio que reproducen audio (Música, juegos) la pausan para no sonar encima */
  pause() {
    this.audio?.pause();
    this.playing.set(false);
  }

  private play() {
    const audio = this.ensureAudio();
    const url = this.current().preview!;
    if (audio.src !== url) audio.src = url;
    audio.play().then(() => this.playing.set(true)).catch(() => this.playing.set(false));
  }

  private ensureAudio() {
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.volume = 0.35;
      this.audio.addEventListener('ended', () => this.next());
      // Si un avance falla, salta al siguiente; si fallan todos (sin internet), se detiene
      let errors = 0;
      this.audio.addEventListener('playing', () => (errors = 0));
      this.audio.addEventListener('error', () => {
        if (++errors < this.playable.length) this.next();
        else this.pause();
      });
    }
    return this.audio;
  }

  private userTurnedOff() {
    try { return localStorage.getItem(OFF_KEY) === '1'; } catch { return false; }
  }

  private remember(on: boolean) {
    try { on ? localStorage.removeItem(OFF_KEY) : localStorage.setItem(OFF_KEY, '1'); } catch { /* sin almacenamiento */ }
  }
}
