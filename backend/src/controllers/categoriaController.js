import db from "../config/firebase.js";
import { categoriaNome,categoriaId,falha } from "../services/regras.js";
import { evento,enviarEventos } from "../services/eventos.js";
const categorias=db.collection("categorias"), produtos=db.collection("produtos");
const iniciais=["Fixadores","Rolamentos","Lubrificantes","Transmissão","Ferramentas","EPIs","Elétrica"];
let migracao;
export function inicializarCategorias(){
 if(!migracao)migracao=db.runTransaction(async tx=>{
   const marca=db.collection("_migracoes").doc("categorias-v2");
   if((await tx.get(marca)).exists)return;
   const cs=await tx.get(categorias), ps=await tx.get(produtos);
   const mapa=new Map();
   for(const c of cs.docs){const nome=categoriaNome(c.data().nome);if(categoriaId(nome))mapa.set(categoriaId(nome),nome);}
   for(const p of ps.docs){const nome=categoriaNome(p.data().categoria)||"Geral";if(!mapa.has(categoriaId(nome)))mapa.set(categoriaId(nome),nome);}
   if(!mapa.size)for(const nome of iniciais)mapa.set(categoriaId(nome),nome);
   for(const [id,nome] of mapa)tx.set(categorias.doc(id),{nome},{merge:true});
   for(const c of cs.docs)if(!mapa.has(c.id))tx.delete(c.ref);
   for(const p of ps.docs){const nome=categoriaNome(p.data().categoria)||"Geral",c=mapa.get(categoriaId(nome));if(c&&c!==p.data().categoria)tx.update(p.ref,{categoria:c});}
   tx.create(marca,{data:new Date()});
 }).catch(e=>{migracao=undefined;throw e;});
 return migracao;
}
const tratar=fn=>async(req,res)=>{try{await inicializarCategorias();await fn(req,res);}catch(e){console.error(e);res.status(e.status||500).json({erro:e.status?e.message:"Não foi possível realizar a operação de categoria."});}};
function nomeValido(v){const nome=categoriaNome(v);if(!categoriaId(nome)||nome.length>80)throw falha(400,"Nome de categoria inválido.");return nome;}
export const listarCategorias=tratar(async(_req,res)=>{const snap=await categorias.get();res.json(snap.docs.map(d=>d.data().nome).sort((a,b)=>a.localeCompare(b,"pt-BR")));});
export const criarCategoria=tratar(async(req,res)=>{
 const nome=nomeValido(req.body.nome), ref=categorias.doc(categoriaId(nome));
 const avisos=await db.runTransaction(async tx=>{if((await tx.get(ref)).exists)throw falha(409,"Categoria já cadastrada.");tx.create(ref,{nome,criadoEm:new Date()});return [evento(tx,req.usuarioAutenticado,"Categoria cadastrada",{produtoNome:nome})];});
 res.status(201).json({nome});enviarEventos(avisos);
});
export const editarCategoria=tratar(async(req,res)=>{
 const nome=nomeValido(req.body.nome), ref=categorias.doc(req.params.id), nova=categorias.doc(categoriaId(nome));
 const avisos=await db.runTransaction(async tx=>{
   const atual=await tx.get(ref);if(!atual.exists)throw falha(404,"Categoria não encontrada.");
   if(nova.id!==ref.id&&(await tx.get(nova)).exists)throw falha(409,"Categoria já cadastrada.");
   const ps=await tx.get(produtos);const vinculados=ps.docs.filter(p=>categoriaId(p.data().categoria)===ref.id);
   for(const p of vinculados)tx.update(p.ref,{categoria:nome});
   tx.set(nova,{...atual.data(),nome},{merge:true});if(nova.id!==ref.id)tx.delete(ref);
   return [evento(tx,req.usuarioAutenticado,"Categoria editada",{produtoNome:nome})];
 });
 res.json({nome});enviarEventos(avisos);
});
export const excluirCategoria=tratar(async(req,res)=>{
 const ref=categorias.doc(req.params.id);
 const avisos=await db.runTransaction(async tx=>{
   const doc=await tx.get(ref);if(!doc.exists)throw falha(404,"Categoria não encontrada.");
   const ps=await tx.get(produtos);if(ps.docs.some(p=>categoriaId(p.data().categoria)===ref.id))throw falha(409,"Há produtos vinculados à categoria (inclusive na Lixeira).");
   tx.delete(ref);return [evento(tx,req.usuarioAutenticado,"Categoria excluída",{produtoNome:doc.data().nome})];
 });
 res.json({mensagem:"Categoria excluída."});enviarEventos(avisos);
});
