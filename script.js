/* =========================================================
   LÚMINA TALLER — Lógica de la tienda
   No necesitas editar este archivo:
   · Datos de la marca → config.js
   · Productos y agotados → productos.js
   ========================================================= */

(() => {
  "use strict";

  const CFG = typeof CONFIG !== "undefined" ? CONFIG : {};
  const LISTA = typeof PRODUCTOS !== "undefined" ? PRODUCTOS : [];

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
  const menosMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const productos = LISTA.map(p => ({
    ...p,
    agotado: p.agotado === true,
    tallas: Array.isArray(p.tallas) ? p.tallas.map(String) : []
  }));
  const porId = id => productos.find(p => p.id === id);

  const estado = { categoria: "Todas", orden: "destacados", busqueda: "" };
  const carrito = new Map();        // "id|talla" → cantidad
  const tallaElegida = new Map();   // id → talla elegida

  const clave = (id, talla) => `${id}|${talla || ""}`;
  const leerClave = k => {
    const [id, talla] = String(k).split("|");
    return { id: Number(id), talla: talla || "" };
  };

  /* ---------- Utilidades ---------- */
  // Formato colombiano: $70.000 COP
  const formatear = v => "$" + Number(v).toLocaleString("es-CO", { maximumFractionDigits: 0 }) + " COP";
  const precioHTML = v => `$${Number(v).toLocaleString("es-CO", { maximumFractionDigits: 0 })} <small>COP</small>`;

  const esc = txt => String(txt ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  const normalizar = txt => String(txt).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  const linkWhatsApp = texto =>
    `https://wa.me/${CFG.whatsapp || ""}${texto ? "?text=" + encodeURIComponent(texto) : ""}`;

  const guardar = (clave, valor) => { try { localStorage.setItem(clave, JSON.stringify(valor)); } catch (e) {} };
  const leer = clave => { try { return JSON.parse(localStorage.getItem(clave) || "null"); } catch (e) { return null; } };

  /* Imagen de relleno mientras no tengas las fotos reales */
  const COMBOS = [["#526D82", "#C28285"], ["#C28285", "#D69858"], ["#2F2927", "#526D82"], ["#D69858", "#526D82"]];
  function relleno(nombre, id = 0) {
    const [a, b] = COMBOS[id % COMBOS.length];
    const letra = esc((nombre || "L").trim().charAt(0).toUpperCase());
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 400'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></linearGradient></defs><rect width='400' height='400' fill='url(#g)'/><circle cx='330' cy='70' r='90' fill='#F5F3EF' opacity='.12'/><circle cx='60' cy='360' r='120' fill='#F5F3EF' opacity='.08'/><text x='50%' y='60%' text-anchor='middle' font-family='Georgia,serif' font-size='170' fill='#F5F3EF' opacity='.92'>${letra}</text></svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }
  function activarRellenos(ctx = document) {
    $$("img[data-relleno]", ctx).forEach(img => {
      const poner = () => { img.src = relleno(img.dataset.relleno, Number(img.dataset.rid) || 0); };
      img.addEventListener("error", poner, { once: true });
      if (img.complete && img.naturalWidth === 0) poner();
      img.removeAttribute("data-relleno");
    });
  }
  const imgTag = (p, extra = "") =>
    `<img src="${esc(p.img)}" alt="${esc(p.nombre)}" loading="lazy" data-relleno="${esc(p.nombre)}" data-rid="${p.id}" ${extra}>`;

  /* =========================================================
     REGISTRO DE ESTADÍSTICAS → Google Sheets (ver README)
     ========================================================= */
  function enviar(datos) {
    if (!CFG.urlReportes) return;
    try {
      fetch(CFG.urlReportes, {
        method: "POST",
        mode: "no-cors",
        keepalive: true,
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(datos)
      }).catch(() => {});
    } catch (e) {}
  }

  const resumenItem = (p, cantidad = 1, talla = "") => ({
    id: p.id, nombre: p.nombre, categoria: p.categoria, precio: p.precio, cantidad, talla
  });

  function selectorTallas(p) {
    if (!p.tallas.length || p.agotado) return "";
    const elegida = tallaElegida.get(p.id);
    return `
      <div class="tallas" data-id="${p.id}" role="group" aria-label="Elige tu talla">
        ${p.tallas.map(t => `<button class="talla" data-accion="talla" data-id="${p.id}" data-talla="${esc(t)}" aria-pressed="${t === elegida}">${esc(t)}</button>`).join("")}
      </div>`;
  }

  const vistasSesion = new Set();
  function registrar(tipo, items) {
    if (tipo === "vista") {
      const id = items[0].id;
      if (vistasSesion.has(id)) return; // una vista por producto en cada visita
      vistasSesion.add(id);
    }
    enviar({ tipo, items });
  }

  /* Envía la lista de productos para la hoja "Inventario".
     Solo se manda si cambió algo o cada 12 horas. */
  function sincronizarInventario() {
    if (!CFG.urlReportes) return;
    const lista = productos.map(p => ({
      id: p.id, nombre: p.nombre, categoria: p.categoria, precio: p.precio,
      estado: p.agotado ? "Agotado" : "Disponible"
    }));
    const firma = JSON.stringify(lista);
    const previo = leer("lumina-inventario");
    const ahora = Date.now();
    if (previo && previo.firma === firma && ahora - previo.t < 12 * 3600 * 1000) return;
    enviar({ tipo: "inventario", productos: lista });
    guardar("lumina-inventario", { firma, t: ahora });
  }

  /* =========================================================
     CONFIGURACIÓN EN EL HTML
     ========================================================= */
  function aplicarConfig() {
    $$("[data-config]").forEach(el => {
      const valor = CFG[el.dataset.config];
      if (valor) el.textContent = valor;
    });
    $$("[data-wa]").forEach(a => {
      a.href = linkWhatsApp(a.dataset.wa);
      a.target = "_blank";
      a.rel = "noopener";
    });
    $$("[data-ig]").forEach(a => { if (CFG.instagram) a.href = CFG.instagram; });
    $("#anio").textContent = new Date().getFullYear();
  }

  /* =========================================================
     HERO: collage con los primeros productos disponibles
     ========================================================= */
  function renderCollage() {
    const cont = $("#hero-collage");
    const piezas = productos.filter(p => !p.agotado).slice(0, 3);
    cont.innerHTML = piezas.map(p => `<div class="collage-pieza">${imgTag(p, 'loading="eager"')}</div>`).join("");
    activarRellenos(cont);
  }

  /* =========================================================
     FILTROS Y CATÁLOGO
     ========================================================= */
  function renderChips() {
    const categorias = ["Todas", ...new Set(productos.map(p => p.categoria))];
    $("#chips").innerHTML = categorias.map(c =>
      `<button class="chip" data-categoria="${esc(c)}" aria-pressed="${c === estado.categoria}">${esc(c)}</button>`
    ).join("");
  }

  function listaVisible() {
    const q = normalizar(estado.busqueda.trim());
    let lista = productos.filter(p =>
      (estado.categoria === "Todas" || p.categoria === estado.categoria) &&
      (!q || normalizar(`${p.nombre} ${p.descripcion} ${p.categoria}`).includes(q))
    );
    const orden = {
      "menor-precio": (a, b) => a.precio - b.precio,
      "mayor-precio": (a, b) => b.precio - a.precio,
      "nombre": (a, b) => a.nombre.localeCompare(b.nombre, "es"),
      "destacados": () => 0
    }[estado.orden];
    lista = lista.slice().sort(orden);
    // Los agotados siempre al final
    return lista.sort((a, b) => Number(a.agotado) - Number(b.agotado));
  }

  function tarjeta(p, i) {
    const boton = p.agotado
      ? `<button class="btn btn-ghost btn-sm" data-accion="avisar" data-id="${p.id}">Avisarme</button>`
      : `<button class="btn btn-miel btn-sm" data-accion="agregar" data-id="${p.id}">Agregar</button>`;
    return `
      <article class="producto reveal ${p.agotado ? "agotado" : ""}" style="--d:${Math.min(i, 8) * 60}ms">
        <div class="producto-media" data-accion="ver" data-id="${p.id}">
          ${imgTag(p)}
          <span class="producto-tag">${esc(p.categoria)}</span>
          ${p.agotado ? `<div class="sello-agotado"><span>Agotado</span></div>` : ""}
          <button class="ver-rapido" data-accion="ver" data-id="${p.id}">Vista rápida</button>
        </div>
        <div class="producto-info">
          <h3>${esc(p.nombre)}</h3>
          <p class="producto-desc">${esc(p.descripcion)}</p>
          ${selectorTallas(p)}
          <div class="producto-pie">
            <span class="precio">${precioHTML(p.precio)}</span>
            ${boton}
          </div>
        </div>
      </article>`;
  }

  function renderProductos() {
    const lista = listaVisible();
    const cont = $("#productos");
    cont.innerHTML = lista.map(tarjeta).join("");
    activarRellenos(cont);
    observarReveal(cont);
    $("#sin-resultados").hidden = lista.length > 0;
    const disp = lista.filter(p => !p.agotado).length;
    $("#contador").textContent = lista.length
      ? `${lista.length} producto${lista.length === 1 ? "" : "s"} · ${disp} disponible${disp === 1 ? "" : "s"}`
      : "";
  }

  /* =========================================================
     ANIMACIONES
     ========================================================= */
  let observador = null;
  function observarReveal(ctx = document) {
    const elementos = $$(".reveal:not(.visible)", ctx);
    if (menosMovimiento || !("IntersectionObserver" in window)) {
      elementos.forEach(el => el.classList.add("visible"));
      return;
    }
    if (!observador) {
      observador = new IntersectionObserver(entradas => {
        entradas.forEach(e => {
          if (e.isIntersecting) { e.target.classList.add("visible"); observador.unobserve(e.target); }
        });
      }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    }
    elementos.forEach(el => observador.observe(el));
  }

  // Onda al hacer clic en cualquier botón
  document.addEventListener("pointerdown", e => {
    const btn = e.target.closest(".btn");
    if (!btn || menosMovimiento) return;
    const r = btn.getBoundingClientRect();
    const tam = Math.max(r.width, r.height);
    const onda = document.createElement("span");
    onda.className = "onda";
    onda.style.cssText = `width:${tam}px;height:${tam}px;left:${e.clientX - r.left - tam / 2}px;top:${e.clientY - r.top - tam / 2}px`;
    btn.appendChild(onda);
    onda.addEventListener("animationend", () => onda.remove());
  });

  function volarAlCarrito(origenImg) {
    const destino = $("#abrir-carrito");
    if (menosMovimiento || !origenImg || !destino || !origenImg.animate) return;
    const a = origenImg.getBoundingClientRect();
    const b = destino.getBoundingClientRect();
    if (!a.width) return;
    const clon = origenImg.cloneNode();
    clon.className = "vuelo";
    clon.removeAttribute("loading");
    Object.assign(clon.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height + "px" });
    document.body.appendChild(clon);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    clon.animate([
      { transform: "translate(0,0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 80}px) scale(.45)`, opacity: .9, offset: .55 },
      { transform: `translate(${dx}px, ${dy}px) scale(.08)`, opacity: .3 }
    ], { duration: 800, easing: "cubic-bezier(.5,0,.3,1)" }).onfinish = () => clon.remove();
  }

  function rebotarBadge() {
    const badge = $("#badge-carrito");
    const btn = $("#abrir-carrito");
    [badge, btn].forEach(el => {
      el.classList.remove("salto");
      void el.offsetWidth; // reinicia la animación
      el.classList.add("salto");
    });
  }

  const ICONO_OK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>`;
  function toast(texto) {
    const t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = `${ICONO_OK}<span>${esc(texto)}</span>`;
    $("#toasts").appendChild(t);
    setTimeout(() => {
      t.classList.add("fuera");
      t.addEventListener("animationend", () => t.remove(), { once: true });
      setTimeout(() => t.remove(), 600);
    }, 2200);
  }

  /* =========================================================
     CARRITO
     ========================================================= */
  function elegirTalla(id, talla) {
    tallaElegida.set(id, talla);
    $$(`.tallas[data-id="${id}"] .talla`).forEach(b => b.setAttribute("aria-pressed", b.dataset.talla === talla));
  }

  function pedirTalla(id) {
    $$(`.tallas[data-id="${id}"]`).forEach(g => {
      g.classList.remove("falta");
      void g.offsetWidth;
      g.classList.add("falta");
    });
    toast("Primero elige tu talla 👆");
  }

  function agregar(id, boton) {
    const p = porId(id);
    if (!p || p.agotado) return;
    const talla = tallaElegida.get(id) || "";
    if (p.tallas.length && !talla) { pedirTalla(id); return; }
    const k = clave(id, talla);
    carrito.set(k, (carrito.get(k) || 0) + 1);
    guardarCarrito();
    renderCarrito();

    const img = boton?.closest(".producto, .modal-cuerpo")?.querySelector("img");
    volarAlCarrito(img);
    if (boton?.closest("#modal")) cerrarModal();
    setTimeout(rebotarBadge, menosMovimiento ? 0 : 650);

    if (boton && !boton.classList.contains("ok")) {
      const original = boton.innerHTML;
      boton.classList.add("ok");
      boton.innerHTML = `${ICONO_OK} Listo`;
      setTimeout(() => { boton.classList.remove("ok"); boton.innerHTML = original; }, 1200);
    }
    toast(`${p.nombre}${talla ? " · talla " + talla : ""} agregado a tu pedido`);
    registrar("carrito", [resumenItem(p, 1, talla)]);
  }

  function cambiarCantidad(k, cambio) {
    if (!carrito.has(k)) return;
    const nueva = carrito.get(k) + cambio;
    if (nueva <= 0) {
      const li = $$(".item").find(el => el.dataset.clave === k);
      carrito.delete(k);
      guardarCarrito();
      if (li && !menosMovimiento) {
        li.classList.add("saliendo");
        li.addEventListener("animationend", renderCarrito, { once: true });
        actualizarTotales();
        return;
      }
    } else {
      carrito.set(k, nueva);
      guardarCarrito();
    }
    renderCarrito();
  }

  // Recorre el carrito con el producto y la talla de cada línea
  function lineas() {
    return [...carrito].map(([k, cant]) => {
      const { id, talla } = leerClave(k);
      return { k, cant, talla, p: porId(id) };
    }).filter(l => l.p);
  }

  const guardarCarrito = () => guardar("lumina-carrito", [...carrito]);

  function cargarCarrito() {
    const datos = leer("lumina-carrito");
    if (!Array.isArray(datos)) return;
    datos.forEach(([k, cant]) => {
      const { id, talla } = leerClave(k);
      const p = porId(id);
      if (!p || p.agotado || !(cant > 0)) return;
      if (p.tallas.length && !p.tallas.includes(talla)) return;
      carrito.set(clave(id, talla), cant);
    });
  }

  function actualizarTotales() {
    let total = 0, unidades = 0;
    lineas().forEach(({ p, cant }) => { total += p.precio * cant; unidades += cant; });
    $("#total").textContent = formatear(total);
    $("#badge-carrito").textContent = unidades;
    $("#pedir").disabled = unidades === 0;
    $("#vaciar").disabled = unidades === 0;
  }

  function renderCarrito() {
    const ul = $("#lista-carrito");
    if (carrito.size === 0) {
      ul.innerHTML = `
        <li class="carrito-vacio">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12l-1.2 11.2a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6 7Z"/><path d="M9 7V6a3 3 0 0 1 6 0v1"/></svg>
          <p>Tu pedido está vacío por ahora.</p>
          <button class="btn btn-azul btn-sm" data-accion="ir-catalogo">Ver catálogo</button>
        </li>`;
    } else {
      ul.innerHTML = lineas().map(({ k, cant, talla, p }) => `
          <li class="item" data-clave="${esc(k)}">
            ${imgTag(p)}
            <div>
              <strong>${esc(p.nombre)}</strong>
              ${talla ? `<span class="item-talla">Talla ${esc(talla)}</span>` : ""}
              <small>${formatear(p.precio)} c/u</small>
            </div>
            <div class="cantidad">
              <button data-accion="menos" data-clave="${esc(k)}" aria-label="Quitar uno">−</button>
              <span>${cant}</span>
              <button data-accion="mas" data-clave="${esc(k)}" aria-label="Agregar uno">+</button>
            </div>
          </li>`).join("");
      activarRellenos(ul);
    }
    actualizarTotales();
  }

  function abrirCarrito() {
    const capa = $("#capa"), drawer = $("#drawer");
    capa.hidden = false;
    requestAnimationFrame(() => capa.classList.add("visible"));
    drawer.classList.add("abierto");
    drawer.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    setTimeout(() => $("#cerrar-carrito").focus(), 50);
  }

  function cerrarCarrito() {
    const capa = $("#capa"), drawer = $("#drawer");
    capa.classList.remove("visible");
    drawer.classList.remove("abierto");
    drawer.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    setTimeout(() => { capa.hidden = true; }, 350);
    $("#abrir-carrito").focus({ preventScroll: true });
  }

  function vaciar() {
    carrito.clear();
    guardarCarrito();
    renderCarrito();
    toast("Pedido vaciado");
  }

  function pedirPorWhatsApp() {
    if (carrito.size === 0) return;
    let mensaje = `Hola ${CFG.marca || ""}, quiero hacer este pedido:\n\n`;
    let total = 0;
    const items = [];
    lineas().forEach(({ p, cant, talla }) => {
      const sub = p.precio * cant;
      total += sub;
      mensaje += `• ${p.nombre}${talla ? " (talla " + talla + ")" : ""} x${cant} = ${formatear(sub)}\n`;
      items.push(resumenItem(p, cant, talla));
    });
    mensaje += `\nTotal: ${formatear(total)}\n`;
    mensaje += "Entrega: por confirmar\nMétodo de pago: por confirmar";
    registrar("cotizacion", items);
    window.open(linkWhatsApp(mensaje), "_blank", "noopener");
  }

  function avisar(id) {
    const p = porId(id);
    if (!p) return;
    registrar("consulta", [resumenItem(p, 1)]);
    window.open(linkWhatsApp(`Hola ${CFG.marca || ""}, vi que "${p.nombre}" está agotado. ¿Me avisas cuando vuelva a estar disponible?`), "_blank", "noopener");
  }

  /* =========================================================
     VISTA RÁPIDA (modal)
     ========================================================= */
  function verProducto(id) {
    const p = porId(id);
    const modal = $("#modal");
    if (!p || !modal) return;
    $("#modal-cuerpo").innerHTML = `
      <div class="modal-media ${p.agotado ? "agotado" : ""}">
        ${imgTag(p, 'loading="eager"')}
        ${p.agotado ? `<div class="sello-agotado"><span>Agotado</span></div>` : ""}
      </div>
      <div class="modal-info">
        <p class="kicker">${esc(p.categoria)}</p>
        <h2>${esc(p.nombre)}</h2>
        <span class="precio">${precioHTML(p.precio)}</span>
        <p>${esc(p.descripcion)}</p>
        ${p.tallas.length && !p.agotado ? `<p class="etiqueta-tallas">Elige tu talla</p>${selectorTallas(p)}` : ""}
        <div class="modal-acciones">
          ${p.agotado
            ? `<button class="btn btn-miel" data-accion="avisar" data-id="${p.id}">Avisarme cuando vuelva</button>`
            : `<button class="btn btn-miel" data-accion="agregar" data-id="${p.id}">Agregar a mi pedido</button>
               <a class="btn btn-ghost" href="${linkWhatsApp(`Hola, quiero personalizar "${p.nombre}"`)}" target="_blank" rel="noopener">Personalizar por WhatsApp</a>`}
        </div>
      </div>`;
    activarRellenos($("#modal-cuerpo"));
    if (typeof modal.showModal === "function") modal.showModal();
    else modal.setAttribute("open", "");
    registrar("vista", [resumenItem(p, 1)]);
  }

  function cerrarModal() {
    const modal = $("#modal");
    if (modal.open) modal.close ? modal.close() : modal.removeAttribute("open");
  }

  /* =========================================================
     EVENTOS
     ========================================================= */
  document.addEventListener("click", e => {
    const el = e.target.closest("[data-accion]");
    if (!el) return;
    const id = Number(el.dataset.id);
    switch (el.dataset.accion) {
      case "agregar": e.stopPropagation(); agregar(id, el); break;
      case "ver": e.stopPropagation(); verProducto(id); break;
      case "avisar": avisar(id); break;
      case "talla": e.stopPropagation(); elegirTalla(id, el.dataset.talla); break;
      case "mas": cambiarCantidad(el.dataset.clave, 1); break;
      case "menos": cambiarCantidad(el.dataset.clave, -1); break;
      case "ir-catalogo": cerrarCarrito(); $("#catalogo").scrollIntoView({ behavior: "smooth" }); break;
    }
  });

  $("#chips").addEventListener("click", e => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    estado.categoria = chip.dataset.categoria;
    $$(".chip").forEach(c => c.setAttribute("aria-pressed", c === chip));
    renderProductos();
  });

  let temporizador;
  $("#buscar").addEventListener("input", e => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => { estado.busqueda = e.target.value; renderProductos(); }, 180);
  });
  $("#ordenar").addEventListener("change", e => { estado.orden = e.target.value; renderProductos(); });
  $("#limpiar-filtros").addEventListener("click", () => {
    estado.categoria = "Todas"; estado.busqueda = ""; $("#buscar").value = "";
    renderChips(); renderProductos();
  });

  $("#abrir-carrito").addEventListener("click", abrirCarrito);
  $("#cerrar-carrito").addEventListener("click", cerrarCarrito);
  $("#capa").addEventListener("click", cerrarCarrito);
  $("#vaciar").addEventListener("click", vaciar);
  $("#pedir").addEventListener("click", pedirPorWhatsApp);
  $("#cerrar-modal").addEventListener("click", cerrarModal);
  $("#modal").addEventListener("click", e => { if (e.target.id === "modal") cerrarModal(); });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && $("#drawer").classList.contains("abierto")) cerrarCarrito();
  });

  window.addEventListener("scroll", () => {
    $("#nav").classList.toggle("con-sombra", window.scrollY > 10);
  }, { passive: true });

  /* =========================================================
     INICIO
     ========================================================= */
  aplicarConfig();
  cargarCarrito();
  renderCollage();
  renderChips();
  renderProductos();
  renderCarrito();
  observarReveal();
  sincronizarInventario();
})();
