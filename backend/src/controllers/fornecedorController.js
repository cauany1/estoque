import db from "../config/firebase.js";
import { digitos,falha,ordem } from "../services/regras.js";
import { evento,enviarEventos } from "../services/eventos.js";
const fornecedores=db.collection("fornecedores");
const tratar=fn=>async(req,res)=>{try{await fn(req,res);}catch(e){console.error(e);res.status(e.status||500).json({erro:e.status?e.message:"Não foi possível realizar a operação de fornecedor."});}};
function campos(body,anterior={}){
 const d={...anterior};
 for(const k of ["nome","cnpj","telefone","email","endereco"])if(body[k]!==undefined)d[k]=String(body[k]).trim();
 if(!d.nome||digitos(d.cnpj).length!==14)throw falha(400,"Informe o nome e um CNPJ de 14 dígitos.");
 if(![10,11].includes(digitos(d.telefone).length)||!/^[0-9()+ .-]+$/.test(d.telefone))throw falha(400,"Informe telefone com DDD e 10 ou 11 dígitos.");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email))throw falha(400,"Informe um e-mail válido.");
 return d;
}
export const listarFornecedores=tratar(async(_req,res)=>{const s=await fornecedores.get();res.json(s.docs.filter(d=>!d.data().excluidoEm).map(d=>({...d.data(),id:d.id})).sort(ordem));});
export const criarFornecedor=tratar(async(req,res)=>{
 const d=campos(req.body), chave=String(req.headers["idempotency-key"]||"");
 if(chave&&!/^[a-zA-Z0-9_-]{8,100}$/.test(chave))throw falha(400,"Chave inválida.");
 const idem=chave?db.collection("_idempotencia").doc("fornecedor_"+req.usuarioAutenticado.uid+"_"+chave):null;
 const {resultado,avisos}=await db.runTransaction(async tx=>{
   if(idem){const old=await tx.get(idem);if(old.exists)return {resultado:old.data().resultado,avisos:[]};}
   const todos=await tx.get(fornecedores);if(todos.docs.some(x=>!x.data().excluidoEm&&digitos(x.data().cnpj)===digitos(d.cnpj)))throw falha(409,"CNPJ já cadastrado.");
   const ref=fornecedores.doc(),resultado={...d,id:ref.id};
   tx.create(ref,{...d,criadoEm:new Date()});if(idem)tx.create(idem,{resultado,criadoEm:new Date()});
   return {resultado,avisos:[evento(tx,req.usuarioAutenticado,"Fornecedor cadastrado",{produtoNome:d.nome})]};
 });
 res.status(201).json(resultado);enviarEventos(avisos);
});
export const editarFornecedor=tratar(async(req,res)=>{
 const ref=fornecedores.doc(req.params.id);
 const {resultado,avisos}=await db.runTransaction(async tx=>{
   const doc=await tx.get(ref);if(!doc.exists||doc.data().excluidoEm)throw falha(404,"Fornecedor não encontrado.");
   const d=campos(req.body,doc.data());
   const todos=await tx.get(fornecedores);if(todos.docs.some(x=>x.id!==ref.id&&!x.data().excluidoEm&&digitos(x.data().cnpj)===digitos(d.cnpj)))throw falha(409,"CNPJ já cadastrado.");
   tx.set(ref,{...d,atualizadoEm:new Date()},{merge:true});return {resultado:{...d,id:ref.id},avisos:[evento(tx,req.usuarioAutenticado,"Fornecedor editado",{produtoNome:d.nome})]};
 });
 res.json(resultado);enviarEventos(avisos);
});
export const excluirFornecedor=tratar(async(req,res)=>{
 const ref=fornecedores.doc(req.params.id);
 const avisos=await db.runTransaction(async tx=>{
   const doc=await tx.get(ref);if(!doc.exists||doc.data().excluidoEm)throw falha(404,"Fornecedor não encontrado.");
   const ps=await tx.get(db.collection("produtos").where("fornecedorId","==",ref.id));
   if(!ps.empty)throw falha(409,"Há produtos vinculados a este fornecedor (inclusive na Lixeira).");
   tx.update(ref,{excluidoEm:new Date(),prazoLixeira:new Date(Date.now()+30*86400000)});
   return [evento(tx,req.usuarioAutenticado,"Fornecedor movido para a Lixeira",{produtoNome:doc.data().nome})];
 });
 res.json({mensagem:"Fornecedor movido para a Lixeira"});enviarEventos(avisos);
});
