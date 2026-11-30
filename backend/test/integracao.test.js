import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// Banco isolado em memória: exercita as rotas e as regras, sem credenciais ou dados reais.
const dados=new Map();
function clone(v){return structuredClone(v);}
function snap(ref){const value=dados.get(ref.path);return {id:ref.id,ref,exists:value!==undefined,data:()=>value===undefined?undefined:clone(value)};}
function ref(path) {
 return {path,id:path.split("/").at(-1),get:async()=>snap(ref(path)),collection:n=>query(path+"/"+n),
 set:async(d,opt)=>write("set",ref(path),d,opt),update:async(d)=>write("update",ref(path),d),delete:async()=>write("delete",ref(path))};
}
function write(tipo,r,d,opts){
 if(tipo==="delete"){dados.delete(r.path);return;}
 if(tipo==="create"&&dados.has(r.path))throw new Error("Already exists");
 const antigo=tipo==="update"||opts?.merge?dados.get(r.path)||{}:{};
 const novo={...antigo};for(const [k,v] of Object.entries(d)){if(v?._methodName==="FieldValue.delete"||v?.constructor?.name==="DeleteTransform")delete novo[k];else novo[k]=clone(v);}
 dados.set(r.path,novo);
}
function query(path,filters=[],sort=null,lim=Infinity){
 const q={path,doc:(id=randomUUID())=>ref(path+"/"+id),where:(k,op,v)=>query(path,[...filters,[k,op,v]],sort,lim),orderBy:(k,dir)=>query(path,filters,[k,dir],lim),limit:n=>query(path,filters,sort,n),
 get:async()=>{let docs=[...dados.keys()].filter(p=>p.startsWith(path+"/")&&p.split("/").length===path.split("/").length+1).map(p=>snap(ref(p))).filter(d=>filters.every(([k,op,v])=>op==="=="&&d.data()[k]===v));if(sort)docs.sort((a,b)=>String(a.data()[sort[0]]??"").localeCompare(String(b.data()[sort[0]]??""))*(sort[1]==="desc"?-1:1));docs=docs.slice(0,lim);return {docs,empty:!docs.length,size:docs.length};}};
 return q;
}
const db={collection:query,runTransaction:async fn=>{const ops=[];let escrita=false;const tx={get:async r=>{assert.equal(escrita,false,"Todas as leituras devem preceder escritas");return r.get();}};
 for(const tipo of ["set","create","update","delete"])tx[tipo]=(r,d,o)=>{escrita=true;ops.push(()=>write(tipo,r,d,o));};
 const result=await fn(tx);for(const op of ops)op();return result;}};
mock.module(new URL("../src/config/firebase.js",import.meta.url).href,{defaultExport:db});
mock.module("firebase-admin/auth",{namedExports:{getAuth:()=>({verifyIdToken:async token=>{if(!["A","B"].includes(token))throw Error("Token inválido");return {uid:token,email:token+"@teste.example",name:"Admin "+token};}})}});
const pushes=[];
mock.module("firebase-admin/messaging",{namedExports:{getMessaging:()=>({send:async m=>{pushes.push(m);return "mock-message";}})}});
const {default:app}=await import("../src/app.js");
const server=app.listen(0,"127.0.0.1");
await new Promise(resolve=>server.once("listening",resolve));
const base="http://127.0.0.1:"+server.address().port+"/api";
async function req(path,method="GET",body,token="A",key){
 const r=await fetch(base+path,{method,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{}),...(key?{"Idempotency-Key":key}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
 return {status:r.status,body:await r.json()};
}
const f=(nome,cnpj)=>({nome,cnpj,telefone:"(53) 99999-0000",email:"contato@teste.example",endereco:"Teste"});
test("Cenário integrado: estoque, idempotência, alertas por usuário, categorias, lixeira e histórico",async()=>{
 try{
 assert.equal((await req("/produtos","GET",undefined,"")).status,401);
 assert.equal((await req("/produtos","GET",undefined,"invalido")).status,401);
 let r=await req("/categorias");assert.equal(r.status,200);assert.ok(r.body.includes("EPIs"));
 // Registros legados mantêm datas e não exibem eventos administrativos.
 dados.set("eventosStock/legado-critico",{tipo:"Estoque baixo",data:"2025-01-01T09:00:00.000Z",produtoNome:"Legado",quantidadeAtual:2,estoqueMinimo:5});
 dados.set("eventosStock/legado-operacao",{tipo:"Categoria editada",data:"2025-01-02T10:00:00.000Z",produtoNome:"Legado"});
 dados.set("eventosStock/legado-diagnostico",{tipo:"Produto sem estoque",data:"2025-01-03T08:00:00.000Z",mensagem:"Situação de estoque observada na atualização do sistema."});
 await req("/notificacoes"); // inicialização antes das operações
 assert.equal((await req("/notificacoes")).body.notificacoes.length,2);
 assert.equal((await req("/notificacoes")).body.notificacoes[0].origem,"diagnostico");
 assert.equal((await req("/notificacoes")).body.notificacoes[1].data,"2025-01-01T09:00:00.000Z");
 await req("/notificacoes/dispositivo","POST",{token:"A".repeat(40)},"A");
 await req("/notificacoes/dispositivo","POST",{token:"B".repeat(40)},"B");
 assert.equal((await req("/categorias","POST",{nome:"EPI"})).status,409);
 const revisaoAnterior=(await req("/notificacoes/revisao")).body.revisao;
 const a=await req("/fornecedores","POST",f("Fornecedor A","11.111.111/0001-11"));assert.equal(a.status,201);assert.notEqual((await req("/notificacoes/revisao")).body.revisao,revisaoAnterior);assert.equal(pushes.length,0);
 const b=await req("/fornecedores","POST",f("Fornecedor B","22.222.222/0001-22"));assert.equal(b.status,201);
 assert.equal((await req("/fornecedores","POST",f("Duplicado","11111111000111"))).status,409);
 const produto={nome:"Luvas",categoria:"EPIs",fornecedorId:a.body.id,unidade:"un",estoqueMinimo:5,estoqueAtual:999};
 const p=await req("/produtos","POST",produto,"A","produto_teste_01");assert.equal(p.status,201);assert.equal(p.body.estoqueAtual,0);assert.match(p.body.codigo,/^\d{6}$/);
 assert.equal((await req("/produtos","POST",produto,"A","produto_teste_01")).body.id,p.body.id);
 assert.equal((await req("/produtos","POST",{...produto,nome:" LÚVAS "})).status,409);
 const outro=await req("/produtos","POST",{...produto,fornecedorId:b.body.id});assert.equal(outro.status,201);assert.notEqual(outro.body.codigo,p.body.codigo);
 const caminho="/produtos/"+p.body.id;
 assert.equal((await req(caminho,"PUT",{estoqueMinimo:3,estoqueAtual:200,codigo:"fake"})).body.estoqueAtual,0);
 assert.equal((await req(caminho,"PUT",{estoqueMinimo:-1})).status,400);
 const totalAntesEntrada=pushes.length;
 const mov={produtoId:p.body.id,tipo:"Entrada",quantidade:10,chaveIdempotencia:"entrada_teste_01"};
 const entrada=await req("/movimentacoes","POST",mov);assert.equal(entrada.status,201);assert.equal(entrada.body.produto.estoqueAtual,10);assert.equal(entrada.body.movimentacao.usuario,"Admin A");assert.equal(pushes.length,totalAntesEntrada);
 const repetida=await req("/movimentacoes","POST",mov);assert.equal(repetida.status,201);assert.equal(repetida.body.produto.estoqueAtual,10);
 assert.equal((await req(caminho,"DELETE")).status,409);
 assert.equal((await req("/movimentacoes","POST",{...mov,chaveIdempotencia:"saida_teste_0",tipo:"Saída",quantidade:11})).status,400);
 assert.equal((await req("/movimentacoes","POST",{...mov,chaveIdempotencia:"saida_teste_1",tipo:"Saída",quantidade:7})).body.produto.estoqueAtual,3);
 const alerts=await req("/notificacoes","GET",undefined,"B");assert.ok(alerts.body.notificacoes.some(n=>n.tipo==="Produto atingiu o estoque mínimo"));
 assert.ok(alerts.body.notificacoes.every(n=>["Produto sem estoque","Estoque baixo","Produto atingiu o estoque mínimo"].includes(n.tipo)));
 assert.ok(alerts.body.notificacoes.every((n,i,a)=>i===0||a[i-1].data>=n.data));
 assert.equal(pushes.length,totalAntesEntrada+1);
 assert.equal(pushes.at(-1).token,"B".repeat(40));
 assert.equal(pushes.at(-1).data.title,"StockPro — Produto atingiu o estoque mínimo");
 assert.match(pushes.at(-1).data.body,/Saldo: 3 un.*Mínimo: 3 un/);
 const alertaMinimo=alerts.body.notificacoes.find(n=>n.tipo==="Produto atingiu o estoque mínimo"&&n.produtoId===p.body.id);
 // Nova retirada abaixo do mínimo gera um só alerta, e o carimbo do alerta anterior fica intacto.
 const baixa=await req("/movimentacoes","POST",{...mov,chaveIdempotencia:"saida_teste_baixo",tipo:"Saída",quantidade:1});assert.equal(baixa.body.produto.estoqueAtual,2);
 assert.equal(pushes.at(-1).data.title,"StockPro — Estoque baixo");
 const abaixo=await req("/notificacoes");assert.equal(abaixo.body.notificacoes.filter(n=>n.produtoId===p.body.id&&n.tipo==="Estoque baixo").length,1);
 assert.equal(abaixo.body.notificacoes.find(n=>n.id===alertaMinimo.id).data,alertaMinimo.data);
 const antesRetirada=pushes.length;
 const movBaixo={...mov,chaveIdempotencia:"saida_baixo_repetir",tipo:"Saída",quantidade:1};
 assert.equal((await req("/movimentacoes","POST",movBaixo)).body.produto.estoqueAtual,1);
 assert.equal(pushes.length,antesRetirada+1);
 assert.equal(pushes.at(-1).data.title,"StockPro — Estoque baixo");
 assert.equal((await req("/movimentacoes","POST",movBaixo)).body.produto.estoqueAtual,1);
 assert.equal(pushes.length,antesRetirada+1);
 const evento=alertaMinimo;await req("/notificacoes/lidas","PUT",{id:evento.id},"B");
 assert.equal((await req("/notificacoes","GET",undefined,"B")).body.notificacoes.find(n=>n.id===evento.id).lida,true);
 assert.equal((await req("/notificacoes")).body.notificacoes.find(n=>n.id===evento.id).lida,false);
 await new Promise(r=>setTimeout(r,5));
 await req("/notificacoes/preferencias","PUT",{alertasSistema:false},"B");
 await new Promise(r=>setTimeout(r,5));
 const saida=await req("/movimentacoes","POST",{...mov,chaveIdempotencia:"saida_teste_2",tipo:"Saída",quantidade:1});assert.equal(saida.body.produto.estoqueAtual,0);
 assert.ok((await req("/notificacoes","GET",undefined,"B")).body.notificacoes.some(n=>n.id===evento.id));
 assert.ok(!(await req("/notificacoes","GET",undefined,"B")).body.notificacoes.some(n=>n.produtoId===p.body.id&&n.quantidadeAtual===0&&n.data>evento.data));
 assert.equal(pushes.at(-1).data.title,"StockPro — Produto sem estoque");
 await req("/notificacoes/preferencias","PUT",{alertasSistema:true},"B");
 assert.equal((await req("/categorias/epis","PUT",{nome:"Proteção"})).status,200);
 assert.equal((await req("/produtos")).body.find(x=>x.id===p.body.id).categoria,"Proteção");
 assert.equal((await req("/categorias/protecao","DELETE")).status,409);
 assert.equal((await req(caminho,"DELETE")).status,200);
 assert.equal((await req("/fornecedores/"+a.body.id,"DELETE")).status,409);
 assert.ok((await req("/lixeira")).body.some(x=>x.id===p.body.id));
 assert.equal((await req("/lixeira/produtos/"+p.body.id+"/restaurar","POST")).status,200);
 assert.ok((await req("/produtos")).body.some(x=>x.id===p.body.id));
 await req(caminho,"DELETE");
 assert.equal((await req("/lixeira/produtos/"+p.body.id,"DELETE")).status,200);
 const hist=await req("/movimentacoes");assert.equal(hist.body.filter(x=>x.produtoId===p.body.id).length,5);assert.ok(hist.body.every(x=>x.produtoNome&&x.fornecedorNome));
 }finally{server.close();}
});
