import { join } from 'node:path';
import { renderTemplate } from '../../src/mail/render-template.js';
import { buildTemplateRegistry } from '../../src/mail/template-registry.js';

const registry = buildTemplateRegistry(join(__dirname, '..', '..', 'src', 'mail', 'templates'));
const variables = {
  billName: 'Internet',
  providerName: 'Acme Telecom',
  nominalDate: '2026-03-07',
  amount: '99.90',
  currency: 'BRL',
  calendarUrl: 'https://app.example/#/bank/calendar',
};

describe('bill-reminder template', () => {
  it('is present in the on-disk registry', () => {
    expect(registry).toHaveProperty('bill-reminder');
  });

  it('renders the fixed subject, holding no variable', () => {
    expect(registry['bill-reminder'].subject).toBe('Ward: a bill is due soon');
    expect(renderTemplate(registry, 'bill-reminder', variables).subject).toBe('Ward: a bill is due soon');
  });

  it('renders every variable', () => {
    const { text } = renderTemplate(registry, 'bill-reminder', variables);

    Object.values(variables).forEach((value) => expect(text).toContain(value));
    expect(text.split('\n')).toContain(variables.calendarUrl);
  });

  it('ships no HTML body', () => {
    expect('html' in renderTemplate(registry, 'bill-reminder', variables)).toBe(false);
  });

  it.each(Object.keys(variables))('throws when %s is missing', (name) => {
    const rest: Record<string, string> = { ...variables };
    delete rest[name];

    expect(() => renderTemplate(registry, 'bill-reminder', rest)).toThrow(
      `mail: template 'bill-reminder' is missing variable '${name}'`,
    );
  });
});
