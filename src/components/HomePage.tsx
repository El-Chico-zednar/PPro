import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { supabase } from '../supabase/client';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from './ui/alert-dialog';
import { SavedStrategy } from '../types/strategy';
import { PopularRace, isInCanaries, isInRaceWindow, isPastRace, shortDistance, shortLocation } from '../types/race';
import { useViewport } from '../hooks/useViewport';
import { useRaceLocations } from '../hooks/useRaceLocations';
import { Logo } from './Logo';
import { LocatedRace, RaceMap, RaceSelection } from './RaceMap';
import './home.css';

export type { PopularRace };

interface HomePageProps {
  onCreateNew: () => void;
  onLoadStrategy?: (strategy: SavedStrategy) => void;
  savedStrategies: SavedStrategy[];
  onDeleteStrategy: (id: number) => void;
  onSelectRace?: (race: PopularRace) => void;
  loadingRaceId?: string | number | null;
}

export function HomePage({ onCreateNew, onLoadStrategy, savedStrategies, onDeleteStrategy, onSelectRace, loadingRaceId }: HomePageProps) {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    return date.toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  const [popularRaces, setPopularRaces] = useState<PopularRace[]>([]);
  const [racesError, setRacesError] = useState<string | null>(null);
  const [isLoadingRaces, setIsLoadingRaces] = useState(false);
  const [sortBy, setSortBy] = useState<'date' | 'elevation'>('date');
  const [filterDistance, setFilterDistance] = useState<string>('all');
  const [filterSurface, setFilterSurface] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selection, setSelection] = useState<RaceSelection | null>(null);
  const [hoveredId, setHoveredId] = useState<PopularRace['id'] | null>(null);
  const [mobileTab, setMobileTab] = useState<'races' | 'strategies'>('races');
  const { width, isMobile } = useViewport();
  const raceListRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const loadRaces = async () => {
      if (!supabase) {
        setRacesError('Configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY para cargar las carreras desde Supabase.');
        return;
      }

      setIsLoadingRaces(true);
      const { data, error } = await supabase
        .from('race_tracks_duplicate')
        .select('id, name, distance_km, elevation_gain, location, event_date, gpx_storage_path, surface')
        .order('event_date', { ascending: true });

      if (error) {
        console.error('Error cargando carreras populares:', error);
        setRacesError('No se pudieron cargar las carreras populares.');
        setIsLoadingRaces(false);
        return;
      }

      if (data && data.length > 0) {
        setPopularRaces(
          data.filter((race) => isInRaceWindow(race.event_date)).map((race) => ({
            ...race,
            name: race.name || 'Sin nombre',
            distance: race.distance_km || 'Sin distancia',
            elevation: race.elevation_gain !== null && race.elevation_gain !== undefined ? `+${race.elevation_gain}m` : null,
            surface: race.surface || null,
            location: race.location || 'Sin ubicación',
            date: race.event_date ? formatDate(race.event_date) : 'Sin fecha',
            event_date: race.event_date, // Mantener fecha original para ordenamiento
          }))
        );
      }
      setIsLoadingRaces(false);
    };

    loadRaces();
  }, []);

  // Filtrar y ordenar carreras
  const filteredAndSortedRaces = useMemo(() => popularRaces
    .filter(race => {
      // Filtro por búsqueda de texto
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = race.name.toLowerCase().includes(query);
        const matchesLocation = race.location.toLowerCase().includes(query);
        if (!matchesName && !matchesLocation) {
          return false;
        }
      }
      // Filtro por distancia
      if (filterDistance !== 'all' && race.distance !== filterDistance) {
        return false;
      }
      // Filtro por superficie
      if (filterSurface !== 'all' && race.surface !== filterSurface) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'date') {
        // Próximas primero (la más cercana arriba), luego sin fecha y al final las
        // celebradas, de la más reciente a la más antigua
        const group = (race: PopularRace) => (!race.event_date ? 1 : isPastRace(race) ? 2 : 0);
        const byGroup = group(a) - group(b);
        if (byGroup !== 0 || !a.event_date || !b.event_date) return byGroup;
        const byDate = a.event_date.localeCompare(b.event_date);
        return group(a) === 2 ? -byDate : byDate;
      } else {
        // Ordenar por menor desnivel
        // Las que no tienen el desnivel publicado van al final
        const elevationOf = (race: PopularRace) =>
          race.elevation ? parseInt(String(race.elevation).replace(/\D/g, ''), 10) : Infinity;
        const elevA = elevationOf(a);
        const elevB = elevationOf(b);
        return elevA === elevB ? 0 : elevA - elevB;
      }
    }), [popularRaces, searchQuery, filterDistance, filterSurface, sortBy]);

  const locations = useRaceLocations(popularRaces);
  const locatedRaces = useMemo(
    () => filteredAndSortedRaces.flatMap<LocatedRace>((race) => {
      const point = race.gpx_storage_path ? locations[race.gpx_storage_path] : undefined;
      return point ? [{ ...race, point }] : [];
    }),
    [filteredAndSortedRaces, locations]
  );
  const hasCanaryRaces = locatedRaces.some((race) => isInCanaries(race.point));

  const hasFilters = searchQuery.trim() !== '' || filterDistance !== 'all' || filterSurface !== 'all';
  const clearFilters = () => {
    setSearchQuery('');
    setFilterDistance('all');
    setFilterSurface('all');
  };

  // Al elegir un pin, su fila se coloca a la vista
  useEffect(() => {
    if (!selection?.fromMap) return;
    raceListRef.current
      ?.querySelector(`[data-race-id="${CSS.escape(String(selection.ids[0]))}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [selection, mobileTab]);

  // En pantallas justas los paneles se estrechan para dejar sitio al mapa
  const isTight = width < 1280;
  const leftPanelWidth = isTight ? 264 : 304;
  const rightPanelWidth = isTight ? 336 : 384;
  const margin = 24;

  const strategiesForList = useMemo(() => [...savedStrategies].reverse(), [savedStrategies]);

  const strategyTitle = (strategy: SavedStrategy) => strategy.name || strategy.route || 'Sin nombre';

  const strategiesPanel = (
    <section className={`home-panel home-panel--strategies${isMobile ? '' : ' bg-white/50 backdrop-blur-sm'}`} style={isMobile ? undefined : { width: leftPanelWidth }} aria-label="Mis estrategias">
      <div className="home-panel__head">
        {!isMobile && <h2>Mis estrategias</h2>}
        <Button onClick={onCreateNew} className="w-full">
          <Plus className="mr-2 h-4 w-4" />
          Crear estrategia
        </Button>
        {savedStrategies.length === 0 && (
          <p className="home-note">Aquí aparecerán las que guardes. Empieza con tu GPX o elige una carrera del mapa.</p>
        )}
      </div>
      {savedStrategies.length > 0 && (
        <ul className="home-list custom-scrollbar">
          {strategiesForList.map((strategy) => (
            <li key={strategy.id} className="home-row home-row--strategy">
              <button type="button" className="home-row__main" disabled={!onLoadStrategy} onClick={() => onLoadStrategy?.(strategy)}>
                <span className="home-row__text">
                  <strong>{strategyTitle(strategy)}</strong>
                  <span>Objetivo {strategy.targetTime}</span>
                  <span>Guardada el {formatDate(strategy.date)}</span>
                </span>
              </button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button type="button" className="home-icon-button" aria-label={`Eliminar ${strategyTitle(strategy)}`}>
                  <Trash2 size={16} />
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Eliminar Estrategia</AlertDialogTitle>
                  <AlertDialogDescription>
                    ¿Estás seguro de que quieres eliminar "{strategy.name || strategy.route || 'esta estrategia'}"? Esta acción no se puede deshacer.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => onDeleteStrategy(strategy.id)}
                  >
                    Eliminar
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  const racesPanel = (
    <section className={`home-panel home-panel--races${isMobile ? '' : ' bg-white/50 backdrop-blur-sm'}`} style={isMobile ? undefined : { width: rightPanelWidth }} aria-label="Carreras">
      <div className="home-panel__head">
        {!isMobile && (
          <h2>
            Carreras <span className="home-count">{filteredAndSortedRaces.length}</span>
          </h2>
        )}
        <Input
          type="search"
          placeholder="Buscar por nombre o provincia"
          aria-label="Buscar carreras"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="border border-border"
        />
        <div className="home-filters">
          <Select value={filterDistance} onValueChange={setFilterDistance}>
            <SelectTrigger size="sm" aria-label="Distancia">
              <SelectValue>{filterDistance === 'all' ? 'Distancia' : shortDistance(filterDistance)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las distancias</SelectItem>
              <SelectItem value="5K">5K</SelectItem>
              <SelectItem value="10K">10K</SelectItem>
              <SelectItem value="Media Maratón">Media Maratón</SelectItem>
              <SelectItem value="Maratón">Maratón</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterSurface} onValueChange={setFilterSurface}>
            <SelectTrigger size="sm" aria-label="Superficie">
              <SelectValue>{filterSurface === 'all' ? 'Superficie' : filterSurface}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las superficies</SelectItem>
              <SelectItem value="Asfalto">Asfalto</SelectItem>
              <SelectItem value="Trail">Trail</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={(value: 'date' | 'elevation') => setSortBy(value)}>
            <SelectTrigger size="sm" aria-label="Ordenar por">
              <SelectValue>{sortBy === 'date' ? 'Por fecha' : 'Por desnivel'}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="date">Fecha próxima</SelectItem>
              <SelectItem value="elevation">Menor desnivel</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {racesError && <p className="home-note home-note--padded">{racesError}</p>}
      {isLoadingRaces && <p className="home-note home-note--padded">Cargando carreras…</p>}
      {!racesError && !isLoadingRaces && filteredAndSortedRaces.length === 0 && (
        <div className="home-note home-note--padded">
          <p>{hasFilters ? 'Ninguna carrera coincide con la búsqueda.' : 'Todavía no hay carreras publicadas.'}</p>
          {hasFilters && (
            <Button size="sm" variant="outline" className="mt-2" onClick={clearFilters}>Quitar filtros</Button>
          )}
        </div>
      )}

      <ul ref={raceListRef} className="home-list custom-scrollbar">
        {filteredAndSortedRaces.map((race) => {
          const isSelected = !!selection?.ids.includes(race.id);
          const isPast = isPastRace(race);
          return (
            <li
              key={race.id}
              data-race-id={race.id}
              className={`home-row${isSelected ? ' home-row--selected' : ''}`}
              onMouseEnter={() => setHoveredId(race.id)}
              onMouseLeave={() => setHoveredId(null)}
            >
              <button
                type="button"
                className="home-row__main"
                aria-expanded={isSelected}
                onFocus={() => setHoveredId(race.id)}
                onBlur={() => setHoveredId(null)}
                onClick={() => setSelection(isSelected ? null : { ids: [race.id], fromMap: false })}
              >
                <span className="race-slab"><b>{shortDistance(race.distance)}</b></span>
                <span className="home-row__text">
                  <strong>{race.name}</strong>
                  <span>{shortLocation(race.location)}</span>
                  <span>{[isPast ? `Celebrada el ${race.date}` : race.date, race.elevation].filter(Boolean).join(', ')}</span>
                </span>
              </button>
              {isSelected && (
                <Button
                  size="sm"
                  className="home-row__action"
                  disabled={!onSelectRace || loadingRaceId != null}
                  onClick={() => onSelectRace?.(race)}
                >
                  {loadingRaceId === race.id ? 'Cargando recorrido…' : 'Cargar en el planificador'}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );

  return (
    <main className={`home${isMobile ? ' home--mobile' : ''}`}>
      <h1 className="home-title">RaceStrat: carreras y estrategias de ritmo</h1>
      <RaceMap
        races={locatedRaces}
        hasCanaryRaces={hasCanaryRaces}
        selection={selection}
        hoveredId={hoveredId}
        onSelect={(next) => {
          setSelection(next);
          if (next) setMobileTab('races');
        }}
        onLoadRace={onSelectRace}
        loadingRaceId={loadingRaceId}
        showCard={!isMobile}
        insetLeft={isMobile ? 0 : leftPanelWidth + margin}
        insetRight={isMobile ? 0 : rightPanelWidth + margin}
      />

      {isMobile ? (
        <>
          <div className="home-logo"><Logo width={130} background="#ffffff" /></div>
          <div className="home-sheet">
            <div className="home-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={mobileTab === 'races'} onClick={() => setMobileTab('races')}>
                Carreras <span className="home-count">{filteredAndSortedRaces.length}</span>
              </button>
              <button type="button" role="tab" aria-selected={mobileTab === 'strategies'} onClick={() => setMobileTab('strategies')}>
                Mis estrategias <span className="home-count">{savedStrategies.length}</span>
              </button>
            </div>
            {mobileTab === 'races' ? racesPanel : strategiesPanel}
          </div>
        </>
      ) : (
        <>
          <div className="home-left">
            <Logo width={leftPanelWidth - 40} background="#ffffff" />
            {strategiesPanel}
          </div>
          {racesPanel}
        </>
      )}
    </main>
  );
}
