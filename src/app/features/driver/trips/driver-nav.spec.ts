import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { provideTestI18n } from '../../../core/i18n/i18n-testing';
import { DriverNav } from './driver-nav';

@Component({ template: '' })
class Page {}

@Component({
  imports: [DriverNav],
  template: '<app-driver-nav [missingDocuments]="missing()" />',
})
class Host {
  readonly missing = signal(0);
}

const text = (element: Node | null | undefined) =>
  element?.textContent?.replace(/\s+/g, ' ').trim();

describe('DriverNav', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideTestI18n(),
        provideRouter([
          { path: 'driver', component: Page },
          { path: 'driver/new-trip', component: Page },
          { path: 'driver/my-trips', component: Page },
        ]),
      ],
    });
    TestBed.inject(TranslateService).use('it');
  });

  const show = async (url: string, missing = 0) => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.missing.set(missing);
    await TestBed.inject(Router).navigateByUrl(url);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('offers Home, Nuovo viaggio and I miei viaggi in this order, each with an icon, "I miei viaggi" with the route icon, in a navigation named "Navigazione"', async () => {
    const element = await show('/driver');

    expect(element.querySelector('nav')?.getAttribute('aria-label')).toBe('Navigazione');
    const items = Array.from(element.querySelectorAll('nav a'));
    expect(items.map((item) => text(item))).toEqual(['Home', 'Nuovo viaggio', 'I miei viaggi']);
    expect(items.map((item) => item.querySelector('use')?.getAttribute('href'))).toEqual([
      expect.stringMatching(/#home$/),
      expect.stringMatching(/#plus$/),
      expect.stringMatching(/#route$/),
    ]);
  });

  it('links to the home, the new trip form and the list of the trips', async () => {
    const element = await show('/driver');

    expect(
      Array.from(element.querySelectorAll('nav a')).map((item) => item.getAttribute('href')),
    ).toEqual(['/driver', '/driver/new-trip', '/driver/my-trips']);
  });

  it('raises "Nuovo viaggio" as a round button, and marks only Home as current on the home', async () => {
    const element = await show('/driver');

    const raised = element.querySelector('.pt-tabbar__item--raised');
    expect(text(raised)).toBe('Nuovo viaggio');
    expect(raised?.querySelector('.pt-tabbar__round')).not.toBeNull();
    const marked = Array.from(element.querySelectorAll('nav a[aria-current="page"]'));
    expect(marked.map((item) => text(item))).toEqual(['Home']);
  });

  it('marks only "I miei viaggi" as current on the list of the trips', async () => {
    const element = await show('/driver/my-trips');

    const marked = Array.from(element.querySelectorAll('nav a[aria-current="page"]'));
    expect(marked.map((item) => text(item))).toEqual(['I miei viaggi']);
  });

  it('shows the count of the trips missing documents on "I miei viaggi" when above 0', async () => {
    const element = await show('/driver', 3);

    expect(text(element.querySelector('.pt-count--warn'))).toBe('3');
    expect(element.querySelectorAll('.pt-count')).toHaveLength(1);
    expect(text(element.querySelectorAll('nav a')[2])).toBe('3 I miei viaggi');
  });

  it('shows no count on "I miei viaggi" with no trip missing documents', async () => {
    const element = await show('/driver', 0);

    expect(element.querySelector('.pt-count')).toBeNull();
  });
});
