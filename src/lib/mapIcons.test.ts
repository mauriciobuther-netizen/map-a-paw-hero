import { expect, it } from 'vitest';
import { animalPinColor } from './mapIcons';
import type { PetCase } from '@/types/pet';
it('mantém cachorros vermelhos e gatos laranja', () => {
  expect(animalPinColor({ species: 'dog', status: 'needs_help' } as PetCase)).toBe('#E53D3D');
  expect(animalPinColor({ species: 'cat', status: 'needs_help' } as PetCase)).toBe('#F4933B');
});
it('preserva as cores dos animais comunitários e estrelas', () => {
  expect(animalPinColor({ species: 'dog', communityStatus: 'community' } as PetCase)).toBe('#377FE5');
  expect(animalPinColor({ species: 'cat', communityStatus: 'neighborhood_star' } as PetCase)).toBe('#D8A315');
});
