import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WishDetailComponent } from '../../components/wish-detail/wish-detail.component';
import { WishFormComponent } from '../../components/wish-form/wish-form.component';
import { TreeItem, WishTreeComponent } from '../../components/wish-tree/wish-tree.component';
import { Wish } from '../../models/wish.models';
import { WishService } from '../../services/wish.service';

@Component({
  selector: 'app-wish-tree-page',
  standalone: true,
  imports: [WishTreeComponent, WishFormComponent, WishDetailComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './wish-tree-page.component.html',
  styleUrl: './wish-tree-page.component.scss',
})
export class WishTreePageComponent implements OnInit {
  readonly wishes = inject(WishService);

  formOpen = signal(false);
  selected = signal<Wish | null>(null);
  toast = signal('');
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  items = computed<TreeItem[]>(() => {
    const mineId = this.wishes.mine()?.id;
    return this.wishes.onTree().map((wish) => ({
      wish,
      photo: this.wishes.photoUrl(wish.photo_path),
      mine: wish.id === mineId,
    }));
  });

  /** El total público + el propio si aún no cuenta (p. ej. recién colgado) */
  total = computed(() => Math.max(this.wishes.total(), this.items().length));

  readonly flakes = Array.from({ length: 22 }, (_, i) => ({
    left: (i * 37) % 100,
    size: 4 + (i % 4) * 2,
    dur: 9 + (i % 5) * 2.5,
    delay: -((i * 1.7) % 12),
  }));

  ngOnInit() {
    this.wishes.load();
  }

  openForm() {
    if (this.wishes.mine()) this.selected.set(this.wishes.mine());
    else this.formOpen.set(true);
  }

  onDone(r: { photoFailed: boolean; withPhoto: boolean }) {
    this.formOpen.set(false);
    this.say(
      r.photoFailed
        ? 'Tu deseo ya está en el árbol 💜 (la foto no se pudo subir)'
        : r.withPhoto
          ? '¡Tu deseo ya está en el árbol! 🎄 Tu foto se verá cuando la revisemos.'
          : '¡Tu deseo ya está en el árbol! 🎄'
    );
  }

  private say(msg: string) {
    this.toast.set(msg);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(''), 5000);
  }
}
