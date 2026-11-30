import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { LogOut, Menu } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { NAV_ITEMS } from "@/components/layout/nav-items";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useStock } from "@/store/stock-context";

function Marca() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-brand font-mono text-sm font-semibold text-white ring-1 ring-white/40">
        S
      </div>
      <div className="min-w-0 leading-tight">
        <p className="truncate text-[0.9375rem] font-semibold tracking-tight">StockPro</p>
        <p className="truncate text-[0.6875rem] font-medium text-muted-foreground">Controle de estoque</p>
      </div>
    </div>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { notificacoes, pode } = useStock();
  const naoLidas = notificacoes.filter((n) => !n.lida).length;

  return (
    <nav aria-label="Navegação principal" className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
      <p className="px-3 pb-2 text-[0.625rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
        Operação
      </p>
      {NAV_ITEMS.map((item) => {
        if ("permissao" in item && !pode(item.permissao)) return null;
        const Icone = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            activeOptions={{ exact: item.to === "/" }}
            aria-label={item.to === "/notificacoes" && naoLidas > 0 ? `${item.label}, ${naoLidas} não lidas` : item.label}
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-slate-100/80 dark:hover:bg-slate-700/65 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
            activeProps={{ className: "bg-brand/10 text-brand ring-1 ring-brand/20 hover:bg-brand/10 hover:text-brand" }}
          >
            <Icone className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{item.label}</span>
            {item.to === "/notificacoes" && naoLidas > 0 && (
              <span className="ml-auto rounded-full bg-crit/10 px-1.5 py-0.5 text-[0.625rem] font-semibold text-crit">
                {naoLidas}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function BlocoUsuario() {
  const { usuario, sair } = useStock();
  const navigate = useNavigate();
  if (!usuario) return null;

  return (
    <div className="shrink-0 border-t border-white/60 p-3">
      <div className="flex items-center gap-3 rounded-xl bg-white/70 p-2.5 ring-1 ring-black/5">
        <div className="grid size-9 shrink-0 place-items-center rounded-full bg-brand/10 text-[0.75rem] font-semibold text-brand">
          {usuario.iniciais}
        </div>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-[0.8125rem] font-semibold">{usuario.nome}</p>
          <p className="truncate text-[0.6875rem] text-muted-foreground">{usuario.perfil}</p>
        </div>
        <button
          type="button"
          aria-label="Sair"
          onClick={async () => {
            await sair();
            navigate({ to: "/login" });
          }}
          className="ml-auto inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border px-2 text-xs font-semibold text-foreground transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <LogOut className="size-4" aria-hidden />
          <span>Sair</span>
        </button>
      </div>
    </div>
  );
}

interface AppShellProps {
  sobretitulo: string;
  titulo: string;
  acoes?: ReactNode;
  children: ReactNode;
}

export function AppShell({ sobretitulo, titulo, acoes, children }: AppShellProps) {
  const { usuario, sessaoCarregada,carregandoDados,erroDados,atualizarDados } = useStock();
  const navigate = useNavigate();
  const [menuAberto, setMenuAberto] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (sessaoCarregada && !usuario) navigate({ to: "/login" });
  }, [sessaoCarregada, usuario, navigate]);

  useEffect(() => {
    const tema = localStorage.getItem("stockpro-tema");
    document.documentElement.classList.toggle("dark", tema === "escuro");
    document.documentElement.style.fontSize = `${Number(localStorage.getItem("stockpro-fonte") || "100")}%`;
  }, []);

  useEffect(() => {
    setMenuAberto(false);
  }, [pathname]);

  if (!usuario) return !sessaoCarregada ? <p role="status" className="p-6">Verificando sessão…</p> : null;

  return (
    <div className="min-h-screen bg-background font-sans text-foreground antialiased">
      <a
        href="#conteudo-principal"
        onClick={e=>{e.preventDefault();const main=document.getElementById("conteudo-principal");main?.focus();main?.scrollIntoView({block:"start"});}}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-3 focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Pular para o conteúdo principal
      </a>
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-40 size-[520px] rounded-full bg-brand/15 blur-[120px]" />
        <div className="absolute -right-32 top-1/3 size-[460px] rounded-full bg-sky-300/20 blur-[120px]" />
        <div className="absolute bottom-0 left-1/3 size-[420px] rounded-full bg-indigo-200/20 blur-[130px]" />
      </div>

      <div className="relative flex min-h-screen">
        <aside className="glass-bar hidden w-64 shrink-0 flex-col border-r border-white/60 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:self-start">
          <div className="flex h-16 shrink-0 items-center border-b border-white/60 px-5">
            <Marca />
          </div>
          <NavLinks />
          <BlocoUsuario />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="glass-bar sticky top-0 z-10 border-b border-white/60">
            <div className="flex min-h-16 flex-wrap items-center gap-3 px-4 py-2 sm:px-6">
              <Sheet open={menuAberto} onOpenChange={setMenuAberto}>
                <SheetTrigger asChild>
                  <button
                    type="button"
                    aria-label={menuAberto ? "Fechar menu" : "Abrir menu"}
                    aria-expanded={menuAberto}
                    className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/70 text-muted-foreground ring-1 ring-black/5 lg:hidden"
                  >
                    <Menu className="size-4" aria-hidden />
                  </button>
                </SheetTrigger>
                <SheetContent side="left" className="w-[min(18rem,100vw)] bg-white/95 p-0 backdrop-blur-2xl">
                  <SheetTitle className="sr-only">Menu de navegação</SheetTitle>
                  <div className="flex h-16 items-center border-b border-border px-5">
                    <Marca />
                  </div>
                  <div className="flex min-h-0 h-[calc(100%-4rem)] flex-col">
                    <NavLinks onNavigate={() => setMenuAberto(false)} />
                    <BlocoUsuario />
                  </div>
                </SheetContent>
              </Sheet>

              <div className="min-w-0 flex-1">
                <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-muted-foreground/80">
                  {sobretitulo}
                </p>
                <h1 className="truncate text-lg font-semibold tracking-tight sm:text-xl">{titulo}</h1>
              </div>

              <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
                {acoes}
              </div>
            </div>
          </header>

          <main id="conteudo-principal" aria-label={titulo} tabIndex={-1} className={cn("min-w-0 flex-1 scroll-mt-24 space-y-6 px-4 py-6 sm:px-6")}>{erroDados&&<section role="alert" className="rounded-lg border border-crit p-3"><p>{erroDados}</p><button type="button" className="mt-2 underline" onClick={()=>void atualizarDados()}>Tentar novamente</button></section>}{carregandoDados?<p role="status">Carregando dados do estoque…</p>:children}</main>
        </div>
      </div>
    </div>
  );
}
