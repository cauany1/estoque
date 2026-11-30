import { inicializarCategorias } from "../controllers/categoriaController.js";
import express from "express";
import db from "../config/firebase.js";
import { FieldValue } from "firebase-admin/firestore";
import { saldo, iso, falha, mesmoProduto,digitos,categoriaId } from "../services/regras.js";
import { apagarItem } from "../services/limpezaLixeira.js";
import { evento,enviarEventos } from "../services/eventos.js";
const router=express.Router();
const tipos=["produtos","fornecedores"];
function ref(req){if(!tipos.includes(req.params.tipo))throw falha(400,"Tipo inválido.");return db.collection(req.params.tipo).doc(req.params.id);}
const tratar=fn=>async(req,res)=>{try{await fn(req,res);}catch(e){console.error(e);res.status(e.status||500).json({erro:e.status?e.message:"Não foi possível realizar a ação na Lixeira."});}};
router.get("/",tratar(async(_req,res)=>{
 const [ps,fs]=await Promise.all(tipos.map(t=>db.collection(t).get())), nomes=new Map(fs.docs.map(d=>[d.id,d.data().nome]));
 const itens=[ps,fs].flatMap((s,i)=>s.docs.filter(d=>d.data().excluidoEm).map(d=>{const a=d.data();return {...a,id:d.id,tipo:tipos[i],expiraEm:a.prazoLixeira??a.expiraEm,fornecedorNome:nomes.get(a.fornecedorId),protegido:i===0?saldo(a)!==0:ps.docs.some(p=>p.data().fornecedorId===d.id)};}));
 res.json(itens.sort((a,b)=>String(iso(b.excluidoEm)).localeCompare(String(iso(a.excluidoEm)))));
}));
router.post("/:tipo/:id/restaurar",tratar(async(req,res)=>{
 await inicializarCategorias();
 const r=ref(req),tipo=req.params.tipo;
 const avisos=await db.runTransaction(async tx=>{
   const doc=await tx.get(r);if(!doc.exists||!doc.data().excluidoEm)throw falha(404,"Item não encontrado na Lixeira.");
   const d=doc.data();const prazo=Date.parse(iso(d.prazoLixeira??d.expiraEm)||"");
   if(prazo<=Date.now()){
     let protegido=tipo==="produtos"&&saldo(d)!==0;
     if(tipo==="fornecedores"){const ps=await tx.get(db.collection("produtos").where("fornecedorId","==",r.id).limit(1));protegido=!ps.empty;}
     if(!protegido)throw falha(410,"Prazo de recuperação encerrado.");
   }
   const todos=await tx.get(db.collection(tipo));
   if(tipo==="produtos"){
     if(d.fornecedorId){const f=await tx.get(db.collection("fornecedores").doc(d.fornecedorId));if(!f.exists||f.data().excluidoEm)throw falha(409,"Restaure o fornecedor primeiro.");}
     if(todos.docs.some(x=>x.id!==r.id&&!x.data().excluidoEm&&mesmoProduto(x.data(),d)))throw falha(409,"Produto já cadastrado para este fornecedor.");
     if(d.categoria){const c=await tx.get(db.collection("categorias").doc(categoriaId(d.categoria)));if(!c.exists)throw falha(409,"A categoria precisa ser cadastrada novamente.");}
   }else if(todos.docs.some(x=>x.id!==r.id&&!x.data().excluidoEm&&digitos(x.data().cnpj)===digitos(d.cnpj)))throw falha(409,"CNPJ já cadastrado.");
   tx.update(r,{excluidoEm:null,prazoLixeira:null,expiraEm:FieldValue.delete(),atualizadoEm:new Date()});
   return [evento(tx,req.usuarioAutenticado,"Item restaurado",{produtoNome:d.nome,...(tipo==="produtos"?{produtoId:r.id}:{})})];
 });
 res.json({mensagem:"Item restaurado"});enviarEventos(avisos);
}));
router.delete("/:tipo/:id",tratar(async(req,res)=>{
 const r=ref(req),tipo=req.params.tipo;
 const avisos=await db.runTransaction(async tx=>{const doc=await tx.get(r);await apagarItem(tx,r,tipo);return [evento(tx,req.usuarioAutenticado,"Item excluído definitivamente",{produtoNome:doc.data().nome})];});
 res.json({mensagem:"Item excluído permanentemente"});enviarEventos(avisos);
}));
export default router;
