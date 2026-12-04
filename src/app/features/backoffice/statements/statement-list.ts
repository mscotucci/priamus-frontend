import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  ChangeDetectionStrategy,
  Component,
  LOCALE_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Topbar } from '../../../core/layout/topbar';
import { Icon } from '../../../shared/components/icon/icon';
import { Notice } from '../../../shared/components/notice/notice';
import { Period, PeriodMenu } from '../../../shared/components/period-menu/period-menu';
import { isoDay, periodLabel } from '../../../shared/dates/day';
import { formatEuros } from '../customers/contract-labels';
import { StatementRow } from './statements-api';
import { StatementsFacade } from './statements-facade';

/** What the page tells the trip list to open on, read once when the list starts. */
const ISSUES_STATE = { view: 'Issues' };

@Component({
  selector: 'app-statement-list',
  imports: [Topbar, TranslatePipe, Icon, Notice, PeriodMenu, RouterLink, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 flex-col' },
  templateUrl: './statement-list.html',
})
export class StatementList {
  protected readonly facade = inject(StatementsFacade);
  private readonly translate = inject(TranslateService);
  private readonly locale = inject(LOCALE_ID);

  protected readonly today = isoDay(new Date());
  protected readonly issuesState = ISSUES_STATE;

  /** The files being fetched: `'excel'` and customer ids; each button is disabled only for its own. */
  protected readonly downloading = signal<ReadonlySet<string>>(new Set());
  protected readonly downloadFailed = signal(false);

  protected readonly response = this.facade.statements;
  protected readonly rows = computed(() => this.response()?.rows ?? []);
  protected readonly empty = computed(() => this.response() !== null && this.rows().length === 0);

  protected readonly periodText = computed(() => periodLabel(this.facade.period(), this.locale));

  protected readonly line = computed(() => {
    const figures = this.response()?.figures;
    if (!figures) {
      return undefined;
    }
    return this.translate.instant('statements.line', {
      period: this.periodText(),
      count: this.translate.instant(
        figures.customers === 1 ? 'statements.customers.one' : 'statements.customers.other',
        { count: figures.customers },
      ),
    });
  });

  protected readonly amount = formatEuros;

  /** A mode amount, or null when the customer has no trip of that mode. */
  protected mode(value: number | null): string | null {
    return value === null ? null : this.amount(value);
  }

  /** "2 · 640,00 €", or null when no trip was priced at the night price. */
  protected night(row: StatementRow): string | null {
    return row.nightTrips === 0 ? null : `${row.nightTrips} · ${this.amount(row.nightAmount)}`;
  }

  protected async downloadExcel(): Promise<void> {
    await this.download('excel', () => this.facade.downloadExcel());
  }

  protected async downloadPdf(customerId: string): Promise<void> {
    await this.download(customerId, () => this.facade.downloadPdf(customerId));
  }

  private async download(key: string, run: () => ReturnType<StatementsFacade['downloadExcel']>) {
    this.downloadFailed.set(false);
    this.downloading.update((keys) => new Set(keys).add(key));
    const outcome = await run();
    this.downloading.update((keys) => {
      const rest = new Set(keys);
      rest.delete(key);
      return rest;
    });
    if (outcome === 'failed') {
      this.downloadFailed.set(true);
    }
  }

  protected changePeriod(period: Period): void {
    this.downloadFailed.set(false);
    this.facade.setPeriod(period);
  }

  protected reload(): void {
    this.downloadFailed.set(false);
    this.facade.reload();
  }
}
