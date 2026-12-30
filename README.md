# Boletera

Una boletera de conciertos con estilo de cartel impreso, donde se puede ver cómo viaja cada compra por el sistema.

![Cartelera de Boletera: el título en letras azules gigantes, el buscador, el filtro por ciudad y cuatro carteles ilustrados de distintos eventos](docs/capturas/01-cartelera.webp)

Este es el front, hecho con Angular: desde aquí se eligen los boletos, se apartan, se pagan y se reciben con su código QR. Se conecta con [boletera-api](https://github.com/richmtx/API-BOLETOS), una API en NestJS que lleva los eventos, las órdenes, los pagos y los correos. Es una demostración de portafolio: los eventos son ficticios y los pagos usan el modo de prueba de Stripe, así que no hay cobros reales.

## Recorrido de una compra

Las capturas usan compradores y órdenes inventados. Las dos primeras son de una compra de 2 boletos y las demás, de otra de 3.

### 1. Elegir los boletos

![Página del Festival Raíz y Viento con su cartel, los datos del evento, 2 boletos elegidos y el formulario lleno con un nombre y un correo de ejemplo](docs/capturas/02-evento.webp)

Cada evento tiene su página, con los boletos disponibles al día. Se pueden elegir hasta 10 por compra, y la pila de boletos crece con la cantidad.

### 2. Apartarlos

![Orden con el título "Tus boletos están apartados", un contador grande en 14:16, el botón para pagar 2,900 pesos y el resumen de la compra](docs/capturas/03-orden-apartada.webp)

Los boletos salen de la venta mientras corre el contador, que por defecto da 15 minutos. El pago se hace en la página de Stripe; si el tiempo se acaba, los boletos vuelven a la venta.

### 3. Imprimirlos

![Una taquilla roja con focos amarillos imprime un boleto azul, que va saliendo por la ranura](docs/capturas/04-taquilla-imprimiendo.webp)

Cuando se confirma el pago, una taquilla imprime el boleto. Después se arranca jalándolo o con un botón.

### 4. Verlos

![Tres boletos del mismo concierto en abanico, cada uno de un color, con botones para cambiar de boleto, voltearlo y guardarlo](docs/capturas/05-boletos-abanico.webp)

Los boletos se abren en abanico. Se pueden recorrer con las flechas, el teclado o el dedo, y cada uno se guarda como imagen PNG.

### 5. Usar el QR

![Reverso de un boleto con su código QR, el código escrito debajo y la indicación "Enseña este código en la entrada"](docs/capturas/06-boleto-reverso-qr.webp)

Al voltear un boleto aparece su código único, en QR y en texto.

## Detrás de cámaras

![Tablero con forma de línea de metro y seis estaciones: Apartado, Pago, Aviso de Stripe, Cola, Boletos y Correo. Abajo dice que el correo falló 3 veces y se recuperó solo en 37 segundos](docs/capturas/07-detras-de-camaras.webp)

Cada orden tiene un tablero que muestra su recorrido como una línea de metro, desde que se apartan los boletos hasta que sale el correo. Cada estación indica la hora y el tiempo que pasó desde la anterior, y al tocarla explica qué hace y qué problema evita.

**Avisos en vivo.** La API guarda cada paso en una bitácora y lo transmite con Server-Sent Events. Al conectarse, el tablero recibe primero los pasos guardados y luego los nuevos. Si la API rechaza el canal, consulta la bitácora cada 3 segundos. Como varios pasos pueden ocurrir en milisegundos, la animación va más lenta, pero los tiempos anotados son los reales.

**Reintentos.** Antes de pagar se puede activar "Simular una falla del correo", que hace fallar los primeros 3 envíos. El tablero marca la estación como fuera de servicio, cuenta los segundos para el siguiente intento y lleva la cuenta de los que fallaron. La cola espera 5, 10 y 20 segundos, y el cuarto intento sale sin que nadie intervenga. El pago y los boletos no se afectan, porque el correo va en su propia cola.

## En el celular

<p align="center">
  <img src="docs/capturas/08-celular-cartelera.webp" width="32%" alt="Cartelera en un celular, con el buscador arriba y el primer cartel debajo">
  <img src="docs/capturas/09-celular-boletos.webp" width="32%" alt="Boletos en un celular, en vertical y en abanico, con los controles debajo">
  <img src="docs/capturas/10-celular-detras-de-camaras.webp" width="32%" alt="Detrás de cámaras en un celular, con la línea de metro en vertical y el resumen de las fallas del correo">
</p>

## Detalles técnicos

- **Carteles dibujados con código.** No hay imágenes de los eventos. La página deduce el tipo de evento por las palabras de su nombre y descripción, y lo dibuja en SVG con una de siete familias: rock, boleros, teatro, comedia, festival, conferencia o general. Las tintas se enciman como en una serigrafía.
- **Cada evento obtiene siempre el mismo cartel.** El id del evento es la semilla de un generador de números pseudoaleatorios, así que el dibujo se repite en cada visita. La API usa la misma lógica para el cartel del correo, y una prueba compara los dibujos con valores de referencia compartidos.
- **Títulos que llenan el ancho.** Un algoritmo reparte el nombre en líneas y calcula el tamaño de cada una con los anchos reales de la tipografía, como en un cartel de tipos de madera.
- **Conexión en vivo que se recupera.** Los pasos repetidos se descartan por su id. Con la pestaña oculta, el tablero se desconecta y se detiene; al volver, se pone al día con el historial.
- **Animación con resortes.** La taquilla, el papel y el abanico se mueven con un motor propio, sin librerías de animación. Usa un solo `requestAnimationFrame`, cambia solo `transform` y `opacity`, y descansa cuando nada se mueve.
- **Accesibilidad.** Se respeta la preferencia de movimiento reducido, los gestos tienen un botón equivalente y los cambios importantes se anuncian a los lectores de pantalla. Las estaciones muestran su estado con palabras, no solo con color, y el foco pasa al control correcto cuando otro desaparece.

## Tecnologías

| Tecnología | Versión | Para qué se usa |
| --- | --- | --- |
| Angular | ^22.3.0 | Interfaz, rutas y formularios |
| TypeScript | ~6.0.2 | Lenguaje |
| RxJS | ~7.8.0 | Peticiones y consultas periódicas |
| uqr | ^0.1.3 | Códigos QR |
| League Gothic y Archivo (Fontsource) | ^6.0.1 | Tipografías |
| Vitest | ^5.0.0 | Pruebas |
| jsdom | ^31.0.0 | Navegador simulado para las pruebas |
| Prettier | ^3.8.1 | Formato del código |

Los estilos están escritos en SCSS, sin librerías de componentes.

## Cómo ejecutarlo

### Requisitos

- Node.js 22.22.3 o posterior de la versión 22, 24.15 o posterior de la 24, o 26 en adelante.
- npm.
- [boletera-api](https://github.com/richmtx/API-BOLETOS) encendida en `http://localhost:3000`. Sin ella, el sitio abre pero no puede mostrar eventos.

La API necesita:

- MySQL, con los datos de conexión en `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` y `DB_NAME`.
- Redis, que por defecto busca en `127.0.0.1:6379`.
- Una cuenta de Stripe en modo de prueba, con `STRIPE_SECRET_KEY` y `STRIPE_WEBHOOK_SECRET`. Si la clave no es de prueba, la API no arranca.
- Stripe CLI, para reenviar a la API los avisos de pago: `stripe listen --events checkout.session.completed --forward-to localhost:3000/webhooks/stripe`. Sin este comando, los pagos no se confirman.
- Un servidor de correo local como Mailpit, que por defecto busca en `127.0.0.1:1025`.

Con eso listo, sus comandos `npm run migration:run`, `npm run seed` y `npm run start:dev` crean las tablas, cargan los eventos de ejemplo y la encienden. Consulta también [su README](https://github.com/richmtx/API-BOLETOS#readme).

### Instalación

```bash
git clone https://github.com/richmtx/WEB-BOLETERA.git
cd WEB-BOLETERA
npm install
npm start
```

El sitio queda en [http://localhost:4200](http://localhost:4200). Si tu API usa otra dirección, cámbiala en [`environment.development.ts`](src/environments/environment.development.ts).

### Pruebas y compilación

```bash
npm test
npm run build
```

`npm test` se queda atento a los cambios; para correr las pruebas una sola vez, usa `npm test -- --watch=false`. La compilación queda en `dist/`.

## Estructura de carpetas

```text
src/
├── app/
│   ├── cartel/          Dibujo de los carteles, títulos y boletos
│   ├── cartelera/       Portada, buscador y acomodo de los carteles
│   ├── compartidos/     Piezas que usan varias páginas
│   ├── modelos/         Tipos de los datos de la API
│   ├── paginas/
│   │   ├── detalle-evento/      Página del evento y formulario
│   │   ├── orden/               Apartado, pago y boletos
│   │   ├── detras-de-camaras/   Tablero en vivo
│   │   └── no-encontrada/       Página de error 404
│   ├── pruebas/         Datos y ayudas para las pruebas
│   ├── servicios/       Comunicación con la API
│   └── utilidades/      Fechas, precios, filtros y contador
└── environments/        Dirección de la API
public/                  Texturas e ícono
docs/capturas/           Imágenes de este README
```

## Autor

Ricardo Martínez · [github.com/richmtx](https://github.com/richmtx)
