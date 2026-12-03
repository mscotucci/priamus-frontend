import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { provideTestI18n } from '../../../core/i18n/i18n-testing';
import { missingColumnText, missingSentenceText } from './trip-issue-texts';

describe('the texts of what a trip misses', () => {
  let say: (key: string, params?: Record<string, string>) => string;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideTestI18n()] });
    const translate = TestBed.inject(TranslateService);
    translate.use('it');
    say = (key, params) => translate.instant(key, params) as string;
  });

  const sentence = (...documents: Parameters<typeof missingSentenceText>[0]) => {
    const text = missingSentenceText(documents, say);
    return say(text.key, text.params);
  };

  it.each([
    [['DeliveryNote'], 'Manca il DDT.'],
    [['DeliverySlip'], 'Manca la bolla.'],
    [['WasteForm'], 'Manca il formulario rifiuti.'],
    [['DeliveryNote', 'WasteForm'], 'Mancano il DDT e il formulario rifiuti.'],
    [
      ['DeliveryNote', 'DeliverySlip', 'WasteForm'],
      'Mancano il DDT, la bolla e il formulario rifiuti.',
    ],
  ] as const)('says %j as "%s"', (documents, expected) => {
    expect(sentence(...documents)).toBe(expected);
  });

  it.each([
    [['WasteForm'], 'formulario rifiuti'],
    [['DeliveryNote', 'WasteForm'], 'DDT, formulario rifiuti'],
    [['DeliveryNote', 'DeliverySlip', 'WasteForm'], 'DDT, bolla, formulario rifiuti'],
  ] as const)('writes the column for %j as "%s"', (documents, expected) => {
    expect(missingColumnText(documents, say)).toBe(expected);
  });
});
