import { corDoStatus } from "@/lib/estoque";
import { cn } from "@/lib/utils";
import type { StatusEstoque } from "@/types";

export function StatusBadge({ status, className }: { status: StatusEstoque; className?: string }) {
  const cor = corDoStatus(status);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold",
        cor.fundo,
        cor.texto,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", cor.ponto)} />
      {status}
    </span>
  );
}

export function TipoBadge({ tipo }: { tipo: "Entrada" | "Saída" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold",
        tipo === "Entrada" ? "bg-ok/10 text-ok" : "bg-secondary text-muted-foreground",
      )}
    >
      <span className={cn("size-1.5 rounded-full", tipo === "Entrada" ? "bg-ok" : "bg-muted-foreground/50")} />
      {tipo}
    </span>
  );
}
