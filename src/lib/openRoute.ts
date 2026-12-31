export function routeUrl(lat: number, lng: number, placeId?: string, origin?: { lat: number; lng: number }) {
  const query = new URLSearchParams({ api: '1', destination: `${lat},${lng}`, travelmode: 'driving' });
  if (placeId) query.set('destination_place_id', placeId);
  if (origin) query.set('origin', `${origin.lat},${origin.lng}`);
  return `https://www.google.com/maps/dir/?${query}`;
}

export function openRoute(lat: number, lng: number, placeId?: string) {
  // Open during the user's gesture; delayed window.open is blocked on mobile browsers.
  const tab = window.open('about:blank', '_blank');
  if (tab) tab.opener = null;
  const go = (origin?: { lat: number; lng: number }) => {
    const url = routeUrl(lat, lng, placeId, origin);
    if (tab && !tab.closed) tab.location.href = url;
    else window.location.assign(url);
  };
  if (!navigator.geolocation) { go(); return; }
  navigator.geolocation.getCurrentPosition(
    pos => go({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
    () => go(),
    { timeout: 8000, maximumAge: 60000, enableHighAccuracy: false },
  );
}
