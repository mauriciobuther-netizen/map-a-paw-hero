import { afterEach, describe, expect, it, vi } from 'vitest';
import { openRoute, routeUrl } from './openRoute';
afterEach(() => vi.restoreAllMocks());
describe('rotas para o Google Maps', () => {
  it('inclui o destino e o identificador exato do local', () => {
    const url = new URL(routeUrl(-5.047205, -42.783944, 'UFPI-place'));
    expect(url.pathname).toBe('/maps/dir/');
    expect(url.searchParams.get('destination')).toBe('-5.047205,-42.783944');
    expect(url.searchParams.get('destination_place_id')).toBe('UFPI-place');
  });
  it('usa origem quando o GPS está disponível', () => {
    const url = new URL(routeUrl(-5, -42, undefined, { lat: -5.1, lng: -42.1 }));
    expect(url.searchParams.get('origin')).toBe('-5.1,-42.1');
  });
  it('abre a aba no clique e usa destino quando o GPS é negado', () => {
    const tab = { opener: {}, closed: false, location: { href: '' } };
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: vi.fn((_success, failure) => { expect(open).toHaveBeenCalledOnce(); failure(); }) } });
    openRoute(-5, -42);
    expect(tab.opener).toBeNull();
    const url = new URL(tab.location.href);
    expect(url.searchParams.get('destination')).toBe('-5,-42');
    expect(url.searchParams.has('origin')).toBe(false);
  });
});
