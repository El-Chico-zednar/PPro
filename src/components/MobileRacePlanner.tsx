import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from './ui/card';
import { FileUploader } from './FileUploader';
import { ConfigurationPanel } from './ConfigurationPanel';
import { RouteMap } from './RouteMap';
import { PaceChart, PaceSummary } from './PaceChart';
import { PaceTable } from './PaceTable';
import { IntervalCard } from './IntervalCard';
import { ShareButton } from './ShareButton';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { RouteData, PaceStrategy, IntervalType } from '../types/pace';
import { Save, RotateCcw, Home, ChevronDown, ChevronUp, Layers } from 'lucide-react';
import { Button } from './ui/button';
import { Logo } from './Logo';

// Hueco para la ficha del tramo y el botón de estilo, arriba, y la leyenda y los créditos, abajo
const MAP_INSETS = { top: 64, right: 0, bottom: 24, left: 0 };

interface MobileRacePlannerProps {
    currentRoute: RouteData | null;
    setCurrentRoute: (route: RouteData | null) => void;
    strategyName: string;
    setStrategyName: (name: string) => void;
    targetTime: string;
    setTargetTime: (time: string) => void;
    intervalType: IntervalType;
    setIntervalType: (type: IntervalType) => void;
    pacingStrategy: number;
    setPacingStrategy: (value: number) => void;
    climbEffort: number;
    setClimbEffort: (value: number) => void;
    segmentLength: number;
    setSegmentLength: (value: number) => void;
    paceData: PaceStrategy | null;
    setPaceData: (data: PaceStrategy | null) => void;
    selectedInterval: number | null;
    onSelectInterval: (index: number | null) => void;
    isPopularRaceLoaded: boolean;
    setIsPopularRaceLoaded: (loaded: boolean) => void;
    editingStrategyId: number | null;
    setEditingStrategyId: (id: number | null) => void;
    originalParams: any | null;
    setOriginalParams: (params: any) => void;
    handleSaveStrategy: () => void;
    handleResetChanges: () => void;
    hasParameterChanges: boolean | null;
    nameError: string;
    setNameError: (error: string) => void;
}

export function MobileRacePlanner({
    currentRoute,
    setCurrentRoute,
    strategyName,
    setStrategyName,
    targetTime,
    setTargetTime,
    intervalType,
    setIntervalType,
    pacingStrategy,
    setPacingStrategy,
    climbEffort,
    setClimbEffort,
    segmentLength,
    setSegmentLength,
    paceData,
    setPaceData,
    selectedInterval,
    onSelectInterval,
    isPopularRaceLoaded,
    setIsPopularRaceLoaded,
    editingStrategyId,
    handleSaveStrategy,
    handleResetChanges,
    hasParameterChanges,
    nameError,
    setNameError,
}: MobileRacePlannerProps) {
    const navigate = useNavigate();
    const [showConfig, setShowConfig] = useState(true);
    const [showResults, setShowResults] = useState(true);
    const [mapTileLayer, setMapTileLayer] = useState<string>('light');

    // Al bajar a la tabla el mapa se pierde de vista: con un tramo elegido, se fija arriba
    const mapSlotRef = useRef<HTMLDivElement>(null);
    const [mapPassed, setMapPassed] = useState(false);
    const hasMap = Boolean(currentRoute && !currentRoute.isVirtual);
    useEffect(() => {
        const slot = mapSlotRef.current;
        if (!slot) return;
        const observer = new IntersectionObserver(([entry]) => {
            setMapPassed(!entry.isIntersecting && entry.boundingClientRect.top < 0);
        });
        observer.observe(slot);
        return () => observer.disconnect();
    }, [hasMap]);
    const mapPinned = mapPassed && selectedInterval !== null;

    return (
        <div className="planner-mobile min-h-screen bg-background">
            {/* Header */}
            <div className="sticky top-0 z-50 bg-white border-b">
                <div className="flex items-center justify-between p-4">
                    <button
                        type="button"
                        onClick={() => navigate('/home')}
                        className="flex items-center gap-2 text-gray-700 hover:text-gray-900"
                    >
                        <Home className="h-5 w-5" />
                        <span className="font-medium">Inicio</span>
                    </button>
                    <Logo width={120} color="#000000" />
                </div>
            </div>

            {/* Content */}
            <div className="p-4 space-y-4">
                {/* Strategy Name */}
                <Card className="p-4 gap-4">
                    <Label htmlFor="strategy-name">Nombre de la Estrategia</Label>
                    <Input
                        id="strategy-name"
                        type="text"
                        placeholder="Ej: Maratón Valencia 2025"
                        value={strategyName}
                        onChange={(e) => {
                            setStrategyName(e.target.value);
                            setNameError('');
                        }}
                    />
                    {nameError && <p className="text-sm text-destructive mt-0">{nameError}</p>}
                </Card>

                {/* Route Info */}
                {currentRoute && (
                    <Card className="p-4 gap-2">
                        {currentRoute.name !== strategyName && (
                            <span className="font-medium">{currentRoute.name}</span>
                        )}
                        <div className="text-sm text-muted-foreground space-y-1">
                            <div>Distancia: {(currentRoute.totalDistance / 1000).toFixed(2)} km</div>
                            <div>Desnivel +: {currentRoute.totalElevationGain.toFixed(0)} m</div>
                        </div>
                    </Card>
                )}

                {/* Map Section */}
                {currentRoute && !currentRoute.isVirtual && (
                    <Card className="overflow-hidden gap-0">
                        <div ref={mapSlotRef} className={`map-slot${mapPinned ? ' map-slot--pinned' : ''}`}>
                        <div className="map-slot__map">
                        {/* Floating button to change map style */}
                        <button
                            onClick={() => {
                                const styles = ['light', 'satellite', 'terrain'];
                                const currentIndex = styles.indexOf(mapTileLayer);
                                const nextIndex = (currentIndex + 1) % styles.length;
                                setMapTileLayer(styles[nextIndex]);
                            }}
                            className="map-slot__style bg-white hover:bg-gray-100 rounded-lg shadow-lg p-2 transition-colors"
                            title={`Cambiar estilo (actual: ${mapTileLayer === 'light' ? 'Claro' : mapTileLayer === 'satellite' ? 'Satélite' : 'Terreno'})`}
                        >
                            <Layers className="h-5 w-5 text-gray-700" />
                        </button>
                        {paceData && selectedInterval !== null && (
                            <IntervalCard
                                paceData={paceData}
                                intervalType={intervalType}
                                selected={selectedInterval}
                                onSelect={onSelectInterval}
                            />
                        )}
                        <div className="h-full w-full relative z-10">
                            <RouteMap
                                route={currentRoute}
                                paceData={paceData}
                                hoverPoint={null}
                                mapTileLayer={mapTileLayer}
                                insets={MAP_INSETS}
                                selectedInterval={selectedInterval}
                                onSelectInterval={onSelectInterval}
                            />

                        </div>
                        </div>
                        </div>
                    </Card>
                )}

                {/* File Uploader */}
                {!isPopularRaceLoaded && (
                    <div className="mb-0">
                        <FileUploader
                            onFileProcessed={(route) => {
                                setCurrentRoute(route);
                                setIsPopularRaceLoaded(false);
                            }}
                            onRemoveRoute={() => {
                                setCurrentRoute(null);
                                setPaceData(null);
                                setIsPopularRaceLoaded(false);
                            }}
                            isEditingStrategy={editingStrategyId !== null}
                        />
                    </div>
                )}

                {/* Configuration Panel - Collapsible */}
                <Card className="overflow-hidden gap-0">
                    <button
                        onClick={() => setShowConfig(!showConfig)}
                        className="w-full p-4 flex items-center justify-between bg-gray-50 hover:bg-gray-100 transition"
                    >
                        <span className="font-medium">Configuración</span>
                        {showConfig ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                    </button>
                    {showConfig && (
                        <div className="p-4">
                            <ConfigurationPanel
                                targetTime={targetTime}
                                onTargetTimeChange={setTargetTime}
                                distance={currentRoute?.totalDistance}
                                intervalType={intervalType}
                                onIntervalTypeChange={setIntervalType}
                                pacingStrategy={pacingStrategy}
                                onPacingStrategyChange={setPacingStrategy}
                                climbEffort={climbEffort}
                                onClimbEffortChange={setClimbEffort}
                                segmentLength={segmentLength}
                                onSegmentLengthChange={setSegmentLength}
                            />

                            {/* Action Buttons */}
                            <div className="space-y-2 mt-4">
                                {paceData && (
                                    <Button
                                        onClick={handleSaveStrategy}
                                        variant="outline"
                                        className="w-full"
                                        disabled={editingStrategyId !== null && !hasParameterChanges}
                                    >
                                        <Save className="mr-2 h-4 w-4" />
                                        {editingStrategyId ? 'Actualizar' : 'Guardar'}
                                    </Button>
                                )}

                                {paceData && currentRoute && (
                                    <ShareButton
                                        route={currentRoute}
                                        paceData={paceData}
                                        settings={{ name: strategyName, targetTime, intervalType, pacingStrategy, climbEffort, segmentLength }}
                                    />
                                )}

                                {hasParameterChanges && (
                                    <Button
                                        onClick={handleResetChanges}
                                        variant="outline"
                                        className="w-full"
                                    >
                                        <RotateCcw className="mr-2 h-4 w-4" />
                                        Restablecer Cambios
                                    </Button>
                                )}
                            </div>
                        </div>
                    )}
                </Card>

                {/* Results - Collapsible */}
                {paceData && (
                    <Card className="overflow-hidden gap-0">
                        <button
                            onClick={() => setShowResults(!showResults)}
                            className="w-full p-4 flex items-center justify-between bg-gray-50 hover:bg-gray-100 transition"
                        >
                            <span className="font-medium">Resultados</span>
                            {showResults ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                        </button>
                        {showResults && (
                            <div className="space-y-4">
                                <div className="p-4">
                                    <PaceChart
                                        paceData={paceData}
                                        route={currentRoute!}
                                        onHoverPoint={() => { }}
                                        onHoverEnd={() => { }}
                                        selectedInterval={selectedInterval}
                                    />
                                    <div className="mt-4">
                                        <PaceSummary paceData={paceData} />
                                    </div>
                                </div>

                                <div>
                                    <PaceTable
                                        paceData={paceData}
                                        intervalType={intervalType}
                                        compact
                                        selectedInterval={selectedInterval}
                                        onSelectInterval={hasMap ? onSelectInterval : undefined}
                                        followSelection={mapPinned}
                                    />
                                </div>
                            </div>
                        )}
                    </Card>
                )}

                {/* Empty State */}
                {!currentRoute && (
                    <Card className="p-12">
                        <div className="text-center text-muted-foreground">
                            <p>Sube un archivo GPX o TCX para comenzar</p>
                        </div>
                    </Card>
                )}
            </div>
        </div>
    );
}
