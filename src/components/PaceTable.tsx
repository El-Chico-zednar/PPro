import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { PaceStrategy, IntervalType } from '../types/pace';
import { secondsToPace, secondsToTime } from '../utils/paceCalculations';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface PaceTableProps {
  paceData: PaceStrategy;
  intervalType: IntervalType;
  /** Panel estrecho: letra y márgenes menores, sin la columna de distancia si es siempre igual */
  compact?: boolean;
}

export function PaceTable({ paceData, intervalType, compact = false }: PaceTableProps) {
  const showDistance = !compact || intervalType === 'elevation';

  const getIntervalLabel = (index: number): string => {
    if (intervalType === 'km') {
      return `${index + 1}`;
    } else if (intervalType === 'mile') {
      return `${index + 1}`;
    } else {
      return `${index + 1}`;
    }
  };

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
                <TableHead className="text-foreground text-center">Int</TableHead>
                {showDistance && <TableHead className="text-foreground text-center">Dist</TableHead>}
                <TableHead className="text-foreground text-center">Dt.Acum</TableHead>
                <TableHead className="text-foreground text-center">Ritmo</TableHead>
                <TableHead className="text-foreground text-center">Tiempo</TableHead>
                <TableHead className="text-foreground text-center">T.Acum</TableHead>
                <TableHead className="text-foreground text-center">Altitud</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paceData.intervals.map((interval, index) => {
                const distanceKm = interval.distance / 1000;
                const cumulativeDistanceKm = interval.endDistance / 1000;
                const netElevation = interval.elevationGain - interval.elevationLoss;

                return (
                  <TableRow
                    key={index}
                    className="hover:bg-muted/50 transition-colors"
                  >
                    <TableCell className="text-center text-foreground">
                      {getIntervalLabel(index)}
                    </TableCell>
                    {showDistance && (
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
