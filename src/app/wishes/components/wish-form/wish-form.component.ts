import { ChangeDetectionStrategy, Component, computed, inject, output, signal, viewChild } from '@angular/core';
import { useOverlay } from '../../../core/utils/overlay';
import { ORNAMENTS, WISH_LIMITS } from '../../models/wish.models';
import { WishService } from '../../services/wish.service';
import { PhotoCropperComponent } from '../photo-cropper/photo-cropper.component';

/** Ideas rápidas para quien no sabe qué escribir */
const SUGGESTIONS = [
  'Que BTS siga brillando muchos años más 💜',
  'Ver a BTS en concierto con mis amigas ✨',
  'Salud y felicidad para los 7 y para ARMY 🎄',
  'Que mi familia tenga una Navidad muy feliz 🎁',
  'Cumplir mis sueños como ellos cumplieron los suyos 🌟',
  'Borahae para todas las ARMY del mundo 💜',
];

@Component({
  selector: 'app-wish-form',
  standalone: true,
  imports: [PhotoCropperComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './wish-form.component.html',
  styleUrl: './wish-form.component.scss',
})
export class WishFormComponent {
  private wishes = inject(WishService);

  close = output<void>();
  done = output<{ photoFailed: boolean; withPhoto: boolean }>();

  readonly ornaments = ORNAMENTS;
  readonly limits = WISH_LIMITS;
  readonly suggestions = SUGGESTIONS;

  message = signal('');
  name = signal('');
  ornament = signal(Math.floor(Math.random() * 6));
  hasPhoto = signal(false);
  consent = signal(false);
  busy = signal(false);
  error = signal('');

  private cropper = viewChild(PhotoCropperComponent);

  constructor() {
    useOverlay();
  }

  left = computed(() => this.limits.message - this.message().length);
  canSend = computed(
    () => this.message().trim().length >= 3 && this.left() >= 0 && (!this.hasPhoto() || this.consent()) && !this.busy()
  );

  setMessage(e: Event) {
    this.message.set((e.target as HTMLTextAreaElement).value);
    this.error.set('');
  }

  setName(e: Event) {
    this.name.set((e.target as HTMLInputElement).value);
    this.error.set('');
  }

  setConsent(e: Event) {
    this.consent.set((e.target as HTMLInputElement).checked);
  }

  photoChanged(on: boolean) {
    this.hasPhoto.set(on);
    if (!on) this.consent.set(false);
  }

  async send() {
    if (!this.canSend()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const photo = this.hasPhoto() ? (await this.cropper()?.export()) ?? null : null;
      const res = await this.wishes.add({ message: this.message(), name: this.name(), ornament: this.ornament(), photo });
      this.done.emit({ photoFailed: res.photoFailed, withPhoto: !!photo });
    } catch (err) {
      this.error.set(this.wishes.message(err));
    } finally {
      this.busy.set(false);
    }
  }
}
