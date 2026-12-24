import type * as Leaflet from 'leaflet';

const PX_PER_LEVEL = 150;
const PINCH_PX_PER_LEVEL = 50; // el pellizco del trackpad llega como rueda con ctrlKey y valores pequeños
const MIN_STEP = 0.5;
const MAX_STEP = 2;
const NEW_GESTURE_MS = 200;

/**
 * Zoom con rueda y trackpad. El de Leaflet avanza muy poco en Mac y descarta lo que
 * llega mientras anima; aquí se acumula y se aplica en el siguiente paso.
 */
export function enableWheelZoom(map: Leaflet.Map) {
  map.scrollWheelZoom.disable();

  const container = map.getContainer();
  const snap = map.options.zoomSnap || 0.25;
  let pending = 0;
  let animating = false;
  let lastEvent = 0;
  let point: Leaflet.Point;

  const apply = () => {
    if (animating) return;
    const step = Math.round(Math.max(-MAX_STEP, Math.min(MAX_STEP, pending)) / snap) * snap;
    if (!step) return;
    const zoom = map.getZoom();
    const target = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), zoom + step));
    if (target === zoom) {
      pending = 0;
      return;
    }
    pending -= step;
    animating = true;
    map.setZoomAround(point, target);
  };

  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    if (!event.deltaY) return;
    const px = event.deltaY * (event.deltaMode === 0 ? 1 : 20); // Firefox puede contar en líneas
    const levels = -px / (event.ctrlKey ? PINCH_PX_PER_LEVEL : PX_PER_LEVEL);
    const isNewGesture = event.timeStamp - lastEvent > NEW_GESTURE_MS;
    lastEvent = event.timeStamp;
    point = map.mouseEventToContainerPoint(event);

    // Un solo clic de rueda siempre se nota; al cambiar de sentido no se arrastra lo anterior
    if (isNewGesture) pending = Math.sign(levels) * Math.max(MIN_STEP, Math.abs(levels));
    else if (pending * levels < 0) pending = levels;
    else pending += levels;
    apply();
  };

  map.on('zoomend', () => {
    animating = false;
    requestAnimationFrame(apply);
  });
  container.addEventListener('wheel', onWheel, { passive: false });
  map.on('unload', () => {
    pending = 0;
    container.removeEventListener('wheel', onWheel);
  });
}
