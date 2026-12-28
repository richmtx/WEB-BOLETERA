import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../environments/environment';
import { App } from './app';
import { routes } from './app.routes';
import { crearEvento } from './pruebas/eventos-de-prueba';

const URL_API = `${environment.apiUrl}/eventos`;
const FUTURO = '2999-01-01T00:00:00Z';

describe('Boletera', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter(routes, withComponentInputBinding()),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  it('crea la aplicación', () => {
    expect(TestBed.createComponent(App).componentInstance).toBeTruthy();
  });

  it('aplica los filtros de la URL y enlaza cada cartel', async () => {
    const arnes = await RouterTestingHarness.create('/?q=raiz&ciudad=merida');
    http.expectOne(URL_API).flush([
      crearEvento({ id: 8, nombre: 'Festival Raíz', lugar: 'Parque, Mérida, Yucatán', fecha: FUTURO }),
      crearEvento({ id: 9, nombre: 'Rock', fecha: FUTURO }),
    ]);
    await arnes.fixture.whenStable();
    const enlaces = [...arnes.routeNativeElement!.querySelectorAll('app-cartel a')];
    expect(enlaces.map((enlace) => enlace.getAttribute('href'))).toEqual(['/eventos/8']);
    expect(arnes.routeNativeElement!.querySelector('select')!.value).toBe('Mérida');
  });

  it('muestra el error y permite reintentar', async () => {
    const arnes = await RouterTestingHarness.create('/');
    http.expectOne(URL_API).error(new ProgressEvent('error'));
    await arnes.fixture.whenStable();
    arnes.routeNativeElement!.querySelector<HTMLButtonElement>('app-aviso button')!.click();
    http.expectOne(URL_API).flush([]);
    await arnes.fixture.whenStable();
    expect(arnes.routeNativeElement!.textContent).toContain('La pared está limpia');
  });

  it('muestra la página 404', async () => {
    const arnes = await RouterTestingHarness.create('/no/existe');
    expect(arnes.routeNativeElement!.querySelector('h1')!.textContent).toContain('Aquí no hay ningún cartel');
  });
});
