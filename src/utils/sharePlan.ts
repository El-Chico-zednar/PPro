import { IntervalType, RouteData, RoutePoint } from '../types/pace';
import { createVirtualRoute } from './virtualRoute';

export interface PlanSettings {
  name: string;
  targetTime: string; // HH:MM:SS
  intervalType: IntervalType;
  pacingStrategy: number;
  climbEffort: number;
  segmentLength: number;
}

export interface SharedPlan extends PlanSettings {
  /** Carrera del catálogo que hay que descargar, o el recorrido ya listo */
  source: { raceId: string } | { route: RouteData };
}

// El plan va tras la `#`: el navegador no manda esa parte al servidor.
// Ejemplo: /race-planner#carrera=31&tiempo=04:00:00&dividir=milla
const INTERVALS: Record<string, IntervalType> = { km: 'km', milla: 'mile', cuestas: 'elevation' };

/** Un GPX propio no está en el catálogo, así que su recorrido viaja dentro del enlace */
export const linkCarriesRoute = (route: RouteData) => !route.isVirtual && route.raceId === undefined;

export function planLink(route: RouteData, settings: PlanSettings, origin = window.location.origin): string {
  const params = new URLSearchParams();
  if (route.isVirtual) params.set('distancia', String(route.totalDistance / 1000));
  else if (route.raceId !== undefined) params.set('carrera', String(route.raceId));
  params.set('tiempo', settings.targetTime);
  if (settings.name.trim() && settings.name.trim() !== route.name) params.set('nombre', settings.name.trim());
  if (settings.intervalType !== 'km') {
    params.set('dividir', Object.keys(INTERVALS).find((key) => INTERVALS[key] === settings.intervalType)!);
  }
  if (settings.pacingStrategy) params.set('ritmo', String(settings.pacingStrategy));
  if (settings.climbEffort) params.set('subidas', String(settings.climbEffort));
  if (settings.segmentLength) params.set('tramos', String(settings.segmentLength));
  if (linkCarriesRoute(route)) {
    params.set('titulo', route.name);
    params.set('recorrido', encodeRoute(route));
  }
  // Los dos puntos son válidos tras la `#` y así el tiempo se lee
  return `${origin}/race-planner#${params.toString().replaceAll('%3A', ':')}`;
}

/** null si la dirección no lleva un plan; 'invalid' si lo lleva pero está roto o cortado */
export function readPlan(hash: string): SharedPlan | 'invalid' | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const raceId = params.get('carrera');
  const km = params.get('distancia');
  const encoded = params.get('recorrido');
  if (!raceId && !km && !encoded) return null;

  const targetTime = params.get('tiempo') ?? '';
  const intervalType = INTERVALS[params.get('dividir') ?? 'km'];
  if (!/^\d{2}:[0-5]\d:[0-5]\d$/.test(targetTime) || targetTime === '00:00:00' || !intervalType) return 'invalid';

  let source: SharedPlan['source'];
  if (raceId) {
    source = { raceId };
  } else if (km) {
    const distance = Number(km);
    if (!(distance >= 1 && distance <= 500)) return 'invalid';
    source = { route: createVirtualRoute(distance) };
  } else {
    const route = decodeRoute(encoded!, params.get('titulo') || 'Recorrido compartido');
    if (!route) return 'invalid';
    source = { route };
  }

  // Los tres deslizadores van de -50 a 50
  const slider = (name: string) => Math.min(50, Math.max(-50, Number(params.get(name)) || 0));
  return {
    name: (params.get('nombre') ?? '').slice(0, 100),
    targetTime,
    intervalType,
    pacingStrategy: slider('ritmo'),
    climbEffort: slider('subidas'),
    segmentLength: slider('tramos'),
    source,
  };
}

// --- Recorrido dentro del enlace -------------------------------------------
// Puntos a distancias iguales, guardando solo la diferencia con el anterior: 5 bits
// por letra y el sexto indica que el número sigue. Unas 5 letras por punto.

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const DEGREES = 1e5; // alrededor de 1 m
const METERS = 2; // altitud de medio en medio metro
const MAX_POINTS = 500;

function writeNumber(value: number): string {
  let rest = value < 0 ? -value * 2 - 1 : value * 2;
  let text = '';
  while (rest >= 32) {
    text += ALPHABET[32 + (rest % 32)];
    rest = Math.floor(rest / 32);
  }
  return text + ALPHABET[rest];
}

function readNumbers(text: string): number[] | null {
  const numbers: number[] = [];
  let value = 0;
  let scale = 1;
  for (const letter of text) {
    const digit = ALPHABET.indexOf(letter);
    if (digit < 0) return null;
    value += (digit % 32) * scale;
    if (digit >= 32) {
      scale *= 32;
      continue;
    }
    numbers.push(value % 2 ? -(value + 1) / 2 : value / 2);
    value = 0;
    scale = 1;
  }
  return scale === 1 ? numbers : null;
}

/** Puntos a distancias iguales a lo largo del recorrido, interpolados */
function resample(points: RoutePoint[], total: number, steps: number): RoutePoint[] {
  const result: RoutePoint[] = [];
  let next = 1;
  for (let i = 0; i <= steps; i++) {
    const distance = (total * i) / steps;
    while (next < points.length - 1 && points[next].distance < distance) next++;
    const a = points[next - 1];
    const b = points[next];
    const span = b.distance - a.distance;
    const ratio = span > 0 ? Math.min(Math.max((distance - a.distance) / span, 0), 1) : 0;
    const mix = (from: number, to: number) => from + (to - from) * ratio;
    result.push({ lat: mix(a.lat, b.lat), lng: mix(a.lng, b.lng), elevation: mix(a.elevation, b.elevation), distance });
  }
  return result;
}

function encodeRoute(route: RouteData): string {
  const steps = Math.min(MAX_POINTS, Math.max(50, Math.ceil(route.totalDistance / 50)));
  const points = resample(route.points, route.totalDistance, steps);
  const numbers = [steps, route.totalDistance, route.totalElevationGain, route.totalElevationLoss].map(Math.round);
  let last = [0, 0, 0];
  for (const { lat, lng, elevation } of points) {
    const current = [Math.round(lat * DEGREES), Math.round(lng * DEGREES), Math.round(elevation * METERS)];
    numbers.push(...current.map((value, i) => value - last[i]));
    last = current;
  }
  return numbers.map(writeNumber).join('');
}

function decodeRoute(text: string, name: string): RouteData | null {
  const numbers = readNumbers(text);
  if (!numbers) return null;
  const [steps, totalDistance, totalElevationGain, totalElevationLoss, ...deltas] = numbers;
  if (!(steps >= 1 && steps <= MAX_POINTS && totalDistance >= 100) || deltas.length !== (steps + 1) * 3) return null;

  let [lat, lng, elevation] = [0, 0, 0];
  const points: RoutePoint[] = [];
  for (let i = 0; i <= steps; i++) {
    lat += deltas[i * 3];
    lng += deltas[i * 3 + 1];
    elevation += deltas[i * 3 + 2];
    points.push({
      lat: lat / DEGREES,
      lng: lng / DEGREES,
      elevation: elevation / METERS,
      distance: (totalDistance * i) / steps,
    });
  }
  if (points.some((point) => Math.abs(point.lat) > 90 || Math.abs(point.lng) > 180)) return null;

  return {
    name: name.slice(0, 100),
    // El cálculo de ritmos descarta el trozo entre dos puntos que cruza de un km a otro:
    // con puntos cada 10 m, como en un GPX, salen los mismos ritmos que en el original
    points: resample(points, totalDistance, Math.ceil(totalDistance / 10)),
    totalDistance,
    totalElevationGain,
    totalElevationLoss,
  };
}
