import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import categoriaRoutes from "./routes/categoriaRoutes.js";
import produtoRoutes from "./routes/produtoRoutes.js";
import fornecedorRoutes from "./routes/fornecedorRoutes.js";
import movimentacaoRoutes from "./routes/movimentacaoRoutes.js";
import { exigirAutenticacao } from "./middleware/autenticacao.js";
import lixeiraRoutes from "./routes/lixeiraRoutes.js";
import notificacaoRoutes from "./routes/notificacaoRoutes.js";

dotenv.config();

const app = express();

const origens=(process.env.STOCKPRO_ORIGENS||"http://localhost:8080,http://127.0.0.1:8080").split(",").map(o=>o.trim());
app.use(cors({origin:(origem,cb)=>cb(null,!origem||origens.includes(origem))}));
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    message: "StockPro API funcionando!"
  });
});

app.use("/api", exigirAutenticacao);
app.use("/api/lixeira", lixeiraRoutes);
app.use("/api/notificacoes", notificacaoRoutes);
app.use("/api/categorias", categoriaRoutes);
app.use("/api/produtos", produtoRoutes);
app.use("/api/fornecedores", fornecedorRoutes);
app.use("/api/movimentacoes", movimentacaoRoutes);

export default app;
