import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import localeIt from '@angular/common/locales/it';
import { Component, LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslateService } from '@ngx-translate/core';
import { CurrentUser } from '../../../core/auth/auth-api';
import { Session } from '../../../core/auth/session';
import { provideTestI18n } from '../../../core/i18n/i18n-testing';
import { userWithRole } from '../../../core/testing/dom-testing';
import { settle } from '../../../core/testing/interaction-testing';
import { MyTripsPage } from './my-trips-page';
import { Trips } from './trips';
import type { MyTrips, Trip } from './trips-api';
import { TripsFacade } from './trips-facade';

registerLocaleData(localeIt);

const URL = '/api/operations/driver/my-trips';
const HOME_URL = '/api/operations/driver/home';

const vehicle = (plate: string, kind: Trip['vehicle']['kind'] = 'StandaloneVehicle') => ({
  id: plate,
  kind,
  licensePlate: plate,
  description: `Mezzo ${plate}`,
  requiresTrailer: false,
});

const ended = (
  id: string,
  number: number,
  day: string,
  extra: Partial<Trip> = {},
): MyTrips['trips'][number] => ({
  missingDocuments: 0,
  trip: tripOf(id, number, day, extra),
});

const tripOf = (id: string, number: number, day: string, extra: Partial<Trip>): Trip => ({
  id,
  state: 'Ended',
  customer: { id: `c-${id}`, companyName: `Cliente ${id}`, vatNumber: null },
  vehicle: vehicle('PE482WF'),
  trailer: null,
  pickup: null,
  delivery: null,
  day,
  start: '06:00:00',
  end: '07:30:00',
  kilograms: null,
  kilometres: null,
  number,
  ...extra,
});

const text = (element: Node | null | undefined) =>
  element?.textContent?.replace(/\s+/g, ' ').trim();

@Component({ template: '' })
class HomeStub {}

// The driver area as the app wires it, without its guards and without the pages of other phases.
const routes = [
  {
    path: 'driver',
    component: Trips,
    children: [
      { path: '', component: HomeStub },
      { path: 'my-trips', component: MyTripsPage },
    ],
  },
];

describe('MyTripsPage', () => {
  let http: HttpTestingController;

  beforeEach(() => {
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
            signOut: () => Promise.resolve(),
          },
        },
      ],
    });
    TestBed.inject(TranslateService).use('it');
    http = TestBed.inject(HttpTestingController);
  });

  /** Answers the read of the home that gives the bar its count. */
  const answerHome = (tripsMissingDocuments = 0) => {
    for (const request of http.match(HOME_URL)) {
      request.flush({
        firstName: 'Marco',
        lastName: 'Di Tullio',
        inProgress: null,
        planned: [],
        repeatableTrips: [],
        lastEnded: null,
        tripsMissingDocuments,
      });
    }
  };

  const open = async (body: MyTrips | 'failure' | null = null, missingDocuments = 0) => {
    const harness = await RouterTestingHarness.create('/driver/my-trips');
    harness.detectChanges();
    if (body !== null) {
      const request = http.expectOne(URL);
      if (body === 'failure') {
        request.flush(null, { status: 500, statusText: 'Server Error' });
      } else {
        request.flush(body);
      }
    }
    answerHome(missingDocuments);
    await harness.fixture.whenStable();
    harness.detectChanges();
    return harness.routeNativeElement as HTMLElement;
  };

  const PAGE: MyTrips = {
    today: '2026-11-27',
    trips: [
      ended('a', 1251, '2026-11-27', {
        kilograms: 3520,
        start: '10:15:00',
        end: '11:40:00',
        pickup: { id: 'p', name: 'Magazzino centrale', municipality: 'Penne' },
        delivery: { id: 'd', name: 'Cantiere A14', municipality: 'Penne' },
      }),
      ended('b', 1248, '2026-11-27', {
        vehicle: vehicle('PE117MR', 'Tractor'),
        trailer: vehicle('AB29104', 'Trailer'),
      }),
      ended('c', 1247, '2026-11-26', {
        kilometres: 42,
        start: '15:20:00',
        end: '16:45:00',
        delivery: { id: 'd2', name: 'Discarica Cerratina', municipality: 'Penne' },
      }),
      ended('d', 1240, '2026-11-25', { start: '08:00:00', end: '08:45:00' }),
    ],
    olderMissingDocuments: [],
  };

  it('shows the top bar with the centred title only, no back arrow, then the intro', async () => {
    const element = await open(PAGE);

    expect(text(element.querySelector('h1'))).toBe('I miei viaggi');
    expect(element.querySelectorAll('header a, header button')).toHaveLength(0);
    expect(text(element.querySelector('main > p'))).toBe(
      'Viaggi conclusi negli ultimi 7 giorni. Tocca un viaggio per i suoi documenti.',
    );
    http.verify();
  });

  it('shows the counters Oggi and Ultimi 7 giorni at the top as two plain cards that open nothing', async () => {
    const element = await open(PAGE);

    const first = element.querySelector('main')!.firstElementChild!;
    const cards = Array.from(first.querySelectorAll('.pt-card'));
    expect(cards.map((card) => text(card))).toEqual(['Oggi2', 'Ultimi 7 giorni4']);
    expect(first.querySelectorAll('a, button')).toHaveLength(0);
  });

  it('counts "Oggi" from the day of the server, not the clock of the phone', async () => {
    const element = await open({ ...PAGE, today: '2026-11-26' });

    expect(
      text(element.querySelector('main')!.firstElementChild!.querySelectorAll('.pt-card')[0]),
    ).toBe('Oggi1');
  });

  it('ends with the line sending to the secretary, under the list', async () => {
    const line = 'Per i viaggi più vecchi chiedi alla segreteria.';
    const withList = await open(PAGE);
    expect(text(withList.querySelector('main')!.lastElementChild)).toBe(line);
    expect(withList.querySelector('main')!.lastElementChild!.tagName).toBe('P');
    http.verify();
  });

  it('shows the line under the empty state too', async () => {
    const element = await open({ today: '2026-11-27', trips: [], olderMissingDocuments: [] });

    const main = element.querySelector('main')!;
    expect(text(main.lastElementChild)).toBe('Per i viaggi più vecchi chiedi alla segreteria.');
    expect(main.querySelector('.pt-empty')).not.toBeNull();
  });

  it('shows the bar with the count of the trips missing documents, asked from the home read', async () => {
    const element = await open(PAGE, 2);

    expect(text(element.querySelector('app-driver-nav .pt-count--warn'))).toBe('2');
    expect(
      element.querySelector('app-driver-nav a[aria-current="page"]')?.getAttribute('href'),
    ).toBe('/driver/my-trips');
    http.verify();
  });

  it('shows the bar after the content, and the content as before', async () => {
    const element = await open(PAGE);

    expect(element.querySelector('main + app-driver-nav nav')).not.toBeNull();
    expect(element.querySelectorAll('main section')).toHaveLength(3);
  });

  it('groups the trips by the day they started, titled from the server today, in the order sent', async () => {
    const element = await open(PAGE);

    const sections = Array.from(element.querySelectorAll('main section'));

    expect(sections.map((s) => text(s.querySelector('h2')))).toEqual([
      'Oggi, venerdì 27 novembre',
      'Ieri, giovedì 26 novembre',
      'Mercoledì 25 novembre',
    ]);
    expect(sections.map((s) => s.querySelectorAll('.pt-card').length)).toEqual([2, 1, 1]);
  });

  it('shows on each card the customer, the number, the places, the plates, the measure and the times', async () => {
    const element = await open(PAGE);

    const cards = Array.from(element.querySelectorAll('a.pt-card')).map((card) =>
      Array.from(card.querySelectorAll('.min-w-0 > *')).map((line) => text(line)),
    );

    expect(cards).toEqual([
      [
        'Cliente a n. 1251',
        'Magazzino centrale → Cantiere A14',
        'PE482WF',
        '3.520 kg · 10:15 – 11:40',
      ],
      [
        'Cliente b n. 1248',
        'Nessun luogo',
        'PE117MR + AB29104',
        '1 ora e 30 minuti · 06:00 – 07:30',
      ],
      ['Cliente c n. 1247', '→ Discarica Cerratina', 'PE482WF', '42 km · 15:20 – 16:45'],
      ['Cliente d n. 1240', 'Nessun luogo', 'PE482WF', '45 minuti · 08:00 – 08:45'],
    ]);
  });

  it('lists what the API sends and never shows a price', async () => {
    const element = await open(PAGE);

    expect(element.querySelectorAll('a.pt-card').length).toBe(PAGE.trips.length);
    expect(element.textContent).not.toContain('€');
  });

  it('every card is a link with a chevron to the documents of its trip, the trips of the window only', async () => {
    const element = await open(PAGE);

    const cards = Array.from(element.querySelectorAll<HTMLAnchorElement>('main a.pt-card'));
    expect(cards.map((card) => card.getAttribute('href'))).toEqual(
      PAGE.trips.map((item) => `/driver/trips/${item.trip.id}/documents`),
    );
    for (const card of cards) {
      expect(card.querySelector('use[href$="#chevron-right"]')).not.toBeNull();
    }
    expect(element.querySelectorAll('main button').length).toBe(0);
  });

  it('a card whose trip misses documents carries the pill "Manca un documento" or "Mancano <n> documenti", the others none', async () => {
    const element = await open({
      ...PAGE,
      trips: [
        { ...PAGE.trips[0], missingDocuments: 1 },
        { ...PAGE.trips[1], missingDocuments: 2 },
        PAGE.trips[2],
      ],
    });

    const pills = Array.from(element.querySelectorAll('a.pt-card')).map((card) =>
      text(card.querySelector('.pt-pill--warn')),
    );
    expect(pills).toEqual(['Manca un documento', 'Mancano 2 documenti', undefined]);
  });

  it('says there is nothing to show when no trip ended in the last 7 days', async () => {
    const element = await open({ today: '2026-11-27', trips: [], olderMissingDocuments: [] });

    expect(text(element.querySelector('.pt-empty .pt-title'))).toBe(
      'Nessun viaggio concluso negli ultimi 7 giorni',
    );
    expect(text(element.querySelector('.pt-empty .pt-muted'))).toBe(
      'I viaggi compaiono qui quando li termini.',
    );
    expect(element.querySelector('h2')).toBeNull();
  });

  describe('the older trips that miss a document', () => {
    const OLDER: MyTrips = {
      ...PAGE,
      olderMissingDocuments: [
        {
          missingDocuments: 2,
          trip: tripOf('o1', 1231, '2026-11-19', { kilograms: 9800, start: '08:10:00' }),
        },
        { missingDocuments: 1, trip: tripOf('o2', 1233, '2026-11-20', {}) },
      ],
    };

    it('lists them first, over the days, oldest first, under their line, with number and day, the pill and the link to their documents', async () => {
      const element = await open(OLDER);

      const sections = Array.from(element.querySelectorAll('main section'));
      expect(text(sections[0].querySelector('h2'))).toBe('Documenti mancanti');
      expect(text(sections[0].querySelector('p'))).toBe(
        'Viaggi più vecchi a cui manca un documento richiesto.',
      );
      const cards = Array.from(sections[0].querySelectorAll('a.pt-card'));
      expect(cards.map((card) => text(card.querySelector('.pt-muted.shrink-0')))).toEqual([
        'n. 1231 · 19/11',
        'n. 1233 · 20/11',
      ]);
      expect(cards.map((card) => text(card.querySelector('.pt-pill--warn')))).toEqual([
        'Mancano 2 documenti',
        'Manca un documento',
      ]);
      expect(cards[0].getAttribute('href')).toBe('/driver/trips/o1/documents');
      expect(cards[0].querySelector('.pt-tile--warn')).not.toBeNull();
      expect(text(sections[1].querySelector('h2'))).toBe('Oggi, venerdì 27 novembre');
    });

    it('shows no section without such a trip', async () => {
      const element = await open(PAGE);

      expect(text(element.querySelector('main section h2'))).not.toBe('Documenti mancanti');
    });

    it('shows the empty state only with no trip in the 7 days and no older one', async () => {
      const element = await open({ ...OLDER, trips: [] });

      expect(element.querySelector('.pt-empty')).toBeNull();
      expect(text(element.querySelector('main section h2'))).toBe('Documenti mancanti');
    });

    it('reaches the page "Documenti" of an old open trip from its card', async () => {
      const element = await open(OLDER);

      expect(element.querySelector('main section a.pt-card')?.getAttribute('href')).toBe(
        '/driver/trips/o1/documents',
      );
    });

    it('a trip no longer in the response has no card and no link', async () => {
      const element = await open({
        ...OLDER,
        olderMissingDocuments: [OLDER.olderMissingDocuments[1]],
      });

      expect(element.querySelector('a[href="/driver/trips/o1/documents"]')).toBeNull();
    });

    it('says nothing of an anomaly or an acceptance', async () => {
      const element = await open(OLDER);

      expect(text(element)).not.toMatch(/anomali|accettat/i);
    });
  });

  describe('the notice after the last document of an old trip', () => {
    it('says that the documents of the trip are complete, and shows the page as it is', async () => {
      const harness = await RouterTestingHarness.create('/driver');
      await harness.routeDebugElement!.injector.get(TripsFacade).completeOldTrip(1231);
      harness.detectChanges();
      http.expectOne(URL).flush(PAGE);
      answerHome();
      await harness.fixture.whenStable();
      harness.detectChanges();
      const element = harness.routeNativeElement as HTMLElement;

      expect(text(element.querySelector('main > .pt-notice--success'))).toBe(
        'Documenti del viaggio n. 1231 completi.',
      );
      expect(element.querySelectorAll('main section')).toHaveLength(3);
    });

    it('shows no notice when the page is opened another way', async () => {
      const element = await open(PAGE);

      expect(element.querySelector('.pt-notice--success')).toBeNull();
    });
  });

  it('shows the spinner while loading', async () => {
    const harness = await RouterTestingHarness.create('/driver/my-trips');
    harness.detectChanges();
    const element = harness.routeNativeElement as HTMLElement;

    expect(text(element.querySelector('[role="status"]'))).toBe('Caricamento…');
    http.expectOne(URL);
  });

  it('shows a notice with "Riprova" when the read fails, and reads again', async () => {
    const element = await open('failure');

    expect(text(element.querySelector('app-notice'))).toContain('Si è verificato un errore');

    element.querySelector<HTMLButtonElement>('app-notice button')!.click();
    await settle();
    http.expectOne(URL).flush({ today: '2026-11-27', trips: [] });
    await settle();
    TestBed.tick();

    expect(element.querySelector('app-notice')).toBeNull();
    expect(text(element.querySelector('.pt-empty .pt-title'))).toBe(
      'Nessun viaggio concluso negli ultimi 7 giorni',
    );
  });
});
