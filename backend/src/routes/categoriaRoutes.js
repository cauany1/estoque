import {Router} from "express";
import {listarCategorias,criarCategoria,editarCategoria,excluirCategoria} from "../controllers/categoriaController.js";
const router=Router();router.get("/",listarCategorias);router.post("/",criarCategoria);router.put("/:id",editarCategoria);router.delete("/:id",excluirCategoria);export default router;
