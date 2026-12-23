import { useEffect, useState } from 'react';
import { LatLng, PopularRace } from '../types/race';

const CACHE_KEY = 'pacePro_raceLocations_v2';
// El punto de salida está al principio del GPX: no hace falta bajarlo entero.
const HEAD_BYTES = 8192;

type LocationsByPath = Record<string, LatLng>;

const readCache = (): LocationsByPath => {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
  } catch {
    return {};
  }
};

export const gpxUrl = (path: string) => {
  if (path.startsWith('http')) return path;
  const cleanPath = path.replace(/^\//, '').split('/').map(encodeURIComponent).join('/');
  return `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/race-tracks/${cleanPath}`;
};

export function parseStartPoint(gpx: string): LatLng | null {
  // Mejor el primer punto del recorrido; un <wpt> puede ser cualquier lugar de interés
  for (const tag of ['trkpt', 'rtept', 'wpt']) {
    const attrs = gpx.match(new RegExp(`<${tag}\\s([^>]*)>`))?.[1];
    if (!attrs) continue;
    const lat = parseFloat(attrs.match(/\blat=["']([^"']+)/)?.[1] ?? '');
    const lng = parseFloat(attrs.match(/\blon=["']([^"']+)/)?.[1] ?? '');
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  }
  return null;
}

/** Punto de salida de cada carrera, por ruta de GPX. */
export function useRaceLocations(races: PopularRace[]) {
  const [locations, setLocations] = useState<LocationsByPath>(readCache);

  useEffect(() => {
    let cancelled = false;
    const cached = readCache();
    const paths = races
      .map((race) => race.gpx_storage_path)
      .filter((path): path is string => !!path && !cached[path]);
    if (paths.length === 0) return;

    Promise.all(
      [...new Set(paths)].map(async (path) => {
        try {
          const res = await fetch(gpxUrl(path), { headers: { Range: `bytes=0-${HEAD_BYTES - 1}` } });
          if (!res.ok) return null;
          let head = await res.text();
          // Algunos GPX empiezan con decenas de <wpt>: si el recorrido no asoma, se lee entero
          if (res.status === 206 && !/<(trkpt|rtept)\s/.test(head)) {
            const full = await fetch(gpxUrl(path));
            if (full.ok) head = await full.text();
          }
          const point = parseStartPoint(head);
          return point ? ([path, point] as const) : null;
        } catch {
          return null; // Sin ubicación la carrera sigue en la lista, solo que sin pin
        }
      })
    ).then((entries) => {
      if (cancelled) return;
      const next = { ...cached };
      entries.forEach((entry) => {
        if (entry) next[entry[0]] = entry[1];
      });
      setLocations(next);
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(next));
      } catch {
        // Sin espacio en localStorage: se volverán a pedir la próxima vez
      }
    });

    return () => {
      cancelled = true;
    };
  }, [races]);

  return locations;
}
