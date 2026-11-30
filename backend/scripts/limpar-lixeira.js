import { limparLixeiraVencida } from "../src/services/limpezaLixeira.js";
try { console.log(await limparLixeiraVencida()); process.exit(0); }
catch (erro) { console.error(erro); process.exit(1); }
