import { proximoEnvio } from './alertas.service.js';

// Cuiabá é UTC-4 (sem horário de verão).
const emCuiaba = (hora: string) => new Date(`2027-03-10T${hora}:00-04:00`);

describe('horário silencioso (seção 12.1)', () => {
  it('envia na hora entre 7h e 22h', () => {
    const agora = emCuiaba('15:30');
    expect(proximoEnvio(agora)).toEqual(agora);
  });

  it('segura para as 7h alertas criados de madrugada ou à noite', () => {
    expect(proximoEnvio(emCuiaba('23:10'))).toEqual(new Date('2027-03-11T07:00:00-04:00'));
    expect(proximoEnvio(emCuiaba('03:45'))).toEqual(new Date('2027-03-10T07:00:00-04:00'));
  });
});
