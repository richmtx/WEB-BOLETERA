const PASO = 1 / 240;

/** Resorte amortiguado: da peso al papel. Conserva su velocidad si cambia de destino a medio camino. */
export class Resorte {
  velocidad = 0;
  destino: number;

  constructor(
    public valor: number,
    private rigidez = 170,
    private freno = 20,
    /** Diferencia que ya no se nota: por debajo de ella se queda quieto */
    private readonly minimo = 0.05,
  ) {
    this.destino = valor;
  }

  tensar(rigidez: number, freno: number): void {
    this.rigidez = rigidez;
    this.freno = freno;
  }

  /** Se coloca sin animarse. */
  fijar(valor: number): void {
    this.valor = this.destino = valor;
    this.velocidad = 0;
  }

  /** Avanza el tiempo dado, en segundos. Devuelve si sigue en movimiento. */
  avanzar(lapso: number): boolean {
    if (this.quieto) return false;
    for (let falta = lapso; falta > 0; falta -= PASO) {
      const paso = Math.min(PASO, falta);
      const fuerza = (this.destino - this.valor) * this.rigidez - this.velocidad * this.freno;
      this.velocidad += fuerza * paso;
      this.valor += this.velocidad * paso;
    }
    if (Math.abs(this.destino - this.valor) < this.minimo && Math.abs(this.velocidad) < this.minimo * 12) {
      this.fijar(this.destino);
    }
    return !this.quieto;
  }

  get quieto(): boolean {
    return this.valor === this.destino && this.velocidad === 0;
  }
}
