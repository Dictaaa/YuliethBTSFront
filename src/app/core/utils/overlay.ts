import { DestroyRef, inject } from '@angular/core';

let openCount = 0;

/**
 * Llamar en el constructor de una ventana modal. Mientras esté abierta, la barra de navegación
 * y el reproductor navideño pasan detrás del fondo oscuro (ver `body.overlay-open` en styles.scss):
 * `main` tiene su propio z-index, así que un modal dentro de una página no puede taparlos solo.
 */
export function useOverlay(): void {
  openCount++;
  document.body.classList.add('overlay-open');
  inject(DestroyRef).onDestroy(() => {
    openCount = Math.max(0, openCount - 1);
    if (!openCount) document.body.classList.remove('overlay-open');
  });
}
