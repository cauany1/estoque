import express from "express";

import {
  listarProdutos,
  criarProduto,
  buscarProduto,
  editarProduto,
  excluirProduto
} from "../controllers/produtoController.js";

const router = express.Router();

router.get("/", listarProdutos);
router.post("/", criarProduto);
router.get("/:id", buscarProduto);
router.put("/:id", editarProduto);
router.delete("/:id", excluirProduto);

export default router;
