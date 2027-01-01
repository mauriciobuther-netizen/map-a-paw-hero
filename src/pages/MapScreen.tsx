import { useEffect, useMemo, useRef, useState } from "react";
import { BottomNavigation } from "@/components/BottomNavigation";
import { useVeterinaryPlaces } from "@/hooks/useVeterinaryPlaces";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { PetMap } from "@/components/PetMap";
import { FilterChips } from "@/components/FilterChips";

import { PetCard } from "@/components/PetCard";
import { Search, LocateFixed, Layers, Dog, Cat, X, MapPin, Stethoscope, Hospital } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { fetchMapReports, rowToPetCase, getCurrentPosition, type ReportRow } from "@/lib/reports";
import { toast } from "sonner";
import type { PetCase } from "@/types/pet";
import { Hint } from "@/components/Hint";

const filters = [
  { id: "all", label: "Todos" },
  { id: "urgent", label: "Urgente", icon: "🚨" },
  { id: "dog", label: "Cachorros", Icon: Dog },
  { id: "cat", label: "Gatos", Icon: Cat },
  { id: "injured", label: "Feridos" },
  { id: "recent", label: "Recentes" },
  { id: "resolved", label: "Resolvidos" },
];

export default function MapScreen() {
  const { user } = useAuth();
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<string | undefined>();
  const { data: rows = [], isLoading: loading, error: reportsError, refetch } = useQuery({ queryKey: ["map-reports", user?.id], queryFn: fetchMapReports });
  const { data: vets = [], isLoading: vetsLoading, error: vetsError } = useVeterinaryPlaces();
  const [vetsOpen, setVetsOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const navigate = useNavigate();
  const searchRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const allPets: PetCase[] = useMemo(() => rows.map(rowToPetCase), [rows]);

  const pets = useMemo(() => {
    switch (filter) {
      case "urgent":
        return allPets.filter((p) => p.status === "urgent" || p.status === "injured");
      case "dog":
        return allPets.filter((p) => p.species === "dog");
      case "cat":
        return allPets.filter((p) => p.species === "cat");
      case "injured":
        return allPets.filter((p) => p.status === "injured");
      case "recent": {
        const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
        return allPets
          .filter((p) => +new Date(p.reportedAt) >= cutoff)
          .sort((a, b) => +new Date(b.reportedAt) - +new Date(a.reportedAt));
      }
      case "resolved":
        return allPets.filter(
          (p) => p.status === "rescued" || p.status === "adopted" || p.status === "closed",
        );
      default:
        return allPets;
    }
  }, [filter, allPets]);

  const selectedPet = pets.find((p) => p.id === selected);

  // Dica do filtro ativo: orienta o usuário a procurar os pins da espécie no mapa
  const speciesHint =
    filter === "dog" || filter === "cat"
      ? {
          isDog: filter === "dog",
          count: pets.length,
          label: filter === "dog" ? "cachorros" : "gatos",
          singular: filter === "dog" ? "cachorro" : "gato",
        }
      : null;

  const normalize = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const searchResults = useMemo(() => {
    const q = normalize(query);
    if (!q) return [] as PetCase[];
    const terms = q.split(" ").filter(Boolean);
    return allPets
      .filter((p) => {
        const haystack = normalize(
          [p.title, p.description, p.neighborhood, p.address, p.color].join(" "),
        );
        return terms.every((t) => haystack.includes(t));
      })
      .slice(0, 8);
  }, [query, allPets]);

  async function centerOnMe() {
    setLocating(true);
    try {
      const pos = await getCurrentPosition();
      setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      toast.success("Localização atualizada", {
        description: "Centramos o mapa na sua posição.",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível obter a localização.";
      toast.error("Localização indisponível", { description: msg });
    } finally {
      setLocating(false);
    }
  }

  return (
    <div className="min-h-screen bg-secondary/40">
      <div className="mobile-shell relative overflow-hidden isolate h-[100dvh] min-h-0">
        {/* Mapa em fullscreen */}
        <div className="absolute inset-x-0 top-0 bottom-24 z-0">
          <PetMap
            pets={pets}
            vets={vets}
            selectedId={selected}
            onSelect={setSelected}
            center={userPos ?? undefined}
            fitKey={filter}
            className="size-full"
          />
        </div>

        {/* Header flutuante */}
        <div className="absolute inset-x-0 top-0 z-[1000] px-5 pt-5 pointer-events-none">
          <div ref={searchRef} className="pointer-events-auto">
            <div className="flex items-center gap-3 rounded-full bg-card/95 backdrop-blur-xl pl-5 pr-2 py-2 shadow-elegant border border-border/60">
              <Search className="size-4 text-muted-foreground shrink-0" />
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                placeholder={
                  loading
                    ? "Carregando casos..."
                    : `Buscar endereço ou nome — ${pets.length} casos`
                }
                className="min-w-0 flex-1 bg-transparent text-sm font-medium outline-none placeholder:text-muted-foreground placeholder:font-normal"
                aria-label="Buscar endereço ou nome do animal"
              />
              {query ? (
                <button
                  onClick={() => {
                    setQuery("");
                    setSearchOpen(false);
                  }}
                  aria-label="Limpar busca"
                  className="size-9 rounded-full bg-muted grid place-items-center text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              ) : (
                <Link
                  to="/app/explore"
                  aria-label="Abrir lista de casos"
                  className="size-9 rounded-full gradient-primary grid place-items-center text-primary-foreground"
                >
                  <Layers className="size-4" />
                </Link>
              )}
            </div>

            {searchOpen && query && (
              <div className="mt-2 rounded-2xl bg-card/95 backdrop-blur-xl border border-border/60 shadow-elegant overflow-hidden max-h-[60vh] overflow-y-auto">
                {searchResults.length === 0 ? (
                  <div className="p-4 text-sm text-muted-foreground text-center">
                    Nenhum caso encontrado para "{query}"
                  </div>
                ) : (
                  <ul className="divide-y divide-border">
                    {searchResults.map((p) => (
                      <li key={p.id}>
                        <button
                          onClick={() => {
                            setFilter("all");
                            setSelected(p.id);
                            setSearchOpen(false);
                            setQuery("");
                            if (Number.isFinite(p.lat) && Number.isFinite(p.lng)) {
                              setUserPos({ lat: p.lat, lng: p.lng });
                            }
                          }}
                          onDoubleClick={() => navigate(`/pet/${p.id}`)}
                          className="w-full flex items-start gap-3 p-3 text-left hover:bg-muted/40 active:bg-muted transition"
                        >
                          {p.photos?.[0] ? (
                            <img
                              src={p.photos[0]}
                              alt=""
                              className="size-10 rounded-lg object-cover shrink-0"
                            />
                          ) : (
                            <div className="size-10 rounded-lg bg-primary-soft grid place-items-center shrink-0">
                              {p.species === "cat" ? "🐱" : "🐶"}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-semibold leading-tight truncate">
                              {p.title}
                            </div>
                            <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5 truncate">
                              <MapPin className="size-3 shrink-0" />
                              {p.neighborhood || p.address || "Sem endereço"}
                            </div>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="mt-4 pointer-events-auto">
            <FilterChips chips={filters} active={filter} onChange={setFilter} />
          </div>

          {filter === "recent" && !loading && (
            <div className="mt-2 pointer-events-auto animate-float-up">
              <div className="rounded-2xl bg-card/95 backdrop-blur-xl border border-border/60 shadow-elegant px-4 py-3">
                <p className="text-xs leading-snug text-foreground">
                  {pets.length > 0 ? (
                    <>
                      <strong>{pets.length}</strong>{" "}
                      {pets.length === 1 ? "caso publicado" : "casos publicados"} nos últimos 7 dias
                      — toque em um pin para ver.
                    </>
                  ) : (
                    <>Nenhum caso publicado nos últimos 7 dias.</>
                  )}
                </p>
              </div>
            </div>
          )}

          {speciesHint && !loading && (
            <div className="mt-2 pointer-events-auto animate-float-up">
              <div className="rounded-2xl bg-card/95 backdrop-blur-xl border border-border/60 shadow-elegant px-4 py-3 flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="size-3 rounded-full shrink-0 ring-2 ring-white shadow-soft"
                  style={{
                    background: speciesHint.isDog
                      ? "hsl(0 78% 56%)"
                      : "hsl(28 91% 54%)",
                  }}
                />
                {speciesHint.count > 0 ? (
                  <p className="text-xs leading-snug text-foreground">
                    <span className="font-semibold">
                      {speciesHint.count}{" "}
                      {speciesHint.count === 1 ? speciesHint.singular : speciesHint.label}{" "}
                      no mapa
                    </span>{" "}
                    — procure os pins {speciesHint.isDog ? "vermelhos" : "laranja"} e toque
                    em um para ver os detalhes.
                  </p>
                ) : (
                  <>
                    <p className="text-xs leading-snug text-muted-foreground flex-1">
                      Nenhum {speciesHint.singular} no mapa ainda. Conhece um que precise
                      de ajuda?
                    </p>
                    <Link
                      to="/app/report"
                      className="shrink-0 rounded-full gradient-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground active:scale-95 transition"
                    >
                      Publicar caso
                    </Link>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Botão localizar */}
        <Hint
          label="Centralizar no meu local"
          description="Usa o GPS para mover o mapa para sua posição"
          side="left"
        >
          <button
            onClick={centerOnMe}
            disabled={locating}
            aria-label="Centralizar"
            className="absolute right-5 top-1/2 z-[1000] size-12 rounded-full bg-card shadow-elegant grid place-items-center border border-border/60 active:scale-95 transition disabled:opacity-60"
          >
            <LocateFixed className={`size-5 text-foreground ${locating ? "animate-pulse" : ""}`} />
          </button>
        </Hint>

        {/* Card flutuante do pin selecionado */}
        {selectedPet && (
          <div className="absolute bottom-28 left-4 right-4 z-[1000] animate-float-up">
            <button aria-label="Fechar caso selecionado" onClick={() => setSelected(undefined)} className="absolute right-0 -top-11 size-10 rounded-full bg-card grid place-items-center shadow-soft"><X className="size-4" /></button>
            <PetCard pet={selectedPet} variant="compact" />
          </div>
        )}

        {!selectedPet && <button onClick={() => setVetsOpen(!vetsOpen)} aria-label="Mostrar veterinários" aria-expanded={vetsOpen} className="absolute left-5 bottom-28 z-[1000] rounded-full bg-card px-4 py-3 shadow-elegant border border-border/60 flex items-center gap-2 text-xs font-semibold">
          <Stethoscope className="size-4 text-primary" /> Veterinários {vetsLoading ? "…" : `(${vets.length})`}
        </button>}
        {reportsError && <div role="alert" className="absolute inset-x-5 top-40 z-[1001] rounded-2xl bg-card p-4 text-sm">Não foi possível carregar os casos. <button onClick={() => refetch()} className="text-primary font-semibold">Tentar novamente</button></div>}
        {vetsOpen && <section aria-label="Locais veterinários" className="absolute inset-x-4 bottom-44 z-[1001] max-h-[45dvh] overflow-y-auto rounded-3xl bg-card p-4 shadow-elegant border border-border">
          <div className="flex items-center justify-between mb-2"><h2 className="font-semibold text-sm">Atendimento em Teresina</h2><button aria-label="Fechar veterinários" onClick={() => setVetsOpen(false)} className="size-10 grid place-items-center"><X className="size-4" /></button></div>
          <p className="text-xs text-muted-foreground mb-3">Locais fornecidos pelo Google Maps. Confirme o atendimento antes de ir.</p>
          {vetsError ? <p role="alert" className="text-sm">{vetsError.message}</p> : vetsLoading ? <p role="status">Consultando locais…</p> : vets.length === 0 ? <p>Nenhum local encontrado.</p> : vets.map(v => <button key={v.id} onClick={() => { setUserPos({ lat: v.lat, lng: v.lng }); setVetsOpen(false); setSelected(undefined); }} className="w-full flex items-start gap-3 py-3 text-left border-t border-border">
            {v.type === "hospital" ? <Hospital className="size-5 text-primary shrink-0 mt-1" /> : <Stethoscope className="size-5 text-primary shrink-0 mt-1" />}<span><strong className="block text-sm">{v.name}</strong><span className="block text-xs text-muted-foreground mt-1">{v.address}</span></span>
          </button>)}
        </section>}
      </div>
      <BottomNavigation />
    </div>
  );
}