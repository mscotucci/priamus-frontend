import { HttpClient, HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { fileNameOf, saveFile } from './save-file';

describe('fileNameOf', () => {
  it.each([
    [
      `attachment; filename="Rendiconto Edilcave.pdf"; filename*=UTF-8''Rendiconto%20Edilcave%20novembre%202026.pdf`,
      'Rendiconto Edilcave novembre 2026.pdf',
    ],
    [`attachment; filename*=UTF-8''Viaggi%20ottobre%20%C3%A8.xlsx`, 'Viaggi ottobre è.xlsx'],
    ['attachment; filename="Viaggi novembre 2026.xlsx"', 'Viaggi novembre 2026.xlsx'],
    ['attachment; filename=Viaggi.xlsx', 'Viaggi.xlsx'],
    ['attachment', ''],
  ])('reads the name from %s', (disposition, name) => {
    expect(fileNameOf(new HttpHeaders({ 'Content-Disposition': disposition }))).toBe(name);
  });

  it('gives no name when the header is missing', () => {
    expect(fileNameOf(new HttpHeaders())).toBe('');
  });
});

describe('saveFile', () => {
  let http: HttpTestingController;
  let saved: { name: string; href: string }[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    saved = [];
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:file-1');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push({ name: this.download, href: this.href });
    });
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('fetches the file with its query, saves it under the name the server gives and frees the object URL after 40 s', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const done = saveFile(TestBed.inject(HttpClient), '/api/files/excel', {
      from: '2026-11-01',
      to: '2026-11-30',
    });
    const request = http.expectOne((r) => r.url === '/api/files/excel');
    expect(request.request.method).toBe('GET');
    expect(request.request.responseType).toBe('blob');
    expect(request.request.params.get('from')).toBe('2026-11-01');
    expect(request.request.params.get('to')).toBe('2026-11-30');
    request.flush(new Blob(['x']), {
      headers: {
        'Content-Disposition': `attachment; filename*=UTF-8''Viaggi%20novembre%202026.xlsx`,
      },
    });
    await done;

    expect(saved).toEqual([{ name: 'Viaggi novembre 2026.xlsx', href: 'blob:file-1' }]);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(39_999);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:file-1');
  });

  it('saves nothing and rejects when the read fails', async () => {
    const done = saveFile(TestBed.inject(HttpClient), '/api/files/pdf');
    http.expectOne('/api/files/pdf').flush(new Blob([]), { status: 404, statusText: 'Not Found' });

    await expect(done).rejects.toBeDefined();
    expect(saved).toEqual([]);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  });
});
