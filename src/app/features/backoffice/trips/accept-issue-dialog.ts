import { formatDate } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  LOCALE_ID,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NoticeContent } from '../../../core/api/api-error';
import { Dialog } from '../../../shared/components/dialog/dialog';
import { Notice } from '../../../shared/components/notice/notice';
import { BackofficeTripsFacade } from './backoffice-trips-facade';
import { type MissingDocument, missingSentenceText } from './trip-issue-texts';

/** The trip whose missing documents the dialog accepts. */
export interface IssueTarget {
  id: string;
  number: number | null;
  customer: string;
  day: string | null;
  missingDocuments: readonly MissingDocument[];
}

/** The one dialog of acceptance, opened from the row of an anomaly and from the drawer. */
@Component({
  selector: 'app-accept-issue-dialog',
  imports: [Dialog, Notice, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './accept-issue-dialog.html',
})
export class AcceptIssueDialog {
  private readonly facade = inject(BackofficeTripsFacade);
  private readonly translate = inject(TranslateService);
  private readonly locale = inject(LOCALE_ID);
  private readonly injector = inject(Injector);

  readonly target = input.required<IssueTarget>();
  /** Emits with `true` when the documents were accepted. */
  readonly closed = output<boolean>();

  private readonly reasonField = viewChild.required<ElementRef<HTMLInputElement>>('field');
  protected readonly reason = signal('');
  protected readonly reasonMissing = signal(false);
  protected readonly sending = signal(false);
  protected readonly notice = signal<NoticeContent | null>(null);

  protected readonly line = computed(() => {
    const { number, customer, day } = this.target();
    return this.translate.instant('trips.issue.dialog.line', {
      number,
      customer,
      day: day === null ? '' : formatDate(day, 'dd/MM', this.locale),
    });
  });

  protected readonly text = computed(() => {
    const sentence = missingSentenceText(this.target().missingDocuments, (key, params) =>
      this.translate.instant(key, params),
    );
    return this.translate.instant('trips.issue.dialog.text', {
      missing: this.translate.instant(sentence.key, sentence.params),
    });
  });

  constructor() {
    afterNextRender({ read: () => this.reasonField().nativeElement.focus() });
  }

  protected typed(value: string): void {
    this.reason.set(value);
    this.reasonMissing.set(false);
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.sending()) {
      return;
    }
    const reason = this.reason().trim();
    if (reason === '') {
      this.reasonMissing.set(true);
      return;
    }
    this.sending.set(true);
    this.notice.set(null);
    const outcome = await this.facade.acceptIssue(this.target().id, reason);
    this.sending.set(false);
    switch (outcome.kind) {
      case 'done':
        this.closed.emit(true);
        return;
      case 'refused':
        this.notice.set({ detail: outcome.detail });
        break;
      case 'missing':
        this.notice.set({ key: 'trips.drawer.gone' });
        break;
      default:
        this.notice.set({ key: 'errors.generic' });
    }
    // the field was disabled during the call; it is enabled again only after the next render
    afterNextRender(() => this.reasonField().nativeElement.focus(), { injector: this.injector });
  }

  protected cancel(): void {
    this.closed.emit(false);
  }
}
