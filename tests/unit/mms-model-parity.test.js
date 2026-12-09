import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
import * as browser from '../../assets/js/mms/model.js';

const require = createRequire(import.meta.url);
const server = require('../../functions/mms/model.js');

describe('MMS model: browser and server copies match', () => {
  it('export the same names and constants', () => {
    expect(Object.keys(browser).sort()).toEqual(Object.keys(server).sort());
    for (const k of ['AREAS', 'STATUSES', 'TAGS', 'LEAD_STAGES', 'CONVERSATION_TYPES', 'ORG_TYPES', 'TYPE_TO_COLLECTION']) {
      expect(browser[k]).toEqual(server[k]);
    }
  });
  it('behave the same on the same input', () => {
    const contacts = [{ id: 'a', name: 'Alex Martin', emails: ['l@x.example'], phones: ['+352621000222'] }];
    const cases = [
      ['normalizePhone', ['621 000 222']], ['normalizePhone', ['00961 3 1']], ['normalizeName', ['  Éva  Müller ']],
      ['domainOf', ['https://www.acme.example/x']], ['whenToQuarter', ['Before launch (Dec 2026–Jan)']], ['whenToQuarter', ['March, June, H2']],
      ['matchContact', [contacts, { name: 'alex martin' }]], ['matchContact', [contacts, { name: 'x', email: 'L@X.example' }]],
      ['milestoneProgress', [{ counter: { current: 3, target: 30 }, steps: [{ done: true }, { done: false }] }]],
      ['needsAttention', [{ status: 'not started', qEnd: 1 }, new Date('2026-12-09'), 2027]],
    ];
    for (const [fn, args] of cases) expect(browser[fn](...args)).toEqual(server[fn](...args));
  });
});
