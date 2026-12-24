import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Slider } from './ui/slider';
import { TargetTimeField } from './TargetTimeField';
import { IntervalType } from '../types/pace';
import { Clock, Route, TrendingUp, Mountain, Ruler } from 'lucide-react';

interface ConfigurationPanelProps {
  targetTime: string;
  onTargetTimeChange: (time: string) => void;
  /** Metros de la carrera cargada */
  distance?: number;
  intervalType: IntervalType;
  onIntervalTypeChange: (type: IntervalType) => void;
  pacingStrategy: number;
  onPacingStrategyChange: (value: number) => void;
  climbEffort: number;
  onClimbEffortChange: (value: number) => void;
  segmentLength: number;
  onSegmentLengthChange: (value: number) => void;
}

export function ConfigurationPanel({
  targetTime,
  onTargetTimeChange,
  distance,
  intervalType,
  onIntervalTypeChange,
  pacingStrategy,
  onPacingStrategyChange,
  climbEffort,
  onClimbEffortChange,
  segmentLength,
  onSegmentLengthChange
}: ConfigurationPanelProps) {
  return (
    <div className="space-y-6">
      {/* Target Time */}
      <div className="space-y-2 mt-[0px] mr-[0px] mb-[24px] ml-[0px]">
        <Label className="flex items-center gap-2">
          <Clock className="h-4 w-4" />
          Tiempo objetivo
        </Label>
        <TargetTimeField value={targetTime} onChange={onTargetTimeChange} distance={distance} />
      </div>

      {/* Interval Type */}
      <div className="space-y-2">
        <Label className="flex items-center gap-2">
          <Route className="h-4 w-4" />
          Dividir la carrera
        </Label>
        <Select value={intervalType} onValueChange={(value) => onIntervalTypeChange(value as IntervalType)}>
          <SelectTrigger className="bg-white/50 border border-gray-300">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="km">Cada kilómetro</SelectItem>
            <SelectItem value="mile">Cada milla</SelectItem>
            <SelectItem value="elevation">Por cuestas</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Segment Length - Solo visible cuando intervalType es 'elevation' */}
      {intervalType === 'elevation' && (
        <div className="space-y-3">
          <Label className="flex items-center gap-2">
            <Ruler className="h-4 w-4" />
            Longitud de los tramos
          </Label>
          <div className="px-2">
            <Slider
              value={[segmentLength]}
              onValueChange={(values) => onSegmentLengthChange(values[0])}
              min={-50}
              max={50}
              step={10}
              className="w-full"
            />
          </div>
          <div className="flex justify-between text-xs text-muted-foreground px-1">
            <span>Más cortos</span>
            <span className={segmentLength === 0 ? 'font-medium text-foreground' : 'text-foreground'}>
              {segmentLength === 0 ? 'Normal' : segmentLength > 0 ? `+${segmentLength}%` : `${segmentLength}%`}
            </span>
            <span>Más largos</span>
          </div>
        </div>
      )}

      {/* Pacing Strategy */}
      <div className="space-y-3">
        <Label className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4" />
          Estrategia de ritmo
        </Label>
        <div className="px-2">
          <Slider
            value={[pacingStrategy]}
            onValueChange={(values) => onPacingStrategyChange(values[0])}
            min={-50}
            max={50}
            step={5}
            className="w-full"
          />
        </div>
        <div className="flex justify-between text-xs text-muted-foreground px-1">
          <span>Empezar fuerte</span>
          <span className={pacingStrategy === 0 ? 'font-medium text-foreground' : 'text-foreground'}>
            {pacingStrategy === 0 ? 'Uniforme' : pacingStrategy > 0 ? `+${pacingStrategy}%` : `${pacingStrategy}%`}
          </span>
          <span>Acabar fuerte</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Elige si guardas fuerzas para el final o sales más rápido.
        </p>
      </div>

      {/* Climb Effort */}
      <div className="space-y-3">
        <Label className="flex items-center gap-2">
          <Mountain className="h-4 w-4" />
          Esfuerzo en las subidas
        </Label>
        <div className="px-2">
          <Slider
            value={[climbEffort]}
            onValueChange={(values) => onClimbEffortChange(values[0])}
            min={-50}
            max={50}
            step={5}
            className="w-full"
          />
        </div>
        <div className="flex justify-between text-xs text-muted-foreground px-1">
          <span>Más suave</span>
          <span className={climbEffort === 0 ? 'font-medium text-foreground' : 'text-foreground'}>
            {climbEffort === 0 ? 'Normal' : climbEffort > 0 ? `+${climbEffort}%` : `${climbEffort}%`}
          </span>
          <span>Más fuerte</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Elige cuánto frenas en subidas y aprietas en bajadas.
        </p>
      </div>
    </div>
  );
}