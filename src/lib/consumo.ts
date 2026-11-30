export type SaidaConsumo = { produtoId: string; tipo: string; quantidade: number; data: string };
/** Média diária baseada nos últimos `dias` dias corridos, incluindo dias sem saída. */
export function calcularConsumo(movimentacoes: SaidaConsumo[], produtoId: string, dias = 30, hoje = new Date()) {
  const fim = hoje.getTime();
  const inicio = fim - dias * 86400000;
  const total = movimentacoes.filter(m => m.produtoId === produtoId && m.tipo === "Saída" && new Date(m.data).getTime() >= inicio && new Date(m.data).getTime() <= fim)
    .reduce((s, m) => s + Number(m.quantidade || 0), 0);
  return { total, mediaDiaria: total / dias };
}
export function sugerirEstoqueMinimo(mediaDiaria: number, prazoReposicaoDias: number, margemSegurancaPercentual = 20) {
  return Math.ceil(mediaDiaria * prazoReposicaoDias * (1 + margemSegurancaPercentual / 100));
}
