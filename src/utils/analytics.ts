declare global {
  interface Window {
    va?: (...args: unknown[]) => void;
    vaq?: unknown[][];
  }
}

// La dirección sin lo que no debe salir del navegador: un enlace compartido lleva
// el plan en `?plan=` y al iniciar sesión puede quedar un token tras la `#`.
// Solo se conservan las marcas `utm_…`, que dicen de dónde viene la visita.
export function publicUrl(address: string): string {
  const url = new URL(address);
  for (const name of [...url.searchParams.keys()]) {
    if (!name.startsWith('utm_')) url.searchParams.delete(name);
  }
  url.hash = '';
  return url.href;
}

// Estadísticas de visitas de Vercel: sin cookies y solo en la web publicada
export function startAnalytics() {
  // Lo que se pide antes de que llegue el script espera en esta cola
  window.va = (...args) => {
    (window.vaq ??= []).push(args);
  };
  window.va('beforeSend', (view: { url: string }) => ({ ...view, url: publicUrl(view.url) }));

  const script = document.createElement('script');
  script.defer = true;
  script.src = '/_vercel/insights/script.js';
  document.head.appendChild(script);
}
