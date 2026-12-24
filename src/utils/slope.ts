import { RoutePoint } from '../types/pace';
import { BRAND } from './brand';

/** De bajada fuerte (0) a subida fuerte (4); 2 es llano */
export type SlopeLevel = 0 | 1 | 2 | 3 | 4;

export const FLAT: SlopeLevel = 2;
// Verde baja y rojo sube, como en la tabla. El verde tira a azul para que se
// distinga del naranja también con daltonismo.
export const SLOPE_COLORS = ['#047857', '#34c796', BRAND, '#f97316', '#b91c1c'];

const STEP = 50; // metros entre muestras
const WINDOW = 300; // la pendiente se mide en 300 m para que el ruido del GPS no cuente
const SHORTEST_RUN = 200; // un tramo de color más corto no se aprecia en el mapa

function levelFor(percent: number): SlopeLevel {
  if (percent < -4) return 0;
  if (percent < -1.5) return 1;
  if (percent <= 1.5) return FLAT;
  if (percent <= 4) return 3;
  return 4;
}

/** Devuelve una función que da el nivel de pendiente a cualquier distancia del recorrido */
export function createSlopeLookup(points: RoutePoint[]): (meters: number) => SlopeLevel {
  const total = points.length ? points[points.length - 1].distance : 0;
  if (total < WINDOW) return () => FLAT;

  // Altitud cada STEP metros, interpolada
  const count = Math.floor(total / STEP) + 1;
  const elevations: number[] = [];
  let next = 1;
  for (let i = 0; i < count; i++) {
    const distance = i * STEP;
    while (next < points.length - 1 && points[next].distance < distance) next++;
    const a = points[next - 1];
    const b = points[next];
    const span = b.distance - a.distance;
    const ratio = span > 0 ? Math.min(Math.max((distance - a.distance) / span, 0), 1) : 0;
    elevations.push(a.elevation + (b.elevation - a.elevation) * ratio);
  }

  const size = Math.min(WINDOW / STEP, count - 1);
  const levels = elevations.map((_, i) => {
    const from = Math.min(Math.max(i - size / 2, 0), count - 1 - size);
    return levelFor((100 * (elevations[from + size] - elevations[from])) / (size * STEP));
  });

  // Los tramos demasiado cortos toman el color del anterior
  let start = 0;
  for (let i = 1; i <= count; i++) {
    if (i < count && levels[i] === levels[start]) continue;
    if (start > 0 && (i - start) * STEP < SHORTEST_RUN) levels.fill(levels[start - 1], start, i);
    start = i;
  }

  return (meters) => levels[Math.min(Math.max(Math.round(meters / STEP), 0), count - 1)];
}

/** Trozos del recorrido agrupados por nivel, listos para una polilínea de Leaflet por color */
export function slopePaths(points: RoutePoint[], slopeAt: (meters: number) => SlopeLevel) {
  const paths: [number, number][][][] = SLOPE_COLORS.map(() => []);
  let previous: SlopeLevel | null = null;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const level = slopeAt((a.distance + b.distance) / 2);
    if (level !== previous) paths[level].push([[a.lat, a.lng]]);
    paths[level][paths[level].length - 1].push([b.lat, b.lng]);
    previous = level;
  }
  return paths.map((lines, level) => ({ color: SLOPE_COLORS[level], lines })).filter(({ lines }) => lines.length > 0);
}
