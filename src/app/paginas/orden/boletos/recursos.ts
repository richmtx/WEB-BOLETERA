import { DatosBoleto } from './datos-boleto';

export const TEXTURA = '/texturas/desgaste.svg';

/** Espera las dos tipografías del boleto, con las letras que de verdad se van a imprimir. */
export async function cargarTipografias(documento: Document, datos: DatosBoleto): Promise<void> {
  const estilo = getComputedStyle(documento.documentElement);
  const letraCartel = estilo.getPropertyValue('--letra-cartel');
  const letraDatos = estilo.getPropertyValue('--letra-datos');
  const muestra = `${datos.nombre}${datos.recinto}${datos.ciudad}${datos.codigo}ABC123`;
  await Promise.all([
    documento.fonts.load(`400 80px ${letraCartel}`, muestra + muestra.toUpperCase()),
    documento.fonts.load(`700 40px ${letraDatos}`, muestra),
    documento.fonts.load(`400 40px ${letraDatos}`, muestra),
  ]);
  await documento.fonts.ready;
}

/** El navegador no baja una letra hasta que la usa: así llega junto con los boletos y no después. */
export async function adelantarLetraCartel(documento: Document): Promise<void> {
  const letra = getComputedStyle(documento.documentElement).getPropertyValue('--letra-cartel');
  if (letra) await documento.fonts?.load(`400 80px ${letra}`, 'ABC');
}

export async function traerImagen(documento: Document, ruta: string): Promise<HTMLImageElement> {
  const imagen = documento.createElement('img');
  imagen.src = ruta;
  await imagen.decode();
  return imagen;
}
