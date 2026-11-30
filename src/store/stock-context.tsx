import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useRef,
  type ReactNode,
} from "react";

import { auth } from "@/lib/firebase";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile, updatePassword, reauthenticateWithCredential, EmailAuthProvider,
} from "firebase/auth";

import { PERMISSOES_POR_PERFIL, apenasDigitos, statusDoProduto } from "@/lib/estoque";
import { desativarPush, verificarPushAtivo, ouvirPush } from "@/lib/push";
import { toast } from "sonner";
import { api, type ProdutoAPI, type FornecedorAPI, type MovimentacaoAPI } from "@/services/api";
import type {
  Fornecedor,
  Movimentacao,
  Notificacao,
  NovoProduto,
  Permissao,
  Produto,
  TipoAlerta,
  TipoMovimentacao,
  Usuario,
} from "@/types";

export type Resultado = { ok: true } | { ok: false; erro: string };
export type DadosFornecedor = Omit<Fornecedor, "id">;

interface StockContextValue {
  usuario: Usuario | null;
  sessaoCarregada: boolean;
  entrar: (email: string, senha: string, lembrar?: boolean) => Promise<Resultado>;
  sair: () => Promise<void>;
  carregandoDados: boolean;
  erroDados: string | null;
  atualizarDados: () => Promise<void>;
  alertasSistema: boolean;
  salvarAlertas: (ativo:boolean) => Promise<void>;
  pode: (permissao: Permissao) => boolean;
  atualizarPerfil: (dados: { nome: string; email: string }) => Promise<Resultado>;
  alterarSenha: (atual: string, nova: string) => Promise<Resultado>;

  produtos: Produto[];
  fornecedores: Fornecedor[];
  movimentacoes: Movimentacao[];
  notificacoes: Notificacao[];

  criarProduto: (dados: NovoProduto) => Promise<Resultado>;
  atualizarProduto: (id: string, dados: Omit<NovoProduto, "estoqueInicial" | "codigo">) => Promise<Resultado>;
  excluirProduto: (id: string) => Promise<Resultado>;
  definirEstoqueMinimo: (id: string, valor: number) => Promise<Resultado>;

  criarFornecedor: (dados: DadosFornecedor) => Promise<Resultado>;
  atualizarFornecedor: (id: string, dados: DadosFornecedor) => Promise<Resultado>;
  excluirFornecedor: (id: string) => Promise<Resultado>;

  registrarMovimentacao: (dados: {
    produtoId: string;
    tipo: TipoMovimentacao;
    quantidade: number;
    data: string;
    observacao?: string | undefined;
    chaveIdempotencia?: string;
  }) => Promise<Resultado>;

  marcarNotificacaoLida: (id: string) => Promise<void>;
  marcarTodasLidas: () => Promise<void>;

  nomeFornecedor: (id: string) => string;
  produtoPorId: (id: string) => Produto | undefined;
}

const StockContext = createContext<StockContextValue | null>(null);

function iniciaisDe(nome: string) {
  return (
    nome
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "U"
  );
}

function produtoDaAPI(p: ProdutoAPI): Produto {
  const quantidade = Number(p.estoqueAtual ?? p.quantidade ?? p.estoque ?? 0);
  return {
    id: p.id,
    codigo: p.codigo?.trim() || `LEG-${p.id.slice(-6)}`,
    nome: p.nome || "Produto sem nome",
    categoria: p.categoria || "Geral",
    fornecedorId: p.fornecedorId || "",
    unidade: p.unidade || "un",
    estoqueAtual: quantidade,
    estoqueMinimo: Number(p.estoqueMinimo ?? 1),
  };
}
function fornecedorDaAPI(f: FornecedorAPI): Fornecedor {
  return { id: f.id, nome: f.nome || "", cnpj: f.cnpj || "", telefone: f.telefone || "", email: f.email || "", endereco: f.endereco || "" };
}
function movimentacaoDaAPI(m: MovimentacaoAPI): Movimentacao {
  return { id: m.id, categoria:m.categoria, registradoEm:m.registradoEm, produtoNome:m.produtoNome, produtoCodigo:m.produtoCodigo, fornecedorNome:m.fornecedorNome, unidade:m.unidade, produtoId: m.produtoId, tipo: m.tipo, quantidade: Number(m.quantidade) || 0, data: m.data || new Date().toISOString(), usuario: m.usuario || "Sistema", ...(m.observacao ? { observacao: m.observacao } : {}) };
}

export function StockProvider({ children }: { children: ReactNode }) {
  const [usuario,setUsuario]=useState<Usuario|null>(null);
  const [sessaoCarregada,setSessaoCarregada]=useState(false);
  const [produtos,setProdutos]=useState<Produto[]>([]);
  const [fornecedores,setFornecedores]=useState<Fornecedor[]>([]);
  const [movimentacoes,setMovimentacoes]=useState<Movimentacao[]>([]);
  const [notificacoes,setNotificacoes]=useState<Notificacao[]>([]);
  const [alertasSistema,setAlertasSistema]=useState(true);
  const [carregandoDados,setCarregandoDados]=useState(true);
  const [erroDados,setErroDados]=useState<string|null>(null);
  const seq=useRef(0);
  const uid=usuario?.id;
  useEffect(()=>onAuthStateChanged(auth,conta=>{
    seq.current++;
    setProdutos([]);setFornecedores([]);setMovimentacoes([]);setNotificacoes([]);
    setErroDados(null);setCarregandoDados(Boolean(conta));
    if(!conta)setUsuario(null);
    else {const email=conta.email||"",nome=conta.displayName||email.split("@")[0]||"Usuário";
      setUsuario({id:conta.uid,nome,email,perfil:"Administrador",iniciais:iniciaisDe(nome)});
    }
    setSessaoCarregada(true);
  }),[]);
  const atualizarDados=useCallback(async()=>{
    if(!uid||auth.currentUser?.uid!==uid)return;
    const versao=++seq.current;
    const [p,f,m,n]=await Promise.allSettled([api.listarProdutos(),api.listarFornecedores(),api.listarMovimentacoes(),api.listarNotificacoes()]);
    if(seq.current!==versao||auth.currentUser?.uid!==uid)return;
    if(p.status==="fulfilled")setProdutos(p.value.map(produtoDaAPI));
    if(f.status==="fulfilled")setFornecedores(f.value.map(fornecedorDaAPI));
    if(m.status==="fulfilled")setMovimentacoes(m.value.map(movimentacaoDaAPI));
    if(n.status==="fulfilled"){setNotificacoes(n.value.notificacoes);setAlertasSistema(n.value.alertasSistema);}
    const falhas=[p,f,m,n].filter(r=>r.status==="rejected");
    setErroDados(falhas.length?"Não foi possível sincronizar todos os dados. Confira a conexão e tente novamente.":null);
    setCarregandoDados(false);
  },[uid]);
  useEffect(()=>{
    if(!uid)return;
    let ativo=true,ocupado=false,ultimaRevisao="",ultimoCompleto=0;
    const poll=async()=>{
      if(!ativo||ocupado||document.visibilityState==="hidden")return;
      ocupado=true;
      try{
        const r=await api.revisao(), chave=r.revisao+":"+r.alertasSistema;
        if(chave!==ultimaRevisao||Date.now()-ultimoCompleto>60000){
          await atualizarDados();ultimaRevisao=chave;ultimoCompleto=Date.now();
        }
      }catch{await atualizarDados();}
      finally{ocupado=false;}
    };
    const refresh=()=>{void atualizarDados();};
    void atualizarDados();
    void poll();
    const timer=window.setInterval(poll,5000);
    window.addEventListener("stockpro-atualizar",refresh);
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",poll);
    let cancelar=()=>{};
    void ouvirPush(refresh).then(fn=>{if(ativo)cancelar=fn;else fn();}).catch(()=>{});
    void verificarPushAtivo().catch(()=>{});
    return ()=>{ativo=false;seq.current++;clearInterval(timer);cancelar();window.removeEventListener("stockpro-atualizar",refresh);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",poll);};
  },[uid,atualizarDados]);
  const salvarAlertas=useCallback(async(ativo:boolean)=>{await api.salvarAlertas(ativo);setAlertasSistema(ativo);await atualizarDados();},[atualizarDados]);
  const atualizarAposAcao=()=>{seq.current++;window.dispatchEvent(new Event("stockpro-atualizar"));};

  /* ---------------- Autenticação Firebase ---------------- */

  const entrar = useCallback<StockContextValue["entrar"]>(
    async (email, senha, lembrar = true) => {
      try {
        await setPersistence(
          auth,
          lembrar ? browserLocalPersistence : browserSessionPersistence,
        );

        await signInWithEmailAndPassword(auth, email.trim(), senha);
        return { ok: true };
      } catch (error) {
        const codigo = (error as { code?: string })?.code;

        if (
          codigo === "auth/invalid-credential" ||
          codigo === "auth/user-not-found" ||
          codigo === "auth/wrong-password"
        ) {
          return { ok: false, erro: "E-mail ou senha inválidos." };
        }

        if (codigo === "auth/too-many-requests") {
          return {
            ok: false,
            erro: "Muitas tentativas. Aguarde um pouco e tente novamente.",
          };
        }

        console.error("Erro no login Firebase:", error);
        return {
          ok: false,
          erro: "Não foi possível entrar. Confira a configuração do Firebase e tente novamente.",
        };
      }
    },
    [],
  );

  const sair=useCallback(async()=>{
    try { await desativarPush(false); } catch(e){console.warn("Não foi possível remover a inscrição push:",e);}
    await signOut(auth);
  },[]);

  const pode = useCallback<StockContextValue["pode"]>(
    (permissao) => (usuario ? PERMISSOES_POR_PERFIL[usuario.perfil].includes(permissao) : false),
    [usuario],
  );

  const atualizarPerfil=useCallback<StockContextValue["atualizarPerfil"]>(async({nome,email})=>{
    const conta=auth.currentUser;
    if(!conta||!usuario)return {ok:false,erro:"Sessão expirada."};
    if(!nome.trim())return {ok:false,erro:"Informe seu nome."};
    if(email!==usuario.email)return {ok:false,erro:"O e-mail de acesso é administrado no Firebase."};
    try{await updateProfile(conta,{displayName:nome.trim()});await conta.getIdToken(true);setUsuario({...usuario,nome:nome.trim(),iniciais:iniciaisDe(nome)});return {ok:true};}
    catch{return {ok:false,erro:"Não foi possível atualizar o perfil."};}
  },[usuario]);
  const alterarSenha=useCallback<StockContextValue["alterarSenha"]>(async(atual,nova)=>{
    const conta=auth.currentUser;if(!conta?.email)return {ok:false,erro:"Sessão expirada."};
    if(nova.length<6)return {ok:false,erro:"A nova senha deve ter no mínimo 6 caracteres."};
    try{await reauthenticateWithCredential(conta,EmailAuthProvider.credential(conta.email,atual));await updatePassword(conta,nova);return {ok:true};}
    catch(e){return {ok:false,erro:(e as {code?:string}).code==="auth/invalid-credential"?"Senha atual incorreta.":"Não foi possível alterar a senha. Verifique os dados e tente novamente."};}
  },[]);

  /* ---------------- Produtos ---------------- */

  const criarProduto = useCallback<StockContextValue["criarProduto"]>(
    async (dados) => {
      if (!dados.nome.trim() || !dados.categoria || !dados.unidade || !dados.fornecedorId)
        return { ok: false, erro: "Preencha os campos obrigatórios." };
      if (!Number.isFinite(dados.estoqueMinimo) || dados.estoqueMinimo < 0) return { ok: false, erro: "O estoque mínimo não pode ser negativo." };
      if (dados.estoqueInicial < 0) return { ok: false, erro: "Quantidades não podem ser negativas." };
      try {
        const salvo = await api.criarProduto({
          nome: dados.nome.trim(), categoria: dados.categoria,
          fornecedorId: dados.fornecedorId, unidade: dados.unidade,
          estoqueAtual: 0, quantidade: 0,
          estoqueMinimo: dados.estoqueMinimo, preco: 0,
        });
        const novo = produtoDaAPI(salvo);
        setProdutos((atuais) => [novo, ...atuais.filter((p) => p.id !== novo.id)]);

        atualizarAposAcao();
        return { ok: true };
      } catch (error) {
        return { ok: false, erro: error instanceof Error ? error.message : "Não foi possível salvar o produto no Firestore." };
      }
    },
    [produtos],
  );

  const atualizarProduto = useCallback<StockContextValue["atualizarProduto"]>(
    async (idProduto, dados) => {
      const atual = produtos.find((p) => p.id === idProduto);
      if (!atual) return { ok: false, erro: "Produto não encontrado." };
      if (!dados.nome.trim())
        return { ok: false, erro: "Preencha os campos obrigatórios." };
      if (!Number.isFinite(dados.estoqueMinimo) || dados.estoqueMinimo < 0) return { ok: false, erro: "O estoque mínimo não pode ser negativo." };

      try {
        const salvo = await api.editarProduto(idProduto, {
          nome: dados.nome.trim(), categoria: dados.categoria,
          fornecedorId: dados.fornecedorId, unidade: dados.unidade,
          estoqueMinimo: dados.estoqueMinimo,
        });
        const atualizado = produtoDaAPI(salvo);
        setProdutos((lista) => lista.map((p) => (p.id === idProduto ? atualizado : p)));

        atualizarAposAcao();
        return { ok: true };
      } catch (error) {
        return { ok: false, erro: error instanceof Error ? error.message : "Não foi possível atualizar o produto." };
      }
    },
    [produtos],
  );

  const excluirProduto = useCallback<StockContextValue["excluirProduto"]>(async (idProduto) => {
    try {
      await api.excluirProduto(idProduto);
      setProdutos((atuais) => atuais.filter((p) => p.id !== idProduto));

      atualizarAposAcao();
        return { ok: true };
    } catch (error) {
      return { ok: false, erro: error instanceof Error ? error.message : "Não foi possível excluir o produto." };
    }
  }, []);

  const definirEstoqueMinimo = useCallback<StockContextValue["definirEstoqueMinimo"]>(
    async (idProduto, valor) => {
      const atual = produtos.find((p) => p.id === idProduto);
      if (!atual) return { ok: false, erro: "Produto não encontrado." };
      if (!Number.isFinite(valor) || valor < 0) return { ok: false, erro: "O estoque mínimo não pode ser negativo." };
      try {
        const salvo = await api.editarProduto(idProduto, { estoqueMinimo: valor });
        const atualizado = produtoDaAPI(salvo);
        setProdutos((lista) => lista.map((p) => (p.id === idProduto ? atualizado : p)));

        atualizarAposAcao();
        return { ok: true };
      } catch (error) {
        return { ok: false, erro: error instanceof Error ? error.message : "Não foi possível atualizar o estoque mínimo." };
      }
    },
    [produtos],
  );

  /* ---------------- Fornecedores ---------------- */

  const validarFornecedor = useCallback(
    (dados: DadosFornecedor, ignorarId?: string): Resultado => {
      if (!dados.nome.trim()) return { ok: false, erro: "Preencha os campos obrigatórios." };
      if (apenasDigitos(dados.cnpj).length !== 14) return { ok: false, erro: "Informe um CNPJ com 14 dígitos." };
      if (
        fornecedores.some(
          (f) => f.id !== ignorarId && apenasDigitos(f.cnpj) === apenasDigitos(dados.cnpj),
        )
      )
        return { ok: false, erro: "CNPJ já cadastrado." };
      return { ok: true };
    },
    [fornecedores],
  );

  const criarFornecedor = useCallback<StockContextValue["criarFornecedor"]>(
    async (dados) => {
      const v = validarFornecedor(dados);
      if (!v.ok) return v;
      try {
        const salvo = await api.criarFornecedor(dados);
        setFornecedores((atuais) => [fornecedorDaAPI(salvo), ...atuais.filter((f) => f.id !== salvo.id)]);
        atualizarAposAcao();
        return { ok: true };
      } catch (error) {
        return { ok: false, erro: error instanceof Error ? error.message : "Não foi possível salvar o fornecedor." };
      }
    },
    [validarFornecedor],
  );

  const atualizarFornecedor = useCallback<StockContextValue["atualizarFornecedor"]>(
    async (idFornecedor, dados) => {
      const v = validarFornecedor(dados, idFornecedor);
      if (!v.ok) return v;
      try {
        const salvo = await api.editarFornecedor(idFornecedor, dados);
        setFornecedores((atuais) => atuais.map((f) => (f.id === idFornecedor ? fornecedorDaAPI(salvo) : f)));
        atualizarAposAcao();
        return { ok: true };
      } catch (error) {
        return { ok: false, erro: error instanceof Error ? error.message : "Não foi possível atualizar o fornecedor." };
      }
    },
    [validarFornecedor],
  );

  const excluirFornecedor = useCallback<StockContextValue["excluirFornecedor"]>(
    async (idFornecedor) => {
      if (produtos.some((p) => p.fornecedorId === idFornecedor)) {
        return { ok: false, erro: "Não é possível excluir: há produtos vinculados a este fornecedor." };
      }
      try {
        await api.excluirFornecedor(idFornecedor);
        setFornecedores((atuais) => atuais.filter((f) => f.id !== idFornecedor));
        atualizarAposAcao();
        return { ok: true };
      } catch (error) {
        return { ok: false, erro: error instanceof Error ? error.message : "Não foi possível excluir o fornecedor." };
      }
    },
    [produtos],
  );

  /* ---------------- Movimentações ---------------- */

  const registrarMovimentacao = useCallback<StockContextValue["registrarMovimentacao"]>(
    async ({ produtoId, tipo, quantidade, data, observacao, chaveIdempotencia }) => {
      const produto = produtos.find((p) => p.id === produtoId);
      if (!produto) return { ok: false, erro: "Selecione um produto válido." };
      if (!Number.isFinite(quantidade) || quantidade <= 0)
        return { ok: false, erro: "A quantidade deve ser maior que zero." };

      try {
        const resposta = await api.registrarMovimentacao({
          produtoId, tipo, quantidade, data,
          chaveIdempotencia: chaveIdempotencia ?? crypto.randomUUID(),
          usuario: usuario?.nome ?? "Sistema",
          ...(observacao ? { observacao } : {}),
        });
        const atualizado = resposta.produto ? produtoDaAPI(resposta.produto) : null;
        const nova = movimentacaoDaAPI(resposta.movimentacao);
        if(atualizado)setProdutos((atuais) => atuais.map((p) => (p.id === produtoId ? atualizado : p)));
        setMovimentacoes((atuais) => [nova, ...atuais.filter((m) => m.id !== nova.id)]);
  
        atualizarAposAcao();
        return { ok: true };
      } catch (error) {
        return { ok: false, erro: error instanceof Error ? error.message : "Não foi possível registrar a movimentação." };
      }
    },
    [produtos, usuario],
  );

  /* ---------------- Notificações ---------------- */

  const marcarNotificacaoLida=useCallback(async(id:string)=>{
    try{await api.marcarLidas(id);seq.current++;setNotificacoes(n=>n.map(x=>x.id===id?{...x,lida:true}:x));await atualizarDados();}catch{toast.error("Não foi possível marcar a notificação como lida.");}
  },[atualizarDados]);
  const marcarTodasLidas=useCallback(async()=>{
    try{await api.marcarLidas();seq.current++;setNotificacoes(n=>n.map(x=>({...x,lida:true})));await atualizarDados();}catch{toast.error("Não foi possível marcar as notificações como lidas.");}
  },[atualizarDados]);
  const nomeFornecedor = useCallback(
    (idFornecedor: string) =>
      fornecedores.find((f) => f.id === idFornecedor)?.nome ?? "Sem fornecedor",
    [fornecedores],
  );

  const produtoPorId = useCallback(
    (idProduto: string) => produtos.find((p) => p.id === idProduto),
    [produtos],
  );

  const value: StockContextValue = {
    usuario,sessaoCarregada,carregandoDados,erroDados,atualizarDados,alertasSistema,salvarAlertas,
    entrar,sair,pode,atualizarPerfil,alterarSenha,
    produtos:[...produtos].sort((a,b)=>a.nome.localeCompare(b.nome,"pt-BR")),
    fornecedores:[...fornecedores].sort((a,b)=>a.nome.localeCompare(b.nome,"pt-BR")),
    movimentacoes,notificacoes,criarProduto,atualizarProduto,excluirProduto,definirEstoqueMinimo,
    criarFornecedor,atualizarFornecedor,excluirFornecedor,registrarMovimentacao,
    marcarNotificacaoLida,marcarTodasLidas,nomeFornecedor,produtoPorId,
  };
  return <StockContext.Provider value={value}>{children}</StockContext.Provider>;
}

export function useStock() {
  const ctx = useContext(StockContext);
  if (!ctx) throw new Error("useStock deve ser usado dentro de StockProvider");
  return ctx;
}
