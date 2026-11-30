import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { auth } from "@/lib/firebase";
import { sendPasswordResetEmail } from "firebase/auth";
import { useStock } from "@/store/stock-context";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Entrar — StockPro" },
      { name: "description", content: "Acesse o StockPro para gerenciar o estoque da sua empresa." },
      { property: "og:title", content: "Entrar — StockPro" },
      {
        property: "og:description",
        content: "Acesse o StockPro para gerenciar o estoque da sua empresa.",
      },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { entrar, usuario, sessaoCarregada } = useStock();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [lembrar, setLembrar] = useState(true);
  const [emailSalvo, setEmailSalvo] = useState("");
  const [sugerirEmail, setSugerirEmail] = useState(false);
  useEffect(() => {
    try { setEmailSalvo(localStorage.getItem("stockpro-email-lembrado") || ""); } catch { /* armazenamento opcional */ }
  }, []);
  const mostraSugestao = sugerirEmail && emailSalvo && email !== emailSalvo && emailSalvo.toLowerCase().startsWith(email.toLowerCase());
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    if (sessaoCarregada && usuario) navigate({ to: "/" });
  }, [sessaoCarregada, usuario, navigate]);

  async function submeter(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    // FormData também reconhece valores preenchidos pelo gerenciador de senhas do navegador.
    const dados = new FormData(e.currentTarget as HTMLFormElement);
    const emailDigitado = String(dados.get("email") ?? email).trim();
    const senhaDigitada = String(dados.get("senha") ?? senha);
    if (!emailDigitado || !senhaDigitada.trim()) {
      setErro("Preencha e-mail e senha para continuar.");
      return;
    }

    setCarregando(true);

    try {
      const resultado = await entrar(emailDigitado, senhaDigitada, lembrar);

      if (!resultado.ok) {
        setErro(resultado.erro);
        return;
      }

      try {
        if (lembrar) localStorage.setItem("stockpro-email-lembrado", emailDigitado);
        else localStorage.removeItem("stockpro-email-lembrado");
      } catch { /* não impede login */ }
      toast.success("Bem-vindo ao StockPro.");
      await navigate({ to: "/" });
    } catch (error) {
      console.error("Erro ao entrar no StockPro:", error);
      setErro("Não foi possível entrar. Verifique sua conexão e tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-background font-sans text-foreground antialiased">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 -top-40 size-[520px] rounded-full bg-brand/15 blur-[120px]" />
        <div className="absolute -right-32 top-1/3 size-[460px] rounded-full bg-sky-300/20 blur-[120px]" />
        <div className="absolute bottom-0 left-1/3 size-[420px] rounded-full bg-indigo-200/20 blur-[130px]" />
      </div>

      <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex items-center gap-2.5">
            <div className="grid size-10 place-items-center rounded-[10px] bg-brand font-mono text-base font-semibold text-white ring-1 ring-white/40">
              S
            </div>
            <div className="leading-tight">
              <p className="text-lg font-semibold tracking-tight">StockPro</p>
              <p className="text-[0.6875rem] font-medium text-muted-foreground">
                Sistema de Controle de Estoque
              </p>
            </div>
          </div>

          <form onSubmit={submeter} autoComplete="off" className="glass-panel space-y-4 rounded-2xl p-5" noValidate>
            <div className="space-y-1.5" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setSugerirEmail(false); }}>
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="off"
                onFocus={() => setSugerirEmail(true)}
                onKeyDown={e => { if (e.key === "Escape") setSugerirEmail(false); }}
                value={email}
                onChange={(e) => { setEmail(e.target.value); setSugerirEmail(true); }}
                placeholder="voce@empresa.com"
                className="bg-white/80"
              />
              {mostraSugestao && <button type="button" className="w-full rounded-md border bg-popover p-2 text-left text-sm text-foreground [overflow-wrap:anywhere] hover:bg-accent"
                onClick={() => { setEmail(emailSalvo); setSugerirEmail(false); document.getElementById("senha")?.focus(); }}>
                <span className="block text-xs text-muted-foreground">E-mail lembrado</span>{emailSalvo}
              </button>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="senha">Senha</Label>
              <PasswordInput
                id="senha"
                name="senha"
                autoComplete="off"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="••••••"
                className="bg-white/80"
              />
            </div>

            {erro && (
              <p role="alert" className="rounded-lg bg-crit/10 px-3 py-2 text-[0.8125rem] font-medium text-crit">
                {erro}
              </p>
            )}

            <div className="flex items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
                <Checkbox
                  checked={lembrar}
                  onCheckedChange={(v) => setLembrar(v === true)}
                  aria-label="Lembrar-me"
                />
                Lembrar-me
              </label>
              <button
                type="button"
                onClick={async()=>{if(!email.trim()){setErro("Informe seu e-mail para recuperar a senha.");return;}try{await sendPasswordResetEmail(auth,email.trim());toast.success("Se a conta existir, você receberá as instruções de recuperação.");}catch{toast.error("Não foi possível solicitar a recuperação.");}}}
                className="text-[0.8125rem] font-medium text-brand hover:underline"
              >
                Esqueci minha senha
              </button>
            </div>

            <Button type="submit" className="w-full" disabled={carregando}>
              {carregando ? "Entrando…" : "Entrar"}
            </Button>
          </form>

        </div>
      </div>
    </div>
  );
}
