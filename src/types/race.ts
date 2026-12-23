export interface PopularRace {
  id: number | string;
  name: string;
  distance: string;
  location: string;
  date: string;
  event_date?: string | null;
  elevation?: string | number | null;
  surface?: string | null;
  gpx_storage_path?: string | null;
}

export interface LatLng {
  lat: number;
  lng: number;
}

const SHORT_DISTANCES: Record<string, string> = {
  'Media Maratón': '21K',
  'Maratón': '42K',
};

/** Distancia abreviada para pines y filas ("Maratón" → "42K"). */
export const shortDistance = (distance: string) => SHORT_DISTANCES[distance] ?? distance;

/** "Provincia de las Islas Baleares" → "Islas Baleares" */
export const shortLocation = (location: string) => location.replace(/^Provincia de (las )?/, '');

export const isInCanaries = ({ lat, lng }: LatLng) => lat < 30 && lng < -13;
