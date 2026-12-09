// Destinos de la ficha. Aquí NO va ningún token: solo URLs públicas de los intermediarios.
window.RRHH_CONFIG = {
  // Principal: Cloudflare Worker (guarda en Cloudflare D1 y en GitHub RRHH_Datos)
  endpoint: "https://rrhh-fichas.paulomintev.workers.dev",
  // Adicionales: Google Apps Script (guarda en una Planilla de Google). Pegar aquí la URL /exec.
  extra: []
};
