import { diaUtil, hojeEmCuiaba } from './config.js';

describe('datas no fuso de Cuiabá', () => {
  it('usa a data de Cuiabá, não a UTC', () => {
    // 01:30 UTC do dia 11 ainda é dia 10 em Cuiabá.
    expect(hojeEmCuiaba(new Date('2027-03-11T01:30:00Z'))).toBe('2027-03-10');
  });

  it('identifica dias úteis', () => {
    expect(diaUtil(new Date('2027-03-10T15:00:00Z'))).toBe(true); // quarta
    expect(diaUtil(new Date('2027-03-13T15:00:00Z'))).toBe(false); // sábado
  });
});
