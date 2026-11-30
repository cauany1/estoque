import db from "../config/firebase.js";
import { inicializarCategorias } from "./categoriaController.js";
import { categoriaNome,categoriaId, saldo, mesmoProduto, falha, ordem } from "../services/regras.js";
import { eventoProduto, evento, enviarEventos } from "../services/eventos.js";
const produtos = db.collection("produtos");
function normalizar(doc) {
 const d=doc.data()||{}, quantidade=saldo(d);
 return {...d,id:doc.id,quantidade,estoqueAtual:quantidade,estoqueMinimo:Number(d.estoqueMinimo??0),codigo:String(d.codigo??""),categoria:categoriaNome(d.categoria)||"Geral",fornecedorId:d.fornecedorId??"",unidade:d.unidade||"un",preco:Number(d.preco??0)};
}
const tratar=fn=>async(req,res)=>{try{await inicializarCategorias();await fn(req,res);}catch(e){console.error(e);res.status(e.status||500).json({erro:e.status?e.message:"Não foi possível realizar a operação de produto."});}};
function campos(body,anterior={},criando=false) {
 const d={...anterior};
 for(const c of ["nome","categoria","fornecedorId","unidade"])if(body[c]!==undefined)d[c]=String(body[c]).trim();
 if(body.estoqueMinimo!==undefined)d.estoqueMinimo=Number(body.estoqueMinimo);
 if(body.preco!==undefined)d.preco=Number(body.preco)||0;
 d.categoria=categoriaNome(d.categoria);
 if(((criando||body.nome!==undefined)&&!d.nome)||((criando||body.categoria!==undefined)&&!d.categoria)||((criando||body.fornecedorId!==undefined)&&!d.fornecedorId)||((criando||body.unidade!==undefined)&&!d.unidade)||!Number.isFinite(d.estoqueMinimo)||d.estoqueMinimo<0)throw falha(400,"Preencha os campos obrigatórios e informe um estoque mínimo válido.");
 return d;
}
async function vinculos(tx,d) {
 const f=await tx.get(db.collection("fornecedores").doc(d.fornecedorId));
 if(!f.exists||f.data().excluidoEm)throw falha(409,"Selecione um fornecedor ativo.");
 const c=await tx.get(db.collection("categorias").doc(categoriaId(d.categoria)));
 if(!c.exists)throw falha(409,"Selecione uma categoria cadastrada.");
 d.categoria=c.data().nome;
}
export const listarProdutos=tratar(async(_req,res)=>{const s=await produtos.get();res.json(s.docs.filter(d=>!d.data().excluidoEm).map(normalizar).sort(ordem));});
export const buscarProduto=tratar(async(req,res)=>{const d=await produtos.doc(req.params.id).get();if(!d.exists||d.data().excluidoEm)throw falha(404,"Produto não encontrado.");res.json(normalizar(d));});
export const criarProduto=tratar(async(req,res)=>{
 const chave=String(req.headers["idempotency-key"]||"");
 if(chave&&!/^[a-zA-Z0-9_-]{8,100}$/.test(chave))throw falha(400,"Chave inválida.");
 const idem=chave?db.collection("_idempotencia").doc("produto_"+req.usuarioAutenticado.uid+"_"+chave):null;
 const {resultado,avisos}=await db.runTransaction(async tx=>{
   if(idem){const anterior=await tx.get(idem);if(anterior.exists)return {resultado:anterior.data().resultado,avisos:[]};}
   const contador=db.collection("_contadores").doc("codigoProduto"), cont=await tx.get(contador), todos=await tx.get(produtos);
   const d=campos(req.body,{estoqueMinimo:0,preco:0},true);
   await vinculos(tx,d);
   if(todos.docs.some(x=>!x.data().excluidoEm&&mesmoProduto(x.data(),d)))throw falha(409,"Produto já cadastrado para este fornecedor.");
   const maior=Math.max(Number(cont.data()?.ultimo??0),...todos.docs.map(x=>/^\d{6}$/.test(String(x.data().codigo))?Number(x.data().codigo):0));
   const proximo=maior+1;if(proximo>999999)throw falha(409,"Limite de códigos atingido.");
   const ref=produtos.doc(), p={...d,codigo:String(proximo).padStart(6,"0"),quantidade:0,estoqueAtual:0,criadoEm:new Date()};
   tx.set(contador,{ultimo:proximo},{merge:true});tx.create(ref,p);
   const resultado={...p,id:ref.id};if(idem)tx.create(idem,{resultado,criadoEm:new Date()});
   return {resultado,avisos:eventoProduto(tx,req.usuarioAutenticado,"Produto cadastrado",ref.id,p)};
 });
 res.status(201).json(resultado);enviarEventos(avisos);
});
export const editarProduto=tratar(async(req,res)=>{
 const ref=produtos.doc(req.params.id);
 const {resultado,avisos}=await db.runTransaction(async tx=>{
   const doc=await tx.get(ref);if(!doc.exists||doc.data().excluidoEm)throw falha(404,"Produto não encontrado.");
   const antes=normalizar(doc), d=campos(req.body,antes);
   if(d.fornecedorId!==antes.fornecedorId||d.categoria!==antes.categoria)await vinculos(tx,d);
   if(!mesmoProduto(antes,d)){
     const todos=await tx.get(produtos);
     if(todos.docs.some(x=>x.id!==ref.id&&!x.data().excluidoEm&&mesmoProduto(x.data(),d)))throw falha(409,"Produto já cadastrado para este fornecedor.");
   }
   delete d.id;d.codigo=antes.codigo;d.quantidade=d.estoqueAtual=antes.estoqueAtual;d.atualizadoEm=new Date();
   const mudou=["nome","categoria","fornecedorId","unidade","estoqueMinimo","preco"].some(k=>d[k]!==antes[k]);
   if(!mudou)return {resultado:{...d,id:ref.id},avisos:[]};
   tx.set(ref,d,{merge:true});return {resultado:{...d,id:ref.id},avisos:eventoProduto(tx,req.usuarioAutenticado,"Produto editado",ref.id,d,antes)};
 });
 res.json(resultado);enviarEventos(avisos);
});
export const excluirProduto=tratar(async(req,res)=>{
 const ref=produtos.doc(req.params.id);
 const avisos=await db.runTransaction(async tx=>{
   const doc=await tx.get(ref);if(!doc.exists||doc.data().excluidoEm)throw falha(404,"Produto não encontrado.");
   const d=doc.data();if(saldo(d)!==0)throw falha(409,"Somente produtos com estoque zerado podem ser movidos para a Lixeira.");
   // Não usar TTL nativo nesta coleção: a limpeza segura preserva os vínculos e o histórico.
   tx.update(ref,{excluidoEm:new Date(),prazoLixeira:new Date(Date.now()+30*86400000)});
   return [evento(tx,req.usuarioAutenticado,"Produto movido para a Lixeira",{produtoId:ref.id,produtoNome:d.nome})];
 });
 res.json({mensagem:"Produto movido para a Lixeira"});enviarEventos(avisos);
});
