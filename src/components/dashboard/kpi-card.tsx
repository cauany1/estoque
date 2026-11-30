import { cn } from "@/lib/utils";

export function KpiCard({
  rotulo,
  valor,
  nota,
  tom = "neutro",
}: {
  rotulo: string;
  valor: string | number;
  nota: string;
  tom?: "neutro" | "ok" | "warn" | "crit" | "orange" | "yellow";
}) {
  const cor =
    tom==="orange"?"text-orange-800 dark:text-orange-300":tom==="yellow"?"text-yellow-800 dark:text-yellow-300":tom === "ok" ? "text-ok" : tom === "warn" ? "text-warn" : tom === "crit" ? "text-crit" : "";

  return (
    <div className="glass-panel rounded-[14px] p-4">
      <p className="text-[0.6875rem] font-medium text-muted-foreground">{rotulo}</p>
      <p className={cn("mt-2 font-mono text-2xl font-semibold tracking-tight", cor)}>{valor}</p>
      <p className="mt-1 text-[0.6875rem] text-muted-foreground">{nota}</p>
    </div>
  );
}
