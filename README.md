# Lúmina Taller · Catálogo web

Página de catálogo estática con selector de tallas que funciona en **GitHub Pages**: catálogo con filtros y buscador, pedidos por WhatsApp, sello de **AGOTADO** y reportes en Excel a tu correo.

## Archivos

| Archivo | Para qué sirve | ¿Lo editas? |
|---|---|---|
| `config.js` | Nombre, WhatsApp, Instagram, pagos y la URL de reportes | ✅ Sí |
| `productos.js` | Productos, precios, fotos y **agotados** | ✅ Sí |
| `index.html` | Estructura y textos de la página | Solo para cambiar textos |
| `styles.css` | Diseño, colores y animaciones | No hace falta |
| `script.js` | Funcionamiento de la tienda | No |
| `google-apps-script/Codigo.gs` | Reportes en Excel (se pega en Google, **no** se usa en GitHub) | Solo el correo |
| `assets/images/` | Fotos de productos y `logo.png` | ✅ Sube aquí tus fotos |

---

## 1. Marcar un producto como AGOTADO

En `productos.js`, cada producto tiene esta línea:

```js
// agotado: true,
```

**Bórrale las dos barras `//`** y guarda:

```js
agotado: true,
```

Listo: aparece el sello **AGOTADO** sobre la foto, la imagen se pone en gris, el precio queda tachado y el botón cambia a **"Avisarme"** (le escribe a tu WhatsApp preguntando cuándo vuelve). Los agotados se mueven solos al final del catálogo.

Para reactivarlo, vuelve a ponerle `//` delante.

> Desde GitHub puedes hacerlo sin descargar nada: abre `productos.js` → ícono del lápiz ✏️ → edita → **Commit changes**. En 1–2 minutos se actualiza la página.

## 2. Tus datos y productos

1. En `config.js` cambia `whatsapp` (con 57 delante, sin espacios ni `+`) e `instagram`.
2. En `productos.js` cambia los productos de ejemplo por los tuyos. Las categorías de los filtros se crean solas.
3. Sube las fotos a `assets/images/` con el mismo nombre que pusiste en `img`. Ideal: cuadradas, 800×800 px, en `.jpg` o `.webp`. Mientras no haya foto, se muestra una tarjeta con la inicial en los colores de la marca.
4. Las tallas de cada prenda se escriben en `tallas: ["S", "M", "L"]`. Si una prenda no lleva talla, borra esa línea.
5. Tu logo va en `assets/images/logo.png`.

## 3. Publicar en GitHub Pages

1. Crea un repositorio en GitHub (por ejemplo `lumina-taller`), público.
2. **Add file → Upload files** y arrastra todo el contenido de esta carpeta (con `index.html` en la raíz).
3. **Settings → Pages → Branch: `main` / `(root)` → Save.**
4. En 1–2 minutos queda en `https://TU-USUARIO.github.io/lumina-taller/`.

## 4. Reportes en Excel a tu correo (opcional, gratis)

GitHub Pages solo muestra archivos: no puede guardar datos ni enviar correos. Por eso usamos **Google Apps Script** como "ayudante" gratuito con tu cuenta de Gmail.

La página registra, sin datos personales de los clientes: **vistas** (vista rápida), **agregados al pedido**, **pedidos enviados por WhatsApp** y **consultas por agotados**. Cada lunes te llega un `.xlsx` con 2 hojas:

1. **Más vistos y cotizados**: ranking de los últimos 7 días por puntaje (vista = 1, agregado = 3, unidad pedida = 5, consulta = 2).
2. **Inventario**: todos los productos con estado *Disponible* / *Agotado*.

**Pasos:**

1. Crea una **Hoja de cálculo de Google** nueva (ej. "Lúmina – Estadísticas").
2. **Extensiones → Apps Script.** Borra lo que haya y pega todo `google-apps-script/Codigo.gs`.
3. Cambia `CORREO_DESTINO` por tu correo. Guarda 💾.
4. **Implementar → Nueva implementación → tipo: Aplicación web.**
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier persona**
   - Implementar → autoriza los permisos con tu cuenta (si sale "Google no verificó esta app": *Configuración avanzada → Ir a…*; es tu propio script).
5. Copia la URL que termina en `/exec` y pégala en `config.js` → `urlReportes`.
6. En el editor de Apps Script elige la función **`activarReporteSemanal`** y dale ▶ **Ejecutar** una vez.
7. Para probar ya: ejecuta **`enviarReporte`** y revisa tu correo.

**Notas:**
- El inventario se envía a la hoja cuando alguien abre la página después de un cambio. Abre tú la página después de editar `productos.js`.
- Si cambias `Codigo.gs` después, usa **Implementar → Gestionar implementaciones → editar → Nueva versión** para que la URL siga siendo la misma.
- Para recibirlo a diario en vez de semanal, cambia en `activarReporteSemanal` la línea `.onWeekDay(...)` por `.everyDays(1)` y vuelve a ejecutarla.
