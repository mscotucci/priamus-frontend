import { HttpInterceptorFn } from '@angular/common/http';
import { InjectionToken, inject } from '@angular/core';

/** Replaced at build time (`define` in `angular.json`, `--define` in the deploy workflow). */
declare const API_BASE_URL: string;

/**
 * Where the backend is, without a trailing slash. Empty when the backend answers on the application's own
 * origin, as it does in development through the dev-server proxy.
 */
export const ApiBaseUrl = new InjectionToken<string>('ApiBaseUrl', {
  providedIn: 'root',
  factory: () => API_BASE_URL,
});

/**
 * Sends the requests to `/api/...` to the backend's address. It goes after every interceptor that reads
 * the URL, so that they all see the address the application wrote.
 */
export const apiBaseUrlInterceptor: HttpInterceptorFn = (request, next) => {
  const baseUrl = inject(ApiBaseUrl);
  if (baseUrl === '' || !request.url.startsWith('/api/')) {
    return next(request);
  }
  return next(request.clone({ url: baseUrl + request.url }));
};
