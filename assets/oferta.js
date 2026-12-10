// Condiciones del contrato fijadas por la empresa, firmadas con la clave del CEO (HMAC-SHA256).
// El intermediario (Worker / Apps Script) verifica la firma, así que no se pueden alterar desde el navegador.
window.Oferta = (function () {
  var CAMPOS = [
    ["trabajador_nombre", "Trabajador"], ["trabajador_rut", "RUT del trabajador"],
    ["cargo", "Cargo"], ["funciones", "Funciones"], ["lugar_trabajo", "Lugar de trabajo"],
    ["fecha_ingreso", "Fecha de inicio"], ["tipo_contrato", "Tipo de contrato"], ["fecha_termino", "Fecha de término"],
    ["jornada", "Jornada"], ["horario", "Distribución de la jornada"],
    ["sueldo_base", "Sueldo base mensual"], ["gratificacion", "Gratificación"],
    ["colacion", "Asignación de colación"], ["movilidad", "Asignación de movilidad"],
    ["otros_haberes", "Bonos u otros haberes"], ["forma_pago", "Forma y periodicidad de pago"],
    ["otros_acuerdos", "Otros acuerdos"]
  ];
  function b64urlEncode(str) {
    var bytes = new TextEncoder().encode(str), bin = "";
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function b64urlDecode(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "=";
    var bin = atob(s), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function firmar(clave, texto) {
    var enc = new TextEncoder();
    return crypto.subtle.importKey("raw", enc.encode(clave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
      .then(function (k) { return crypto.subtle.sign("HMAC", k, enc.encode(texto)); })
      .then(function (sig) { return Array.from(new Uint8Array(sig)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join(""); });
  }
  function leerDeUrl() {
    var h = new URLSearchParams(location.hash.slice(1));
    var o = h.get("o"), f = h.get("f");
    if (!o || !f) return null;
    try { return { o: o, f: f, datos: JSON.parse(b64urlDecode(o)) }; } catch (e) { return null; }
  }
  // Devuelve una promesa con la oferta: del link largo, o del Worker si el link es corto (#c=codigo).
  function obtener(endpoint) {
    var h = new URLSearchParams(location.hash.slice(1)), c = h.get("c");
    if (!c) return Promise.resolve(leerDeUrl());
    if (!endpoint || !/^[A-Za-z0-9]{6,16}$/.test(c)) return Promise.resolve(null);
    return fetch(endpoint.replace(/\/$/, "") + "/oferta/" + c).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.ok) return null;
      return { o: j.oferta, f: j.firma, datos: JSON.parse(b64urlDecode(j.oferta)) };
    });
  }
  function formatear(k, v) {
    if (!v) return "";
    if (/^fecha/.test(k) && /^\d{4}-\d{2}-\d{2}$/.test(v)) { var p = v.split("-"); return p[2] + "-" + p[1] + "-" + p[0]; }
    if (k === "sueldo_base" || k === "colacion" || k === "movilidad") {
      var n = String(v).replace(/\D/g, ""); return n ? "$" + n.replace(/\B(?=(\d{3})+(?!\d))/g, ".") : v;
    }
    return v;
  }
  return { CAMPOS: CAMPOS, b64urlEncode: b64urlEncode, b64urlDecode: b64urlDecode, firmar: firmar, leerDeUrl: leerDeUrl, obtener: obtener, formatear: formatear };
})();
