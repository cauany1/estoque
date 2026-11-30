import { Router } from "express";
import db from "../config/firebase.js";
import { eventos, evento } from "../services/eventos.js";
import { saldo, nivel, ehAlertaEstoque, iso } from "../services/regras.js";
import { registrarDispositivo, removerDispositivo } from "../services/notificacoesPush.js";
const router = Router();
const pref = req => db.collection("preferenciasStock").doc(req.usuarioAutenticado.uid);
const tratar = fn => async(req,res)=>{try{await fn(req,res);}catch(e){console.error(e);res.status(e.status||500).json({erro:e.status?e.message:"Não foi possível acessar as notificações."});}};
let inicializacao;
function iniciarAlertas() {
  // Apenas uma vez, registra o estado observado na migração; não inventa datas históricas.
  if (!inicializacao) inicializacao=db.runTransaction(async tx=>{
    const ref=db.collection("_migracoes").doc("alertas-v1");
    if((await tx.get(ref)).exists)return;
    const produtos=await tx.get(db.collection("produtos"));
    const jaRegistrados=new Set((await tx.get(eventos)).docs.filter(d=>ehAlertaEstoque(d.data().tipo)).map(d=>d.data().produtoId+"|"+d.data().tipo));
    for(const p of produtos.docs) {
      const d=p.data();
      if(!d.excluidoEm && ehAlertaEstoque(nivel(d)) && !jaRegistrados.has(p.id+"|"+nivel(d))) evento(tx,null,nivel(d),{produtoId:p.id,produtoNome:d.nome||"",quantidadeAtual:saldo(d),estoqueMinimo:Number(d.estoqueMinimo??0),origem:"diagnostico",mensagem:"Situação de estoque observada na atualização do sistema."});
    }
    tx.create(ref,{data:new Date()});
  }).catch(e=>{inicializacao=undefined;throw e;});
  return inicializacao;
}
router.get("/revisao",tratar(async(req,res)=>{
  const [ultimo,p]=await Promise.all([eventos.orderBy("data","desc").limit(1).get(),pref(req).get()]);
  res.json({revisao:ultimo.docs[0]?.id||"",alertasSistema:p.data()?.alertasSistema!==false});
}));
router.get("/",tratar(async(req,res)=>{
  await iniciarAlertas();
  const [snap,p,lidas]=await Promise.all([eventos.get(),pref(req).get(),pref(req).collection("lidas").get()]);
  const preferencias=p.data()||{};
  const pausas=preferencias.pausas||[];
  const ids=new Set(lidas.docs.map(d=>d.id));
  const lista=snap.docs.map(d=>({id:d.id,...d.data()}))
    .filter(n=>ehAlertaEstoque(n.tipo))
    .map(n=>({...n,data:iso(n.data)||null,origem:n.origem==="diagnostico"||n.mensagem==="Situação de estoque observada na atualização do sistema."?"diagnostico":"evento"}))
    .filter(n=>!n.data||!pausas.some(i=>n.data>=i.inicio && (!i.fim||n.data<i.fim)))
    .map(n=>({...n,lida:ids.has(n.id)||Boolean(preferencias.lidasAte&&(!n.data||n.data<=preferencias.lidasAte))}))
    .sort((a,b)=>(b.data||"").localeCompare(a.data||"")||b.id.localeCompare(a.id));
  res.json({alertasSistema:preferencias.alertasSistema!==false,notificacoes:lista});
}));
router.put("/preferencias",tratar(async(req,res)=>{
  if(typeof req.body.alertasSistema!=="boolean")return res.status(400).json({erro:"Preferência inválida."});
  await db.runTransaction(async tx=>{
    const ref=pref(req), p=(await tx.get(ref)).data()||{}, ativo=req.body.alertasSistema;
    if((p.alertasSistema!==false)===ativo)return;
    const pausas=p.pausas||[], agora=new Date().toISOString();
    if(!ativo)pausas.push({inicio:agora,fim:null});
    else if(pausas.length && !pausas.at(-1).fim)pausas.at(-1).fim=agora;
    tx.set(ref,{alertasSistema:ativo,pausas},{merge:true});
  });
  res.json({ok:true});
}));
router.put("/lidas",tratar(async(req,res)=>{
  const ref=pref(req);
  if(req.body.id) {
    const id=String(req.body.id);
    if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id)||!(await eventos.doc(id).get()).exists)return res.status(404).json({erro:"Notificação não encontrada."});
    await ref.collection("lidas").doc(id).set({data:new Date()});
  } else await ref.set({lidasAte:new Date().toISOString()},{merge:true});
  res.json({ok:true});
}));
router.post("/dispositivo",tratar(async(req,res)=>{await registrarDispositivo(req.usuarioAutenticado.uid,req.body.token);res.json({ok:true});}));
router.delete("/dispositivo",tratar(async(req,res)=>{await removerDispositivo(req.usuarioAutenticado.uid,req.body.token);res.json({ok:true});}));
export default router;
