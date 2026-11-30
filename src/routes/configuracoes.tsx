import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ativarPush, desativarPush, verificarPushAtivo } from "@/lib/push";


import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { PERMISSOES_POR_PERFIL } from "@/lib/estoque";
import { useStock } from "@/store/stock-context";

export const Route = createFileRoute("/configuracoes")({
  head: () => ({
    meta: [
      { title: "Configurações — StockPro" },
      {
        name: "description",
        content: "Perfil do usuário, preferências de notificação e segurança da conta no StockPro.",
      },
      { property: "og:title", content: "Configurações — StockPro" },
      {
        property: "og:description",
        content: "Perfil do usuário, preferências de notificação e segurança da conta.",
      },
    ],
  }),
  component: ConfiguracoesPage,
});

function ConfiguracoesPage() {
  const { usuario, atualizarPerfil, alterarSenha: trocarSenha, alertasSistema: alertasSalvos,salvarAlertas } = useStock();
  const [alertasSistema,setAlertasSistema]=useState(alertasSalvos);
  useEffect(()=>setAlertasSistema(alertasSalvos),[alertasSalvos]);
  const [salvandoPrefs,setSalvandoPrefs]=useState(false);
  const [salvandoPerfil,setSalvandoPerfil]=useState(false);
  const [salvandoSenha,setSalvandoSenha]=useState(false);
  const trava=useRef(false);
  const [contraste,setContraste]=useState(()=>typeof window!=="undefined"&&localStorage.getItem("stockpro-contraste")==="1");
  useEffect(()=>{document.documentElement.classList.toggle("alto-contraste",contraste);localStorage.setItem("stockpro-contraste",contraste?"1":"0");},[contraste]);
  const [tema, setTema] = useState<"claro"|"escuro">(() => typeof window !== "undefined" && localStorage.getItem("stockpro-tema") === "escuro" ? "escuro" : "claro");
  const [fonte, setFonte] = useState(() => typeof window !== "undefined" ? Number(localStorage.getItem("stockpro-fonte") || "100") : 100);
  useEffect(() => { document.documentElement.classList.toggle("dark", tema === "escuro"); localStorage.setItem("stockpro-tema",tema); }, [tema]);
  useEffect(() => { document.documentElement.style.fontSize = `${fonte}%`; document.documentElement.style.setProperty("--sp-font-scale",String(fonte/100)); localStorage.setItem("stockpro-fonte",String(fonte)); }, [fonte]);
  const [pushAtivo, setPushAtivo] = useState(false);
  const [pushCarregando, setPushCarregando] = useState(false);
  const [nome, setNome] = useState(usuario?.nome ?? "");
  const [email, setEmail] = useState(usuario?.email ?? "");
  const [erroPerfil, setErroPerfil] = useState<string | null>(null);

  useEffect(() => {
    if (usuario) { setNome(usuario.nome); setEmail(usuario.email); }
  }, [usuario]);
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!usuario) return;
    let ativo = true;
    setPushCarregando(true);
    verificarPushAtivo()
      .then((resultado) => { if (ativo) setPushAtivo(resultado); })
      .catch(() => { if (ativo) setPushAtivo(false); })
      .finally(() => { if (ativo) setPushCarregando(false); });
    return () => { ativo = false; };
  }, [usuario?.id]);

  async function alternarPush() {
    if(trava.current)return;trava.current=true;setPushCarregando(true);
    try {
      if (pushAtivo) { await desativarPush(); localStorage.setItem("stockpro-push-desativado", "1"); setPushAtivo(false); toast.success("Notificações push desativadas neste navegador."); }
      else { await ativarPush(); setPushAtivo(true); toast.success("Notificações push ativadas neste navegador."); }
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível configurar o push."); }
    finally { trava.current=false;setPushCarregando(false); }
  }

  if (!usuario) return null;

  async function alterarSenha(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!senhaAtual || !novaSenha || !confirmar) {
      setErro("Preencha todos os campos de senha.");
      return;
    }
    if (novaSenha.length < 6) {
      setErro("A nova senha deve ter no mínimo 6 caracteres.");
      return;
    }
    if (novaSenha !== confirmar) {
      setErro("A confirmação não corresponde à nova senha.");
      return;
    }
    if(salvandoSenha)return;setSalvandoSenha(true);
    const r = await trocarSenha(senhaAtual, novaSenha);setSalvandoSenha(false);
    if (!r.ok) {
      setErro(r.erro);
      toast.error(r.erro);
      return;
    }
    setSenhaAtual("");
    setNovaSenha("");
    setConfirmar("");
    toast.success("Senha alterada com sucesso.");
  }

  return (
    <AppShell sobretitulo="Conta" titulo="Configurações">
      <section className="glass-panel rounded-2xl p-5 space-y-3">
        <h2 className="text-sm font-semibold">Aparência e acessibilidade</h2>
        <div className="flex flex-wrap items-center gap-2"><span className="text-sm">Tema:</span><Button variant={tema === "claro" ? "default" : "outline"} onClick={()=>setTema("claro")}>Claro</Button><Button variant={tema === "escuro" ? "default" : "outline"} onClick={()=>setTema("escuro")}>Escuro</Button></div>
        <div className="flex flex-wrap items-center gap-2"><span className="text-sm">Tamanho da fonte:</span><Button variant="outline" aria-label="Diminuir fonte" disabled={fonte<=90} onClick={()=>setFonte(f=>Math.max(90,f-10))}>A−</Button><span aria-live="polite">{fonte}%</span><Button variant="outline" aria-label="Aumentar fonte" disabled={fonte>=130} onClick={()=>setFonte(f=>Math.min(130,f+10))}>A+</Button><Button variant="outline" onClick={()=>setFonte(100)}>Padrão</Button></div>
      </section>
      <section className="glass-panel rounded-2xl p-5 space-y-3"><h2 className="text-sm font-semibold">Alto contraste</h2><div className="flex items-center justify-between gap-4"><Label htmlFor="alto-contraste">Usar alto contraste (fundo escuro, texto claro e foco amarelo)</Label><Switch id="alto-contraste" checked={contraste} onCheckedChange={setContraste} /></div></section>
      <section className="glass-panel rounded-2xl p-5">
        <h2 className="text-sm font-semibold">Notificações push</h2>
        <p className="my-2 text-xs text-muted-foreground">Receba avisos quando uma operação de outra conta resultar em estoque mínimo, abaixo do mínimo ou zerado. A preferência é deste navegador. A entrega com a aba fechada depende do navegador e das permissões do sistema.</p>
        <Button type="button" disabled={pushCarregando} onClick={alternarPush}>{pushCarregando ? "Aguarde..." : pushAtivo ? "Desativar push neste navegador" : "Ativar push neste navegador"}</Button>
      </section>
      <section className="glass-panel rounded-2xl p-5">
        <h2 className="text-sm font-semibold tracking-tight">Perfil</h2>
        <p className="text-[0.6875rem] text-muted-foreground">Dados da sua conta no sistema</p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="pnome">Nome</Label>
            <Input id="pnome" value={nome} onChange={(e) => setNome(e.target.value)} className="bg-white/80" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pemail">E-mail</Label>
            <Input id="pemail" type="email" value={email} readOnly className="bg-secondary" /><p className="text-xs text-muted-foreground">E-mail administrado pelo Firebase.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pperfil">Perfil</Label>
            <Input id="pperfil" value={usuario.perfil} readOnly className="bg-secondary" />
          </div>
        </div>
        {erroPerfil && (
          <p role="alert" className="mt-3 rounded-lg bg-crit/10 px-3 py-2 text-[0.8125rem] font-medium text-crit">{erroPerfil}</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            disabled={salvandoPerfil} onClick={async () => {
              if(salvandoPerfil)return;setSalvandoPerfil(true);const r = await atualizarPerfil({ nome, email });setSalvandoPerfil(false);
              if (!r.ok) { setErroPerfil(r.erro); toast.error(r.erro); return; }
              setErroPerfil(null);
              toast.success("Perfil atualizado com sucesso.");
            }}
          >
            Salvar alterações
          </Button>
          <Button
            variant="outline"
            className="bg-white/70"
            onClick={() => { setNome(usuario.nome); setEmail(usuario.email); setErroPerfil(null); toast.info("Alterações descartadas."); }}
          >
            Cancelar
          </Button>
        </div>
      </section>

      <section className="glass-panel rounded-2xl p-5">
        <h2 className="text-sm font-semibold tracking-tight">Preferências</h2>
        <p className="text-[0.6875rem] text-muted-foreground">Notificações e comportamento do sistema</p>
        <div className="mt-4 space-y-3">
          {[
            {
              id: "sistema",
              titulo: "Alertas no sistema",
              descricao: "Receber novos alertas internos. Desativar não remove o histórico; push é independente.",
              valor: alertasSistema,
              set: setAlertasSistema,
            },
          ].map((item) => (
            <div
              key={item.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-xl bg-white/70 p-3 ring-1 ring-black/5"
            >
              <div className="min-w-0">
                <p className="text-[0.8125rem] font-medium">{item.titulo}</p>
                <p className="text-[0.6875rem] text-muted-foreground">{item.descricao}</p>
              </div>
              <Switch
                checked={item.valor}
                onCheckedChange={(v) => item.set(v)}
                aria-label={item.titulo}
              />
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            disabled={salvandoPrefs} onClick={async () => {
              setSalvandoPrefs(true);try{await salvarAlertas(alertasSistema);toast.success("Preferências salvas.");}catch{toast.error("Não foi possível salvar as preferências.");}finally{setSalvandoPrefs(false);}
            }}
          >
            Salvar preferências
          </Button>
          <Button
            variant="outline"
            className="bg-white/70"
            onClick={() => {
              setAlertasSistema(alertasSalvos);
              toast.info("Alterações descartadas.");
            }}
          >
            Restaurar
          </Button>
        </div>
      </section>

      <section className="glass-panel rounded-2xl p-5">
        <h2 className="text-sm font-semibold tracking-tight">Segurança</h2>
        <p className="text-[0.6875rem] text-muted-foreground">Alteração de senha de acesso</p>
        <form onSubmit={alterarSenha} className="mt-4 space-y-4" noValidate>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="atual">Senha atual</Label>
              <PasswordInput
                id="atual"
                autoComplete="current-password"
                value={senhaAtual}
                onChange={(e) => setSenhaAtual(e.target.value)}
                className="bg-white/80"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nova">Nova senha</Label>
              <PasswordInput
                id="nova"
                autoComplete="new-password"
                value={novaSenha}
                onChange={(e) => setNovaSenha(e.target.value)}
                className="bg-white/80"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="conf">Confirmar nova senha</Label>
              <PasswordInput
                id="conf"
                autoComplete="new-password"
                value={confirmar}
                onChange={(e) => setConfirmar(e.target.value)}
                className="bg-white/80"
              />
            </div>
          </div>
          {erro && (
            <p role="alert" className="rounded-lg bg-crit/10 px-3 py-2 text-[0.8125rem] font-medium text-crit">
              {erro}
            </p>
          )}
          <Button type="submit" disabled={salvandoSenha}>{salvandoSenha?"Alterando…":"Alterar senha"}</Button>
        </form>
      </section>

      <section className="glass-panel rounded-2xl p-5">
        <h2 className="text-sm font-semibold tracking-tight">Controle de acesso por perfil</h2>
        <p className="text-[0.6875rem] text-muted-foreground">
          Permissões aplicadas atualmente ao perfil {usuario.perfil}
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {(["Administrador"] as const).map(
            (perfil) => (
              <div
                key={perfil}
                className={`rounded-xl p-3 ring-1 ${
                  perfil === usuario.perfil ? "bg-brand/5 ring-brand/20" : "bg-white/70 ring-black/5"
                }`}
              >
                <p className="text-[0.8125rem] font-semibold">{perfil}</p>
                <ul className="mt-2 space-y-1">
                  {PERMISSOES_POR_PERFIL[perfil].map((p) => (
                    <li key={p} className="font-mono text-[0.6875rem] text-muted-foreground">
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            ),
          )}
        </div>
      </section>
    </AppShell>
  );
}
