import { HttpResourceRequest } from '@angular/common/http';
import { Injectable } from '@angular/core';
import type { components } from '../../../core/api/generated/api-types';
import type { Period } from '../../../shared/components/period-menu/period-menu';

type Schemas = components['schemas'];

export type StatementsResponse = Schemas['StatementsResponse'];
export type StatementRow = Schemas['StatementRowDto'];
export type StatementFigures = Schemas['StatementFigures'];

const URL = '/api/operations/backoffice/statements';

@Injectable({ providedIn: 'root' })
export class StatementsApi {
  list(period: Period): HttpResourceRequest {
    return { url: URL, params: { from: period.from, to: period.to } };
  }

  /** The Excel of every ended trip of the period; a `GET` read as a file. */
  excelUrl(): string {
    return `${URL}/excel`;
  }

  /** The PDF statement of one customer for the period; a `GET` read as a file. */
  pdfUrl(customerId: string): string {
    return `${URL}/${customerId}/pdf`;
  }
}
