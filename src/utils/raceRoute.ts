import { gpxUrl } from '../hooks/useRaceLocations';
import { parseGPX } from './gpxParser';

const routes = new Map<string, Promise<[number, number][]>>();

/** Recorrido completo de una carrera. Se descarga una vez por sesión. */
export function loadRaceRoute(path: string): Promise<[number, number][]> {
  const known = routes.get(path);
  if (known) return known;

  const route = fetch(gpxUrl(path))
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.text();
    })
    .then((gpx) => parseGPX(gpx, '').points.map(({ lat, lng }): [number, number] => [lat, lng]));
  routes.set(path, route);
  // Un fallo de red no debe quedarse guardado: al volver a elegirla se reintenta
  route.catch(() => routes.delete(path));
  return route;
}
