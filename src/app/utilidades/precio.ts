const formato = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 2,
});

/** 145000 → "$1,450"; 45050 → "$450.50" */
export function formatearPrecio(precioCentavos: number): string {
  return formato.format(precioCentavos / 100).replace(/\.00$/, '');
}
