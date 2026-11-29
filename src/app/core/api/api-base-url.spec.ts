import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiBaseUrl, apiBaseUrlInterceptor } from './api-base-url';

describe('apiBaseUrlInterceptor', () => {
  function setUp(baseUrl?: string): { client: HttpClient; http: HttpTestingController } {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiBaseUrlInterceptor])),
        provideHttpClientTesting(),
        ...(baseUrl === undefined ? [] : [{ provide: ApiBaseUrl, useValue: baseUrl }]),
      ],
    });
    return { client: TestBed.inject(HttpClient), http: TestBed.inject(HttpTestingController) };
  }

  it('sends a request to /api to the address of the backend', () => {
    const { client, http } = setUp('https://backend.example');

    client.get('/api/identity/me').subscribe();

    http.expectOne('https://backend.example/api/identity/me').flush({});
    http.verify();
  });

  it('keeps the query of the request', () => {
    const { client, http } = setUp('https://backend.example');

    client.get('/api/registry/locations', { params: { page: 2 } }).subscribe();

    http.expectOne('https://backend.example/api/registry/locations?page=2').flush({});
    http.verify();
  });

  it('leaves alone a request that is not for the backend', () => {
    const { client, http } = setUp('https://backend.example');

    client.get('/i18n/it.json').subscribe();

    http.expectOne('/i18n/it.json').flush({});
    http.verify();
  });

  it('leaves every request alone when the backend is on the same origin', () => {
    const { client, http } = setUp('');

    client.get('/api/identity/me').subscribe();

    http.expectOne('/api/identity/me').flush({});
    http.verify();
  });

  it('is on the same origin unless the build says otherwise', () => {
    setUp();

    expect(TestBed.inject(ApiBaseUrl)).toBe('');
  });
});
