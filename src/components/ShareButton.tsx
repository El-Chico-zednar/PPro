import { Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { PaceStrategy, RouteData } from '../types/pace';
import { secondsToPace, secondsToTime } from '../utils/paceCalculations';
import { linkCarriesRoute, planLink, PlanSettings } from '../utils/sharePlan';
import { Button } from './ui/button';

interface ShareButtonProps {
  route: RouteData;
  paceData: PaceStrategy;
  settings: PlanSettings;
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Sin permiso o en un navegador integrado (Instagram, TikTok): método antiguo
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand('copy');
    area.remove();
    return copied;
  }
}

/** En el móvil abre el menú de compartir del teléfono; en el ordenador copia el enlace */
export function ShareButton({ route, paceData, settings }: ShareButtonProps) {
  const share = async () => {
    const url = planLink(route, settings);
    const title = settings.name.trim() || route.name;
    const text = `Mi plan para ${title}: ${secondsToTime(paceData.totalTime)}, a ${secondsToPace(paceData.averagePace)}/km`;

    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return; // ha cerrado el menú
      }
    }
    if (await copy(url)) toast.success('Enlace copiado. Pégalo donde quieras compartirlo.');
    else window.prompt('Copia el enlace:', url);
  };

  return (
    <div>
      <Button onClick={share} variant="outline" className="w-full mt-2">
        <Share2 className="mr-2 h-4 w-4" />
        Compartir
      </Button>
      {linkCarriesRoute(route) && (
        <p className="text-xs text-muted-foreground mt-2">
          Quien tenga el enlace verá tu recorrido, con su salida y su meta.
        </p>
      )}
    </div>
  );
}
