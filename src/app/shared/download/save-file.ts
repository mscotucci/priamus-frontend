import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

/**
 * The file name the server gives in `Content-Disposition`: `filename*` (UTF-8, percent-encoded) first,
 * then `filename`; an empty string when there is none, the browser then names the file itself.
 */
export function fileNameOf(headers: HttpHeaders): string {
  const disposition = headers.get('Content-Disposition') ?? '';
  const encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(disposition)?.[1];
  if (encoded !== undefined) {
    try {
      return decodeURIComponent(encoded.trim());
    } catch {
      // A malformed escape: fall through to the plain name.
    }
  }
  const quoted = /filename\s*=\s*"([^"]*)"/i.exec(disposition)?.[1];
  return quoted ?? /filename\s*=\s*([^;]+)/i.exec(disposition)?.[1].trim() ?? '';
}

/** How long the object URL lives after the click, so a large file can finish handing over. */
const REVOKE_DELAY_MS = 40_000;

/**
 * Fetches a file with the user's session and saves it under the name the server gives. Rejects when
 * the read fails.
 */
export async function saveFile(
  http: HttpClient,
  url: string,
  params?: HttpParams | Record<string, string>,
): Promise<void> {
  const response = await firstValueFrom(
    http.get(url, { params, responseType: 'blob', observe: 'response' }),
  );
  const objectUrl = URL.createObjectURL(response.body as Blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileNameOf(response.headers);
  link.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), REVOKE_DELAY_MS);
}
