import { RouteData } from '../types/pace';

/** Recorrido plano y sin mapa, a partir de una distancia */
export function createVirtualRoute(distanceKm: number): RouteData {
  const points = [];
  const totalPoints = Math.max(100, Math.floor(distanceKm * 10)); // Al menos 100 puntos

  // Crear puntos equidistantes con elevación completamente plana
  for (let i = 0; i <= totalPoints; i++) {
    const progress = i / totalPoints;
    const distance = distanceKm * 1000 * progress; // en metros

    // Coordenadas simuladas (centradas en Valencia, España)
    const lat = 39.4699 + (progress * 0.01);
    const lng = -0.3763 + (progress * 0.01);

    // Elevación completamente plana
    const elevation = 10;

    points.push({
      lat,
      lng,
      elevation,
      distance
    });
  }

  return {
    name: `Recorrido ${distanceKm}K`,
    points,
    totalDistance: distanceKm * 1000,
    totalElevationGain: 0,
    totalElevationLoss: 0,
    isVirtual: true // Marcar como ruta virtual
  };
}
