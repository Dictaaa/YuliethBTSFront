/** Árbol de deseos ARMY: lo que devuelven las funciones de supabase/wish-tree.sql */

export interface Wish {
  id: string;
  name: string | null;
  message: string;
  /** Estilo de la esfera (índice de ORNAMENTS) */
  ornament: number;
  /** Solo viene si la foto ya fue aprobada */
  photo_path: string | null;
  created_at: string;
}

export type PhotoStatus = 'none' | 'awaiting' | 'pending' | 'approved' | 'rejected' | 'removed';

export interface MyWish extends Wish {
  status: 'visible' | 'hidden';
  photo_status: PhotoStatus;
}

export interface NewWish {
  message: string;
  name: string;
  ornament: number;
  /** Foto ya recortada y con gorro (256×256) */
  photo: Blob | null;
}

export interface Ornament {
  name: string;
  base: string;
  light: string;
  dark: string;
}

/** Colores suaves de las esferas: van con el estilo claro blanco/lila del sitio */
export const ORNAMENTS: Ornament[] = [
  { name: 'Lila', base: '#b9a3ef', light: '#e6dcff', dark: '#8b6fd6' },
  { name: 'Rosa', base: '#f4b3cd', light: '#ffe1ee', dark: '#e07ca6' },
  { name: 'Menta', base: '#a6dcc4', light: '#dcf6ea', dark: '#6fbf9b' },
  { name: 'Cielo', base: '#a9cff2', light: '#e0f0ff', dark: '#6fa8dc' },
  { name: 'Vainilla', base: '#f5d98f', light: '#fff3cf', dark: '#dcb150' },
  { name: 'Durazno', base: '#f6bea4', light: '#ffe5d8', dark: '#e0906b' },
  { name: 'Perla', base: '#dcd6ea', light: '#ffffff', dark: '#b2a9c9' },
  { name: 'Rojo', base: '#e8798a', light: '#ffd0d7', dark: '#c94a5e' },
];

export const WISH_LIMITS = { message: 120, name: 24 };
