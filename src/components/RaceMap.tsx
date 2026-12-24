import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type * as Leaflet from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { X } from 'lucide-react';
import { LatLng, PopularRace, isPastRace, shortDistance, shortLocation } from '../types/race';
import { CARTO_KEY_QUERY } from '../utils/basemap';
import { loadRaceRoute } from '../utils/raceRoute';
import { enableWheelZoom } from '../utils/wheelZoom';
import { Button } from './ui/button';
import { BRAND, INK } from '../utils/brand';

export interface LocatedRace extends PopularRace {
  point: LatLng;
}

export interface RaceSelection {
  ids: PopularRace['id'][];
  /** true si se eligió en el mapa: la lista debe traer su fila a la vista */
  fromMap: boolean;
}

interface RaceMapProps {
  races: LocatedRace[];
  selection: RaceSelection | null;
  hoveredId: PopularRace['id'] | null;
  onSelect: (selection: RaceSelection | null) => void;
  onLoadRace?: (race: PopularRace) => void;
  loadingRaceId?: PopularRace['id'] | null;
  /** Ancho en px que tapan los paneles flotantes a cada lado */
  insetLeft: number;
  insetRight: number;
  /** En móvil la ficha taparía el recorrido: los datos ya están en la lista */
  showCard: boolean;
}

type Bounds = [[number, number], [number, number]];
const PENINSULA_BOUNDS: Bounds = [[36.0, -9.4], [43.8, 4.35]];
const SPAIN_BOUNDS: Bounds = [[27.6, -18.2], [43.8, 4.35]]; // con Canarias

const CLUSTER_RADIUS_PX = 36;
// Media ficha (248px) más un respiro
const CARD_CLEARANCE_PX = 140;
// Salidas más juntas que esto no se separan haciendo zoom: se listan en la misma ficha
const SAME_PLACE_METERS = 3000;

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export function RaceMap({
  races,
  selection,
  hoveredId,
  onSelect,
  onLoadRace,
  loadingRaceId,
  insetLeft,
  insetRight,
  showCard,
}: RaceMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<typeof Leaflet | null>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const markersRef = useRef<{ marker: Leaflet.Marker; ids: PopularRace['id'][] }[]>([]);
  // Vista general que se mantiene al cambiar de tamaño; null si el usuario ha movido
  // el mapa o elegido una carrera
  const overviewRef = useRef<Bounds | null>(PENINSULA_BOUNDS);
  const [showOverviewButton, setShowOverviewButton] = useState(false);
  const [popupNode] = useState(() => document.createElement('div'));
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(0);

  // Los manejadores de Leaflet se registran una vez: leen siempre lo último de aquí
  const latest = useRef({ onSelect, insetLeft, insetRight });
  latest.current = { onSelect, insetLeft, insetRight };

  const leaveOverview = () => {
    overviewRef.current = null;
    setShowOverviewButton(true);
  };

  const fitOverview = (animate: boolean) => {
    const map = mapRef.current;
    const bounds = overviewRef.current;
    if (!map || !bounds || map.getSize().x === 0) return;
    const options = {
      paddingTopLeft: [latest.current.insetLeft + 16, 56] as [number, number],
      paddingBottomRight: [latest.current.insetRight + 16, 24] as [number, number],
    };
    if (animate && !prefersReducedMotion()) map.flyToBounds(bounds, { ...options, duration: 0.9 });
    else map.fitBounds(bounds, { ...options, animate: false });
  };

  const showSpain = () => {
    onSelect(null);
    overviewRef.current = SPAIN_BOUNDS;
    setShowOverviewButton(false);
    fitOverview(true);
  };

  useEffect(() => {
    let mounted = true;
    let observer: ResizeObserver | undefined;

    import('leaflet')
      .then((module) => {
        const container = containerRef.current;
        if (!mounted || !container) return;
        const L = (module as { default?: typeof Leaflet }).default ?? module;
        leafletRef.current = L;

        const map = L.map(container, { zoomControl: false, zoomSnap: 0.25, minZoom: 4, maxZoom: 17 });
        mapRef.current = map;
        enableWheelZoom(map);
        map.setView([40.2, -3.7], 5);
        map.attributionControl.setPosition('bottomleft').setPrefix(false);
        L.tileLayer(`https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png${CARTO_KEY_QUERY}`, {
          attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
          subdomains: 'abcd',
          maxZoom: 19,
        }).addTo(map);

        // Si el usuario ha movido el mapa, no se lo reencuadramos al cambiar de tamaño
        map.on('dragstart', leaveOverview);
        ['wheel', 'dblclick'].forEach((type) => container.addEventListener(type, leaveOverview, { passive: true }));
        map.on('click', () => latest.current.onSelect(null));
        map.on('zoomend', () => setZoom(map.getZoom()));

        observer = new ResizeObserver(() => {
          map.invalidateSize({ animate: false });
          fitOverview(false);
        });
        observer.observe(container);
        setZoom(map.getZoom());
        setReady(true);
      })
      .catch((error) => {
        console.error('Error cargando el mapa:', error);
        if (mounted) setFailed(true);
      });

    return () => {
      mounted = false;
      observer?.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (ready) fitOverview(false);
  }, [ready, insetLeft, insetRight]);

  // Pines, agrupando los que se pisarían al zoom actual
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;

    const clusters: { x: number; y: number; races: LocatedRace[] }[] = [];
    races.forEach((race) => {
      const { x, y } = map.project(race.point, zoom);
      const near = clusters.find((c) => Math.hypot(c.x - x, c.y - y) < CLUSTER_RADIUS_PX);
      if (near) near.races.push(race);
      else clusters.push({ x, y, races: [race] });
    });

    const markers = clusters.map(({ races: group }) => {
      const isGroup = group.length > 1;
      const bounds = L.latLngBounds(group.map((race) => [race.point.lat, race.point.lng]));
      const text = isGroup ? String(group.length) : shortDistance(group[0].distance);
      const label = isGroup
        ? `${group.length} carreras: ${group.map((race) => race.name).join(', ')}`
        : `${group[0].name}, ${group[0].distance}`;

      const marker = L.marker(isGroup ? bounds.getCenter() : group[0].point, {
        icon: L.divIcon({
          className: 'race-pin',
          iconSize: [52, 32],
          iconAnchor: [26, 16],
          html: `<span class="race-slab${isGroup ? ' race-slab--group' : ''}"><b>${escapeHtml(text)}</b></span>`,
        }),
        riseOnHover: true,
      }).addTo(map);

      const activate = () => {
        const spread = map.distance(bounds.getSouthWest(), bounds.getNorthEast());
        if (isGroup && spread > SAME_PLACE_METERS) {
          leaveOverview();
          latest.current.onSelect(null);
          map.flyToBounds(bounds, {
            paddingTopLeft: [latest.current.insetLeft + 60, 80],
            paddingBottomRight: [latest.current.insetRight + 60, 60],
            maxZoom: 12,
            animate: !prefersReducedMotion(),
            duration: 0.8,
          });
        } else {
          latest.current.onSelect({ ids: group.map((race) => race.id), fromMap: true });
        }
      };
      marker.on('click', activate);

      const element = marker.getElement();
      element?.setAttribute('aria-label', label);
      element?.setAttribute('title', label);
      element?.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          activate();
        }
      });

      return { marker, ids: group.map((race) => race.id) };
    });
    markersRef.current = markers;

    return () => markers.forEach(({ marker }) => marker.remove());
  }, [races, zoom, ready]);

  // Resaltado del pin de la fila señalada o elegida
  useEffect(() => {
    markersRef.current.forEach(({ marker, ids }) => {
      const active = ids.some((id) => id === hoveredId || selection?.ids.includes(id));
      marker.getElement()?.classList.toggle('race-pin--active', active);
      marker.setZIndexOffset(active ? 1000 : 0);
    });
  }, [hoveredId, selection, races, zoom, ready]);

  const selectedRaces = selection ? races.filter((race) => selection.ids.includes(race.id)) : [];
  const selectedKey = selectedRaces.map((race) => race.id).join('|');

  // Carrera elegida: su ficha y su recorrido
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map || selectedRaces.length === 0) return;

    let cancelled = false;
    let layers: Leaflet.Polyline[] = [];
    let drawRoutes: (() => void) | undefined;
    const start = L.latLngBounds(selectedRaces.map((race) => [race.point.lat, race.point.lng])).getCenter();

    const popup = L.popup({
      className: 'race-popup',
      closeButton: false,
      closeOnClick: false,
      closeOnEscapeKey: false,
      autoClose: false,
      autoPan: false,
      minWidth: 248,
      maxWidth: 248,
      offset: [0, -10],
    })
      .setLatLng(start)
      .setContent(popupNode);
    if (showCard) popup.openOn(map);

    Promise.all(
      selectedRaces.map((race) =>
        loadRaceRoute(race.gpx_storage_path ?? '').catch((error) => {
          console.error(`No se pudo dibujar el recorrido de ${race.name}:`, error);
          return null;
        })
      )
    ).then((loaded) => {
      if (cancelled) return;
      const routes = loaded.filter((route): route is [number, number][] => !!route);
      const points = routes.length > 0 ? routes.flat() : [[start.lat, start.lng] as [number, number]];

      // La ficha se apoya en el punto más al norte para no tapar el recorrido
      const north = points.reduce((best, point) => (point[0] > best[0] ? point : best));
      popup.setLatLng(north);
      const cardHeight = popup.getElement()?.offsetHeight ?? 0;
      const { insetLeft: left, insetRight: right } = latest.current;
      const animate = !prefersReducedMotion();
      leaveOverview();

      drawRoutes = () => {
        const base = { interactive: false, lineJoin: 'round', lineCap: 'round' } as const;
        const casings = routes.map((route) => L.polyline(route, { ...base, color: INK, weight: 8 }));
        const lines = routes.map((route) => L.polyline(route, { ...base, color: BRAND, weight: 4 }));
        layers = [...casings, ...lines];
        layers.forEach((layer) => {
          layer.addTo(map);
          const path = layer.getElement();
          if (!animate || !path) return;
          // El trazo avanza de salida a meta; al acabar se quita para que el zoom no lo corte
          path.setAttribute('pathLength', '1');
          path.classList.add('race-route--drawing');
          path.addEventListener('animationend', () => path.classList.remove('race-route--drawing'), { once: true });
        });
      };

      const bounds = L.latLngBounds(points);
      const maxZoom = routes.length > 0 ? 15 : 9;
      const top = cardHeight + 40;
      const bottom = 72;
      let padLeft = left + 40;
      let padRight = right + 40;
      if (showCard) {
        // Si el punto norte cae junto a un lateral, se aparta el recorrido para que
        // la ficha (centrada en él) no se meta debajo del panel
        const fitZoom = Math.min(maxZoom, map.getBoundsZoom(bounds, false, L.point(padLeft + padRight, top + bottom)));
        const x = (lng: number) => map.project([north[0], lng], fitZoom).x;
        const freeSide = (map.getSize().x - left - right - (x(bounds.getEast()) - x(bounds.getWest()))) / 2;
        const missing = (edgeDistance: number) =>
          Math.min(CARD_CLEARANCE_PX - 40, Math.max(0, 2 * (CARD_CLEARANCE_PX - freeSide - edgeDistance)));
        padLeft += missing(x(north[1]) - x(bounds.getWest()));
        padRight += missing(x(bounds.getEast()) - x(north[1]));
      }

      const options = {
        paddingTopLeft: [padLeft, top] as [number, number],
        paddingBottomRight: [padRight, bottom] as [number, number],
        maxZoom,
      };
      if (animate) {
        map.flyToBounds(bounds, { ...options, duration: 0.9 });
        map.once('moveend', drawRoutes);
      } else {
        map.fitBounds(bounds, { ...options, animate: false });
        drawRoutes();
      }
    });

    return () => {
      cancelled = true;
      if (drawRoutes) map.off('moveend', drawRoutes);
      layers.forEach((layer) => layer.remove());
      popup.remove();
    };
    // selectedKey resume selectedRaces, que es un array nuevo en cada render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey, ready, showCard]);

  return (
    <div className="race-map">
      <div ref={containerRef} className="race-map__canvas" role="region" aria-label="Mapa de carreras" />

      {failed && <p className="race-map__error">No se ha podido cargar el mapa. Puedes elegir carrera en la lista.</p>}

      {showOverviewButton && (
        <div className="race-map__overview" style={{ left: insetLeft, right: insetRight }}>
          <button type="button" onClick={showSpain}>Ver toda España</button>
        </div>
      )}

      {createPortal(
        <div className="race-card">
          <button type="button" className="race-card__close" aria-label="Cerrar ficha" onClick={() => onSelect(null)}>
            <X size={16} />
          </button>
          {selectedRaces.map((race) => (
            <div key={race.id} className="race-card__race">
              <h3>{race.name}</h3>
              <p>{shortLocation(race.location)}, {isPastRace(race) ? `celebrada el ${race.date}` : race.date}</p>
              <p>{[race.distance, race.elevation, race.surface].filter(Boolean).join(', ')}</p>
              <Button
                size="sm"
                className="w-full"
                disabled={!onLoadRace || loadingRaceId != null}
                onClick={() => onLoadRace?.(race)}
              >
                {loadingRaceId === race.id ? 'Preparando…' : 'Prepara tu carrera'}
              </Button>
            </div>
          ))}
        </div>,
        popupNode
      )}
    </div>
  );
}
