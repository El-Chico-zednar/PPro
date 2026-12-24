import { useEffect, useRef, useState } from 'react';
import { RouteData, PaceStrategy } from '../types/pace';
import { CARTO_KEY_QUERY } from '../utils/basemap';
import { BRAND, INK } from '../utils/brand';
import { enableWheelZoom } from '../utils/wheelZoom';

interface HoverPoint {
  lat: number;
  lng: number;
  distance: number;
  elevation: number;
}

export interface MapInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const NO_INSETS: MapInsets = { top: 0, right: 0, bottom: 0, left: 0 };

interface RouteMapProps {
  route: RouteData;
  paceData: PaceStrategy | null;
  hoverPoint?: HoverPoint | null;
  mapTileLayer?: string;
  /** Píxeles que tapan los paneles flotantes: la ruta se encuadra en lo que queda libre */
  insets?: MapInsets;
}

export function RouteMap({ route, paceData, hoverPoint, mapTileLayer = 'light', insets = NO_INSETS }: RouteMapProps) {
  const insetsRef = useRef(insets);
  insetsRef.current = insets;
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const routeLayerRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const hoverMarkerRef = useRef<any>(null);
  const intervalMarkersRef = useRef<any[]>([]);
  const tileLayerRef = useRef<any>(null);
  // Si el usuario ya ha movido o hecho zoom, no le reencuadramos la ruta al redimensionar
  const userMovedMapRef = useRef(false);
  const [isLoading, setIsLoading] = useState(true);
  const [leafletReady, setLeafletReady] = useState(false);

  const tileLayerConfigs: Record<string, { url: string; attribution: string; options?: Record<string, any> }> = {
    light: {
      url: `https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png${CARTO_KEY_QUERY}`,
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
      options: { subdomains: 'abcd', maxZoom: 19, minZoom: 1, crossOrigin: true }
    },
    dark: {
      url: `https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png${CARTO_KEY_QUERY}`,
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
      options: { subdomains: 'abcd', maxZoom: 19, minZoom: 1, crossOrigin: true }
    },
    satellite: {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution: 'Tiles &copy; Esri',
      options: {}
    },
    terrain: {
      url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
      attribution: 'Map data &copy; OpenStreetMap contributors, SRTM | Map style &copy; OpenTopoMap',
      options: { maxZoom: 17 }
    }
  };

  // Encuadra la ruta completa. Si el contenedor aún no tiene tamaño (p. ej. está
  // montándose dentro de un layout que todavía no ha calculado su ancho), Leaflet
  // calcularía el zoom máximo: lo dejamos para cuando el ResizeObserver vea tamaño real.
  const fitRoute = () => {
    const map = mapRef.current;
    const container = mapContainerRef.current;
    if (!map || !routeLayerRef.current || !container) return;
    if (container.clientWidth === 0 || container.clientHeight === 0) return;
    map.invalidateSize();
    const { top, right, bottom, left } = insetsRef.current;
    map.fitBounds(routeLayerRef.current.getBounds(), {
      paddingTopLeft: [left + 30, top + 30],
      paddingBottomRight: [right + 30, bottom + 30],
    });
  };

  const updateIntervalMarkerVisibility = () => {
    if (!mapRef.current) return;

    const zoom = mapRef.current.getZoom();
    let step = 1;

    if (zoom < 11) {
      step = 6;
    } else if (zoom < 13) {
      step = 4;
    } else if (zoom < 15) {
      step = 2;
    }

    intervalMarkersRef.current.forEach((marker: any, index: number) => {
      const el = marker.getElement();
      if (!el) return;
      el.style.display = index % step === 0 ? 'block' : 'none';
    });
  };

  // Load Leaflet CSS and library
  useEffect(() => {
    let mounted = true;

    // Load Leaflet CSS first
    const loadCSS = () => {
      return new Promise<void>((resolve) => {
        if (document.querySelector('link[href*="leaflet.css"]')) {
          resolve();
          return;
        }

        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        link.integrity = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=';
        link.crossOrigin = '';

        link.onload = () => resolve();
        link.onerror = () => resolve(); // Continue even if CSS fails

        document.head.appendChild(link);

        // Fallback timeout
        setTimeout(() => resolve(), 1000);
      });
    };

    // Load CSS then Leaflet library
    loadCSS().then(() => {
      if (!mounted) return;

      // Wait a bit for CSS to be fully applied
      return new Promise(resolve => setTimeout(resolve, 100));
    }).then(() => {
      if (!mounted) return;
      return import('leaflet');
    }).then((LeafletModule) => {
      if (!mounted || !mapContainerRef.current) return;

      // Fix Leaflet default icon issue
      delete (LeafletModule.Icon.Default.prototype as any)._getIconUrl;
      LeafletModule.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      });

      // Store Leaflet module globally for access
      (window as any).L = LeafletModule;

      setLeafletReady(true);
      setIsLoading(false);
    }).catch(err => {
      console.error('Error loading Leaflet:', err);
      if (mounted) {
        setIsLoading(false);
      }
    });

    return () => {
      mounted = false;
    };
  }, []);

  // Initialize map when Leaflet is ready
  useEffect(() => {
    if (!leafletReady || !mapContainerRef.current || mapRef.current) return;

    const L = (window as any).L;
    if (!L) return;

    try {
      // Create map instance
      const map = L.map(mapContainerRef.current, {
        zoomControl: false,
        zoomSnap: 0.25, // aprovecha mejor el hueco libre que los saltos de zoom enteros
        attributionControl: true,
        preferCanvas: false
      });
      map.attributionControl.setPrefix(false);
      enableWheelZoom(map);

      // Set initial view
      map.setView(
        [route.points[0].lat, route.points[0].lng],
        13
      );

      const config = tileLayerConfigs[mapTileLayer] || tileLayerConfigs.light;
      tileLayerRef.current = L.tileLayer(config.url, {
        attribution: config.attribution,
        ...(config.options || {})
      }).addTo(map);
      mapRef.current = map;

      // Cualquier interacción del usuario desactiva el reencuadre automático
      const markUserMoved = () => {
        userMovedMapRef.current = true;
      };
      map.on('dragstart', markUserMoved);
      ['wheel', 'dblclick', 'touchstart'].forEach((evt) =>
        mapContainerRef.current?.addEventListener(evt, markUserMoved, { passive: true })
      );
    } catch (err) {
      console.error('Error initializing map:', err);
    }
  }, [leafletReady, route.points]);

  // Update tile layer when tileLayer changes
  useEffect(() => {
    if (!mapRef.current || !leafletReady) return;

    const L = (window as any).L;
    if (!L) return;

    const config = tileLayerConfigs[mapTileLayer] || tileLayerConfigs.light;

    if (tileLayerRef.current) {
      mapRef.current.removeLayer(tileLayerRef.current);
    }

    tileLayerRef.current = L.tileLayer(config.url, {
      attribution: config.attribution,
      ...(config.options || {})
    }).addTo(mapRef.current);
  }, [mapTileLayer, leafletReady]);

  // Update route and markers when data changes
  useEffect(() => {
    const L = (window as any).L;
    if (!L || !mapRef.current) return;

    // Clear previous route and markers
    if (routeLayerRef.current) {
      mapRef.current.removeLayer(routeLayerRef.current);
    }
    markersRef.current.forEach(marker => {
      mapRef.current.removeLayer(marker);
    });
    markersRef.current = [];
    intervalMarkersRef.current = [];
    if (hoverMarkerRef.current) {
      mapRef.current.removeLayer(hoverMarkerRef.current);
      hoverMarkerRef.current = null;
    }

    // Draw route
    const latlngs = route.points.map(p => [p.lat, p.lng] as [number, number]);
    // El borde oscuro hace visible el amarillo sobre el mapa claro
    routeLayerRef.current = L.featureGroup([
      L.polyline(latlngs, { color: INK, weight: 8 }),
      L.polyline(latlngs, { color: BRAND, weight: 4 })
    ]).addTo(mapRef.current);

    // Add start marker
    const startIcon = L.divIcon({
      html: '<div style="background-color: #10b981; width: 24px; height: 24px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>',
      className: '',
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });
    const startMarker = L.marker([route.points[0].lat, route.points[0].lng], {
      icon: startIcon
    }).addTo(mapRef.current);
    startMarker.bindPopup('<strong>Salida</strong>');
    markersRef.current.push(startMarker);

    // Add finish marker
    const finishIcon = L.divIcon({
      html: '<div style="background-color: #ef4444; width: 24px; height: 24px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>',
      className: '',
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });
    const lastPoint = route.points[route.points.length - 1];
    const finishMarker = L.marker([lastPoint.lat, lastPoint.lng], {
      icon: finishIcon
    }).addTo(mapRef.current);
    finishMarker.bindPopup('<strong>Meta</strong>');
    markersRef.current.push(finishMarker);

    // Add interval markers if pace data available
    if (paceData) {
      paceData.intervals.forEach((interval, index) => {
        if (index === paceData.intervals.length - 1) return; // Skip finish (already shown)

        const markerIcon = L.divIcon({
          html: `<div style="background-color: white; padding: 2px 6px 2px 4px; border-radius: 4px; border: 2px solid ${INK}; font-size: 10px; font-weight: bold; color: ${INK};">${index + 1}</div>`,
          className: '',
          iconSize: [30, 20],
          iconAnchor: [15, 10]
        });

        const marker = L.marker([interval.endPoint.lat, interval.endPoint.lng], {
          icon: markerIcon
        }).addTo(mapRef.current);

        markersRef.current.push(marker);
        intervalMarkersRef.current.push(marker);
      });
    }

    // Ruta nueva: volvemos a encuadrarla entera
    userMovedMapRef.current = false;
    fitRoute();

    updateIntervalMarkerVisibility();
  }, [leafletReady, route, paceData]);

  useEffect(() => {
    if (!mapRef.current) return;

    const handler = () => updateIntervalMarkerVisibility();
    mapRef.current.on('zoomend', handler);

    return () => {
      if (mapRef.current) {
        mapRef.current.off('zoomend', handler);
      }
    };
  }, [leafletReady]);

  useEffect(() => {
    const L = (window as any).L;
    if (!mapRef.current || !L) return;

    if (!hoverPoint) {
      if (hoverMarkerRef.current) {
        mapRef.current.removeLayer(hoverMarkerRef.current);
        hoverMarkerRef.current = null;
      }
      return;
    }

    const latlng: [number, number] = [hoverPoint.lat, hoverPoint.lng];

    if (!hoverMarkerRef.current) {
      const icon = L.divIcon({
        html: `<div style="width: 18px; height: 18px; border-radius: 50%; border: 3px solid ${INK}; background: ${BRAND}; box-shadow: 0 2px 8px rgba(15,23,42,0.4);"></div>`,
        className: '',
        iconSize: [18, 18],
        iconAnchor: [9, 9]
      });
      hoverMarkerRef.current = L.marker(latlng, { icon, interactive: false }).addTo(mapRef.current);
    } else {
      hoverMarkerRef.current.setLatLng(latlng);
    }
  }, [hoverPoint]);

  // Cuando el contenedor cambia de tamaño (montaje, layout, rotación del móvil),
  // Leaflet debe recalcular sus dimensiones y, si el usuario no ha tocado el mapa,
  // reencuadrar la ruta.
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || !leafletReady) return;

    const observer = new ResizeObserver(() => {
      if (!mapRef.current) return;
      if (userMovedMapRef.current) {
        mapRef.current.invalidateSize();
      } else {
        fitRoute();
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [leafletReady]);

  // Los paneles han cambiado de ancho: reencuadrar salvo que el usuario haya movido el mapa
  useEffect(() => {
    if (leafletReady && !userMovedMapRef.current) fitRoute();
  }, [leafletReady, insets.top, insets.right, insets.bottom, insets.left]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      hoverMarkerRef.current = null;
    };
  }, []);

  return (
    <div className="w-full h-full">
      {isLoading && (
        <div className="w-full h-full bg-muted flex items-center justify-center">
          <div className="text-gray-600">Cargando mapa...</div>
        </div>
      )}
      <div
        ref={mapContainerRef}
        className={`w-full h-full ${isLoading ? 'hidden' : 'block'}`}
        style={{ minHeight: '256px', height: '100%', width: '100%', position: 'relative' }}
        id="route-map"
      />
    </div>
  );
}
