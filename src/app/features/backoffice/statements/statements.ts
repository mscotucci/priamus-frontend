import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { StatementsFacade } from './statements-facade';

@Component({
  selector: 'app-statements',
  imports: [RouterOutlet],
  providers: [StatementsFacade],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 flex-col' },
  template: `<router-outlet />`,
})
export class Statements {}
