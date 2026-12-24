import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { useOverlay } from '../../../core/utils/overlay';
import { TrackerView, WorldMap } from '../../models/tracker.models';
import { SnapshotFormat, SnapshotService } from '../../services/snapshot.service';
import { TrackerShareService } from '../../services/tracker-share.service';

/** Ventana para compartir: imagen descargable (historia o publicación), Web Share y redes. */
@Component({
  selector: 'app-share-sheet',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './share-sheet.component.html',
  styleUrl: './share-sheet.component.scss',
})
export class ShareSheetComponent {
  view = input.required<TrackerView>();
  world = input.required<WorldMap>();
  memberId = input<string | null>(null);
  close = output<void>();

  private snapshot = inject(SnapshotService);
  share = inject(TrackerShareService);

  format = signal<SnapshotFormat>('story');
  preview = signal<string | null>(null);
  blob = signal<Blob | null>(null);
  busy = signal(false);
  error = signal(false);
  toast = signal('');

  memberName = computed(() => this.view().data.members.find((m) => m.id === this.memberId())?.name);
  url = computed(() => this.share.url(this.memberId()));
  text = computed(() => this.share.text(this.memberName()));
  links = computed(() => this.share.links(this.url(), this.text()));
  native = this.share.canShareNative();

  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    useOverlay();
    effect(() => {
      const f = this.format();
      untracked(() => this.generate(f));
    });
    inject(DestroyRef).onDestroy(() => {
      const p = this.preview();
      if (p) URL.revokeObjectURL(p);
      clearTimeout(this.toastTimer);
    });
  }

  private renderSeq = 0;

  private async generate(f: SnapshotFormat) {
    // Si cambian de formato a mitad de camino, solo vale la última imagen pedida
    const seq = ++this.renderSeq;
    this.busy.set(true);
    this.error.set(false);
    try {
      const blob = await this.snapshot.render(f, this.view(), this.world());
      if (seq !== this.renderSeq) return;
      const old = this.preview();
      if (old) URL.revokeObjectURL(old);
      this.blob.set(blob);
      this.preview.set(URL.createObjectURL(blob));
    } catch {
      if (seq === this.renderSeq) this.error.set(true);
    } finally {
      if (seq === this.renderSeq) this.busy.set(false);
    }
  }

  private file(): File | undefined {
    const b = this.blob();
    return b ? new File([b], this.fileName(), { type: b.type }) : undefined;
  }

  private fileName() {
    return `bts-christmas-tracker-${this.format() === 'story' ? 'historia' : 'post'}.jpg`;
  }

  async shareImage() {
    const ok = await this.share.shareNative({
      title: 'BTS Christmas Tracker 🎄💜',
      text: this.text(),
      url: this.url(),
      file: this.file(),
    });
    if (!ok && this.blob() && !this.native) this.download();
  }

  download() {
    const b = this.blob();
    if (!b) return;
    this.share.download(b, this.fileName());
    this.say('Imagen descargada ✨');
  }

  async copyLink() {
    this.say((await this.share.copy(this.url())) ? 'Enlace copiado 💜' : 'No se pudo copiar el enlace');
  }

  private say(msg: string) {
    this.toast.set(msg);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(''), 2200);
  }

  @HostListener('document:keydown.escape')
  onEsc() { this.close.emit(); }
}
