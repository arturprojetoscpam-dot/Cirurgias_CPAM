const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
const SUPABASE_SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY") || "";

function corsHeaders(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const allowed = origin === "https://automacao-vitai-same.vercel.app" ||
    /^https:\/\/automacao-vitai-same-[a-z0-9-]+-arturprojetoscpam-dot\.vercel\.app$/i.test(origin);
  return {
    "Access-Control-Allow-Origin": allowed ? origin : "https://automacao-vitai-same.vercel.app",
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version, traceparent, tracestate, baggage",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };
}
function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders(req) });
}
async function dbRequest(path: string, init: RequestInit = {}) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) throw new Error("Configuração administrativa do Supabase ausente.");
  const response = await fetch(SUPABASE_URL + "/rest/v1/" + path, {
    ...init,
    headers: {
      apikey: SUPABASE_SERVICE_KEY,
      Authorization: "Bearer " + SUPABASE_SERVICE_KEY,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Falha ao consultar a administração de acessos (" + response.status + ").");
  if (response.status === 204) return null;
  const body = await response.text();
  return body ? JSON.parse(body) : null;
}
async function authenticate(req: Request) {
  const token = (req.headers.get("Authorization") || "").match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token || !SUPABASE_ANON_KEY || !SUPABASE_URL) return null;
  const response = await fetch(SUPABASE_URL + "/auth/v1/user", {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + token },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) return null;
  const user = await response.json();
  if (!user?.id) return null;
  const rows = await dbRequest("vitai_app_users?user_id=eq." + encodeURIComponent(user.id) + "&status=eq.active&is_admin=eq.true&select=user_id&limit=1");
  if (!Array.isArray(rows) || !rows.length) return null;
  return String(user.id);
}
async function handle(req: Request) {
  const headers = corsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  const origin = req.headers.get("Origin") || "";
  if (origin && headers["Access-Control-Allow-Origin"] !== origin) return json(req, { error: "Origem não autorizada." }, 403);
  if (req.method !== "POST") return json(req, { error: "Método não permitido." }, 405);
  const adminId = await authenticate(req);
  if (!adminId) return json(req, { error: "Acesso administrativo não autorizado." }, 403);
  try {
    const body = await req.json();
    if (body.action === "list") {
      const rows = await dbRequest("vitai_app_users?select=user_id,email,full_name,username,status,is_admin,created_at,approved_at&order=created_at.desc");
      return json(req, { users: Array.isArray(rows) ? rows : [] });
    }
    if (body.action === "update") {
      const userId = String(body.userId || "");
      const status = String(body.status || "");
      if (!/^[0-9a-f-]{36}$/i.test(userId) || !["active", "blocked"].includes(status)) {
        return json(req, { error: "Solicitação de alteração inválida." }, 400);
      }
      if (userId === adminId && status !== "active") {
        return json(req, { error: "Você não pode bloquear sua própria conta administrativa." }, 409);
      }
      const target = await dbRequest("vitai_app_users?user_id=eq." + encodeURIComponent(userId) + "&select=user_id,is_admin&limit=1");
      if (!Array.isArray(target) || !target[0]) return json(req, { error: "Usuário não encontrado." }, 404);
      if (target[0].is_admin === true && status === "blocked") {
        const admins = await dbRequest("vitai_app_users?is_admin=eq.true&status=eq.active&select=user_id");
        if (Array.isArray(admins) && admins.length <= 1) return json(req, { error: "Não é possível bloquear o último administrador ativo." }, 409);
      }
      await dbRequest("vitai_app_users?user_id=eq." + encodeURIComponent(userId), {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          status,
          approved_at: status === "active" ? new Date().toISOString() : null,
          approved_by: status === "active" ? adminId : null,
          updated_at: new Date().toISOString(),
        }),
      });
      return json(req, { ok: true });
    }
    return json(req, { error: "Ação não reconhecida." }, 400);
  } catch (error) {
    console.error("vitai-app-admin:", error instanceof Error ? error.message : error);
    return json(req, { error: "Não foi possível concluir a operação administrativa." }, 500);
  }
}
Deno.serve(handle);
