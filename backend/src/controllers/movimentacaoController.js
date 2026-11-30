import { iso } from "../services/regras.js";
import { eventoProduto, enviarEventos } from "../services/eventos.js";
import db from "../config/firebase.js";

const produtos = db.collection("produtos");
const movimentacoes = db.collection("movimentacoes");

export const listarMovimentacoes = async (_req,res) => {
  try {
    const [ms,ps,fs]=await Promise.all([movimentacoes.get(),produtos.get(),db.collection("fornecedores").get()]);
    const pm=new Map(ps.docs.map(d=>[d.id,d.data()])),fm=new Map(fs.docs.map(d=>[d.id,d.data()]));
    const lista=ms.docs.map(d=>{const m=d.data(),p=pm.get(m.produtoId);return {...m,id:d.id,data:iso(m.data)||iso(m.criadoEm)||"1970-01-01T00:00:00.000Z",produtoNome:m.produtoNome||p?.nome,produtoCodigo:m.produtoCodigo||p?.codigo,fornecedorNome:m.fornecedorNome||fm.get(p?.fornecedorId)?.nome,unidade:m.unidade||p?.unidade,categoria:m.categoria||p?.categoria,registradoEm:iso(m.criadoEm)};});
    res.json(lista.sort((a,b)=>b.data.localeCompare(a.data)||(b.registradoEm||"").localeCompare(a.registradoEm||"")));
  } catch(e){console.error(e);res.status(500).json({erro:"Erro ao listar movimentações"});}
};

export const registrarMovimentacao = async (req, res) => {
  try {
    const { produtoId, tipo, quantidade, data, observacao } = req.body;
    const qtd = Number(quantidade);
    if(data && (!Number.isFinite(Date.parse(data)) || Date.parse(data)>Date.now())) return res.status(400).json({erro:"Data de movimentação inválida ou futura."});
    if (!produtoId || !["Entrada", "Saída"].includes(tipo) || !Number.isFinite(qtd) || qtd <= 0) {
      return res.status(400).json({ erro: "Informe produto, tipo e quantidade válida." });
    }
    const produtoRef = produtos.doc(String(produtoId));
    const chave = String(req.body.chaveIdempotencia || "");
    if (chave && !/^[a-zA-Z0-9_-]{8,100}$/.test(chave)) return res.status(400).json({ erro: "Identificador da operação inválido." });
    const movRef = chave ? movimentacoes.doc(`${req.usuarioAutenticado.uid}_${chave}`) : movimentacoes.doc();
    let resultado, avisos=[];
    await db.runTransaction(async (tx) => {
      const anterior = chave ? await tx.get(movRef) : null;
      if (anterior?.exists) { const m=anterior.data();
        if(m.produtoId!==produtoId||m.tipo!==tipo||m.quantidade!==qtd)throw Object.assign(new Error("Esta operação já foi registrada. Abra uma nova movimentação."),{status:409});
        const p=await tx.get(produtoRef); resultado = { repetida: true, produto:p.exists?{id:p.id,...p.data()}:null, movimentacao: { id: movRef.id, ...m } }; return; }
      const doc = await tx.get(produtoRef);
      if (!doc.exists) {
        const error = new Error("Produto não encontrado");
        error.status = 404;
        throw error;
      }
      const dados = doc.data() || {};
      if (dados.excluidoEm) { const error = new Error("Produto está na lixeira e não aceita movimentações."); error.status = 409; throw error; }
      const atual = Number(dados.estoqueAtual ?? dados.quantidade ?? dados.estoque ?? 0);
      if (tipo === "Saída" && qtd > atual) {
        const error = new Error("Não é possível realizar a saída: estoque insuficiente.");
        error.status = 400;
        throw error;
      }
      const novoEstoque = tipo === "Entrada" ? atual + qtd : atual - qtd;
      const fornecedor = dados.fornecedorId ? await tx.get(db.collection("fornecedores").doc(dados.fornecedorId)) : null;
      if (!Number.isFinite(novoEstoque) || novoEstoque<0) throw Object.assign(new Error("Saldo inválido."),{status:400});
      const mov = {
        categoria:dados.categoria||"", fornecedorId:dados.fornecedorId||"",
        produtoNome: dados.nome || "", produtoCodigo: dados.codigo || "", fornecedorNome: fornecedor?.data()?.nome || "", unidade: dados.unidade || "un",
        produtoId: String(produtoId),
        tipo,
        quantidade: qtd,
        data: data || new Date().toISOString(),
        usuario: req.usuarioAutenticado.name || req.usuarioAutenticado.email || req.usuarioAutenticado.uid,
        usuarioId: req.usuarioAutenticado.uid,
        ...(observacao ? { observacao: String(observacao) } : {}),
        criadoEm: new Date(),
      };
      tx.set(produtoRef, { quantidade: novoEstoque, estoqueAtual: novoEstoque, atualizadoEm: new Date() }, { merge: true });
      tx.set(movRef, mov);
      avisos=eventoProduto(tx,req.usuarioAutenticado,"Movimentação registrada",produtoRef.id,{...dados,estoqueAtual:novoEstoque},dados,`${tipo} de ${qtd} ${dados.unidade||"un"}; saldo: ${novoEstoque}.`);
      resultado = { produto: { id: produtoRef.id, ...dados, quantidade: novoEstoque, estoqueAtual: novoEstoque }, movimentacao: { id: movRef.id, ...mov } };
    });
    res.status(201).json(resultado);
    if(!resultado.repetida)enviarEventos(avisos);
  } catch (error) {
    if (error.status) return res.status(error.status).json({ erro: error.message });
    console.error(error);
    res.status(500).json({ erro: "Erro ao registrar movimentação" });
  }
};
