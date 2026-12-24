import { Injectable } from '@angular/core';
import { TRACKER_CONFIG } from '../tracker.config';

export interface ShareLink {
  id: string;
  label: string;
  href: string;
}

/** Enlaces a redes y Web Share API (con imagen cuando el navegador lo permite). */
@Injectable({ providedIn: 'root' })
export class TrackerShareService {
  url(memberId?: string | null) {
    return memberId ? `${TRACKER_CONFIG.shareUrl}/${memberId}` : TRACKER_CONFIG.shareUrl;
  }

  text(memberName?: string) {
    return memberName
      ? `🎄 Mira el recorrido navideño de ${memberName} en el BTS Christmas Tracker de ${TRACKER_CONFIG.brand} 💜`
      : `🎄 Yo ya visité el BTS Christmas Tracker de ${TRACKER_CONFIG.brand}: los 7 de BTS en un mapa navideño 💜`;
  }

  links(url: string, text: string): ShareLink[] {
    const u = encodeURIComponent(url);
    const t = encodeURIComponent(text);
    return [
      { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${t}%20${u}` },
      { id: 'facebook', label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
      { id: 'x', label: 'X', href: `https://x.com/intent/post?text=${t}&url=${u}` },
      { id: 'telegram', label: 'Telegram', href: `https://t.me/share/url?url=${u}&text=${t}` },
    ];
  }

  canShareNative() {
    return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  }

  canShareFile(file: File) {
    try {
      return this.canShareNative() && !!navigator.canShare?.({ files: [file] });
    } catch {
      return false;
    }
  }

  /** true si se compartió; false si la persona canceló o no está disponible */
  async shareNative(data: { title: string; text: string; url: string; file?: File }): Promise<boolean> {
    if (!this.canShareNative()) return false;
    const payload: ShareData = { title: data.title, text: data.text, url: data.url };
    if (data.file && this.canShareFile(data.file)) payload.files = [data.file];
    try {
      await navigator.share(payload);
      return true;
    } catch {
      return false;
    }
  }

  async copy(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  download(blob: Blob, name: string) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
}
