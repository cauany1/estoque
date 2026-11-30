type Celula = string | number | null | undefined;

function escapar(valor: Celula) {
  const bruto = valor === null || valor === undefined ? "" : String(valor);
  const texto=typeof valor==="string"&&/^[=+@\-\t\r]/.test(bruto)?"'"+bruto:bruto;
  return /[";\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/** Gera um CSV (separador ";" para compatibilidade com Excel em PT-BR) e inicia o download. */
export function baixarCsv(nomeArquivo: string, cabecalho: string[], linhas: Celula[][]) {
  const conteudo = [cabecalho, ...linhas].map((l) => l.map(escapar).join(";")).join("\r\n");
  const blob = new Blob(["\uFEFF" + conteudo], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo.endsWith(".csv") ? nomeArquivo : `${nomeArquivo}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
