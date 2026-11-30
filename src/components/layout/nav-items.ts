import type { Permissao } from "@/types";
import {
  ArrowLeftRight,
  Bell,
  FileBarChart,
  LayoutDashboard,
  Package,
  Settings,
  Truck,
  Trash2,
} from "lucide-react";

export const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/produtos", label: "Produtos", icon: Package },
  { to: "/movimentacoes", label: "Movimentações", icon: ArrowLeftRight },
  { to: "/fornecedores", label: "Fornecedores", icon: Truck },
  { to: "/relatorios", label: "Relatórios", icon: FileBarChart, permissao: "relatorios:ver" },
  { to: "/notificacoes", label: "Notificações", icon: Bell },
  { to: "/lixeira", label: "Lixeira", icon: Trash2 },
  { to: "/configuracoes", label: "Configurações", icon: Settings },
] as const satisfies ReadonlyArray<{ to: string; label: string; icon: unknown; permissao?: Permissao }>;
