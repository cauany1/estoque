import "dotenv/config";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const caminhoConfigurado = process.env.FIREBASE_SERVICE_ACCOUNT_PATH || "./serviceAccountKey.json";
const serviceAccountPath = path.isAbsolute(caminhoConfigurado)
  ? caminhoConfigurado
  : path.resolve(__dirname, "../../", caminhoConfigurado);

if (!fs.existsSync(serviceAccountPath)) {
  throw new Error(
    `Credencial do Firebase não encontrada em: ${serviceAccountPath}. ` +
    "Copie a nova chave JSON para backend/serviceAccountKey.json ou configure FIREBASE_SERVICE_ACCOUNT_PATH no .env."
  );
}

const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, "utf8"));
const app = getApps()[0] || initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore(app);
export default db;
