/**
 * Gorro navideño dibujado con trazos (sin imágenes): se usa igual en la vista previa (SVG)
 * y al crear la foto final (canvas), así lo que se ve es exactamente lo que se guarda.
 */
export const HAT_BOX = { w: 100, h: 74 };

export const HAT_PARTS: { d: string; fill: string }[] = [
  // cuerpo
  { d: 'M10 58 C 13 34, 30 12, 56 9 C 73 7, 86 15, 92 29 C 84 26, 77 28, 73 35 C 78 43, 82 51, 84 58 Z', fill: '#d9344a' },
  // sombra del pliegue
  { d: 'M56 9 C 73 7, 86 15, 92 29 C 84 26, 77 28, 73 35 C 69 26, 63 17, 56 9 Z', fill: '#b3243a' },
  // brillo
  { d: 'M22 50 C 25 36, 35 22, 48 16 C 38 26, 31 38, 29 50 Z', fill: 'rgba(255,255,255,0.18)' },
  // franja de peluche
  { d: 'M6 56 Q 50 47 94 56 Q 97 64 94 72 Q 50 63 6 72 Q 3 64 6 56 Z', fill: '#ffffff' },
  { d: 'M6 66 Q 50 57 94 66 Q 95 69 94 72 Q 50 63 6 72 Q 5 69 6 66 Z', fill: '#e9e4f2' },
  // pompón
  { d: 'M92 20 a 10 10 0 1 0 0.01 0 Z', fill: '#ffffff' },
  { d: 'M95 32 a 6 6 0 0 1 -9 -7 a 8 8 0 0 0 9 7 Z', fill: '#e9e4f2' },
];

/**
 * Composición de la foto final (256×256, fondo transparente):
 * la cara va en un círculo y el gorro encima, un poco ladeado.
 */
export const PHOTO_SIZE = 256;
export const PHOTO_CIRCLE = { cx: 128, cy: 166, r: 86 };
/** El gorro se apoya en el borde de arriba de la esfera: tapa poco la cara */
export const HAT_ON_PHOTO = { x: 58, y: 4, w: 140, rotate: -8 };
