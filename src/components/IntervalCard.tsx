import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { IntervalType, PaceStrategy } from '../types/pace';
import { secondsToPace, secondsToTime } from '../utils/paceCalculations';
import './interval-selection.css';

const NAMES: Record<IntervalType, string> = { km: 'Km', mile: 'Milla', elevation: 'Tramo' };

interface IntervalCardProps {
  paceData: PaceStrategy;
  intervalType: IntervalType;
  selected: number;
  onSelect: (index: number | null) => void;
}

/** Datos del tramo elegido, sobre el mapa del móvil, con flechas para recorrer la carrera */
export function IntervalCard({ paceData, intervalType, selected, onSelect }: IntervalCardProps) {
  const interval = paceData.intervals[selected];
  if (!interval) return null;
  const net = Math.round(interval.elevationGain - interval.elevationLoss);

  return (
    <div className="interval-card">
      <button type="button" aria-label="Anterior" disabled={selected === 0} onClick={() => onSelect(selected - 1)}>
        <ChevronLeft className="h-5 w-5" />
      </button>
      <div className="interval-card__data" aria-live="polite">
        <strong>{NAMES[intervalType]} {selected + 1}</strong>
        <span>{secondsToPace(interval.pace)}/km, {net > 0 ? '+' : ''}{net} m</span>
        <span>Pasas en {secondsToTime(interval.cumulativeTime)}</span>
      </div>
      <button
        type="button"
        aria-label="Siguiente"
        disabled={selected === paceData.intervals.length - 1}
        onClick={() => onSelect(selected + 1)}
      >
        <ChevronRight className="h-5 w-5" />
      </button>
      <button type="button" aria-label="Quitar selección" onClick={() => onSelect(null)}>
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
