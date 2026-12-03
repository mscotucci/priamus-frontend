import type { TripListItem } from './backoffice-trips-api';

export type MissingDocument = TripListItem['missingDocuments'][number];

/** Says a translation key as a text: `TranslateService.instant` fits. */
export type Say = (key: string, params?: Record<string, string>) => string;

/** A text for the translate pipe: `key | translate: params`. */
export interface IssueText {
  key: string;
  params: { names: string };
}

const nameKey = (prefix: string, document: MissingDocument): string =>
  `trips.issue.${prefix}.${document.toLowerCase()}`;

/** The column "Manca": the documents with no attachment, as "DDT, formulario rifiuti". */
export function missingColumnText(documents: readonly MissingDocument[], say: Say): string {
  return documents.map((document) => say(nameKey('name', document))).join(', ');
}

/** The sentence that names what is missing: "Manca il DDT.", "Mancano il DDT e il formulario rifiuti.". */
export function missingSentenceText(documents: readonly MissingDocument[], say: Say): IssueText {
  const names = documents.map((document) => say(nameKey('the', document)));
  const list =
    names.length === 1
      ? names[0]
      : say('trips.issue.join', {
          head: names.slice(0, -1).join(', '),
          last: names[names.length - 1],
        });
  return {
    key: `trips.issue.missing.${names.length === 1 ? 'one' : 'many'}`,
    params: { names: list },
  };
}
