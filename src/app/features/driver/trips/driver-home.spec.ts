import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import localeIt from '@angular/common/locales/it';
import { Component, LOCALE_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslateService } from '@ngx-translate/core';
import { CurrentUser } from '../../../core/auth/auth-api';
import { Session } from '../../../core/auth/session';
import { provideTestI18n } from '../../../core/i18n/i18n-testing';
import {
  stubModalDialog,
  stubPopover,
  stubScrollIntoView,
  userWithRole,
} from '../../../core/testing/dom-testing';
import { press, settle } from '../../../core/testing/interaction-testing';
import type { TripLocation, TripVehicle } from './new-trip-answers';
import type { DriverHome, Trip } from './trips-api';
import { DriverHome as DriverHomePage } from './driver-home';
import { Trips } from './trips';
import { TripsFacade } from './trips-facade';

registerLocaleData(localeIt);

const URL = '/api/operations/driver/home';

const HOME: DriverHome = {
  firstName: 'Marco',
  lastName: 'Di Tullio',
  inProgress: null,
  planned: [],
  repeatableTrips: [],
  lastEnded: null,
  tripsMissingDocuments: 0,
};

const vehicle = (plate: string, kind: TripVehicle['kind'] = 'Tractor'): TripVehicle => ({
  id: plate.toLowerCase(),
  kind,
  licensePlate: plate,
  description: `Mezzo ${plate}`,
  requiresTrailer: false,
});
const place = (name: string): TripLocation => ({ id: name, name, municipality: 'Penne' });
const tripDto = (company: string, extra: Partial<Trip> = {}): Trip => ({
  id: company.toLowerCase().replace(/\W+/g, '-'),
  state: 'Planned',
  customer: { id: company, companyName: company, vatNumber: null },
  vehicle: vehicle('AB123CD'),
  trailer: vehicle('XA456ZZ', 'Trailer'),
  pickup: { ...place('Magazzino A'), municipality: 'Penne' },
  delivery: { ...place('Cantiere X'), municipality: 'Chieti Scalo' },
  day: null,
  start: null,
  end: null,
  kilograms: null,
  kilometres: null,
  number: null,
  ...extra,
});
const started = (day: string, start: string, extra: Partial<Trip> = {}) =>
  tripDto('Calcestruzzi Vestina S.p.A.', { id: 't1', state: 'InProgress', day, start, ...extra });
const inProgress = (trip: Trip, endAsks: 'Nothing' | 'Kilograms' | 'Kilometres' = 'Nothing') => ({
  ...HOME,
  inProgress: { trip, endAsks, documents: [] },
});

const text = (element: Node | null | undefined) =>
  element?.textContent?.replace(/\s+/g, ' ').trim();

@Component({ template: '' })
class OtherPage {}

// The driver area as the app wires it, without its guards and without the pages of other phases.
const routes = [
  {
    path: 'driver',
    component: Trips,
    children: [
      { path: '', component: DriverHomePage },
      { path: 'new-trip', component: OtherPage },
      { path: 'my-trips', component: OtherPage },
      { path: 'ended', component: OtherPage },
      { path: 'trips/:tripId', component: OtherPage },
      { path: 'trips/:tripId/end', component: OtherPage },
      { path: 'trips/:tripId/documents', component: OtherPage },
    ],
  },
];

describe('DriverHome', () => {
  let http: HttpTestingController;
  let signOut: ReturnType<typeof vi.fn>;
  let scrolled: Element[];

  beforeEach(() => {
    stubModalDialog();
    stubPopover();
    scrolled = [];
    stubScrollIntoView((target) => scrolled.push(target));
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 23, 9, 0));
    signOut = vi.fn(() => Promise.resolve());
    const user: CurrentUser = { ...userWithRole('Driver'), driverId: 'd1' };
    TestBed.configureTestingModule({
      providers: [
        provideTestI18n(),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter(routes),
        { provide: LOCALE_ID, useValue: 'it' },
        {
          provide: Session,
          useValue: {
            wait: () => Promise.resolve(),
            user: signal(user).asReadonly(),
            signOut,
          },
        },
      ],
    });
    TestBed.inject(TranslateService).use('it');
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const open = async (body: DriverHome = HOME) => {
    const harness = await RouterTestingHarness.create('/driver');
    harness.detectChanges();
    http.expectOne(URL).flush(body);
    await harness.fixture.whenStable();
    harness.detectChanges();
    return harness.routeNativeElement as HTMLElement;
  };

  it('shows the brand, "Aggiorna" and "Esci", and under it the name from the API and today', async () => {
    const element = await open();

    expect(text(element.querySelector('.pt-brand__name'))).toBe('Priamus Trips');
    const buttons = element.querySelectorAll('header button');
    expect(
      Array.from(buttons).map((button) => button.getAttribute('aria-label') ?? text(button)),
    ).toEqual(['Aggiorna', 'Esci']);
    expect(text(element.querySelector('.pt-driver-name'))).toBe('Marco Di Tullio');
    expect(text(element.querySelector('.pt-driver-name + p'))).toBe('Lunedì 23 novembre');
    http.verify();
  });

  it('shows no "Nuovo viaggio" card, no counters, no "Ripeti un viaggio" and no banner of trips missing documents', async () => {
    const element = await open({
      ...HOME,
      tripsMissingDocuments: 2,
      repeatableTrips: [
        {
          customer: { id: 'c', companyName: 'Edilcave SpA', vatNumber: null },
          vehicle: vehicle('AB123CD'),
          trailer: null,
          pickup: null,
          delivery: null,
        },
      ],
    });

    expect(element.querySelector('.pt-action')).toBeNull();
    expect(element.querySelector('.pt-counters')).toBeNull();
    expect(element.querySelector('main a.pt-notice--warn')).toBeNull();
    expect(text(element.querySelector('main'))).not.toContain('Ripeti un viaggio');
    expect(text(element.querySelector('main'))).not.toContain('Ultimi 7 giorni');
    expect(text(element.querySelector('main'))).not.toContain('documenti mancanti');
  });

  describe('the navigation bar', () => {
    it('shows the bar after the content, Home current, with the count of the trips missing documents', async () => {
      const element = await open({ ...HOME, tripsMissingDocuments: 3 });

      const items = Array.from(element.querySelectorAll('main + app-driver-nav nav a'));
      expect(items.map((item) => text(item))).toEqual(['Home', 'Nuovo viaggio', '3 I miei viaggi']);
      expect(items[0].getAttribute('aria-current')).toBe('page');
      expect(text(element.querySelector('app-driver-nav .pt-count--warn'))).toBe('3');
    });

    it('shows no count with no trip missing documents', async () => {
      const element = await open();

      expect(element.querySelector('app-driver-nav .pt-count')).toBeNull();
    });

    it.each([
      '/driver/new-trip',
      '/driver/trips/t1',
      '/driver/trips/t1/end',
      '/driver/trips/t1/documents',
      '/driver/ended',
    ])('does not show the bar on %s', async (path) => {
      const harness = await RouterTestingHarness.create(path);
      harness.detectChanges();

      expect(harness.fixture.nativeElement.querySelector('app-driver-nav')).toBeNull();
    });
  });

  it('asks the server for the home alone', async () => {
    const harness = await RouterTestingHarness.create('/driver');
    harness.detectChanges();

    const requests = http.match(() => true);

    expect(requests.map((r) => r.request.url)).toEqual([URL]);
  });

  it('"Esci" closes the session at once, with no dialog', async () => {
    const element = await open();

    element.querySelectorAll<HTMLButtonElement>('header button')[1].click();

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(document.querySelector('dialog[open]')).toBeNull();
  });

  it('"Aggiorna" reads the home again', async () => {
    const element = await open();

    element.querySelector<HTMLButtonElement>('header button[aria-label="Aggiorna"]')!.click();
    await settle();

    http.expectOne(URL).flush(HOME);
  });

  it('the home content is one centred column of at most 640px', async () => {
    const element = await open();

    const column = element.querySelector('main')!;

    expect(element.classList).toContain('pt-driver');
    expect(column.classList).toContain('max-w-[640px]');
    expect(column.classList).toContain('mx-auto');
    expect(column.classList).toContain('w-full');
  });

  it('shows a notice with "Riprova" when the home cannot be read, and reads it again', async () => {
    const harness = await RouterTestingHarness.create('/driver');
    harness.detectChanges();
    http.expectOne(URL).flush(null, { status: 500, statusText: 'Server Error' });
    await harness.fixture.whenStable();
    harness.detectChanges();
    const element = harness.routeNativeElement as HTMLElement;

    expect(text(element.querySelector('app-notice'))).toContain('Si è verificato un errore');

    element.querySelector<HTMLButtonElement>('app-notice button')!.click();
    await new Promise<void>((resolve) => setTimeout(resolve));
    TestBed.tick();
    http.expectOne(URL).flush(HOME);
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(text(element.querySelector('.pt-driver-name'))).toBe('Marco Di Tullio');
  });

  describe('the trip in progress and the trips to do', () => {
    const END_URL = '/api/operations/driver/trips/t1/end';
    const DELETE_URL = '/api/operations/driver/trips/t1';
    const END_PAGE = '/driver/trips/t1/end';
    const TYPED_END_PAGE = '/driver/trips/t1/end?time=typed';
    const TODAY = '2026-11-23';
    const YESTERDAY = '2026-11-22';

    const openWith = async (body: DriverHome) => {
      const harness = await RouterTestingHarness.create('/driver');
      harness.detectChanges();
      http.expectOne(URL).flush(body);
      await harness.fixture.whenStable();
      harness.detectChanges();
      const facade = harness.routeDebugElement!.injector.get(TripsFacade);
      return {
        facade,
        fixture: harness.fixture,
        element: harness.routeNativeElement as HTMLElement,
        endUrl: () => TestBed.inject(Router).url,
        openEnded: vi.spyOn(facade, 'openEnded').mockResolvedValue(true),
      };
    };
    const button = (element: HTMLElement, label: string) =>
      Array.from(element.querySelectorAll<HTMLButtonElement>('main button')).find(
        (candidate) => text(candidate) === label,
      );
    const click = async (fixture: ComponentFixture<unknown>, target: HTMLElement | undefined) => {
      target!.click();
      await settle(fixture);
    };
    const titles = (element: HTMLElement) =>
      Array.from(element.querySelectorAll('.pt-section-title')).map((title) => text(title));
    const notice = (element: HTMLElement) => text(element.querySelector('app-notice'));
    const precedes = (first: Element, second: Element) =>
      Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

    const card = (element: HTMLElement) =>
      element.querySelector<HTMLElement>('main > section.pt-card');
    const menuItems = (element: HTMLElement) =>
      Array.from(element.querySelectorAll('.pt-menu .pt-menu__item')).map((item) => text(item));

    it('shows one card with "In corso dalle <time>", the customer, the places on one line and "Termina ora", and not the vehicle, then "Da fare"', async () => {
      const planned = { trip: tripDto('Comune di Penne'), daysToExpiry: 5 };
      const { element } = await openWith({
        ...inProgress(started(TODAY, '07:30:00')),
        planned: [planned],
      });

      const inCard = card(element)!;
      expect(text(inCard.querySelector('.pt-label'))).toBe('In corso dalle 07:30');
      expect(text(inCard.querySelector('.pt-title'))).toBe('Calcestruzzi Vestina S.p.A.');
      expect(text(inCard.querySelector('.pt-muted'))).toBe('Magazzino A → Cantiere X');
      expect(text(inCard.querySelector('.pt-btn--xl'))).toBe('Termina ora');
      expect(text(inCard)).not.toContain('AB123CD');
      expect(titles(element)).toEqual(['Da fare']);
      expect(precedes(inCard, element.querySelector('section .pt-choice')!)).toBe(true);
      http.verify();
    });

    it('says "Nessun luogo" for a trip without places', async () => {
      const { element } = await openWith(
        inProgress(started(TODAY, '07:30:00', { pickup: null, delivery: null })),
      );

      expect(text(card(element)!.querySelector('.pt-muted'))).toBe('Nessun luogo');
    });

    describe('the warning line', () => {
      const withDocuments = (
        documents: { document: string; required: boolean; attachmentCount: number }[],
      ) => {
        const home = inProgress(started(TODAY, '07:30:00'));
        return {
          ...home,
          inProgress: { ...home.inProgress, documents },
        } as unknown as ReturnType<typeof inProgress>;
      };
      const line = (element: HTMLElement) =>
        card(element)!.querySelector<HTMLAnchorElement>('a.pt-notice--warn');

      it('names the required document with no file and opens the documents of the trip', async () => {
        const { element } = await openWith(
          withDocuments([
            { document: 'DeliveryNote', required: true, attachmentCount: 1 },
            { document: 'DeliverySlip', required: false, attachmentCount: 0 },
            { document: 'WasteForm', required: true, attachmentCount: 0 },
          ]),
        );

        expect(text(line(element))).toBe('Manca il formulario rifiuti');
        expect(line(element)?.getAttribute('href')).toBe('/driver/trips/t1/documents');
        http.verify();
      });

      it('names every required document with no file', async () => {
        const { element } = await openWith(
          withDocuments([
            { document: 'DeliveryNote', required: true, attachmentCount: 0 },
            { document: 'DeliverySlip', required: true, attachmentCount: 0 },
          ]),
        );

        expect(text(line(element))).toBe('Manca il DDT · manca la bolla');
      });

      it('shows no line when nothing required is missing', async () => {
        const { element } = await openWith(
          withDocuments([
            { document: 'DeliveryNote', required: true, attachmentCount: 1 },
            { document: 'DeliverySlip', required: false, attachmentCount: 0 },
          ]),
        );

        expect(line(element)).toBeNull();
      });
    });

    describe('the "⋯" menu', () => {
      it('offers "Terminato alle…" and "Elimina"', async () => {
        const { element } = await openWith(inProgress(started(TODAY, '07:30:00')));

        const more = card(element)!.querySelector('button[aria-label="Altre azioni"]')!;

        expect(more.getAttribute('popovertarget')).toBe(
          card(element)!.querySelector('.pt-menu')!.id,
        );
        expect(menuItems(element)).toEqual(['Terminato alle…', 'Elimina']);
      });

      it('"Terminato alle…" opens the typed end', async () => {
        const { fixture, element, endUrl } = await openWith(inProgress(started(TODAY, '07:30:00')));

        await click(fixture, button(element, 'Terminato alle…'));

        await vi.waitFor(() => expect(endUrl()).toBe(TYPED_END_PAGE));
        http.verify();
      });

      it('"Elimina" asks first, as the button did', async () => {
        const { fixture, element } = await openWith(inProgress(started(TODAY, '07:30:00')));

        await click(fixture, button(element, 'Elimina'));

        expect(text(element.querySelector('dialog .pt-title'))).toBe('Eliminare il viaggio?');
        http.expectNone(DELETE_URL);
      });
    });

    it('a trip started yesterday less than 24 hours ago reads "In corso da ieri alle <time>" and keeps "Termina ora" and the full menu', async () => {
      const { element } = await openWith(inProgress(started(YESTERDAY, '10:00:00')));

      expect(text(card(element)!.querySelector('.pt-label'))).toBe('In corso da ieri alle 10:00');
      expect(text(card(element)!.querySelector('.pt-btn--xl'))).toBe('Termina ora');
      expect(menuItems(element)).toEqual(['Terminato alle…', 'Elimina']);
    });

    it('a trip started on an earlier day than yesterday reads the weekday, day and month', async () => {
      const { element } = await openWith(inProgress(started('2026-11-20', '18:10:00')));

      expect(text(card(element)!.querySelector('.pt-label'))).toBe(
        'In corso da venerdì 20 novembre alle 18:10',
      );
    });

    it('"Termina ora" of a trip started today ends it at once, with no dialog, and shows the ended trip', async () => {
      const { fixture, element, openEnded } = await openWith(
        inProgress(started(TODAY, '07:30:00')),
      );

      await click(fixture, button(element, 'Termina ora'));

      expect(document.querySelector('dialog[open]')).toBeNull();
      const request = http.expectOne(END_URL);
      expect(request.request.body).toEqual({ time: null, kilograms: null, kilometres: null });
      request.flush(started(TODAY, '07:30:00', { state: 'Ended', end: '09:00:00', number: 1 }));
      await settle(fixture);
      expect(openEnded).toHaveBeenCalledTimes(1);
    });

    it('a trip whose end asks a measure goes to the end page without ending', async () => {
      const { fixture, element, endUrl } = await openWith(
        inProgress(started(TODAY, '07:30:00'), 'Kilograms'),
      );

      await click(fixture, button(element, 'Termina ora'));

      await vi.waitFor(() => expect(endUrl()).toBe(END_PAGE));
      http.verify();
    });

    it('a trip started yesterday asks first, with how long it would last, and ends only on "Termina ora"', async () => {
      const { fixture, element, openEnded } = await openWith(
        inProgress(started(YESTERDAY, '20:00:00')),
      );

      await click(fixture, button(element, 'Termina ora'));

      expect(text(element.querySelector('dialog p:not(.pt-title)'))).toBe(
        'Il viaggio è iniziato ieri alle 20:00. Terminando adesso dura 13 ore.',
      );
      expect(
        Array.from(element.querySelectorAll('.pt-dialog__actions button')).map((b) => text(b)),
      ).toEqual(["Scrivi l'ora di arrivo", 'Termina ora']);
      http.expectNone(END_URL);

      await press(fixture, 1);
      http
        .expectOne(END_URL)
        .flush(started(YESTERDAY, '20:00:00', { state: 'Ended', end: '09:00:00', number: 1 }));
      await settle(fixture);
      expect(openEnded).toHaveBeenCalledTimes(1);
    });

    it.each([['Kilograms' as const], ['Kilometres' as const]])(
      'a %s trip started yesterday asks first, and its "Termina ora" opens the end page without ending',
      async (asks) => {
        const { fixture, element, endUrl } = await openWith(
          inProgress(started(YESTERDAY, '20:00:00'), asks),
        );

        await click(fixture, button(element, 'Termina ora'));

        expect(text(element.querySelector('dialog p:not(.pt-title)'))).toBe(
          'Il viaggio è iniziato ieri alle 20:00. Terminando adesso dura 13 ore.',
        );
        expect(endUrl()).toBe('/driver');

        await press(fixture, 1);

        await vi.waitFor(() => expect(endUrl()).toBe(END_PAGE));
        http.verify();
      },
    );

    it.each([['Kilograms' as const], ['Kilometres' as const]])(
      '"Scrivi l\'ora di arrivo" of a %s trip started yesterday opens the typed end',
      async (asks) => {
        const { fixture, element, endUrl } = await openWith(
          inProgress(started(YESTERDAY, '20:00:00'), asks),
        );
        await click(fixture, button(element, 'Termina ora'));

        await press(fixture, 0);

        await vi.waitFor(() => expect(endUrl()).toBe(TYPED_END_PAGE));
        http.verify();
      },
    );

    it('a trip started today that asks a measure goes straight to the end page, with no dialog', async () => {
      const { fixture, element, endUrl } = await openWith(
        inProgress(started(TODAY, '07:30:00'), 'Kilograms'),
      );

      await click(fixture, button(element, 'Termina ora'));

      expect(document.querySelector('dialog[open]')).toBeNull();
      await vi.waitFor(() => expect(endUrl()).toBe(END_PAGE));
    });

    it('"Scrivi l\'ora di arrivo" opens the end page and ends nothing', async () => {
      const { fixture, element, endUrl } = await openWith(
        inProgress(started(YESTERDAY, '20:00:00')),
      );
      await click(fixture, button(element, 'Termina ora'));

      await press(fixture, 0);

      await vi.waitFor(() => expect(endUrl()).toBe(TYPED_END_PAGE));
      expect(element.querySelector('dialog')).toBeNull();
      http.verify();
    });

    it('after 24 hours the card reads "In corso da ieri alle <time>", has no "Termina ora", the main button is "Terminato alle…" and the menu keeps only "Elimina"', async () => {
      const { fixture, element, endUrl } = await openWith(
        inProgress(started(YESTERDAY, '08:00:00')),
      );

      expect(text(card(element)!.querySelector('.pt-label'))).toBe('In corso da ieri alle 08:00');
      expect(button(element, 'Termina ora')).toBeUndefined();
      expect(text(card(element)!.querySelector('.pt-btn--xl'))).toBe('Terminato alle…');
      expect(menuItems(element)).toEqual(['Elimina']);

      await click(fixture, card(element)!.querySelector<HTMLElement>('.pt-btn--xl')!);

      await vi.waitFor(() => expect(endUrl()).toBe(TYPED_END_PAGE));
    });

    it('a trip started 23 hours ago still has "Termina ora"', async () => {
      const { element } = await openWith(inProgress(started(YESTERDAY, '10:00:00')));

      expect(button(element, 'Termina ora')).toBeDefined();
    });

    it("a refusal of the end shows the server's text on the home and the trip stays", async () => {
      const { fixture, element, openEnded } = await openWith(
        inProgress(started(TODAY, '07:30:00')),
      );
      await click(fixture, button(element, 'Termina ora'));

      http
        .expectOne(END_URL)
        .flush(
          { errorCode: 'Operations.Trip.Overlaps', detail: 'Hai già un viaggio dalle 08:00.' },
          { status: 422, statusText: 'Unprocessable' },
        );
      await settle(fixture);

      expect(notice(element)).toBe('Hai già un viaggio dalle 08:00.');
      expect(card(element)).not.toBeNull();
      expect(openEnded).not.toHaveBeenCalled();
    });

    it('an end that fails for another reason tells to call the office', async () => {
      const { fixture, element } = await openWith(inProgress(started(TODAY, '07:30:00')));
      await click(fixture, button(element, 'Termina ora'));

      http.expectOne(END_URL).flush(null, { status: 500, statusText: 'Server Error' });
      await settle(fixture);

      expect(notice(element)).toBe(
        'Non è stato possibile terminare il viaggio. Chiama la segreteria.',
      );
      expect(card(element)).not.toBeNull();
    });

    it('an end that is stale goes to the end page', async () => {
      const { fixture, element, endUrl } = await openWith(inProgress(started(TODAY, '07:30:00')));
      await click(fixture, button(element, 'Termina ora'));

      http.expectOne(END_URL).flush(null, { status: 409, statusText: 'Conflict' });
      await settle(fixture);

      await vi.waitFor(() => expect(endUrl()).toBe(END_PAGE));
    });

    it('an end the server cannot be reached for says "Connessione persa. Riprova."', async () => {
      const { fixture, element } = await openWith(inProgress(started(TODAY, '07:30:00')));
      await click(fixture, button(element, 'Termina ora'));

      http.expectOne(END_URL).error(new ProgressEvent('error'));
      await settle(fixture);

      expect(notice(element)).toBe('Connessione persa. Riprova.');
      expect(scrolled).toContain(element.querySelector('main > app-notice'));
    });

    it('a delete the server cannot be reached for says "Connessione persa. Riprova."', async () => {
      const { fixture, element } = await openWith(inProgress(started(TODAY, '07:30:00')));
      await click(fixture, button(element, 'Elimina'));
      await press(fixture, 1);

      http.expectOne(DELETE_URL).error(new ProgressEvent('error'));
      await settle(fixture);

      expect(notice(element)).toBe('Connessione persa. Riprova.');
      expect(card(element)).not.toBeNull();
    });

    it('"Elimina" asks first and "Annulla" sends nothing', async () => {
      const { fixture, element } = await openWith(inProgress(started(TODAY, '07:30:00')));

      await click(fixture, button(element, 'Elimina'));

      expect(text(element.querySelector('dialog .pt-title'))).toBe('Eliminare il viaggio?');
      http.expectNone(DELETE_URL);

      await press(fixture, 0);

      expect(element.querySelector('dialog')).toBeNull();
      http.verify();
    });

    it('confirming removes the trip and reads the home again', async () => {
      const { fixture, element } = await openWith(inProgress(started(TODAY, '07:30:00')));
      await click(fixture, button(element, 'Elimina'));

      await press(fixture, 1);
      http.expectOne(DELETE_URL).flush(null, { status: 204, statusText: 'No Content' });
      await settle(fixture);
      const reread = http.expectOne(URL);

      expect(element.querySelector('.pt-spinner')).not.toBeNull();
      expect(titles(element)).toEqual([]);

      reread.flush(HOME);
      await settle(fixture);

      expect(card(element)).toBeNull();
      expect(element.querySelector('dialog')).toBeNull();
    });

    it('a delete answered stale tells so and reads the home again', async () => {
      const { fixture, element, facade } = await openWith(inProgress(started(TODAY, '07:30:00')));
      await click(fixture, button(element, 'Elimina'));

      await press(fixture, 1);
      http.expectOne(DELETE_URL).flush(null, { status: 409, statusText: 'Conflict' });
      await settle(fixture);
      http.expectOne(URL).flush(HOME);
      await settle(fixture);

      expect(notice(element)).toBe('Si è verificato un errore. Riprova tra poco.');
      expect(card(element)).toBeNull();
      expect(scrolled).toEqual([element.querySelector('main > app-notice')]);

      facade.reloadHome();
      await settle(fixture);
      http.expectOne(URL).flush(HOME);
      await settle(fixture);

      expect(scrolled).toHaveLength(1);
    });

    describe('Da fare', () => {
      const PLANNED = [
        { trip: tripDto('Comune di Penne', { trailer: null }), daysToExpiry: 5 },
        {
          trip: tripDto('Ecoservizi Adriatica', { pickup: null, delivery: null }),
          daysToExpiry: 1,
        },
        { trip: tripDto('Terzo Cliente'), daysToExpiry: 0 },
      ];

      it('each planned trip is a card in the order received, a link to its page, with no button', async () => {
        const { element } = await openWith({ ...HOME, planned: PLANNED });

        const cards = Array.from(element.querySelectorAll('section .pt-choice'));

        expect(titles(element)).toEqual(['Da fare']);
        expect(cards.map((card) => text(card.querySelector('.min-w-0')!.firstChild))).toEqual([
          'Comune di Penne',
          'Ecoservizi Adriatica',
          'Terzo Cliente',
        ]);
        expect(cards.map((card) => card.getAttribute('href'))).toEqual([
          '/driver/trips/comune-di-penne',
          '/driver/trips/ecoservizi-adriatica',
          '/driver/trips/terzo-cliente',
        ]);
        expect(element.querySelector('section button')).toBeNull();
      });

      it('the last line of a card says when the trip expires', async () => {
        const { element } = await openWith({ ...HOME, planned: PLANNED });

        const lines = Array.from(element.querySelectorAll('section .pt-choice')).map((card) =>
          Array.from(card.querySelectorAll('.pt-choice__hint')).map((hint) => text(hint)),
        );

        expect(lines).toEqual([
          ['Magazzino A → Cantiere X', 'AB123CD', 'Scade tra 5 giorni'],
          ['Nessun luogo', 'AB123CD + XA456ZZ', 'Scade domani'],
          ['Magazzino A → Cantiere X', 'AB123CD + XA456ZZ', 'Scade oggi'],
        ]);
      });

      it('with no planned trip there is no section', async () => {
        const { element } = await openWith(HOME);

        expect(titles(element)).not.toContain('Da fare');
      });
    });

    describe('Ultimo viaggio', () => {
      const lastEnded = (
        extra: Partial<Trip> = {},
        missingDocuments: ('DeliveryNote' | 'DeliverySlip' | 'WasteForm')[] = [],
      ) => ({
        trip: started(TODAY, '07:30:00', {
          id: 't9',
          state: 'Ended',
          end: '11:40:00',
          number: 128,
          ...extra,
        }),
        missingDocuments,
      });
      const last = (element: HTMLElement) =>
        element.querySelector<HTMLElement>('main > section:has(.pt-card)');

      it.each([
        ['today', TODAY, 'Concluso oggi alle 11:40 · n. 128'],
        ['yesterday', YESTERDAY, 'Concluso ieri alle 11:40 · n. 128'],
        ['another day', '2026-11-20', 'Concluso venerdì 20 novembre alle 11:40 · n. 128'],
      ])('with no trip in progress shows the last ended trip, ended %s', async (_, day, label) => {
        const { element } = await openWith({ ...HOME, lastEnded: lastEnded({ day }) });

        expect(titles(element)).toEqual(['Ultimo viaggio']);
        const card = last(element)!;
        expect(text(card.querySelector('.pt-label'))).toBe(label);
        expect(text(card.querySelector('.pt-title'))).toBe('Calcestruzzi Vestina S.p.A.');
        expect(text(card.querySelector('.pt-muted'))).toBe('Magazzino A → Cantiere X');
        expect(card.querySelector('.pt-pill--warn')).toBeNull();
      });

      it('names the first missing document in a warning pill', async () => {
        const { element } = await openWith({
          ...HOME,
          lastEnded: lastEnded({}, ['DeliverySlip', 'WasteForm']),
        });

        expect(text(last(element)!.querySelector('.pt-pill--warn'))).toBe('Manca la bolla');
      });

      it('a tap on the card opens the documents of the trip', async () => {
        const { fixture, element } = await openWith({ ...HOME, lastEnded: lastEnded() });

        const link = last(element)!.querySelector<HTMLAnchorElement>('a')!;
        expect(link.getAttribute('href')).toBe('/driver/trips/t9/documents');

        await click(fixture, link);

        await vi.waitFor(() =>
          expect(TestBed.inject(Router).url).toBe('/driver/trips/t9/documents'),
        );
      });

      it('"Ripeti", with its own icon, opens "Nuovo viaggio" with the answers of that trip', async () => {
        const { facade, fixture, element } = await openWith({ ...HOME, lastEnded: lastEnded() });
        const repeat = Array.from(last(element)!.querySelectorAll('button')).find(
          (candidate) => text(candidate) === 'Ripeti',
        )!;

        expect(repeat.querySelector('use')?.getAttribute('href')).toContain('#repeat');
        await click(fixture, repeat);

        await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/driver/new-trip'));
        expect(facade.takeRepeat()).toEqual({
          vehicle: vehicle('AB123CD'),
          trailer: vehicle('XA456ZZ', 'Trailer'),
          customer: {
            id: 'Calcestruzzi Vestina S.p.A.',
            companyName: 'Calcestruzzi Vestina S.p.A.',
            vatNumber: null,
          },
          pickup: place('Magazzino A'),
          delivery: { ...place('Cantiere X'), municipality: 'Chieti Scalo' },
        });
        expect(http.match((r) => r.method !== 'GET')).toEqual([]);
      });

      it('is not shown while a trip is in progress', async () => {
        const { element } = await openWith({
          ...inProgress(started(TODAY, '07:30:00')),
          lastEnded: lastEnded(),
        });

        expect(titles(element)).not.toContain('Ultimo viaggio');
        expect(text(element)).not.toContain('Concluso');
      });

      it('"Da fare" comes after "Ultimo viaggio"', async () => {
        const planned = [{ trip: tripDto('Comune di Penne'), daysToExpiry: 5 }];

        const { element } = await openWith({ ...HOME, planned, lastEnded: lastEnded() });

        expect(titles(element)).toEqual(['Ultimo viaggio', 'Da fare']);
      });
    });

    describe('with nothing to show', () => {
      it('shows an empty card with no trip, nothing in progress and nothing planned', async () => {
        const { element } = await openWith(HOME);

        const empty = element.querySelector('main > .pt-empty')!;
        expect(text(empty.querySelector('.pt-title'))).toBe('Nessun viaggio');
        expect(text(empty.querySelector('.pt-muted'))).toBe(
          'Tocca «Nuovo viaggio» per inserire il primo.',
        );
      });

      it('shows only "Da fare" with planned trips and no ended trip', async () => {
        const { element } = await openWith({
          ...HOME,
          planned: [{ trip: tripDto('Comune di Penne'), daysToExpiry: 5 }],
        });

        expect(titles(element)).toEqual(['Da fare']);
        expect(element.querySelector('.pt-empty')).toBeNull();
      });

      it('shows no empty card with a trip in progress and nothing else', async () => {
        const { element } = await openWith(inProgress(started(TODAY, '07:30:00')));

        expect(element.querySelector('.pt-empty')).toBeNull();
      });
    });
  });
});
