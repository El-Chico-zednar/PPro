// Punto de partida: un corredor popular que hace la maratón en 4 horas
const REFERENCE_KM = 42.195;
const REFERENCE_MINUTES = 240;
// Por debajo de este ritmo no se propone nada: solo lo corre la élite
const FASTEST_MIN_PER_KM = 3.3;

const minutesToTime = (minutes: number) => formatTime(minutes * 60);

/** Segundos → "HH:MM:SS", el formato en que se guarda el tiempo objetivo */
export function formatTime(totalSeconds: number): string {
  const parts = [Math.floor(totalSeconds / 3600), Math.floor((totalSeconds % 3600) / 60), Math.floor(totalSeconds % 60)];
  return parts.map((part) => String(part).padStart(2, '0')).join(':');
}

function suggest(meters: number) {
  const km = meters / 1000;
  const step = km < 15 ? 5 : km < 30 ? 15 : 30;
  // Fórmula de Riegel: el mismo corredor, llevado a otra distancia
  const minutes = REFERENCE_MINUTES * (km / REFERENCE_KM) ** 1.06;
  return { km, step, base: Math.max(step, Math.round(minutes / step) * step) };
}

/** Tiempo con el que se abre una carrera: 25' en 5K, 50' en 10K, 2:00 en media, 4:00 en maratón */
export const suggestedTime = (meters: number) => minutesToTime(suggest(meters).base);

/** Tiempos redondos alrededor del sugerido, para elegir con un toque */
export function quickTimes(meters: number): string[] {
  const { km, step, base } = suggest(meters);
  return [-2, -1, 0, 1, 2]
    .map((n) => base + n * step)
    .filter((minutes) => minutes > 0 && minutes / km >= FASTEST_MIN_PER_KM)
    .map(minutesToTime);
}

/** true si las dos distancias son la misma prueba, aunque el GPS mida algo distinto */
export const isSameDistance = (a: number, b: number) => Math.abs(a - b) / Math.max(a, b) < 0.1;
