import {
  catchError,
  distinctUntilChanged,
  EMPTY,
  exhaustMap,
  fromEvent,
  map,
  Observable,
  startWith,
  switchMap,
  takeUntil,
  timer,
} from 'rxjs';

/** Consulta al empezar y cada cierto tiempo, pero solo con la pestaña a la vista. */
export function sondearVisible<T>(
  documento: Document,
  cada: number,
  consultar: () => Observable<T>,
): Observable<T> {
  return fromEvent(documento, 'visibilitychange').pipe(
    startWith(null),
    map(() => !documento.hidden),
    distinctUntilChanged(),
    switchMap((visible) => (visible ? timer(0, cada).pipe(exhaustMap(consultar)) : EMPTY)),
  );
}

/** Consulta cada cierto tiempo y termina al agotarse el plazo. Los fallos sueltos se ignoran. */
export function sondearHasta<T>(
  cada: number,
  plazo: number,
  consultar: () => Observable<T>,
): Observable<T> {
  return timer(0, cada).pipe(
    exhaustMap(() => consultar().pipe(catchError(() => EMPTY))),
    takeUntil(timer(plazo)),
  );
}
