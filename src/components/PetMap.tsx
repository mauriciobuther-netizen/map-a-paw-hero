import { useEffect, useRef, useState } from 'react';
import type { PetCase, Vet } from '@/types/pet';
import { TERESINA_CENTER } from '@/data/mockData';
import { loadGoogleMaps } from '@/lib/googleMaps';
import { animalPinColor, pinSvg } from '@/lib/mapIcons';
import { openRoute } from '@/lib/openRoute';

interface Props {
  pets: PetCase[];
  vets?: Vet[];
  selectedId?: string;
  onSelect?: (id: string) => void;
  showVets?: boolean;
  center?: { lat: number; lng: number };
  fitKey?: string;
  className?: string;
}
const EMPTY_VETS: Vet[] = [];
export function PetMap({ pets, vets = EMPTY_VETS, selectedId, onSelect, showVets = true, center, fitKey, className }: Props) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map>();
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    loadGoogleMaps().then(maps => {
      if (!active || !element.current) return;
      map.current = new maps.Map(element.current, {
        center: { lat: TERESINA_CENTER[0], lng: TERESINA_CENTER[1] }, zoom: 13,
        clickableIcons: false, disableDefaultUI: true, gestureHandling: 'greedy',
        styles: [
          { featureType: 'poi', stylers: [{ visibility: 'off' }] },
          { featureType: 'poi.park', elementType: 'geometry', stylers: [{ visibility: 'on' }, { color: '#cfe7c9' }] },
          { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#f4f5f3' }] },
          { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#abd4ec' }] },
          { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#ffffff' }] },
          { featureType: 'transit', stylers: [{ visibility: 'off' }] },
        ],
      });
      setReady(true);
    }).catch(e => active && setError(e.message));
    return () => { active = false; if (map.current) google.maps.event.clearInstanceListeners(map.current); map.current = undefined; };
  }, []);

  useEffect(() => {
    if (!ready || !map.current) return;
    const maps = google.maps;
    const markers: google.maps.Marker[] = [];
    const listeners: google.maps.MapsEventListener[] = [];
    const info = new maps.InfoWindow();
    const icon = (svg: string): google.maps.Icon => ({ url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`, scaledSize: new maps.Size(48, 58), anchor: new maps.Point(24, 55) });
    for (const pet of pets) {
      if (!Number.isFinite(pet.lat) || !Number.isFinite(pet.lng)) continue;
      const marker = new maps.Marker({ map: map.current, position: { lat: pet.lat, lng: pet.lng }, title: `${pet.species === 'dog' ? 'Cachorro' : 'Gato'}: ${pet.title}`, icon: icon(pinSvg(pet.species, animalPinColor(pet), selectedId === pet.id)), zIndex: selectedId === pet.id ? 100 : 20 });
      listeners.push(marker.addListener('click', () => { info.close(); onSelectRef.current?.(pet.id); }));
      markers.push(marker);
    }
    if (showVets) for (const vet of vets) {
      if (!Number.isFinite(vet.lat) || !Number.isFinite(vet.lng)) continue;
      const marker = new maps.Marker({ map: map.current, position: { lat: vet.lat, lng: vet.lng }, title: vet.name, icon: icon(pinSvg(vet.type, vet.type === 'hospital' ? '#4479B8' : '#328B83')), zIndex: 10 });
      listeners.push(marker.addListener('click', () => {
        const content = document.createElement('div');
        content.className = 'p-2 max-w-[240px] text-foreground';
        const heading = document.createElement('strong'); heading.textContent = vet.name;
        const category = document.createElement('p'); category.textContent = vet.type === 'hospital' ? 'Hospital veterinário' : vet.type === 'ngo' ? 'ONG / Zoonoses' : 'Clínica veterinária'; category.className = 'text-xs mt-1';
        const address = document.createElement('p'); address.textContent = vet.address; address.className = 'text-xs my-2';
        const route = document.createElement('button'); route.textContent = 'Ver rota'; route.className = 'rounded-full bg-primary text-primary-foreground px-3 py-2 text-xs font-semibold'; route.onclick = () => openRoute(vet.lat, vet.lng, vet.placeId);
        const source = document.createElement('p'); source.textContent = 'Dados: Google Maps'; source.className = 'text-[10px] mt-2';
        content.append(heading, category, address, route, source);
        info.setContent(content); info.open({ map: map.current, anchor: marker });
      }));
      markers.push(marker);
    }
    return () => { info.close(); listeners.forEach(l => l.remove()); markers.forEach(m => m.setMap(null)); };
  }, [ready, pets, vets, selectedId, showVets]);

  useEffect(() => {
    if (!ready || !map.current || !fitKey || fitKey === 'all') return;
    const points = pets.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng));
    if (points.length === 1) { map.current.panTo({ lat: points[0].lat, lng: points[0].lng }); map.current.setZoom(15); }
    else if (points.length > 1) {
      const bounds = new google.maps.LatLngBounds(); points.forEach(p => bounds.extend({ lat: p.lat, lng: p.lng }));
      map.current.fitBounds(bounds, { top: 200, bottom: 200, left: 48, right: 48 });
      google.maps.event.addListenerOnce(map.current, 'idle', () => { if ((map.current?.getZoom() ?? 0) > 15) map.current?.setZoom(15); });
    }
  }, [ready, fitKey, pets]);
  useEffect(() => {
    if (!ready || !center || !map.current) return;
    map.current.panTo(center); map.current.setZoom(15);
  }, [ready, center?.lat, center?.lng]);
  return <div className={`${className ?? ''} relative`}>
    <div ref={element} className="size-full" aria-label="Mapa de animais e atendimento veterinário" />
    {!ready && <div className="absolute inset-0 grid place-items-center bg-secondary/80 px-6 text-center pointer-events-none"><p role="status" className="text-sm text-foreground">{error || 'Carregando Google Maps…'}</p></div>}
  </div>;
}
