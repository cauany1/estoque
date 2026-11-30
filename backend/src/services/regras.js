export const norm = v => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().replace(/\s+/g," ").toLowerCase();
export const categoriaNome = v => ["epi","epis"].includes(norm(v)) ? "EPIs" : String(v ?? "").trim().replace(/\s+/g," ");
export const categoriaId = v => norm(categoriaNome(v)).replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
export const saldo = p => Number(p.estoqueAtual ?? p.quantidade ?? p.estoque ?? 0);
export const nivel = p => saldo(p) <= 0 ? "Produto sem estoque" : saldo(p) === Number(p.estoqueMinimo ?? 0) ? "Produto atingiu o estoque mínimo" : saldo(p) < Number(p.estoqueMinimo ?? 0) ? "Estoque baixo" : "Normal";
export const digitos = v => String(v??"").replace(/\D/g,"");
export const falha = (status,mensagem) => Object.assign(new Error(mensagem),{status});
export const iso = v => {const d = v?.toDate?.() ?? (v ? new Date(v) : null); return d && Number.isFinite(d.getTime()) ? d.toISOString() : null;};
export const ordem = (a,b) => String(a.nome??"").localeCompare(String(b.nome??""),"pt-BR",{sensitivity:"base"});
export const mesmoProduto = (a,b) => norm(a.nome)===norm(b.nome) && String(a.fornecedorId??"")===String(b.fornecedorId??"");

export const TIPOS_ALERTA = Object.freeze(["Produto atingiu o estoque mínimo", "Estoque baixo", "Produto sem estoque"]);
export const ehAlertaEstoque = tipo => TIPOS_ALERTA.includes(tipo);
