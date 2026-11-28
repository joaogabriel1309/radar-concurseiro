/** Nomes das filas BullMQ (a API também enfileira em processamento). */
export const FILAS = {
  coleta: 'coleta',
  processamento: 'processamento',
  matching: 'matching',
  alertas: 'alertas',
  manutencao: 'manutencao',
} as const;

export const FUSO = 'America/Cuiaba';

/** Data de hoje (AAAA-MM-DD) no fuso de Cuiabá. */
export function hojeEmCuiaba(agora = new Date()): string {
  return agora.toLocaleDateString('en-CA', { timeZone: FUSO });
}

/** Hora atual (0-23) no fuso de Cuiabá. */
export function horaEmCuiaba(agora = new Date()): number {
  return Number(
    agora.toLocaleString('en-US', { timeZone: FUSO, hour: 'numeric', hourCycle: 'h23' }),
  );
}

export function diaUtil(agora = new Date()): boolean {
  const dia = new Date(`${hojeEmCuiaba(agora)}T12:00:00Z`).getUTCDay();
  return dia !== 0 && dia !== 6;
}
