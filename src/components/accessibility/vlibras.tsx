import { useState } from "react";

export function VLibras() {
  const [ativo, setAtivo] = useState(false);
  const [erro, setErro] = useState(false);
  function ativar() {
    if (ativo) return;
    setAtivo(true);
    const script = document.createElement("script");
    script.src = "https://vlibras.gov.br/app/vlibras-plugin.js";
    script.async = true;
    script.onload = () => {
      const W = (window as Window & { VLibras?: { Widget: new (url: string) => unknown } }).VLibras;
      if (W?.Widget) new W.Widget("https://vlibras.gov.br/app");
      else setErro(true);
    };
    script.onerror = () => setErro(true);
    document.body.appendChild(script);
  }
  return <>
    <button type="button" onClick={ativar} aria-label="Ativar tradução para Libras" className="fixed bottom-4 right-4 z-40 rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2" disabled={ativo && !erro}>
      {erro ? "VLibras indisponível" : ativo ? "VLibras ativado" : "Ativar VLibras"}
    </button>
    <div {...{"vw":"true"}} className="enabled" hidden={!ativo}>
      <div {...{"vw-access-button":"true"}} className="active" />
      <div {...{"vw-plugin-wrapper":"true"}}><div className="vw-plugin-top-wrapper" /></div>
    </div>
  </>;
}
