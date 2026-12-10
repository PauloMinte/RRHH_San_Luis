(function () {
  "use strict";
  var form = document.getElementById("ficha");
  var estado = document.getElementById("estado");
  var cfg = window.RRHH_CONFIG || {};

  // ---------- RUT ----------
  function limpiarRut(v) { return String(v || "").replace(/[^0-9kK]/g, "").toUpperCase(); }
  function rutValido(v) {
    var r = limpiarRut(v);
    if (r.length < 2) return false;
    var cuerpo = r.slice(0, -1), dv = r.slice(-1);
    if (!/^\d+$/.test(cuerpo)) return false;
    var suma = 0, m = 2;
    for (var i = cuerpo.length - 1; i >= 0; i--) { suma += +cuerpo[i] * m; m = m === 7 ? 2 : m + 1; }
    var res = 11 - (suma % 11);
    var esperado = res === 11 ? "0" : res === 10 ? "K" : String(res);
    return dv === esperado;
  }
  function formatearRut(v) {
    var r = limpiarRut(v);
    if (r.length < 2) return r;
    var cuerpo = r.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return cuerpo + "-" + r.slice(-1);
  }
  form.querySelectorAll("[data-rut]").forEach(function (el) {
    el.addEventListener("blur", function () {
      if (el.value) el.value = formatearRut(el.value);
      var err = form.querySelector('.err[data-for="' + el.name + '"]');
      var ok = !el.value || rutValido(el.value);
      el.classList.toggle("invalid", !ok);
      if (err) err.textContent = ok ? "" : "RUT inválido, revisa el dígito verificador.";
    });
  });

  // ---------- Secciones condicionales ----------
  function show(sel, on) {
    form.parentNode.querySelectorAll(sel).forEach(function (el) {
      el.hidden = !on;
      el.querySelectorAll("input,select,textarea").forEach(function (i) {
        if (on && i.dataset.reqWhenShown) i.required = true;
        if (!on) { if (i.required) i.dataset.reqWhenShown = "1"; i.required = false; }
      });
    });
  }
  // Marca como obligatorios los campos que llevan * dentro de bloques condicionales
  form.parentNode.querySelectorAll(".if-extranjero label, label.if-isapre, label.if-otra-nac").forEach(function (l) {
    if (l.querySelector(".req")) { var i = l.querySelector("input,select"); if (i) i.dataset.reqWhenShown = "1"; }
  });
  function refrescar() {
    var nac = form.nacionalidad.value;
    show(".if-extranjero", nac && nac !== "Chilena");
    show(".if-otra-nac", nac === "Otra");
    show(".if-isapre", form.salud.value === "Isapre");
    show(".if-apv", form.apv.value === "Sí");
  }
  form.addEventListener("change", refrescar);
  refrescar();

  // ---------- Condiciones fijadas por la empresa ----------
  var oferta = null;
  var dl = document.getElementById("oferta");
  function mostrarOferta(o) {
  oferta = o;
  if (oferta && oferta.datos.empresa !== form.dataset.empresa) oferta = null;
  dl.innerHTML = "";
  if (!oferta) {
    document.getElementById("sin-oferta").hidden = false;
    dl.innerHTML = "<dt>Sin condiciones</dt><dd>Abre el formulario desde tu link personal.</dd>";
    document.getElementById("enviar").disabled = true;
  } else {
    window.Oferta.CAMPOS.forEach(function (c) {
      var v = window.Oferta.formatear(c[0], oferta.datos[c[0]]);
      if (!v) return;
      var dt = document.createElement("dt"); dt.textContent = c[1];
      var dd = document.createElement("dd"); dd.textContent = v;
      dl.appendChild(dt); dl.appendChild(dd);
    });
    if (oferta.datos.trabajador_rut) { form.rut.value = oferta.datos.trabajador_rut; form.rut.readOnly = true; }
    document.getElementById("enviar").disabled = false;
  }
  actualizarLiquido();
  }

  // ---------- Sueldo líquido estimado ----------
  var boxLiq = document.getElementById("liquido");
  function pesos(n) { return "$" + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function fila(t, v, cls) { return "<tr" + (cls ? ' class="' + cls + '"' : "") + "><td>" + t + "</td><td>" + v + "</td></tr>"; }
  function actualizarLiquido() {
    if (!boxLiq || !oferta || !window.Liquido || !oferta.datos.sueldo_base) return;
    var r = window.Liquido.calcular(oferta.datos, { afp: form.afp.value, salud: form.salud.value, isapre_plan: form.isapre_plan.value });
    var h = '<p class="liq-titulo">Sueldo líquido estimado</p>';
    if (!r.completo) { boxLiq.innerHTML = h + '<p class="liq-nota">Elige tu AFP y tu sistema de salud en la sección 3 y aquí verás tu sueldo líquido estimado.</p>'; boxLiq.hidden = false; return; }
    h += '<p class="liq-monto">' + pesos(r.liquido) + '<span> al mes</span></p>';
    h += "<table>" + fila("Sueldo base", pesos(r.base));
    if (r.gratificacion) h += fila("Gratificación legal (25%, con tope)", pesos(r.gratificacion));
    h += fila("Total imponible", pesos(r.imponible), "sub");
    h += fila("AFP " + (form.afp.value || "") + (r.tasa_afp ? " (" + (r.tasa_afp * 100).toFixed(2).replace(".", ",") + "%)" : ""), "− " + pesos(r.afp));
    h += fila(form.salud.value === "Isapre" ? "Salud (plan Isapre)" : "Salud (7%)", "− " + pesos(r.salud));
    if (r.cesantia) h += fila("Seguro de cesantía (0,6%)", "− " + pesos(r.cesantia));
    if (r.impuesto) h += fila("Impuesto único", "− " + pesos(r.impuesto));
    if (r.no_imponible) h += fila("Colación y movilidad (no imponible)", "+ " + pesos(r.no_imponible));
    h += fila("Líquido estimado", pesos(r.liquido), "total") + "</table>";
    h += '<p class="liq-nota">Es una estimación con valores de ' + r.periodo + '. El monto exacto se informa en cada liquidación de sueldo.' + (r.notas.length ? " " + r.notas.join(" ") : "") + "</p>";
    boxLiq.innerHTML = h; boxLiq.hidden = false;
  }
  ["afp", "salud", "isapre_plan"].forEach(function (n) {
    form[n].addEventListener("change", actualizarLiquido); form[n].addEventListener("input", actualizarLiquido);
  });
  if (window.Liquido) window.Liquido._onUpdate = actualizarLiquido;
  actualizarLiquido();

  // ---------- Cargas familiares ----------
  var cont = document.getElementById("cargas");
  function dibujarCargas() {
    var n = Math.max(0, Math.min(20, parseInt(form.cargas_numero.value, 10) || 0));
    var actuales = cont.children.length;
    for (var i = actuales; i < n; i++) {
      var d = document.createElement("div");
      d.className = "carga";
      d.innerHTML =
        '<label>Nombre carga ' + (i + 1) + '<input name="carga_nombre"></label>' +
        '<label>RUT<input name="carga_rut" placeholder="12.345.678-9"></label>' +
        '<label>Parentesco<select name="carga_parentesco"><option value="">—</option><option>Hijo(a)</option><option>Cónyuge</option><option>Conviviente civil</option><option>Madre/Padre</option><option>Otro</option></select></label>' +
        '<label>Fecha nac.<input type="date" name="carga_nacimiento"></label>';
      cont.appendChild(d);
    }
    while (cont.children.length > n) cont.removeChild(cont.lastChild);
  }
  form.cargas_numero.addEventListener("input", dibujarCargas);

  // ---------- Envío ----------
  function recolectar() {
    var data = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.name === "_hp" || el.name.indexOf("carga_") === 0 && el.name !== "cargas_numero") return;
      if (el.closest("[hidden]")) return;
      data[el.name] = el.type === "checkbox" ? el.checked : el.value.trim();
    });
    data.cargas = Array.prototype.map.call(cont.children, function (c) {
      return {
        nombre: c.querySelector('[name="carga_nombre"]').value.trim(),
        rut: formatearRut(c.querySelector('[name="carga_rut"]').value),
        parentesco: c.querySelector('[name="carga_parentesco"]').value,
        fecha_nacimiento: c.querySelector('[name="carga_nacimiento"]').value
      };
    });
    return data;
  }

  // ---------- Reglas extra (fecha de nacimiento, celulares) ----------
  function digitosFono(v) {
    var d = String(v || "").replace(/\D/g, "");
    if (d.indexOf("56") === 0 && d.length > 9) d = d.slice(2);
    return d;
  }
  function reglaExtra(el) {
    if (!el.value) return "";
    if (el.name === "fecha_nacimiento") {
      var n = new Date(el.value + "T12:00:00"), hoy = new Date();
      if (isNaN(n)) return "La fecha de nacimiento no es válida.";
      if (n > hoy) return "La fecha de nacimiento está en el futuro. Revisa el año: probablemente quedó el año actual.";
      var edad = hoy.getFullYear() - n.getFullYear();
      if (hoy.getMonth() < n.getMonth() || (hoy.getMonth() === n.getMonth() && hoy.getDate() < n.getDate())) edad--;
      if (edad < 18) return "Según la fecha que escribiste tendrías " + edad + " años. Debes tener al menos 18. Revisa el año de nacimiento.";
      if (edad > 90) return "Según la fecha que escribiste tendrías " + edad + " años. Revisa el año de nacimiento.";
    }
    if (el.name === "telefono") {
      var d = digitosFono(el.value);
      if (d.length !== 9 || d[0] !== "9") return "El celular debe tener 9 dígitos y empezar con 9, por ejemplo +56 9 1234 5678. Escribiste " + d.length + " dígito" + (d.length === 1 ? "" : "s") + ".";
    }
    if (el.name === "emergencia_telefono") {
      var e = digitosFono(el.value);
      if (e.length !== 9) return "El teléfono de emergencia debe tener 9 dígitos, por ejemplo +56 9 1234 5678. Escribiste " + e.length + " dígito" + (e.length === 1 ? "" : "s") + ".";
    }
    return "";
  }
  function nombreCampo(el) {
    var lab = el.closest("label");
    if (!lab) return "Este campo";
    var t = "";
    Array.prototype.forEach.call(lab.childNodes, function (n) { if (n.nodeType === 3) t += n.textContent; });
    t = t.replace(/\*/g, "").trim();
    return t || "Este campo";
  }
  function mensajeError(el) {
    if (el.validity.valueMissing) return el.type === "checkbox" ? "Debes marcar esta casilla para continuar." : "Este dato es obligatorio.";
    if (el.hasAttribute("data-rut") && el.value && !rutValido(el.value)) return "RUT inválido, revisa el dígito verificador.";
    if (el.validity.typeMismatch && el.type === "email") return "El correo no es válido, por ejemplo nombre@gmail.com.";
    if (!el.checkValidity()) return el.validationMessage || "Revisa este dato.";
    return reglaExtra(el);
  }
  function marcar(el, texto) {
    el.classList.toggle("invalid", !!texto);
    var lab = el.closest("label") || el.parentNode;
    var err = lab.querySelector('.err[data-for="' + el.name + '"]');
    if (!err && texto) {
      err = document.createElement("small"); err.className = "err"; err.setAttribute("data-for", el.name);
      if (el.type === "checkbox") lab.parentNode.insertBefore(err, lab.nextSibling); else lab.appendChild(err);
    }
    if (err) err.textContent = texto || "";
  }
  ["fecha_nacimiento", "telefono", "emergencia_telefono"].forEach(function (n) {
    var el = form.elements[n];
    if (el) el.addEventListener("blur", function () { marcar(el, el.value ? mensajeError(el) : ""); });
  });
  form.addEventListener("input", function (e) {
    var el = e.target;
    if (el.classList && el.classList.contains("invalid") && !mensajeError(el)) marcar(el, "");
  });

  // ---------- Aviso emergente ----------
  var aviso = document.createElement("div");
  aviso.className = "aviso"; aviso.hidden = true;
  aviso.innerHTML = '<div class="aviso-caja" role="alertdialog" aria-modal="true" aria-labelledby="aviso-t">' +
    '<p class="aviso-t" id="aviso-t">Falta corregir un dato</p><p class="aviso-campo"></p><p class="aviso-msg"></p>' +
    '<button type="button" class="aviso-btn">Corregir</button></div>';
  document.body.appendChild(aviso);
  var avisoEl = null;
  function cerrarAviso() {
    aviso.hidden = true;
    if (avisoEl) {
      var el = avisoEl; avisoEl = null;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(function () { el.focus({ preventScroll: true }); }, 350);
    }
  }
  aviso.querySelector(".aviso-btn").addEventListener("click", cerrarAviso);
  aviso.addEventListener("click", function (e) { if (e.target === aviso) cerrarAviso(); });
  document.addEventListener("keydown", function (e) { if (!aviso.hidden && (e.key === "Escape" || e.key === "Enter")) { e.preventDefault(); cerrarAviso(); } });
  function mostrarAviso(el, texto, cuantos) {
    avisoEl = el;
    aviso.querySelector(".aviso-campo").textContent = nombreCampo(el);
    aviso.querySelector(".aviso-msg").textContent = texto + (cuantos > 1 ? " (Hay " + cuantos + " campos marcados en rojo para revisar.)" : "");
    aviso.hidden = false;
    aviso.querySelector(".aviso-btn").focus();
  }

  function validar() {
    var primero = null, cuantos = 0;
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.willValidate) return;
      var texto = mensajeError(el);
      marcar(el, texto);
      if (texto) { cuantos++; if (!primero) primero = { el: el, texto: texto }; }
    });
    if (primero) primero.cuantos = cuantos;
    return primero;
  }

  function msg(t, err) { estado.textContent = t; estado.className = err ? "error" : ""; }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var malo = validar();
    if (malo) { msg("Revisa los campos marcados en rojo.", true); mostrarAviso(malo.el, malo.texto, malo.cuantos); return; }
    if (!oferta) { msg("Falta tu link personal con las condiciones.", true); return; }
    if (!cfg.endpoint) { msg("El envío aún no está activado. Avísale a RR.HH.", true); return; }

    var btn = document.getElementById("enviar");
    btn.disabled = true; msg("Enviando…");
    var payload = {
      empresa: form.dataset.empresa,
      empresa_nombre: form.dataset.empresaNombre,
      enviado_en: new Date().toISOString(),
      _hp: form._hp.value,
      oferta: oferta.o,
      firma: oferta.f,
      datos: recolectar()
    };
    var cuerpo = JSON.stringify(payload);
    // Destinos adicionales (ej. Google Apps Script): se envían en paralelo, sin esperar respuesta.
    (cfg.extra || []).forEach(function (url) {
      fetch(url, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: cuerpo })
        .catch(function () {});
    });
    fetch(cfg.endpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" }, // evita preflight CORS
      body: cuerpo
    })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j.ok) throw new Error(j.error || r.status); return j; }); })
      .then(function (j) {
        form.hidden = true;
        document.getElementById("codigo").textContent = j.id || "—";
        document.getElementById("gracias").hidden = false;
        window.scrollTo(0, 0);
      })
      .catch(function (err) {
        msg("No se pudo enviar (" + err.message + "). Intenta de nuevo en unos minutos.", true);
        btn.disabled = false;
      });
  });
  // Link largo (#o=...&f=...) o link corto (#c=codigo, se busca en el Worker)
  dl.innerHTML = "<dt>Cargando…</dt><dd>Buscando tus condiciones.</dd>";
  document.getElementById("enviar").disabled = true;
  window.Oferta.obtener(cfg.endpoint).then(mostrarOferta, function () { mostrarOferta(null); });
})();
