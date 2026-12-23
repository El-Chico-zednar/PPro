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

// La home enseña un año: seis meses hacia atrás y seis hacia delante
export const RACE_WINDOW_MONTHS = 6;

const isoDay = (monthsFromNow: number) => {
  const now = new Date();
  // Mediodía UTC para que el cambio de huso no mueva el día
  const day = new Date(Date.UTC(now.getFullYear(), now.getMonth() + monthsFromNow, now.getDate(), 12));
  return day.toISOString().slice(0, 10);
};

/** Las carreras sin fecha se mantienen: aún no la han publicado. */
export const isInRaceWindow = (eventDate?: string | null) => {
  if (!eventDate) return true;
  const day = eventDate.slice(0, 10);
  return day >= isoDay(-RACE_WINDOW_MONTHS) && day <= isoDay(RACE_WINDOW_MONTHS);
};

export const isPastRace = (race: PopularRace) => !!race.event_date && race.event_date.slice(0, 10) < isoDay(0);
