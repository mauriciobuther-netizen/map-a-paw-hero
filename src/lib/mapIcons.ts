import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Cat, Dog, Hospital, Stethoscope, HeartHandshake } from 'lucide-react';
import type { PetCase, Vet } from '@/types/pet';

export function animalPinColor(pet: PetCase) {
  if (pet.communityStatus === 'neighborhood_star') return '#D8A315';
  if (pet.communityStatus === 'community') return '#377FE5';
  if (['rescued', 'adopted', 'closed'].includes(pet.status)) return '#319B61';
  return pet.species === 'dog' ? '#E53D3D' : '#F4933B';
}
export function pinSvg(kind: 'dog' | 'cat' | Vet['type'], color: string, selected = false) {
  const Icon = kind === 'dog' ? Dog : kind === 'cat' ? Cat : kind === 'hospital' ? Hospital : kind === 'ngo' ? HeartHandshake : Stethoscope;
  const glyph = renderToStaticMarkup(createElement(Icon, { x: 12, y: 10, width: 24, height: 24, color: 'white', strokeWidth: 2 }));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="58" viewBox="0 0 48 58">${selected ? '<circle cx="24" cy="23" r="23" fill="#F4933B" opacity="0.25"/>' : ''}<path d="M24 55C20 47 4 36 4 23a20 20 0 1 1 40 0c0 13-16 24-20 32Z" fill="${color}" stroke="white" stroke-width="3"/>${glyph}</svg>`;
}
