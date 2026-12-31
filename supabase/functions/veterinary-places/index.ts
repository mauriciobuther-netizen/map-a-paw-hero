import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';

const placeSchema = z.object({
  id: z.string(), displayName: z.object({ text: z.string() }),
  formattedAddress: z.string(), location: z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) }),
  googleMapsUri: z.string().url().optional(),
});
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
// Deduplicates concurrent calls in this worker, without persistent storage of place names/addresses.
let inFlight: Promise<Response> | undefined;
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  const auth = req.headers.get('Authorization');
  if (!auth?.startsWith('Bearer ')) return reply({ error: 'Entre para consultar os locais.' }, 401);
  const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data: { user }, error } = await userClient.auth.getUser();
  if (error || !user) return reply({ error: 'Sessão inválida. Entre novamente.' }, 401);
  let input: unknown;
  try { input = await req.json(); } catch { return reply({ error: 'Solicitação inválida' }, 400); }
  const valid = z.object({ city: z.literal('Teresina') }).strict().safeParse(input);
  if (!valid.success) return reply({ error: 'Consulta disponível para Teresina.', details: valid.error.flatten() }, 400);
  if (inFlight) return (await inFlight).clone();
  inFlight = (async () => {
    const apiKey = Deno.env.get('GOOGLE_MAPS_API_KEY');
    const lovableKey = Deno.env.get('LOVABLE_API_KEY');
    if (!apiKey || !lovableKey) return reply({ error: 'A conexão com Google Maps não está configurada.' }, 503);
    const response = await fetch('https://connector-gateway.lovable.dev/google_maps/places/v1/places:searchText', {
      method: 'POST', headers: { Authorization: `Bearer ${lovableKey}`, 'X-Connection-Api-Key': apiKey, 'Content-Type': 'application/json', 'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.googleMapsUri' },
      body: JSON.stringify({ textQuery: 'clínicas e hospitais veterinários em Teresina PI', includedType: 'veterinary_care', strictTypeFiltering: true, pageSize: 20, languageCode: 'pt-BR' }),
    });
    if (!response.ok) {
      const details = await response.text();
      console.error(`Google Maps [${response.status}]: ${details}`);
      let message = 'Não foi possível consultar o Google Maps.';
      if (response.status === 403) {
        let reason: string | undefined;
        try { reason = JSON.parse(details).error?.details?.find((d: { reason?: string }) => d.reason)?.reason; } catch { /* retain provider details */ }
        message = reason === 'API_KEY_HTTP_REFERRER_BLOCKED' ? 'A chave de servidor do Google Maps está restrita a sites. Ajuste somente a chave de servidor para IPs ou sem restrição de aplicativo no Google Cloud Console.' : reason === 'API_KEY_SERVICE_BLOCKED' ? 'A chave de servidor precisa permitir Places API (New) no Google Cloud Console.' : 'O Google Maps negou a consulta. Confira as restrições da chave de servidor.';
      }
      return reply({ error: message, status: response.status, details }, response.status);
    }
    const parsed = z.object({ places: z.array(placeSchema).default([]) }).parse(await response.json());
    const places = [...new Map(parsed.places.filter(p => /Teresina/i.test(p.formattedAddress)).map(p => [p.id, p])).values()];
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: saved, error: readError } = await admin.from('veterinary_coordinates').select('*').in('place_id', places.map(p => p.id));
    if (readError) throw readError;
    const now = Date.now();
    const fresh = new Map((saved ?? []).filter(p => now - Date.parse(p.verified_at) < 29 * 86400000).map(p => [p.place_id, p]));
    const changes = places.filter(p => !fresh.has(p.id)).map(p => ({ place_id: p.id, latitude: p.location.latitude, longitude: p.location.longitude, verified_at: new Date(now).toISOString() }));
    if (changes.length) { const { error: saveError } = await admin.from('veterinary_coordinates').upsert(changes); if (saveError) throw saveError; }
    const { error: deleteError } = await admin.from('veterinary_coordinates').delete().lt('verified_at', new Date(now - 30 * 86400000).toISOString());
    if (deleteError) throw deleteError;
    return reply({ vets: places.map(p => {
      const coordinates = fresh.get(p.id) ?? changes.find(c => c.place_id === p.id)!;
      return { id: p.id, placeId: p.id, name: p.displayName.text, type: /hospital/i.test(p.displayName.text) ? 'hospital' : 'clinic', lat: coordinates.latitude, lng: coordinates.longitude, address: p.formattedAddress, googleMapsUri: p.googleMapsUri };
    }), source: 'Google Maps' });
  })().catch(e => { console.error('veterinary-places:', e.message); return reply({ error: 'Falha ao consultar os locais veterinários.', details: e.message }, 500); });
  try { return (await inFlight).clone(); } finally { inFlight = undefined; }
});
