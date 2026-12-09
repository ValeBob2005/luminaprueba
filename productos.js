/* =========================================================
   CATÁLOGO DE LÚMINA TALLER

   ➜ PARA MARCAR UN PRODUCTO COMO AGOTADO:
     Busca la línea   // agotado: true,
     y bórrale las dos barras del inicio:   agotado: true,
     Guarda y sube el archivo. Aparecerá el sello "AGOTADO" sobre la foto
     y el botón cambiará a "Avisarme".

   ➜ PARA QUE VUELVA A ESTAR DISPONIBLE:
     Ponle otra vez las dos barras:   // agotado: true,

   ➜ TALLAS:
     Escribe las tallas entre comillas, separadas por comas.
     El cliente tiene que elegir una antes de agregar al carrito.
     Si un producto no tiene tallas, borra la línea "tallas".

   ➜ PARA AGREGAR UN PRODUCTO:
     Copia un bloque completo { ... }, pégalo al final y cámbiale el id
     (un número que no se repita), el nombre, el precio y la foto.

   Las fotos van en la carpeta assets/images/ (ideal: cuadradas, 800×800 px).
   Las categorías de los filtros se crean solas a partir de "categoria".
   ========================================================= */

const PRODUCTOS = [
  {
    id: 1,
    nombre: "Pijama Sweet Deer",
    descripcion: "Conjunto infantil de manga larga en algodón suave, con estampado de venadito y botones en el hombro.",
    precio: 70000,
    categoria: "Niños",
    tallas: ["2", "4", "6", "8"],
    img: "assets/images/pijama-sweet-deer.jpg",
    // agotado: true,
  },
  {
    id: 2,
    nombre: "Camiseta oversize beige",
    descripcion: "Camiseta de algodón, corte amplio y estampado frontal a color.",
    precio: 60000,
    categoria: "Camisetas",
    tallas: ["S", "M", "L", "XL"],
    img: "assets/images/camiseta-beige.jpg",
    // agotado: true,
  },
];
