/// <reference types="google.maps" />
let loading: Promise<typeof google.maps> | undefined;

export function loadGoogleMaps() {
  if (window.google?.maps?.Map) return Promise.resolve(window.google.maps);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const key = import.meta.env['VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY'];
    const channel = import.meta.env['VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID'];
    if (!key) { reject(new Error('Conecte o Google Maps para visualizar o mapa.')); return; }
    window.initPataAmigaMap = () => { resolve(window.google.maps); delete window.initPataAmigaMap; };
    const script = document.createElement('script');
    script.id = 'pata-amiga-google-maps';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&loading=async&callback=initPataAmigaMap&channel=${encodeURIComponent(channel ?? '')}&language=pt-BR&region=BR`;
    script.async = true;
    script.onerror = () => { reject(new Error('Não foi possível carregar o Google Maps. Confira sua conexão.')); script.remove(); loading = undefined; };
    document.head.appendChild(script);
  });
  return loading;
}

declare global { interface Window { initPataAmigaMap?: () => void; } }
