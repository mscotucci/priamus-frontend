import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { currentMonth } from '../../../shared/components/period-menu/period-menu';
import type { StatementsResponse } from './statements-api';
import { StatementsFacade } from './statements-facade';

const API = '/api/operations/backoffice/statements';

const settle = async () => {
  await new Promise<void>((resolve) => setTimeout(resolve));
  TestBed.tick();
};

const empty: StatementsResponse = { figures: null, rows: [], totals: null, openIssues: 0 };

describe('StatementsFacade', () => {
  let http: HttpTestingController;
  let facade: StatementsFacade;
  let saved: string[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [StatementsFacade, provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    facade = TestBed.inject(StatementsFacade);
    saved = [];
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:file-1');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push(this.download);
    });
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  const read = () => {
    TestBed.tick();
    return http.expectOne((request) => request.url === API);
  };

  it('starts on the current month and reads the statements of that period', () => {
    const month = currentMonth();

    expect(facade.period()).toEqual(month);
    const request = read();
    expect(request.request.params.get('from')).toBe(month.from);
    expect(request.request.params.get('to')).toBe(month.to);
    request.flush(empty);
  });

  it('reads the statements again for the period it is given', async () => {
    read().flush(empty);
    await settle();

    facade.setPeriod({ from: '2026-10-01', to: '2026-10-31' });

    expect(facade.period()).toEqual({ from: '2026-10-01', to: '2026-10-31' });
    const request = read();
    expect(request.request.params.get('from')).toBe('2026-10-01');
    expect(request.request.params.get('to')).toBe('2026-10-31');
    request.flush({ ...empty, openIssues: 2 });
    await settle();
    expect(facade.statements()?.openIssues).toBe(2);
  });

  it('downloads the Excel of the period and saves it under the name of the server', async () => {
    read().flush(empty);
    await settle();
    facade.setPeriod({ from: '2026-11-01', to: '2026-11-30' });
    read().flush(empty);
    await settle();

    const done = facade.downloadExcel();
    const request = http.expectOne((r) => r.url === `${API}/excel`);
    expect(request.request.params.get('from')).toBe('2026-11-01');
    expect(request.request.params.get('to')).toBe('2026-11-30');
    request.flush(new Blob(['x']), {
      headers: {
        'Content-Disposition': `attachment; filename*=UTF-8''Viaggi%20novembre%202026.xlsx`,
      },
    });

    expect(await done).toBe('done');
    expect(saved).toEqual(['Viaggi novembre 2026.xlsx']);
  });

  it('downloads the PDF of one customer for the period and saves it under the name of the server', async () => {
    read().flush(empty);
    await settle();

    const done = facade.downloadPdf('c-1');
    const request = http.expectOne((r) => r.url === `${API}/c-1/pdf`);
    expect(request.request.params.get('from')).toBe(facade.period().from);
    expect(request.request.params.get('to')).toBe(facade.period().to);
    request.flush(new Blob(['x']), {
      headers: {
        'Content-Disposition': `attachment; filename*=UTF-8''Rendiconto%20Edilcave%20novembre%202026.pdf`,
      },
    });

    expect(await done).toBe('done');
    expect(saved).toEqual(['Rendiconto Edilcave novembre 2026.pdf']);
  });

  it('a failed download saves nothing and says so', async () => {
    read().flush(empty);
    await settle();

    const done = facade.downloadPdf('c-1');
    http
      .expectOne((r) => r.url === `${API}/c-1/pdf`)
      .flush(new Blob([]), { status: 404, statusText: 'x' });

    expect(await done).toBe('failed');
    expect(saved).toEqual([]);
  });
});
