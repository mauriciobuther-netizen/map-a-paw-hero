import { useQuery } from '@tanstack/react-query';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { Vet } from '@/types/pet';

export function useVeterinaryPlaces() {
  const { user } = useAuth();
  return useQuery<Vet[]>({
    queryKey: ['veterinary-places', 'Teresina', user?.id],
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('veterinary-places', { body: { city: 'Teresina' } });
      if (error) {
        let message = error.message;
        if (error instanceof FunctionsHttpError) {
          const text = await error.context.text();
          try { message = JSON.parse(text).error ?? text; } catch { message = text; }
        }
        throw new Error(message);
      }
      return data.vets;
    },
  });
}
