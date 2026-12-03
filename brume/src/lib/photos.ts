/**
 * Gallery content. To use real photos: drop optimised files in /public/photos
 * (WebP/AVIF, ~1600px long edge, < 250 KB) and replace `src` below.
 */
export type PhotoKey = 'exterior' | 'jacuzzi' | 'sauna' | 'bedroom' | 'kitchen' | 'garden'

export const gallery: { key: PhotoKey; src: string; w: number; h: number }[] = [
  { key: 'exterior', src: '/photos/placeholder-exterieur.svg', w: 1200, h: 1500 },
  { key: 'jacuzzi', src: '/photos/placeholder-jacuzzi.svg', w: 1600, h: 1067 },
  { key: 'sauna', src: '/photos/placeholder-sauna.svg', w: 1200, h: 1500 },
  { key: 'bedroom', src: '/photos/placeholder-chambre.svg', w: 1600, h: 1067 },
  { key: 'kitchen', src: '/photos/placeholder-cuisine.svg', w: 1200, h: 1200 },
  { key: 'garden', src: '/photos/placeholder-jardin.svg', w: 1200, h: 1500 },
]

export const hostPortrait = { src: '/photos/placeholder-steven.svg', w: 1000, h: 1250 }
