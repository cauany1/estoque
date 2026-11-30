import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function PasswordInput({ className, ...props }: Omit<ComponentProps<typeof Input>, "type">) {
  const [visivel, setVisivel] = useState(false);
  return (
    <div className="relative min-w-0">
      <Input {...props} type={visivel ? "text" : "password"} className={cn("pr-12", className)} />
      <button type="button" aria-label={visivel ? "Ocultar senha" : "Mostrar senha"}
        aria-pressed={visivel} aria-controls={props.id} title={visivel ? "Ocultar senha" : "Mostrar senha"}
        onClick={() => setVisivel(v => !v)}
        className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground">
        {visivel ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </button>
    </div>
  );
}
