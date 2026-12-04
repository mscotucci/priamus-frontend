import { registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslateService } from '@ngx-translate/core';
import { provideTestI18n } from '../../../core/i18n/i18n-testing';
import { Layout } from '../../../core/layout/layout';
import { stubPopover } from '../../../core/testing/dom-testing';
import { settle } from '../../../core/testing/interaction-testing';
import { monthDays, monthName, toDate } from '../../../shared/dates/day';
import { currentMonth } from '../../../shared/components/period-menu/period-menu';
import type { StatementRow, StatementsResponse } from './statements-api';
import { StatementList } from './statement-list';
import { StatementsFacade } from './statements-facade';

registerLocaleData(localeIt);

const API = '/api/operations/backoffice/statements';

const row = (overrides: Partial<StatementRow>): StatementRow => ({
  customer: { id: 'c-1', companyName: 'Edilcave SpA', vatNumber: '01234567890' },
  trips: 34,
  byHour: null,
  byWeight: 12480.6,
  byDistance: null,
  byTrip: null,
  nightTrips: 0,
  nightAmount: 0,
  amount: 12480.6,
  openIssues: 0,
  ...overrides,
});

const rows: StatementRow[] = [
  row({}),
  row({
    customer: { id: 'c-2', companyName: 'Comune di Penne', vatNumber: '00123450687' },
    trips: 25,
    byHour: 6120,
    byWeight: null,
    byTrip: 380,
    nightTrips: 4,
    nightAmount: 1040,
    amount: 6500,
  }),
  row({
    customer: { id: 'c-3', companyName: 'Calcestruzzi Vestina S.p.A.', vatNumber: '05678901234' },
    trips: 22,
    byWeight: null,
    byDistance: 3951.5,
    amount: 3951.5,
    openIssues: 1,
  }),
];

const answer = (openIssues = 0): StatementsResponse => ({
  figures: { trips: 81, customers: 3, amount: 22932.1 },
  rows,
  totals: row({
    customer: null,
    trips: 81,
    byHour: 6120,
    byWeight: 12480.6,
    byDistance: 3951.5,
    byTrip: 380,
    nightTrips: 4,
    nightAmount: 1040,
    amount: 22932.1,
    openIssues,
  }),
  openIssues,
});

const none: StatementsResponse = { figures: null, rows: [], totals: null, openIssues: 0 };

@Component({ template: '' })
class Trips {}

describe('StatementList', () => {
  let http: HttpTestingController;
  let saved: string[];

  beforeEach(() => {
    stubPopover();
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
    http?.verify();
    vi.restoreAllMocks();
  });

  const render = async () => {
    TestBed.configureTestingModule({
      providers: [
        provideTestI18n(),
        StatementsFacade,
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'trips', component: Trips },
          { path: '', component: StatementList },
        ]),
        { provide: LOCALE_ID, useValue: 'it' },
        { provide: Layout, useValue: {} },
      ],
    });
    TestBed.inject(TranslateService).use('it');
    http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/', StatementList);
    return { harness, fixture: harness.fixture, component };
  };

  const flush = async (fixture: ComponentFixture<unknown>, body: StatementsResponse) => {
    TestBed.tick();
    http.expectOne((r) => r.url === API).flush(body);
    await settle(fixture);
  };

  const text = (element: Element | null | undefined) =>
    element?.textContent?.replace(/\s+/g, ' ').trim();

  const rowCells = (element: HTMLElement, index: number) =>
    Array.from(element.querySelectorAll('tbody tr')[index].querySelectorAll('td'));

  const button = (element: HTMLElement, label: string) =>
    Array.from(element.querySelectorAll('button, a')).find(
      (b) => b.textContent?.trim() === label,
    ) as HTMLElement | undefined;

  const periodItem = (element: HTMLElement, label: string) =>
    Array.from(element.querySelectorAll<HTMLElement>('app-period-menu .pt-menu__item')).find(
      (item) => text(item) === label,
    )!;

  const failPdf = async (fixture: ComponentFixture<unknown>, customer: string) => {
    http
      .expectOne((r) => r.url === `${API}/${customer}/pdf`)
      .flush(new Blob([]), { status: 500, statusText: 'x' });
    await settle(fixture);
  };

  it('shows the top bar, the figures and one row per customer in the order received, then the total row', async () => {
    const { fixture } = await render();
    await flush(fixture, answer());
    const element = fixture.nativeElement as HTMLElement;

    expect(text(element.querySelector('.pt-breadcrumb'))).toBe('Operatività');
    expect(element.querySelector('h1')?.textContent).toBe('Rendiconti');
    expect(text(element.querySelector('.pt-topbar__heading .pt-muted'))).toMatch(/ · 3 clienti$/);
    expect(Array.from(element.querySelectorAll('.pt-stat')).map((card) => text(card))).toEqual([
      'Viaggi81',
      'Clienti3',
      'Importo totale22.932,10 €',
    ]);
    expect(element.querySelector('.pt-stat--highlight')?.textContent).toContain('Importo totale');
    expect(Array.from(element.querySelectorAll('th')).map((th) => text(th))).toEqual([
      'Cliente',
      'Viaggi',
      'A ore',
      'A peso',
      'A km',
      'A viaggio',
      'Di cui notte',
      'Importo',
      'Azioni',
    ]);
    expect(element.querySelector('th[aria-sort="descending"]')?.textContent).toContain('Importo');
    expect(
      Array.from(element.querySelectorAll('tbody tr')).map((r) => text(r.querySelector('strong'))),
    ).toEqual(['Edilcave SpA', 'Comune di Penne', 'Calcestruzzi Vestina S.p.A.']);
    expect(text(rowCells(element, 0)[0])).toBe('Edilcave SpA01234567890');
    expect(text(rowCells(element, 0)[7])).toBe('12.480,60 €');
    expect(Array.from(element.querySelectorAll('tfoot td')).map((td) => text(td))).toEqual([
      'Totale',
      '81',
      '6.120,00 €',
      '12.480,60 €',
      '3.951,50 €',
      '380,00 €',
      '4 · 1.040,00 €',
      '22.932,10 €',
      '',
    ]);
    expect(
      element.querySelector('table')?.compareDocumentPosition(element.querySelector('.pt-stat')!),
    ).toBe(Node.DOCUMENT_POSITION_PRECEDING);
  });

  it('a mode with no trip of the customer reads a dash', async () => {
    const { fixture } = await render();
    await flush(fixture, answer());
    const element = fixture.nativeElement as HTMLElement;

    expect([2, 3, 4, 5].map((i) => text(rowCells(element, 0)[i]))).toEqual([
      '—',
      '12.480,60 €',
      '—',
      '—',
    ]);
    expect([2, 3, 4, 5].map((i) => text(rowCells(element, 1)[i]))).toEqual([
      '6.120,00 €',
      '—',
      '—',
      '380,00 €',
    ]);
  });

  it('"Di cui notte" reads the trips and the amount, or a dash with no night trip', async () => {
    const { fixture } = await render();
    await flush(fixture, answer());
    const element = fixture.nativeElement as HTMLElement;

    expect(text(rowCells(element, 0)[6])).toBe('—');
    expect(text(rowCells(element, 1)[6])).toBe('4 · 1.040,00 €');
  });

  it('a period with no ended trip shows the empty state, no figures, table or "Excel"', async () => {
    const { fixture } = await render();
    await flush(fixture, none);
    const element = fixture.nativeElement as HTMLElement;

    expect(text(element.querySelector('.pt-empty .pt-title'))).toBe(
      'Nessun viaggio concluso nel periodo',
    );
    expect(text(element.querySelector('.pt-empty .pt-muted'))).toBe('Prova a cambiare il periodo.');
    expect(element.querySelector('.pt-stat')).toBeNull();
    expect(element.querySelector('table')).toBeNull();
    expect(button(element, 'Excel')).toBeUndefined();
    expect(element.querySelector('app-period-menu')).not.toBeNull();
  });

  it('opens on the current month and the period menu changes it', async () => {
    const { fixture } = await render();
    const month = currentMonth();
    TestBed.tick();
    const first = http.expectOne((r) => r.url === API);
    expect(first.request.params.get('from')).toBe(month.from);
    first.flush(answer());
    await settle(fixture);

    const previous = monthDays(new Date(), -1);
    periodItem(fixture.nativeElement, monthName(toDate(previous.from), 'it')).click();
    TestBed.tick();
    const next = http.expectOne((r) => r.url === API);
    expect(next.request.params.get('from')).toBe(previous.from);
    expect(next.request.params.get('to')).toBe(previous.to);
    next.flush(none);
  });

  it('a notice counts the trips with an open issue, and the row and its pill are highlighted', async () => {
    const { fixture } = await render();
    await flush(fixture, answer(1));
    const element = fixture.nativeElement as HTMLElement;

    expect(text(element.querySelector('.pt-notice--warn p'))).toBe(
      '1 viaggio del periodo ha documenti mancanti. È compreso nei rendiconti.',
    );
    expect(element.querySelectorAll('tbody tr.pt-row--anomaly')).toHaveLength(1);
    expect(text(rowCells(element, 2)[0])).toContain('1 anomalia');
    expect(text(rowCells(element, 0)[0])).not.toContain('anomalia');
  });

  it('the notice is plural for several trips and absent with no open issue', async () => {
    const { fixture } = await render();
    await flush(fixture, { ...answer(3), rows: [rows[2]] });
    expect(text((fixture.nativeElement as HTMLElement).querySelector('.pt-notice--warn p'))).toBe(
      '3 viaggi del periodo hanno documenti mancanti. Sono compresi nei rendiconti.',
    );
  });

  it('without an open issue there is no notice and no highlight', async () => {
    const { fixture } = await render();
    await flush(fixture, { ...answer(), rows: [rows[0], rows[1]] });
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('.pt-notice--warn')).toBeNull();
    expect(element.querySelector('.pt-row--anomaly')).toBeNull();
  });

  it('"Mostra anomalie" opens the trip list asking for the "Anomalie" view', async () => {
    const { fixture } = await render();
    await flush(fixture, answer(1));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');

    // `click()` of anchors is replaced above to capture downloads, so the event is dispatched
    button(fixture.nativeElement, 'Mostra anomalie')!.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true }),
    );

    expect(navigate).toHaveBeenCalledOnce();
    expect(navigate.mock.calls[0][0].toString()).toBe('/trips');
    expect(navigate.mock.calls[0][1]?.state).toEqual({ view: 'Issues' });
  });

  it('the page itself offers the totals and the exports: figures, total row, "Aggiorna" and "Excel" in the top bar and "PDF" per row', async () => {
    const { fixture } = await render();
    await flush(fixture, answer());
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelectorAll('.pt-stat')).toHaveLength(3);
    expect(text(element.querySelector('tfoot td'))).toBe('Totale');
    expect(
      Array.from(element.querySelectorAll('.pt-topbar__actions button')).map((b) => text(b)),
    ).toEqual(['Aggiorna', 'Excel']);
    expect(Array.from(element.querySelectorAll('tbody button')).map((b) => text(b))).toEqual([
      'PDF',
      'PDF',
      'PDF',
    ]);
  });

  it('"Aggiorna" reads the statements of the period again', async () => {
    const { fixture } = await render();
    await flush(fixture, answer());
    const element = fixture.nativeElement as HTMLElement;

    button(element, 'Aggiorna')!.click();
    await settle(fixture);

    await flush(fixture, answer());
  });

  it('"Excel" downloads the period while only "Aggiorna", "Excel" and "PDF" are offered', async () => {
    const { fixture } = await render();
    await flush(fixture, answer());
    const element = fixture.nativeElement as HTMLElement;

    expect(
      Array.from(element.querySelectorAll('.pt-topbar__actions button, tbody button'))
        .map((b) => text(b))
        .filter((t) => t !== 'Riprova'),
    ).toEqual(['Aggiorna', 'Excel', 'PDF', 'PDF', 'PDF']);

    button(element, 'Excel')!.click();
    const request = http.expectOne((r) => r.url === `${API}/excel`);
    await settle(fixture);
    expect(button(element, 'Excel')?.hasAttribute('disabled')).toBe(true);
    expect(text(button(element, 'Excel'))).toBe('Excel');
    request.flush(new Blob(['x']), {
      headers: {
        'Content-Disposition': `attachment; filename*=UTF-8''Viaggi%20novembre%202026.xlsx`,
      },
    });
    await settle(fixture);

    expect(saved).toEqual(['Viaggi novembre 2026.xlsx']);
    expect(button(element, 'Excel')?.hasAttribute('disabled')).toBe(false);
    expect(element.querySelector('[role="alert"]')).toBeNull();
  });

  it('the "PDF" of a row downloads that customer and points at its name', async () => {
    const { fixture } = await render();
    await flush(fixture, answer());
    const element = fixture.nativeElement as HTMLElement;
    const pdf = element.querySelectorAll<HTMLButtonElement>('tbody button')[1];

    expect(text(document.getElementById(pdf.getAttribute('aria-describedby')!))).toContain(
      'Comune di Penne',
    );
    pdf.click();
    const request = http.expectOne((r) => r.url === `${API}/c-2/pdf`);
    request.flush(new Blob(['x']), {
      headers: {
        'Content-Disposition': `attachment; filename*=UTF-8''Rendiconto%20Comune%20di%20Penne%20novembre%202026.pdf`,
      },
    });
    await settle(fixture);

    expect(saved).toEqual(['Rendiconto Comune di Penne novembre 2026.pdf']);
  });

  it('a failed download shows a notice above the table', async () => {
    const { fixture } = await render();
    await flush(fixture, answer());
    const element = fixture.nativeElement as HTMLElement;

    element.querySelectorAll<HTMLButtonElement>('tbody button')[0].click();
    http
      .expectOne((r) => r.url === `${API}/c-1/pdf`)
      .flush(new Blob([]), { status: 500, statusText: 'x' });
    await settle(fixture);

    expect(saved).toEqual([]);
    expect(text(element.querySelector('[role="alert"]'))).toBe(
      'Il file non è stato scaricato. Riprova.',
    );
    expect(element.querySelector('table')).not.toBeNull();
  });

  it('two overlapping downloads keep both buttons disabled until each one finishes', async () => {
    const { fixture } = await render();
    await flush(fixture, answer());
    const element = fixture.nativeElement as HTMLElement;
    const pdf = element.querySelectorAll<HTMLButtonElement>('tbody button')[0];

    button(element, 'Excel')!.click();
    pdf.click();
    const excel = http.expectOne((r) => r.url === `${API}/excel`);
    const file = http.expectOne((r) => r.url === `${API}/c-1/pdf`);
    await settle(fixture);
    expect(button(element, 'Excel')?.hasAttribute('disabled')).toBe(true);
    expect(pdf.hasAttribute('disabled')).toBe(true);

    excel.flush(new Blob(['x']), {
      headers: { 'Content-Disposition': `attachment; filename="Viaggi.xlsx"` },
    });
    await settle(fixture);
    expect(button(element, 'Excel')?.hasAttribute('disabled')).toBe(false);
    expect(pdf.hasAttribute('disabled')).toBe(true);

    file.flush(new Blob(['x']), {
      headers: { 'Content-Disposition': `attachment; filename="Rendiconto.pdf"` },
    });
    await settle(fixture);
    expect(pdf.hasAttribute('disabled')).toBe(false);
  });

  it('the failed-download notice is cleared by a change of period', async () => {
    const { fixture } = await render();
    await flush(fixture, answer());
    const element = fixture.nativeElement as HTMLElement;

    element.querySelectorAll<HTMLButtonElement>('tbody button')[0].click();
    http
      .expectOne((r) => r.url === `${API}/c-1/pdf`)
      .flush(new Blob([]), { status: 500, statusText: 'x' });
    await settle(fixture);
    expect(element.querySelector('[role="alert"]')).not.toBeNull();

    periodItem(element, monthName(toDate(monthDays(new Date(), -1).from), 'it')).click();
    TestBed.tick();
    await settle(fixture);

    expect(element.querySelector('[role="alert"]')).toBeNull();
    http.expectOne((r) => r.url === API).flush(none);
  });

  it('the failed-download notice is cleared when a new download starts', async () => {
    const { fixture } = await render();
    await flush(fixture, answer());
    const element = fixture.nativeElement as HTMLElement;
    const pdfs = element.querySelectorAll<HTMLButtonElement>('tbody button');

    pdfs[0].click();
    await failPdf(fixture, 'c-1');
    expect(element.querySelector('[role="alert"]')).not.toBeNull();

    pdfs[1].click();
    await settle(fixture);
    expect(element.querySelector('[role="alert"]')).toBeNull();
    http
      .expectOne((r) => r.url === `${API}/c-2/pdf`)
      .flush(new Blob([]), {
        headers: { 'Content-Disposition': `attachment; filename="Rendiconto.pdf"` },
      });
  });

  it('the failed-download notice is cleared by "Riprova" reading the statements again', async () => {
    const { fixture, component } = await render();
    await flush(fixture, answer());
    const element = fixture.nativeElement as HTMLElement;

    element.querySelectorAll<HTMLButtonElement>('tbody button')[0].click();
    await failPdf(fixture, 'c-1');
    expect(element.querySelector('[role="alert"]')).not.toBeNull();

    // The "Riprova" button renders only on a load failure, which cannot coexist with a download failure.
    (component as unknown as { reload(): void }).reload();
    TestBed.tick();
    await settle(fixture);

    expect(element.querySelector('[role="alert"]')).toBeNull();
    http.expectOne((r) => r.url === API).flush(answer());
  });

  it('a download that succeeds does not clear the notice of another one that failed', async () => {
    const { fixture } = await render();
    await flush(fixture, answer());
    const element = fixture.nativeElement as HTMLElement;
    const pdfs = element.querySelectorAll<HTMLButtonElement>('tbody button');

    pdfs[0].click();
    pdfs[1].click();
    const second = http.expectOne((r) => r.url === `${API}/c-2/pdf`);
    await failPdf(fixture, 'c-1');
    expect(element.querySelector('[role="alert"]')).not.toBeNull();

    second.flush(new Blob(['x']), {
      headers: { 'Content-Disposition': `attachment; filename="Rendiconto.pdf"` },
    });
    await settle(fixture);

    expect(saved).toEqual(['Rendiconto.pdf']);
    expect(element.querySelector('[role="alert"]')).not.toBeNull();
  });

  it('shows a spinner while the statements load', async () => {
    const { fixture } = await render();
    TestBed.tick();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('.pt-spinner')).not.toBeNull();
    expect(element.querySelector('table')).toBeNull();
    http.expectOne((r) => r.url === API).flush(none);
  });

  it('a failed load shows the alert, and "Riprova" reads again', async () => {
    const { fixture } = await render();
    TestBed.tick();
    http.expectOne((r) => r.url === API).flush(null, { status: 500, statusText: 'x' });
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[role="alert"]')).not.toBeNull();
    button(element, 'Riprova')!.click();
    TestBed.tick();
    http.expectOne((r) => r.url === API).flush(answer());
    await settle(fixture);

    expect(element.querySelector('table')).not.toBeNull();
  });
});
