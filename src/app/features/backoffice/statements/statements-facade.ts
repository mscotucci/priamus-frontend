import { HttpClient, httpResource } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { currentMonth, type Period } from '../../../shared/components/period-menu/period-menu';
import { saveFile } from '../../../shared/download/save-file';
import { StatementsApi, StatementsResponse } from './statements-api';

/** What a download came to: the file was saved, or it was not and the page says so. */
export type DownloadOutcome = 'done' | 'failed';

@Injectable()
export class StatementsFacade {
  private readonly api = inject(StatementsApi);
  private readonly http = inject(HttpClient);

  private readonly periodState = signal<Period>(currentMonth());
  readonly period = this.periodState.asReadonly();

  private readonly resource = httpResource<StatementsResponse>(() =>
    this.api.list(this.periodState()),
  );

  /** The statements of the period; `null` until they are read. */
  readonly statements = computed<StatementsResponse | null>(() =>
    this.resource.hasValue() ? this.resource.value() : null,
  );
  readonly loading = computed(() => this.resource.isLoading());
  readonly failed = computed(() => this.resource.status() === 'error');

  setPeriod(period: Period): void {
    this.periodState.set(period);
  }

  reload(): void {
    this.resource.reload();
  }

  downloadExcel(): Promise<DownloadOutcome> {
    return this.download(this.api.excelUrl());
  }

  downloadPdf(customerId: string): Promise<DownloadOutcome> {
    return this.download(this.api.pdfUrl(customerId));
  }

  private async download(url: string): Promise<DownloadOutcome> {
    const { from, to } = this.periodState();
    try {
      await saveFile(this.http, url, { from, to });
      return 'done';
    } catch {
      return 'failed';
    }
  }
}
