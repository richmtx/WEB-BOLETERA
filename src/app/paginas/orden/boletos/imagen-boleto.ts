import { DOCUMENT, inject, Injectable } from '@angular/core';
import { Capa, Tinta } from '../../../cartel/diseno-cartel';
import { LineaTitular } from '../../../cartel/titular';
import { calcularQr, MARGEN_QR, trazarQr } from './codigo-qr';
import { MedidasBoleto, trazarContorno } from './contorno';
import { altoDeLinea, DatosBoleto, elegirLuz, medirLineas } from './datos-boleto';
import { trazarRayos } from './fondo-escenario';
import { cargarTipografias, TEXTURA, traerImagen } from './recursos';

const ANCHO = 1080;
const ALTO = 1920;

const HOJA: MedidasBoleto = { ancho: 1016, alto: 1856, corte: 1096, orilla: 5, mordida: 24, mordidas: 11, muesca: 34 };
/** Zona impresa arriba del talón, dentro de la hoja */
const ZONA = { x: 40, y: 58, ancho: 936, abajo: 1050 };
const AIRE = 40;
/** Píxeles enteros por módulo, para que el QR salga nítido */
const MODULO = 19;

type Pincel = CanvasRenderingContext2D;

/** Dibuja el boleto completo, frente y QR juntos, en un PNG vertical para el teléfono. */
@Injectable({ providedIn: 'root' })
export class ImagenBoleto {
  private readonly documento = inject(DOCUMENT);

  async guardar(datos: DatosBoleto, archivo: string): Promise<void> {
    const url = URL.createObjectURL(await this.crear(datos));
    const enlace = this.documento.createElement('a');
    enlace.href = url;
    enlace.download = archivo;
    enlace.click();
    // Se libera después, para no cortar la descarga.
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }

  async crear(datos: DatosBoleto): Promise<Blob> {
    const estilo = getComputedStyle(this.documento.documentElement);
    const letraCartel = estilo.getPropertyValue('--letra-cartel').trim();
    const letraDatos = estilo.getPropertyValue('--letra-datos').trim();
    const tinta = (nombre: Tinta) => estilo.getPropertyValue(`--tinta-${nombre}`).trim();

    const [desgaste] = await Promise.all([
      traerImagen(this.documento, TEXTURA),
      cargarTipografias(this.documento, datos),
    ]);

    const { lienzo, pincel } = this.crearLienzo(ANCHO, ALTO);
    this.imprimirFondo(pincel, tinta(elegirLuz(datos.diseno)), tinta('negro'));
    pincel.translate((ANCHO - HOJA.ancho) / 2, (ALTO - HOJA.alto) / 2);

    const contorno = new Path2D(trazarContorno(HOJA));
    pincel.fillStyle = tinta(datos.tinta);
    pincel.fill(contorno);
    pincel.strokeStyle = tinta('negro');
    pincel.lineWidth = 9;
    pincel.lineJoin = 'round';
    pincel.stroke(contorno);

    const cartel = (px: number) => `400 ${px}px ${letraCartel}`;
    const letra = (px: number, peso = 400) => `${peso} ${px}px ${letraDatos}`;
    this.imprimirFrente(pincel, datos, { tinta, cartel, letra, desgaste });
    this.imprimirTalon(pincel, datos, { tinta, cartel, letra });

    return new Promise((resolver, rechazar) =>
      lienzo.toBlob(
        (blob) => (blob ? resolver(blob) : rechazar(new Error('El navegador no pudo crear la imagen'))),
        'image/png',
      ),
    );
  }

  /** La misma sala a oscuras del escenario, con sus rayos. */
  private imprimirFondo(pincel: Pincel, luz: string, negro: string): void {
    pincel.fillStyle = negro;
    pincel.fillRect(0, 0, ANCHO, ALTO);
    pincel.globalAlpha = 0.34;
    pincel.fillStyle = luz;
    pincel.fill(new Path2D(trazarRayos(ANCHO / 2, ALTO / 2, 1200)));
    pincel.globalAlpha = 1;
  }

  private imprimirFrente(
    pincel: Pincel,
    datos: DatosBoleto,
    { tinta, cartel, letra, desgaste }: Utiles & { desgaste: CanvasImageSource },
  ): void {
    const { x, y, ancho, abajo } = ZONA;
    const util = ancho - AIRE * 2;
    const hondo = 62;

    // De abajo hacia arriba: el lugar y el nombre deciden cuánto queda para el arte.
    pincel.font = letra(39, 700);
    const recinto = partirTexto(pincel, datos.recinto, util);
    pincel.font = letra(39);
    const ciudad = partirTexto(pincel, datos.ciudad, util);
    const altoLugar = (recinto.length + ciudad.length) * 49;
    const separacion = datos.vertical.secundario.length ? util * 0.05 : 0;
    const altoNombre =
      ((medirLineas(datos.vertical.principal) + medirLineas(datos.vertical.secundario)) * util) / 100 + separacion;
    const panelY = abajo - altoLugar - altoNombre - hondo - 92;

    this.imprimirArte(pincel, datos, { x, y, ancho, alto: panelY + hondo - y }, tinta, desgaste);

    pincel.fillStyle = tinta(datos.tinta);
    pincel.beginPath();
    datos.diseno.corte.forEach(([avance, hondura]) =>
      pincel.lineTo(x + avance * ancho, panelY + hondura * hondo),
    );
    pincel.lineTo(x + ancho, abajo);
    pincel.lineTo(x, abajo);
    pincel.fill();
    pincel.strokeStyle = tinta('negro');
    pincel.lineWidth = 8;
    pincel.strokeRect(x, y, ancho, abajo - y);

    pincel.fillStyle = tinta(datos.letra);
    let cursor = panelY + hondo + 32;
    cursor = escribirTitular(pincel, datos.vertical.principal, x + AIRE, cursor, util, cartel);
    if (datos.vertical.secundario.length) {
      pincel.fillRect(x + AIRE, cursor + separacion / 2 - 4, util, 8);
      cursor = escribirTitular(pincel, datos.vertical.secundario, x + AIRE, cursor + separacion, util, cartel);
    }
    cursor += 58;
    for (const [lineas, peso] of [[recinto, 700], [ciudad, 400]] as const) {
      pincel.font = letra(39, peso);
      for (const linea of lineas) {
        pincel.fillText(linea, x + AIRE, cursor);
        cursor += 49;
      }
    }

    if (datos.fecha) this.imprimirFecha(pincel, datos.fecha, { tinta, cartel, letra });
  }

  /** Cada pasada se dibuja aparte y se encima con multiply, igual que en el cartel. */
  private imprimirArte(
    pincel: Pincel,
    { diseno }: DatosBoleto,
    caja: { x: number; y: number; ancho: number; alto: number },
    tinta: Utiles['tinta'],
    desgaste: CanvasImageSource,
  ): void {
    const { lienzo, pincel: arte } = this.crearLienzo(caja.ancho, Math.ceil(caja.alto));
    arte.fillStyle = tinta(diseno.fondo);
    arte.fillRect(0, 0, lienzo.width, lienzo.height);
    const escala = Math.max(lienzo.width / 400, lienzo.height / 600) * 1.03;
    diseno.capas.forEach((capa: Capa) => {
      const { lienzo: pasada, pincel: trazo } = this.crearLienzo(lienzo.width, lienzo.height);
      trazo.translate(lienzo.width / 2, lienzo.height / 2);
      trazo.scale(escala, escala);
      trazo.translate(-200, -300);
      for (const forma of capa.formas) {
        const camino = new Path2D(forma.d);
        if (forma.trazo) {
          trazo.strokeStyle = tinta(forma.tinta);
          trazo.lineWidth = forma.trazo;
          trazo.stroke(camino);
        } else {
          trazo.fillStyle = tinta(forma.tinta);
          trazo.fill(camino, 'evenodd');
        }
      }
      arte.globalCompositeOperation = capa.opaca ? 'source-over' : 'multiply';
      arte.drawImage(pasada, 0, 0);
    });
    arte.globalCompositeOperation = 'source-over';
    for (let x = 0; x < lienzo.width; x += 840) {
      for (let y = 0; y < lienzo.height; y += 840) arte.drawImage(desgaste, x, y, 840, 840);
    }
    pincel.drawImage(lienzo, caja.x, caja.y);
  }

  private imprimirFecha(
    pincel: Pincel,
    fecha: NonNullable<DatosBoleto['fecha']>,
    { tinta, cartel, letra }: Utiles,
  ): void {
    const pie = `${fecha.mes} ${fecha.anio}`.toUpperCase();
    pincel.font = letra(37, 700);
    const ancho = Math.max(pincel.measureText(pie).width + 56, 230);
    const x = ZONA.x + ZONA.ancho - ancho;
    const centro = x + ancho / 2;
    pincel.fillStyle = tinta('negro');
    pincel.fillRect(x, ZONA.y, ancho, 294);
    pincel.fillStyle = tinta('papel');
    pincel.textAlign = 'center';
    pincel.fillText(fecha.diaSemana.toUpperCase(), centro, ZONA.y + 50);
    pincel.fillText(pie, centro, ZONA.y + 264);
    pincel.font = cartel(200);
    pincel.fillText(fecha.dia, centro, ZONA.y + 222);
    pincel.textAlign = 'left';
  }

  private imprimirTalon(pincel: Pincel, datos: DatosBoleto, { tinta, cartel, letra }: Utiles): void {
    pincel.save();
    pincel.strokeStyle = tinta(datos.letra);
    pincel.lineWidth = 8;
    pincel.setLineDash([20, 22]);
    pincel.beginPath();
    pincel.moveTo(62, HOJA.corte);
    pincel.lineTo(HOJA.ancho - 56, HOJA.corte);
    pincel.stroke();
    pincel.restore();

    const modulos = calcularQr(datos.codigo);
    const lado = (modulos.length + MARGEN_QR * 2) * MODULO;
    const x = ZONA.x;
    const y = 1150;
    pincel.fillStyle = '#fff';
    pincel.fillRect(x, y, lado, lado);
    pincel.save();
    pincel.translate(x, y);
    pincel.scale(MODULO, MODULO);
    pincel.fillStyle = '#000';
    pincel.fill(new Path2D(trazarQr(modulos)));
    pincel.restore();

    pincel.fillStyle = tinta(datos.letra);
    const columna = x + lado + 38;
    const hueco = ZONA.x + ZONA.ancho - columna;
    const dato = (titulo: string, valor: string, arriba: number) => {
      pincel.font = letra(37, 700);
      pincel.fillText(titulo, columna, arriba + 34);
      pincel.font = cartel(184);
      const tamano = Math.min(184, (184 * hueco) / pincel.measureText(valor).width);
      pincel.font = cartel(tamano);
      pincel.fillText(valor, columna, arriba + 64 + tamano * 0.73);
    };
    dato('Boleto', datos.cual.toUpperCase(), y + 10);
    if (datos.fecha) dato('Hora', datos.fecha.hora, y + 300);

    pincel.font = letra(100, 700);
    const tamano = (100 * ZONA.ancho) / pincel.measureText(datos.codigo).width;
    pincel.font = letra(Math.min(86, tamano), 700);
    pincel.fillText(datos.codigo, x, y + lado + 94);
  }

  private crearLienzo(ancho: number, alto: number): { lienzo: HTMLCanvasElement; pincel: Pincel } {
    const lienzo = this.documento.createElement('canvas');
    lienzo.width = ancho;
    lienzo.height = alto;
    const pincel = lienzo.getContext('2d');
    if (!pincel) throw new Error('El navegador no permite dibujar la imagen');
    return { lienzo, pincel };
  }
}

interface Utiles {
  tinta: (nombre: Tinta) => string;
  cartel: (px: number) => string;
  letra: (px: number, peso?: number) => string;
}

/** Escribe las líneas del nombre y devuelve dónde termina la última. */
function escribirTitular(
  pincel: Pincel,
  lineas: readonly LineaTitular[],
  x: number,
  y: number,
  ancho: number,
  cartel: Utiles['cartel'],
): number {
  for (const linea of lineas) {
    const tamano = (linea.tamano * ancho) / 100;
    const alto = altoDeLinea(linea) * tamano;
    pincel.font = cartel(tamano);
    pincel.fillText(linea.texto.toUpperCase(), x, y + alto - tamano * 0.06);
    y += alto;
  }
  return y;
}

/** Parte un texto en renglones que caben; una palabra larguísima se corta por letras. */
export function partirTexto(
  pincel: Pick<Pincel, 'measureText'>,
  texto: string,
  ancho: number,
): string[] {
  const cabe = (renglon: string) => pincel.measureText(renglon).width <= ancho;
  const renglones: string[] = [];
  let actual = '';
  for (const palabra of texto.split(/\s+/).filter(Boolean)) {
    if (cabe(actual ? `${actual} ${palabra}` : palabra)) {
      actual = actual ? `${actual} ${palabra}` : palabra;
      continue;
    }
    if (actual) renglones.push(actual);
    actual = '';
    for (const letra of palabra) {
      if (actual && !cabe(actual + letra)) {
        renglones.push(actual);
        actual = '';
      }
      actual += letra;
    }
  }
  return actual ? [...renglones, actual] : renglones;
}
