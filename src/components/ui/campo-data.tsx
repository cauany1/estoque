import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { ptBR } from "date-fns/locale";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover,PopoverContent,PopoverTrigger } from "@/components/ui/popover";
export const hojeISO=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;};
const paraBR=(v:string)=>v?v.split("-").reverse().join("/"):"";
function paraISO(v:string){
 if(!/^\d{2}\/\d{2}\/\d{4}$/.test(v))return "";
 const iso=v.split("/").reverse().join("-"), d=new Date(iso+"T12:00:00");
 if(!Number.isFinite(d.getTime())||d.getFullYear()!==Number(iso.slice(0,4))||d.getMonth()+1!==Number(iso.slice(5,7))||d.getDate()!==Number(iso.slice(8,10)))return "";
 return iso;
}
function diaISO(d:Date){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;}
export function CampoData({id,value,onChange,max,required=false}:{id:string;value:string;onChange:(v:string)=>void;max?:string;required?:boolean}){
 const [aberto,setAberto]=useState(false),[rascunho,setRascunho]=useState(""),[erro,setErro]=useState("");
 const [mes,setMes]=useState(()=>new Date());
 const iso=paraISO(rascunho);
 const alterarAberto=(v:boolean)=>{if(v){setRascunho(paraBR(value));setMes(value?new Date(value+"T12:00:00"):new Date());setErro("");}setAberto(v);};
 function confirmar(){if(!rascunho&&!required){onChange("");setAberto(false);return;}if(!iso||(max&&iso>max)){setErro(max?"Informe uma data válida, sem ultrapassar "+paraBR(max)+".":"Informe uma data válida em DD/MM/AAAA.");return;}onChange(iso);setAberto(false);}
 return <Popover open={aberto} onOpenChange={alterarAberto}>
 <PopoverTrigger asChild><Button id={id} type="button" variant="outline" className="w-full justify-between bg-background font-normal" aria-label={`Selecionar data: ${value?paraBR(value):"não informada"}`} aria-haspopup="dialog">{value?paraBR(value):"Selecionar data"}<CalendarDays className="size-4" aria-hidden/></Button></PopoverTrigger>
 <PopoverContent align="start" className="w-auto max-w-[95vw] p-3 space-y-2" aria-label="Selecionar data">
 <label htmlFor={id+"-manual"} className="text-xs">Digite DD/MM/AAAA</label>
 <Input id={id+"-manual"} value={rascunho} placeholder="DD/MM/AAAA" inputMode="numeric" maxLength={10} onChange={e=>{const digits=e.target.value.replace(/\D/g,"").slice(0,8);setRascunho(digits.replace(/^(\d{2})(\d)/,"$1/$2").replace(/^(\d{2}\/\d{2})(\d)/,"$1/$2"));setErro("");}} aria-invalid={Boolean(erro)} aria-describedby={erro?id+"-erro":undefined}/>
 <Calendar mode="single" locale={ptBR} month={mes} onMonthChange={setMes} selected={iso?new Date(iso+"T12:00:00"):undefined} onSelect={d=>{if(d){setRascunho(paraBR(diaISO(d)));setErro("");}}} {...(max?{disabled:{after:new Date(max+"T23:59:59")}}:{})}/>
 {erro&&<p id={id+"-erro"} role="alert" className="text-xs text-crit">{erro}</p>}
 <div className="flex flex-wrap gap-2 justify-end"><Button type="button" size="sm" variant="ghost" onClick={()=>{setRascunho(paraBR(hojeISO()));setMes(new Date());setErro("");}}>Hoje</Button>{!required&&<Button type="button" size="sm" variant="ghost" onClick={()=>{setRascunho("");setErro("");}}>Limpar</Button>}<Button type="button" size="sm" variant="outline" onClick={()=>setAberto(false)}>Cancelar</Button><Button type="button" size="sm" onClick={confirmar}>Confirmar</Button></div>
 </PopoverContent></Popover>;
}
