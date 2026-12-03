import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import localeIt from '@angular/common/locales/it';
import { TranslateService } from '@ngx-translate/core';
import { provideTestI18n } from '../../../core/i18n/i18n-testing';
import { stubModalDialog } from '../../../core/testing/dom-testing';
import { press, settle } from '../../../core/testing/interaction-testing';
import { Toast } from '../../../core/toast/toast';
import { AcceptIssueDialog, IssueTarget } from './accept-issue-dialog';
import { BackofficeTripsFacade } from './backoffice-trips-facade';

registerLocaleData(localeIt);

const ACCEPT_URL = '/api/operations/backoffice/trips/t1/issue-acceptance';

const TARGET: IssueTarget = {
  id: 't1',
  number: 1231,
  customer: 'Carta Adriatica',
  day: '2026-11-19',
  missingDocuments: ['DeliveryNote', 'WasteForm'],
};

describe('AcceptIssueDialog', () => {
  let http: HttpTestingController;
  let closed: boolean[];

  const render = async (target: IssueTarget = TARGET) => {
    stubModalDialog();
    TestBed.configureTestingModule({
      providers: [
        provideTestI18n(),
        BackofficeTripsFacade,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: 'it' },
      ],
    });
    TestBed.inject(TranslateService).use('it');
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AcceptIssueDialog);
    fixture.componentRef.setInput('target', target);
    closed = [];
    fixture.componentInstance.closed.subscribe((accepted) => closed.push(accepted));
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    return fixture;
  };

  afterEach(() => {
    document.body.innerHTML = '';
  });

  const el = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;

  const text = (element: Element | null | undefined) =>
    element?.textContent?.replace(/\s+/g, ' ').trim();

  const type = async (fixture: Awaited<ReturnType<typeof render>>, value: string) => {
    const input = el(fixture).querySelector<HTMLInputElement>('input')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await settle(fixture);
  };

  it('asks "Accettare i documenti mancanti?" with the trip, what is missing and one line of reason', async () => {
    const fixture = await render();
    const element = el(fixture);

    expect(text(element.querySelector('.pt-title'))).toBe('Accettare i documenti mancanti?');
    expect(text(element.querySelector('.pt-dialog__head .pt-muted'))).toBe(
      'Viaggio n. 1231 · Carta Adriatica · 19/11',
    );
    expect(text(element.querySelector('form > p'))).toBe(
      'Mancano il DDT e il formulario rifiuti. Accettando, il viaggio esce dalle anomalie e non si può tornare indietro.',
    );
    expect(text(element.querySelector('label'))).toBe('Motivo');
    const input = element.querySelector<HTMLInputElement>('input')!;
    expect(input.maxLength).toBe(200);
    expect(document.activeElement).toBe(input);
    expect(text(element.querySelector('.pt-field__hint'))).toBe(
      'Per esempio: «DDT ricevuto per mail dal cliente».',
    );
    expect(Array.from(element.querySelectorAll('.pt-dialog__actions button')).map(text)).toEqual([
      'Annulla',
      'Accetta',
    ]);
  });

  it('closes with "Annulla" and with Escape and sends nothing', async () => {
    const fixture = await render();
    await press(fixture, 0);
    el(fixture)
      .querySelector('dialog')!
      .dispatchEvent(new Event('cancel', { cancelable: true }));
    await settle(fixture);

    expect(closed).toEqual([false, false]);
    http.expectNone(ACCEPT_URL);
  });

  it.each([[''], ['   ']])(
    '"%s" as the reason shows "Scrivi il motivo." and nothing is sent',
    async (reason) => {
      const fixture = await render();
      await type(fixture, reason);
      await press(fixture, 1);

      expect(text(el(fixture).querySelector('.pt-field__error'))).toBe('Scrivi il motivo.');
      expect(el(fixture).querySelector('input')!.getAttribute('aria-invalid')).toBe('true');
      http.expectNone(ACCEPT_URL);
      expect(closed).toEqual([]);

      await type(fixture, 'ok');
      expect(el(fixture).querySelector('.pt-field__error')).toBeNull();
    },
  );

  it('sends the trimmed reason, then closes as accepted and the toast shows', async () => {
    const fixture = await render();
    await type(fixture, '  DDT ricevuto per mail  ');
    await press(fixture, 1);

    const post = http.expectOne(ACCEPT_URL);
    expect(post.request.body).toEqual({ reason: 'DDT ricevuto per mail' });
    expect(
      el(fixture).querySelector<HTMLButtonElement>('.pt-dialog__actions .pt-btn--primary')!
        .disabled,
    ).toBe(true);
    post.flush(null, { status: 204, statusText: 'No Content' });
    await settle(fixture);
    http.match((request) => request.method === 'GET');

    expect(closed).toEqual([true]);
    expect(TestBed.inject(Toast).current()).toBe('Documenti mancanti accettati.');
  });

  it('a refusal shows the server text in the dialog, which stays open', async () => {
    const fixture = await render();
    await type(fixture, 'ok');
    await press(fixture, 1);
    http.expectOne(ACCEPT_URL).flush(
      {
        status: 422,
        errorCode: 'Operations.Issue.AlreadyAccepted',
        detail: 'I documenti mancanti sono già stati accettati.',
      },
      { status: 422, statusText: 'Unprocessable' },
    );
    await settle(fixture);
    http.match((request) => request.method === 'GET');

    expect(text(el(fixture).querySelector('app-notice'))).toBe(
      'I documenti mancanti sono già stati accettati.',
    );
    expect(closed).toEqual([]);
    expect(el(fixture).querySelector('input')!.value).toBe('ok');
    expect(TestBed.inject(Toast).current()).toBeNull();
  });

  it('a failure without a usable answer shows the generic text and stays open', async () => {
    const fixture = await render();
    await type(fixture, 'ok');
    await press(fixture, 1);
    http.expectOne(ACCEPT_URL).flush({}, { status: 500, statusText: 'Server Error' });
    await settle(fixture);

    expect(text(el(fixture).querySelector('app-notice'))).toContain('Si è verificato un errore');
    expect(closed).toEqual([]);
  });

  it('the dialog and the toast say "documenti mancanti" and never "anomalia"', async () => {
    const fixture = await render();
    const dialogText = text(el(fixture).querySelector('dialog'))!;

    expect(dialogText).toContain('documenti mancanti');
    expect(dialogText.toLowerCase()).not.toContain('anomalia');
    expect(text(el(fixture).querySelector('form > p'))).toContain('esce dalle anomalie');

    await type(fixture, 'ok');
    await press(fixture, 1);
    http.expectOne(ACCEPT_URL).flush(null, { status: 204, statusText: 'No Content' });
    await settle(fixture);
    http.match((request) => request.method === 'GET');

    const toast = TestBed.inject(Toast).current()!;
    expect(toast).toBe('Documenti mancanti accettati.');
    expect(toast.toLowerCase()).not.toContain('anomali');
  });
});
