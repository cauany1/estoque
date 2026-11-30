#!/usr/bin/env bash
set -Eeuo pipefail
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
BACKEND="$ROOT/backend"
# Reaproveita a configuração já existente, sem exibir ou enviar segredos.
shopt -s nullglob
candidatas=(
 "$HOME/Downloads/StockPro-Versao-Final/stockpro-tcc"
 "$HOME/Downloads"/StockPro-Versao-Final*/stockpro-tcc
 "$HOME/Documentos/TCC"/StockPro-Versao-Final*/stockpro-tcc
 "$HOME/Downloads/stockpro-revisao-integrada-25-11/stockpro-tcc"
 "$HOME/Downloads/stockpro-revisao-consolidada-26-11/stockpro-tcc"
 "$HOME/Downloads/stockpro-codigos-automaticos-23-11/stockpro-tcc"
 "$HOME/Documentos/TCC/stockpro-atualizado/stockpro-tcc"
 "$HOME/Documentos/TCC/stockpro-tcc"
 "$HOME/Documentos/TCC"/stockpro-consolidado*/stockpro-tcc
 "$HOME/Downloads"/stockpro-revisao*/stockpro-tcc
)
for dir in "${candidatas[@]}"; do
 [[ "$dir" == "$ROOT" ]] && continue
 [[ -f "$ROOT/.env.local" || ! -f "$dir/.env.local" ]] || cp -- "$dir/.env.local" "$ROOT/.env.local"
 [[ -f "$BACKEND/.env" || ! -f "$dir/backend/.env" ]] || cp -- "$dir/backend/.env" "$BACKEND/.env"
 [[ -f "$BACKEND/serviceAccountKey.json" || ! -f "$dir/backend/serviceAccountKey.json" ]] || cp -- "$dir/backend/serviceAccountKey.json" "$BACKEND/serviceAccountKey.json"
done
if [[ ! -f "$ROOT/.env.local" || ! -f "$BACKEND/serviceAccountKey.json" ]]; then
 echo "Não encontrei toda a configuração do Firebase nas pastas conhecidas."
 read -r -p "Caminho da pasta stockpro-tcc da versão que já funciona (arraste-a para o terminal, sem aspas): " anterior
 anterior="${anterior%/}"
 [[ -f "$ROOT/.env.local" ]] || cp -- "$anterior/.env.local" "$ROOT/.env.local"
 [[ -f "$BACKEND/serviceAccountKey.json" ]] || cp -- "$anterior/backend/serviceAccountKey.json" "$BACKEND/serviceAccountKey.json"
 [[ -f "$BACKEND/.env" || ! -f "$anterior/backend/.env" ]] || cp -- "$anterior/backend/.env" "$BACKEND/.env"
fi
chmod 600 "$ROOT/.env.local" "$BACKEND/serviceAccountKey.json"
[[ -f "$BACKEND/.env" ]] || cp "$BACKEND/.env.example" "$BACKEND/.env"
chmod 600 "$BACKEND/.env"
export FIREBASE_SERVICE_ACCOUNT_PATH="$BACKEND/serviceAccountKey.json"
export PORT=3001
# Verifica se a configuração corresponde ao mesmo projeto Firebase.
node --input-type=module - "$ROOT" <<'JS'
import fs from "node:fs";
const raiz=process.argv[2], env=fs.readFileSync(raiz+"/.env.local","utf8");
const cfg=Object.fromEntries(env.split(/\r?\n/).filter(l=>/^[A-Z_]+=/.test(l)).map(l=>{const i=l.indexOf("=");return [l.slice(0,i),l.slice(i+1).trim().replace(/^["']|["']$/g,"")];}));
let chave;try{chave=JSON.parse(fs.readFileSync(raiz+"/backend/serviceAccountKey.json","utf8"));}catch{console.error("Arquivo JSON do Firebase inválido.");process.exit(1);}
if(!chave.private_key||!chave.client_email||!cfg.VITE_FIREBASE_API_KEY||!cfg.VITE_FIREBASE_PROJECT_ID||chave.project_id!==cfg.VITE_FIREBASE_PROJECT_ID){console.error("As configurações não estão completas ou pertencem a projetos Firebase diferentes. Use a mesma configuração da versão anterior.");process.exit(1);}
if(!cfg.VITE_FIREBASE_VAPID_KEY)console.warn("Aviso: a chave VAPID pública não foi encontrada; push ficará indisponível.");
JS
if command -v ss >/dev/null && ss -ltnH | awk '{print $4}' | grep -Eq ':(8080|3001)$'; then
 echo "As portas 8080 ou 3001 estão em uso. Pare o projeto antigo no VS Code com Ctrl+C e execute este arquivo novamente."
 exit 1
fi
if [[ ! -x "$ROOT/node_modules/.bin/vite" ]]; then (cd "$ROOT" && npm ci); fi
if [[ ! -x "$BACKEND/node_modules/.bin/nodemon" ]]; then (cd "$BACKEND" && npm ci); fi
cleanup(){
 trap - EXIT INT TERM
 [[ -z "${BACKEND_PID:-}" ]] || kill -- "-$BACKEND_PID" 2>/dev/null || true
 [[ -z "${FRONTEND_PID:-}" ]] || kill -- "-$FRONTEND_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM
echo "Iniciando API StockPro..."
setsid bash -c 'cd "$1" && exec npm run dev' _ "$BACKEND" & BACKEND_PID=$!
sleep 2
echo "Iniciando site StockPro..."
setsid bash -c 'cd "$1" && exec npm run dev -- --host 127.0.0.1 --port 8080 --strictPort' _ "$ROOT" & FRONTEND_PID=$!
echo "Abra http://127.0.0.1:8080. Mantenha o terminal aberto. Ctrl+C encerra os servidores."
wait -n "$BACKEND_PID" "$FRONTEND_PID"
