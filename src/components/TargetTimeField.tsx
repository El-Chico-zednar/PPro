import { useState } from 'react';
import { timeToSeconds } from '../utils/paceCalculations';
import { formatTime, quickTimes } from '../utils/targetTime';
import './target-time.css';

interface TargetTimeFieldProps {
  value: string;
  onChange: (time: string) => void;
  /** Metros de la carrera; sin ella no hay tiempos que proponer */
  distance?: number;
}

// Más rápido que cualquier récord: es que aún se está escribiendo o hay un error
const FASTEST_SECONDS_PER_KM = 120;

const UNITS = [
  { label: 'Horas', suffix: 'h' },
  { label: 'Minutos', suffix: 'min' },
  { label: 'Segundos', suffix: 's' },
];

const quickLabel = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}` : `${minutes}′`;
};

const spokenLabel = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return [hours > 0 && `${hours} h`, minutes > 0 && `${minutes} min`].filter(Boolean).join(' ');
};

export function TargetTimeField({ value, onChange, distance }: TargetTimeFieldProps) {
  // Mientras se escribe se respeta lo tecleado; al salir se muestra el tiempo ya ordenado
  const [draft, setDraft] = useState<string[] | null>(null);
  const seconds = timeToSeconds(value) || 0;
  const saved = formatTime(seconds).split(':');
  const parts = draft ?? [String(Number(saved[0])), saved[1], saved[2]];

  const toSeconds = ([h, m, s]: string[]) => Number(h) * 3600 + Number(m) * 60 + Number(s);
  const isPossible = (total: number) => total > 0 && (!distance || total / (distance / 1000) >= FASTEST_SECONDS_PER_KM);

  const edit = (index: number, text: string) => {
    const next = parts.map((part, i) => (i === index ? text.replace(/\D/g, '').slice(0, 2) : part));
    setDraft(next);
    const total = toSeconds(next);
    if (isPossible(total)) onChange(formatTime(total));
  };

  return (
    <div className="target-time">
      <div
        className="target-time__fields"
        role="group"
        aria-label="Tiempo objetivo"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setDraft(null);
        }}
      >
        {UNITS.map(({ label, suffix }, index) => (
          <label key={label} className="target-time__unit">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              aria-label={label}
              value={parts[index]}
              onFocus={(event) => event.target.select()}
              onChange={(event) => edit(index, event.target.value)}
            />
            <span aria-hidden="true">{suffix}</span>
          </label>
        ))}
      </div>

      {draft && !isPossible(toSeconds(draft)) && (
        <p className="target-time__hint" role="status">Ese tiempo no es posible en esta distancia.</p>
      )}

      {distance ? (
        <div className="target-time__quick" role="group" aria-label="Tiempos rápidos">
          {quickTimes(distance).map((time) => (
            <button
              key={time}
              type="button"
              aria-label={spokenLabel(time)}
              aria-pressed={timeToSeconds(time) === seconds}
              onClick={() => {
                setDraft(null);
                onChange(time);
              }}
            >
              {quickLabel(time)}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
