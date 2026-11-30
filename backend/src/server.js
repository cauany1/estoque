import app from "./app.js";
import { limparLixeiraVencida,migrarPrazosLixeira } from "./services/limpezaLixeira.js";
const PORT=process.env.PORT||3001;
app.listen(PORT,()=>console.log(`🚀 StockPro Backend rodando na porta ${PORT}`));
let limpando=false;
async function manutencao(){
 if(limpando)return;limpando=true;
 try{await migrarPrazosLixeira();const r=await limparLixeiraVencida();if(r.removidos||r.protegidos)console.log("[Lixeira]",r);}
 catch(e){console.warn("Manutenção da Lixeira:",e.code||e.message);}
 finally{limpando=false;}
}
void manutencao();setInterval(manutencao,60*60*1000).unref();
