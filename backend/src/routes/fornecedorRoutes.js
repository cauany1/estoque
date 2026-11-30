import express from "express";
import { listarFornecedores, criarFornecedor, editarFornecedor, excluirFornecedor } from "../controllers/fornecedorController.js";
const router = express.Router();
router.get("/", listarFornecedores);
router.post("/", criarFornecedor);
router.put("/:id", editarFornecedor);
router.delete("/:id", excluirFornecedor);
export default router;
