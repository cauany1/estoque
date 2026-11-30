import { getAuth } from "firebase-admin/auth";

// Todas as rotas de negócio exigem identidade validada no Firebase.
export async function exigirAutenticacao(req, res, next) {
  const match = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || "");
  if (!match) return res.status(401).json({ erro: "Faça login para acessar a API." });
  try {
    req.usuarioAutenticado = await getAuth().verifyIdToken(match[1], true);
    const permitidos=(process.env.STOCKPRO_ADMIN_EMAILS||"").split(",").map(s=>s.trim().toLowerCase()).filter(Boolean);
    if(permitidos.length&&!permitidos.includes(String(req.usuarioAutenticado.email||"").toLowerCase()))return res.status(403).json({erro:"Conta não autorizada a acessar o StockPro."});
    next();
  } catch (error) {
    return res.status(401).json({ erro: "Sessão inválida ou expirada. Entre novamente." });
  }
}
