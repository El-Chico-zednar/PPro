// Estadísticas de visitas de Vercel: sin cookies y solo en la web publicada
export function startAnalytics() {
  const script = document.createElement('script');
  script.defer = true;
  script.src = '/_vercel/insights/script.js';
  document.head.appendChild(script);
}
