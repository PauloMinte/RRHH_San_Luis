// Cálculo del sueldo líquido ESTIMADO a partir de las condiciones fijadas por la empresa
// y de la AFP / salud que elige el trabajador. Valores de referencia: diciembre 2026
// (fuente: indicadores.cl / Previred). Actualizar VALORES cuando cambien.
window.Liquido = (function () {
  var VALORES = {
    periodo: "diciembre 2026",
    uf: 41509.95,          // se reemplaza por el valor del día si mindicador.cl responde
    utm: 72802,
    ingreso_minimo: 553553,
    tope_afp_uf: 90,
    tope_cesantia_uf: 135.2,
    salud_legal: 0.07,
    cesantia_indefinido: 0.006,
    afp: { // 10% + comisión, cargo del trabajador
      "Capital": 0.1144, "Cuprum": 0.1144, "Habitat": 0.1127, "Modelo": 0.1058,
      "PlanVital": 0.1116, "ProVida": 0.1145, "Uno": 0.1046
    },
    // Impuesto único de segunda categoría (mensual): [desde UTM, tasa, rebaja UTM]
    impuesto: [[0, 0, 0], [13.5, 0.04, 0.54], [30, 0.08, 1.74], [50, 0.135, 4.49],
      [70, 0.23, 11.14], [90, 0.304, 17.8], [120, 0.35, 23.32], [310, 0.40, 38.82]]
  };

  // Intenta traer UF y UTM del día (si falla, quedan los valores de referencia).
  try {
    fetch("https://mindicador.cl/api").then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.uf && j.uf.valor > 10000) VALORES.uf = j.uf.valor;
      if (j && j.utm && j.utm.valor > 10000) VALORES.utm = j.utm.valor;
      if (window.Liquido && window.Liquido._onUpdate) window.Liquido._onUpdate();
    }).catch(function () {});
  } catch (e) {}

  function num(v) { var n = String(v || "").replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, ""); return parseFloat(n) || 0; }
  function redondear(n) { return Math.round(n); }

  function planIsapre(texto, imponible) {
    var t = String(texto || "").toUpperCase();
    if (!t) return 0;
    var n = num(t);
    if (/UF/.test(t) || n < 100) return n * VALORES.uf;
    return n;
  }

  function impuesto(base) {
    var utm = base / VALORES.utm, tramo = VALORES.impuesto[0];
    VALORES.impuesto.forEach(function (t) { if (utm > t[0]) tramo = t; });
    return Math.max(0, (utm * tramo[1] - tramo[2]) * VALORES.utm);
  }

  // cond: condiciones del link; ficha: { afp, salud, isapre_plan }
  function calcular(cond, ficha) {
    var base = num(cond.sueldo_base);
    var grat = 0, notas = [];
    if (/^Art\. 50/.test(cond.gratificacion || "")) grat = Math.min(base * 0.25, 4.75 * VALORES.ingreso_minimo / 12);
    else if (/^Art\. 47/.test(cond.gratificacion || "")) notas.push("La gratificación del art. 47 depende de las utilidades anuales y no se incluye.");
    var imponible = base + grat;
    var topeAfp = VALORES.tope_afp_uf * VALORES.uf;
    var impAfp = Math.min(imponible, topeAfp);

    var tasaAfp = VALORES.afp[ficha.afp];
    var afp = 0;
    if (tasaAfp) afp = impAfp * tasaAfp;
    else if (ficha.afp === "No tengo AFP (primer empleo)") { afp = impAfp * VALORES.afp["Uno"]; notas.push("Sin AFP elegida, se calcula con la AFP asignada por licitación (Uno)."); }
    else if (ficha.afp) notas.push("Con la previsión elegida el descuento de AFP puede variar.");

    var saludLegal = impAfp * VALORES.salud_legal, salud = saludLegal;
    if (ficha.salud === "Isapre") {
      var plan = planIsapre(ficha.isapre_plan, impAfp);
      if (plan > saludLegal) salud = plan;
    }

    var indef = cond.tipo_contrato === "Indefinido";
    var cesantia = indef ? Math.min(imponible, VALORES.tope_cesantia_uf * VALORES.uf) * VALORES.cesantia_indefinido : 0;

    var tributable = imponible - afp - Math.min(salud, saludLegal) - cesantia;
    var imp = impuesto(tributable);
    var noImponible = num(cond.colacion) + num(cond.movilidad);
    if (cond.otros_haberes) notas.push("Los bonos u otros haberes no se incluyen en el cálculo.");

    var liquido = imponible - afp - salud - cesantia - imp + noImponible;
    return {
      base: redondear(base), gratificacion: redondear(grat), imponible: redondear(imponible),
      afp: redondear(afp), tasa_afp: tasaAfp, salud: redondear(salud), cesantia: redondear(cesantia),
      impuesto: redondear(imp), no_imponible: redondear(noImponible), liquido: redondear(liquido),
      completo: !!(ficha.afp && ficha.salud && (ficha.salud !== "Isapre" || ficha.isapre_plan)),
      notas: notas, periodo: VALORES.periodo
    };
  }

  return { VALORES: VALORES, calcular: calcular };
})();
