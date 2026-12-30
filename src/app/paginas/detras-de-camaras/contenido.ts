import { Tinta } from '../../cartel/diseno-cartel';
import { TipoPaso } from '../../modelos/paso';
import { contarBoletos } from '../../utilidades/cantidad';
import { formatearLapso } from '../../utilidades/lapso';
import { Averia, ClaveEstacion, EstadoEstacion, Recorrido } from './recorrido';

export interface FichaEstacion {
  nombre: string;
  tecnologia: string;
  tinta: Tinta;
  pasa: string;
  hace: string;
  evita: string;
}

/** El bermellón no se usa aquí: está reservado para la falla. */
export const FICHAS: Record<ClaveEstacion, FichaEstacion> = {
  apartado: {
    nombre: 'Apartado',
    tecnologia: 'MySQL',
    tinta: 'turquesa',
    pasa: 'Los boletos salen de la venta mientras la persona paga.',
    hace: 'Una transacción de MySQL que bloquea el evento mientras descuenta.',
    evita: 'Vender de más, aunque dos personas compren al mismo tiempo.',
  },
  pago: {
    nombre: 'Pago',
    tecnologia: 'Stripe',
    tinta: 'rosa',
    pasa: 'La persona escribe su tarjeta en la página de Stripe.',
    hace: 'Stripe hace el cobro. La tarjeta nunca pasa por la API.',
    evita: 'Tener que guardar o proteger datos de tarjetas.',
  },
  aviso: {
    nombre: 'Aviso de Stripe',
    tecnologia: 'Webhook',
    tinta: 'azul',
    pasa: 'Stripe le avisa a la API que el pago se hizo.',
    hace: 'Un webhook con firma, que la API verifica antes de creerle.',
    evita: 'Avisos falsos y cobros contados dos veces: los repetidos se ignoran.',
  },
  cola: {
    nombre: 'Cola',
    tecnologia: 'BullMQ + Redis',
    tinta: 'turquesa',
    pasa: 'La API le responde rápido a Stripe y deja el trabajo formado.',
    hace: 'Un worker de BullMQ, con Redis, lo toma y confirma el pago aparte.',
    evita: 'Que Stripe se quede esperando mientras se confirma el pago.',
  },
  boletos: {
    nombre: 'Boletos',
    tecnologia: 'Transacción',
    tinta: 'rosa',
    pasa: 'Se crean los boletos de la compra.',
    hace: 'La misma transacción de MySQL que confirma el pago.',
    evita: 'Un pago sin boletos: se guarda todo o no se guarda nada.',
  },
  correo: {
    nombre: 'Correo',
    tecnologia: 'Cola + reintentos',
    tinta: 'azul',
    pasa: 'Los boletos salen hacia el correo de la persona.',
    hace: 'Otra cola, solo para correos. Si un envío falla, espera y vuelve a intentar.',
    evita: 'Que un correo caído afecte un pago que ya se hizo.',
  },
};

/** El estado con palabras, para que nunca dependa solo del color. */
export const LETREROS: Record<EstadoEstacion, string> = {
  pendiente: 'Por llegar',
  activa: 'En curso',
  lista: 'Lista',
  averiada: 'Fuera de servicio',
  detenida: 'Detenida',
  cerrada: 'Cerrada',
};

/** Mientras el recorrido se pone al día, nada de esto está pasando ahora. */
export function leerLetrero(estado: EstadoEstacion, llego: boolean, yaPaso: boolean): string {
  if (!yaPaso) return LETREROS[estado];
  if (estado === 'averiada') return 'Falló';
  if (estado === 'activa') return llego ? 'Ya ocurrió' : LETREROS.pendiente;
  return LETREROS[estado];
}

export const NOMBRES_PASO: Record<TipoPaso, string> = {
  orden_apartada: 'Boletos apartados',
  sesion_pago_creada: 'Página de pago creada en Stripe',
  aviso_recibido: 'Aviso de Stripe recibido y verificado',
  pago_confirmado: 'Pago confirmado por el worker',
  boletos_generados: 'Boletos creados',
  correo_encolado: 'Correo formado en su cola',
  correo_fallido: 'El correo falló',
  correo_enviado: 'Correo entregado',
  orden_expirada: 'Apartado vencido',
};

export interface Titular {
  titulo: string;
  texto: string;
}

/**
 * Lo que está pasando en este momento, en una frase que entienda cualquiera.
 * Con yaPaso, el recorrido se está poniendo al día y ese paso quedó atrás.
 */
export function describir({ ultima, averia, fin }: Recorrido, cantidad: number, yaPaso = false): Titular {
  const uno = cantidad === 1;
  if (fin === 'entregado') {
    return averia
      ? { titulo: resumirAveria(averia), texto: 'Nadie tuvo que hacer nada: la cola insistió hasta entregar el correo. El pago nunca se enteró.' }
      : { titulo: 'Viaje completo', texto: `${uno ? 'El boleto llegó' : `Los ${contarBoletos(cantidad)} llegaron`} por correo. Toca una estación para ver cómo funciona.` };
  }
  if (fin === 'vencida') {
    return {
      titulo: 'El apartado venció',
      texto: `Nadie pagó a tiempo. La línea se cortó y ${uno ? 'el boleto regresó' : `los ${contarBoletos(cantidad)} regresaron`} a la venta.`,
    };
  }
  if (fin === 'detenido') {
    return { titulo: 'El correo se detuvo', texto: 'Se usaron todos los intentos. El pago y los boletos siguen a salvo.' };
  }
  if (averia) {
    if (yaPaso) return { titulo: 'El correo falló', texto: 'Este paso ya ocurrió: la cola lo reintentó sola. El pago y los boletos ya estaban a salvo.' };
    return { titulo: 'El correo falló', texto: 'La cola lo va a reintentar sola. El pago y los boletos ya están a salvo.' };
  }
  const pasado = yaPaso && describirPasado(ultima, uno);
  if (pasado) return pasado;
  switch (ultima) {
    case -1:
      return { titulo: 'Preparando el viaje', texto: 'Aquí aparecerá cada paso de la compra en cuanto ocurra.' };
    case 0:
      return { titulo: 'Esperando el pago', texto: `${uno ? 'El boleto ya está apartado' : 'Los boletos ya están apartados'}. En cuanto se ${uno ? 'pague' : 'paguen'}, lo demás ocurre solo.` };
    case 1:
      return { titulo: 'Pagando en Stripe', texto: 'La página de pago ya existe. Falta que Stripe avise que se cobró.' };
    case 2:
      return { titulo: 'Stripe ya avisó', texto: 'La API comprobó la firma del aviso y lo formó en la cola.' };
    case 3:
      return { titulo: 'Pago confirmado', texto: 'Lo confirmó un worker, aparte de la API.' };
    case 4:
      return { titulo: 'Boletos creados', texto: 'Se guardaron en la misma transacción que el pago.' };
    default:
      return { titulo: 'Enviando el correo', texto: 'Está en su propia cola: si algo falla, el pago no se entera.' };
  }
}

/** Los demás pasos ya se cuentan en pasado. */
function describirPasado(ultima: number, uno: boolean): Titular | null {
  switch (ultima) {
    case 0:
      return { titulo: 'Boletos apartados', texto: `Este paso ya ocurrió: ${uno ? 'el boleto salió' : 'los boletos salieron'} de la venta.` };
    case 1:
      return { titulo: 'Página de pago creada', texto: 'Este paso ya ocurrió: Stripe preparó la página para pagar.' };
    case 5:
      return { titulo: 'Correo en su cola', texto: 'Este paso ya ocurrió: si algo falla ahí, el pago no se entera.' };
    default:
      return null;
  }
}

export function resumirAveria({ fallas, recuperadaEn }: Averia): string {
  const veces = fallas === 1 ? 'Falló 1 vez' : `Falló ${fallas} veces`;
  if (recuperadaEn === null) return veces;
  // En segundos cerrados: aquí importa la idea, no el milisegundo.
  const tiempo = recuperadaEn < 1000 ? recuperadaEn : Math.round(recuperadaEn / 1000) * 1000;
  return `${veces} y se recuperó solo en ${formatearLapso(tiempo)}`;
}
