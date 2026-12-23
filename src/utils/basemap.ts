// CARTO exige API key en sus basemaps: sin ella devuelve teselas "API KEY REQUIRED".
export const CARTO_KEY_QUERY = import.meta.env.VITE_CARTO_API_KEY
  ? `?key=${import.meta.env.VITE_CARTO_API_KEY}`
  : '';
