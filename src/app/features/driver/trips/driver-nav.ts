import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Icon } from '../../../shared/components/icon/icon';

/** The navigation bar of the driver app: Home, Nuovo viaggio, I miei viaggi, with the count of the trips missing documents on the last one. */
@Component({
  selector: 'app-driver-nav',
  imports: [RouterLink, RouterLinkActive, TranslatePipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sticky bottom-0 z-10 mt-auto block' },
  template: `
    <nav
      class="pt-tabbar min-[900px]:px-[calc((100%-640px)/2)]!"
      [attr.aria-label]="'driver.nav.label' | translate"
    >
      <a
        class="pt-tabbar__item"
        routerLink="/driver"
        routerLinkActive
        ariaCurrentWhenActive="page"
        [routerLinkActiveOptions]="{ exact: true }"
      >
        <span class="pt-tabbar__icon"><app-icon name="home" /></span
        >{{ 'driver.nav.home' | translate }}
      </a>
      <a class="pt-tabbar__item pt-tabbar__item--raised" routerLink="/driver/new-trip">
        <span class="pt-tabbar__round"><app-icon name="plus" size="lg" /></span
        >{{ 'driver.nav.newTrip' | translate }}
      </a>
      <a
        class="pt-tabbar__item"
        routerLink="/driver/my-trips"
        routerLinkActive
        ariaCurrentWhenActive="page"
      >
        <span class="pt-tabbar__icon">
          <app-icon name="route" />
          @if (missingDocuments() > 0) {
            <span class="pt-count pt-count--warn">{{ missingDocuments() }}</span>
          }
        </span>
        {{ 'driver.nav.myTrips' | translate }}
      </a>
    </nav>
  `,
})
export class DriverNav {
  /** The ended trips of the driver with a required document still missing. */
  readonly missingDocuments = input.required<number>();
}
