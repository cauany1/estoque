import express from "express";
import { listarMovimentacoes, registrarMovimentacao } from "../controllers/movimentacaoController.js";
const router = express.Router();
router.get("/", listarMovimentacoes);
router.post("/", registrarMovimentacao);
export default router;
