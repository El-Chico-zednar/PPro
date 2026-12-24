import { useEffect, useRef } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { PaceStrategy, IntervalType } from '../types/pace';
import { secondsToPace, secondsToTime } from '../utils/paceCalculations';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import './interval-selection.css';

const INTERVAL_NAMES: Record<IntervalType, string> = { km: 'Km', mile: 'Milla', elevation: 'N.º' };

/** Desplaza lo justo para ver la fila. scrollIntoView no respeta aquí scroll-margin: la tabla
    está dentro de otra caja con desplazamiento horizontal */
function revealRow(row: HTMLElement) {
  let box = row.parentElement;
  while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) {
    box = box.parentElement;
  }
  const scroller = box ?? document.documentElement;
  const isPage = !box || box === document.body || box === document.documentElement;
  const top = isPage ? 0 : scroller.getBoundingClientRect().top;
  const bottom = isPage ? window.innerHeight : top + scroller.clientHeight;
  const rect = row.getBoundingClientRect();
  const style = getComputedStyle(row);
  const above = rect.top - top - parseFloat(style.scrollMarginTop);
  const below = rect.bottom - bottom + parseFloat(style.scrollMarginBottom);
  const delta = above < 0 ? above : Math.max(below, 0);
  if (delta === 0) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  (isPage ? window : scroller).scrollBy({ top: delta, behavior: reduced ? 'auto' : 'smooth' });
}

interface PaceTableProps {
  paceData: PaceStrategy;
  intervalType: IntervalType;
  /** Panel estrecho: letra y márgenes menores */
  compact?: boolean;
  selectedInterval?: number | null;
  /** Sin esto (recorrido virtual, sin mapa) las filas no se pueden elegir */
  onSelectInterval?: (index: number | null) => void;
  /** Desplaza la tabla hasta la fila elegida desde el mapa */
  followSelection?: boolean;
}

export function PaceTable({
  paceData,
  intervalType,
  compact = false,
  selectedInterval = null,
  onSelectInterval,
  followSelection = true,
}: PaceTableProps) {
  const selectedRowRef = useRef<HTMLTableRowElement>(null);
  const followRef = useRef(followSelection);
  followRef.current = followSelection;

  useEffect(() => {
    if (selectedInterval !== null && followRef.current && selectedRowRef.current) revealRow(selectedRowRef.current);
  }, [selectedInterval]);

  // Por kilómetros o millas todos los tramos miden lo mismo
  const showLength = intervalType === 'elevation';

  // Rojo si sube (irás más lento) y verde si baja, como en los reels
  const getElevationIcon = (gain: number, loss: number) => {
    const net = gain - loss;
    if (net > 5) return <TrendingUp className="h-4 w-4 text-red-600" />;
    if (net < -5) return <TrendingDown className="h-4 w-4 text-green-600" />;
    return <Minus className="h-4 w-4 text-gray-400" />;
  };

  const getElevationClass = (gain: number, loss: number): string => {
    const net = gain - loss;
    if (net > 5) return 'text-red-700 bg-red-50';
    if (net < -5) return 'text-green-700 bg-green-50';
    return 'text-gray-600';
  };

  return (
    <div className={`space-y-4${compact ? ' pace-table--compact' : ''}`} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {/* Table */}
      <div className="overflow-hidden rounded-xl">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted">
                <TableHead className="text-foreground text-center">{INTERVAL_NAMES[intervalType]}</TableHead>
                {showLength && <TableHead className="text-foreground text-center">Largo</TableHead>}
                <TableHead className="text-foreground text-center">Distancia</TableHead>
                <TableHead className="text-foreground text-center">Ritmo</TableHead>
                <TableHead className="text-foreground text-center">Parcial</TableHead>
                <TableHead className="text-foreground text-center">Tiempo</TableHead>
                <TableHead className="text-foreground text-center">Desnivel</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paceData.intervals.map((interval, index) => {
                const distanceKm = interval.distance / 1000;
                const cumulativeDistanceKm = interval.endDistance / 1000;
                const selected = index === selectedInterval;
                const netElevation = interval.elevationGain - interval.elevationLoss;

                return (
                  <TableRow
                    key={index}
                    ref={selected ? selectedRowRef : undefined}
                    onClick={onSelectInterval && (() => onSelectInterval(selected ? null : index))}
                    className={`hover:bg-muted/50 transition-colors${onSelectInterval ? ' pace-row--selectable' : ''}${selected ? ' pace-row--selected' : ''}`}
                  >
                    <TableCell className="text-center text-foreground">
                      {onSelectInterval ? (
                        <button type="button" className="pace-row__number" aria-pressed={selected} title="Ver en el mapa">
                          {index + 1}
                        </button>
                      ) : (
                        index + 1
                      )}
                    </TableCell>
                    {showLength && (
                      <TableCell className="text-right text-gray-600">
                        {distanceKm.toFixed(2)} km
                      </TableCell>
                    )}
                    <TableCell className="text-right text-foreground">
                      {cumulativeDistanceKm.toFixed(2)} km
                    </TableCell>
                    <TableCell className="text-right text-foreground">
                      {secondsToPace(interval.pace)}/km
                    </TableCell>
                    <TableCell className="text-right text-gray-600">
                      {secondsToTime(interval.time, false)}
                    </TableCell>
                    <TableCell className="text-right text-foreground">
                      {secondsToTime(interval.cumulativeTime)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-center gap-2">
                        {getElevationIcon(interval.elevationGain, interval.elevationLoss)}
                        <span className={`text-xs px-2 py-1 rounded ${getElevationClass(interval.elevationGain, interval.elevationLoss)}`}>
                          {netElevation > 0 ? '+' : ''}{netElevation.toFixed(0)} m
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
