/* =========================================================
   LÚMINA TALLER — Reportes en Excel a tu correo
   Este código va en Google Apps Script (ver README, paso 4).
   Guarda lo que pasa en la página en una Hoja de cálculo de Google
   y te envía por correo un Excel con 2 hojas:
     1. "Más vistos y cotizados"
     2. "Inventario"
   ========================================================= */

// ======== EDITA ESTO ========
const CORREO_DESTINO = "tucorreo@gmail.com";
const NOMBRE_MARCA   = "Lúmina Taller";
const DIAS_REPORTE   = 7;   // el ranking cuenta los últimos N días
// ============================

const HOJA_EVENTOS    = "Eventos";
const HOJA_INVENTARIO = "Inventario";
const TIPOS_VALIDOS   = ["vista", "carrito", "cotizacion", "consulta"];

/* ---------- Recibe los datos que envía la página ---------- */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const datos = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (datos.tipo === "inventario" && Array.isArray(datos.productos)) {
      guardarInventario_(ss, datos.productos.slice(0, 500));
    } else if (TIPOS_VALIDOS.indexOf(datos.tipo) !== -1 && Array.isArray(datos.items)) {
      registrarEvento_(ss, datos.tipo, datos.items.slice(0, 50));
    }
    return ContentService.createTextOutput("ok");
  } catch (err) {
    return ContentService.createTextOutput("error");
  } finally {
    lock.releaseLock();
  }
}

/* Para probar que el enlace funciona: ábrelo en el navegador */
function doGet() {
  return ContentService.createTextOutput(NOMBRE_MARCA + ": el registro de estadísticas está activo ✔");
}

function hoja_(ss, nombre, encabezados) {
  let h = ss.getSheetByName(nombre);
  if (!h) {
    h = ss.insertSheet(nombre);
    h.appendRow(encabezados);
    h.getRange(1, 1, 1, encabezados.length).setFontWeight("bold").setBackground("#526D82").setFontColor("#FFFFFF");
    h.setFrozenRows(1);
  }
  return h;
}

const texto_ = (v, max) => String(v == null ? "" : v).slice(0, max || 120);
const numero_ = v => (isFinite(Number(v)) ? Number(v) : 0);

function registrarEvento_(ss, tipo, items) {
  const h = hoja_(ss, HOJA_EVENTOS, ["Fecha", "Tipo", "ID", "Producto", "Categoría", "Precio", "Cantidad", "Talla"]);
  const ahora = new Date();
  const filas = items.map(it => [
    ahora, tipo, numero_(it.id), texto_(it.nombre), texto_(it.categoria, 60),
    numero_(it.precio), Math.max(1, Math.min(999, numero_(it.cantidad) || 1)), texto_(it.talla, 10)
  ]);
  if (filas.length) h.getRange(h.getLastRow() + 1, 1, filas.length, filas[0].length).setValues(filas);
}

function guardarInventario_(ss, productos) {
  const h = hoja_(ss, HOJA_INVENTARIO, ["ID", "Producto", "Categoría", "Precio", "Estado", "Actualizado"]);
  if (h.getLastRow() > 1) h.getRange(2, 1, h.getLastRow() - 1, 6).clearContent();
  const ahora = new Date();
  const filas = productos.map(p => [
    numero_(p.id), texto_(p.nombre), texto_(p.categoria, 60), numero_(p.precio),
    p.estado === "Agotado" ? "Agotado" : "Disponible", ahora
  ]);
  if (filas.length) h.getRange(2, 1, filas.length, 6).setValues(filas);
}

/* ---------- Calcula el ranking de los últimos días ---------- */
function calcularRanking_(ss) {
  const h = ss.getSheetByName(HOJA_EVENTOS);
  if (!h || h.getLastRow() < 2) return [];
  const desde = new Date(Date.now() - DIAS_REPORTE * 24 * 3600 * 1000);
  const datos = h.getRange(2, 1, h.getLastRow() - 1, 7).getValues();
  const mapa = {};

  datos.forEach(([fecha, tipo, id, nombre, categoria, precio, cantidad]) => {
    if (!(fecha instanceof Date) || fecha < desde) return;
    const r = mapa[id] || (mapa[id] = { nombre, categoria, precio, vistas: 0, carrito: 0, cotizadas: 0, pedidos: 0, consultas: 0 });
    r.nombre = nombre; r.precio = precio;
    if (tipo === "vista") r.vistas += 1;
    if (tipo === "carrito") r.carrito += 1;
    if (tipo === "cotizacion") { r.cotizadas += Number(cantidad) || 1; r.pedidos += 1; }
    if (tipo === "consulta") r.consultas += 1;
  });

  return Object.keys(mapa).map(id => {
    const r = mapa[id];
    // Puntaje: ver = 1, agregar al pedido = 3, cada unidad enviada a WhatsApp = 5, preguntar por agotado = 2
    const puntaje = r.vistas + r.carrito * 3 + r.cotizadas * 5 + r.consultas * 2;
    return [Number(id), r.nombre, r.categoria, r.precio, r.vistas, r.carrito, r.pedidos, r.cotizadas, r.consultas, puntaje];
  }).sort((a, b) => b[9] - a[9])
    .map((fila, i) => [i + 1].concat(fila));
}

/* ---------- Arma el Excel y lo envía por correo ---------- */
function enviarReporte() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const fecha = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");

  const ranking = calcularRanking_(ss);
  const inv = ss.getSheetByName(HOJA_INVENTARIO);
  const inventario = inv && inv.getLastRow() > 1 ? inv.getRange(2, 1, inv.getLastRow() - 1, 6).getValues() : [];

  // Libro temporal con solo las 2 hojas del reporte
  const temp = SpreadsheetApp.create("Reporte " + NOMBRE_MARCA + " " + fecha);
  const h1 = temp.getSheets()[0];
  h1.setName("Más vistos y cotizados");
  escribirTabla_(h1,
    ["Puesto", "ID", "Producto", "Categoría", "Precio", "Vistas", "Agregados al pedido", "Pedidos enviados", "Unidades cotizadas", "Consultas (agotado)", "Puntaje"],
    ranking.length ? ranking : [["—", "", "Sin actividad en los últimos " + DIAS_REPORTE + " días", "", "", "", "", "", "", "", ""]],
    [5]);

  const h2 = temp.insertSheet("Inventario");
  const disponibles = inventario.filter(f => f[4] === "Disponible").length;
  escribirTabla_(h2,
    ["ID", "Producto", "Categoría", "Precio", "Estado", "Actualizado"],
    inventario.length ? inventario : [["", "La página aún no ha enviado el inventario", "", "", "", ""]],
    [4]);
  if (inventario.length) {
    const estados = h2.getRange(2, 5, inventario.length, 1);
    const reglas = [
      SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo("Agotado").setBackground("#F1E4E3").setFontColor("#8A4A4D").setRanges([estados]).build(),
      SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo("Disponible").setBackground("#E6EDF2").setFontColor("#40586B").setRanges([estados]).build()
    ];
    h2.setConditionalFormatRules(reglas);
  }
  SpreadsheetApp.flush();

  const url = "https://docs.google.com/spreadsheets/d/" + temp.getId() + "/export?format=xlsx";
  const excel = UrlFetchApp.fetch(url, { headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() } })
    .getBlob().setName("Reporte_" + NOMBRE_MARCA.replace(/\s+/g, "_") + "_" + fecha + ".xlsx");

  const top = ranking.slice(0, 3).map(f => "<li>" + f[2] + " — " + f[10] + " pts</li>").join("");
  MailApp.sendEmail({
    to: CORREO_DESTINO,
    subject: "📊 Reporte " + NOMBRE_MARCA + " · " + fecha,
    htmlBody:
      "<p>Hola, aquí está tu reporte de los últimos " + DIAS_REPORTE + " días.</p>" +
      (top ? "<p><b>Top 3:</b></p><ol>" + top + "</ol>" : "<p>Aún no hay actividad registrada.</p>") +
      "<p>Inventario: <b>" + disponibles + "</b> disponibles de <b>" + inventario.length + "</b> productos.</p>" +
      "<p>El Excel adjunto trae las 2 hojas completas.</p>",
    attachments: [excel]
  });

  DriveApp.getFileById(temp.getId()).setTrashed(true);
}

function escribirTabla_(hoja, encabezados, filas, columnasPrecio) {
  hoja.getRange(1, 1, 1, encabezados.length).setValues([encabezados])
    .setFontWeight("bold").setBackground("#526D82").setFontColor("#FFFFFF");
  hoja.getRange(2, 1, filas.length, encabezados.length).setValues(filas);
  (columnasPrecio || []).forEach(c => hoja.getRange(2, c, filas.length, 1).setNumberFormat("$#,##0"));
  hoja.setFrozenRows(1);
  hoja.autoResizeColumns(1, encabezados.length);
}

/* ---------- Programar el envío automático ----------
   Ejecuta UNA vez esta función desde el editor (botón ▶ Ejecutar).
   Te llegará el reporte cada lunes entre 7 y 8 a. m.          */
function activarReporteSemanal() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === "enviarReporte")
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("enviarReporte").timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(7).create();
}
