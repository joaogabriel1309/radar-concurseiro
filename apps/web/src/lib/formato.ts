export { formatarData } from '@radar/shared';

export const reais = (valor: string | number | null | undefined) =>
  valor === null || valor === undefined || valor === ''
    ? '—'
    : Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const ESFERAS_NOMES: Record<string, string> = {
  federal: 'Federal',
  estadual: 'Estadual',
  municipal: 'Municipal',
};
export const ESCOLARIDADES_NOMES: Record<string, string> = {
  fundamental: 'Fundamental',
  medio: 'Médio',
  tecnico: 'Técnico',
  superior: 'Superior',
};
export const STATUS_NOMES: Record<string, string> = {
  previsto: 'Previsto',
  aberto: 'Inscrições abertas',
  em_andamento: 'Em andamento',
  homologado: 'Homologado',
  expirado: 'Expirado',
  cancelado: 'Cancelado',
};
