import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY") ?? "";
const APP_URL = "https://cirurgiascpam.vercel.app";
const ALLOWED_ROLES = new Set(["administrador", "odontologista", "coordenacao", "cadastro", "consulta", "regulacao", "bloco"]);
const TOKEN_TTL_HOURS = 24;

function normalize(value: unknown) { return String(value ?? "").trim().replace(/\s+/g, " "); }
function normalizeNickname(value: unknown) { return normalize(value).toLowerCase(); }
function validCPF(cpf: string) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(cpf[i]) * (10 - i);
  let digit = (sum * 10) % 11; if (digit === 10) digit = 0;
  if (digit !== Number(cpf[9])) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += Number(cpf[i]) * (11 - i);
  digit = (sum * 10) % 11; if (digit === 10) digit = 0;
  return digit === Number(cpf[10]);
}
function cors(req: Request) {
  const origin = req.headers.get("Origin") ?? "";
  const local = new Set(["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:5173", "http://127.0.0.1:5173"]);
  const allowed = origin === APP_URL || local.has(origin) ||
    /^https:\/\/cirurgiascpam-[a-z0-9-]+-arturprojetoscpam-dot\.vercel\.app$/i.test(origin);
  return {
    "Access-Control-Allow-Origin": allowed ? origin : APP_URL,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin", "Content-Type": "application/json", "Cache-Control": "no-store",
  };
}
function reply(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: cors(req) });
}
function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}
async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}
async function issueLink(admin: ReturnType<typeof createClient>, userId: string, createdBy: string) {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + TOKEN_TTL_HOURS * 60 * 60 * 1000);
  await admin.from("cpam_password_setup_tokens").update({ used_at: new Date().toISOString() })
    .eq("user_id", userId).is("used_at", null);
  const { error } = await admin.from("cpam_password_setup_tokens").insert({
    user_id: userId, token_hash: await sha256(token), expires_at: expiresAt.toISOString(), created_by: createdBy,
  });
  if (error) throw new Error("Não foi possível registrar o link temporário.");
  return { setup_link: APP_URL + "/login?definir-senha=" + token, expires_at: expiresAt.toISOString() };
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return reply(req, { error: "Método não permitido." }, 405);
  const headers = cors(req);
  const origin = req.headers.get("Origin") ?? "";
  if (origin && headers["Access-Control-Allow-Origin"] !== origin) return reply(req, { error: "Origem não autorizada." }, 403);
  try {
    if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) throw new Error("Configuração administrativa indisponível.");
    const body = await req.json();
    const action = String(body?.action ?? "create");
    const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

    if (action === "complete_setup") {
      const token = String(body?.token ?? "").trim();
      const password = String(body?.password ?? "");
      if (!/^[a-f0-9]{64}$/.test(token)) return reply(req, { error: "Link inválido ou expirado. Solicite um novo link ao administrador." }, 400);
      if (password.length < 8 || password.length > 128) return reply(req, { error: "A senha deve ter entre 8 e 128 caracteres." }, 400);
      const now = new Date().toISOString();
      const { data: claimed, error: claimError } = await admin.from("cpam_password_setup_tokens")
        .update({ used_at: now }).eq("token_hash", await sha256(token)).is("used_at", null)
        .gt("expires_at", now).select("user_id").maybeSingle();
      if (claimError || !claimed?.user_id) return reply(req, { error: "Este link já foi utilizado, expirou ou foi substituído. Solicite um novo link ao administrador." }, 410);
      const { data: profile, error: profileError } = await admin.from("user_profiles")
        .select("password_setup_required").eq("user_id", claimed.user_id).maybeSingle();
      if (profileError || !profile?.password_setup_required) return reply(req, { error: "Este link não está mais autorizado. Solicite ajuda ao administrador." }, 410);
      const { error: passwordError } = await admin.auth.admin.updateUserById(claimed.user_id, { password });
      if (passwordError) {
        await admin.from("cpam_password_setup_tokens").update({ used_at: null }).eq("token_hash", await sha256(token)).eq("user_id", claimed.user_id);
        console.error("cpam-admin-create-user password update:", passwordError.message);
        return reply(req, { error: "Não foi possível salvar a senha. Tente novamente." }, 500);
      }
      const { error: profileUpdateError } = await admin.from("user_profiles")
        .update({ password_setup_required: false, updated_at: now }).eq("user_id", claimed.user_id);
      if (profileUpdateError) {
        console.error("cpam-admin-create-user profile flag:", profileUpdateError.message);
        return reply(req, { error: "A senha foi definida, mas não foi possível atualizar o status. Contate o administrador." }, 500);
      }
      return reply(req, { ok: true });
    }

    const authorization = req.headers.get("Authorization") ?? "";
    const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return reply(req, { error: "Sessão administrativa não encontrada." }, 401);
    const authClient = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) return reply(req, { error: "Sessão inválida. Entre novamente." }, 401);
    const { data: adminProfile, error: adminProfileError } = await admin.from("user_profiles")
      .select("role,active").eq("user_id", authData.user.id).maybeSingle();
    if (adminProfileError || adminProfile?.role !== "administrador" || adminProfile?.active !== true) {
      return reply(req, { error: "Somente um administrador ativo pode gerenciar links de senha." }, 403);
    }

    if (action === "update_profile") {
      const userId = String(body?.user_id ?? "");
      const role = String(body?.role ?? "");
      const approvalStatus = String(body?.approval_status ?? "");
      const fullName = normalize(body?.full_name);
      const cpf = String(body?.cpf ?? "").replace(/\\D/g, "");
      const institutionalFunction = normalize(body?.institutional_function);
      if (!/^[0-9a-f-]{36}$/i.test(userId)) return reply(req, { error: "Usuário inválido." }, 400);
      if (!ALLOWED_ROLES.has(role)) return reply(req, { error: "Perfil de acesso inválido." }, 400);
      if (!["active", "pending", "blocked"].includes(approvalStatus)) return reply(req, { error: "Situação de autorização inválida." }, 400);
      if (fullName.length > 120 || institutionalFunction.length > 120 || (cpf && !validCPF(cpf))) return reply(req, { error: "Confira nome, CPF e função antes de salvar." }, 400);
      if (userId === authData.user.id && (role !== "administrador" || approvalStatus !== "active")) return reply(req, { error: "Por segurança, não é possível remover sua própria autorização administrativa." }, 409);
      const { data: target, error: targetError } = await admin.from("user_profiles").select("user_id").eq("user_id", userId).maybeSingle();
      if (targetError || !target) return reply(req, { error: "Usuário não encontrado." }, 404);
      const { error: updateError } = await admin.from("user_profiles").update({
        role, approval_status: approvalStatus, active: approvalStatus === "active",
        full_name: fullName || null, cpf: cpf || null,
        institutional_function: institutionalFunction || null, updated_at: new Date().toISOString(),
      }).eq("user_id", userId);
      if (updateError) { console.error("cpam-admin-create-user update_profile:", updateError.message); return reply(req, { error: "Não foi possível atualizar o acesso do usuário." }, 500); }
      return reply(req, { ok: true });
    }

    if (action === "regenerate_link") {
      const userId = String(body?.user_id ?? "");
      if (!/^[0-9a-f-]{36}$/i.test(userId)) return reply(req, { error: "Usuário inválido." }, 400);
      const { data: target, error: targetError } = await admin.from("user_profiles")
        .select("user_id,email,full_name,password_setup_required").eq("user_id", userId).maybeSingle();
      if (targetError || !target) return reply(req, { error: "Usuário não encontrado." }, 404);
      if (!target.password_setup_required) return reply(req, { error: "Este usuário já definiu sua senha. Envie o link de recuperação pelo botão correspondente na lista de usuários." }, 409);
      const link = await issueLink(admin, userId, authData.user.id);
      return reply(req, { ok: true, name: target.full_name, email: target.email, ...link });
    }

    if (action !== "create") return reply(req, { error: "Ação não reconhecida." }, 400);
    const name = normalize(body?.name);
    const email = String(body?.email ?? "").trim().toLowerCase();
    const cpf = String(body?.cpf ?? "").replace(/\D/g, "");
    const institutionalFunction = normalize(body?.institutional_function);
    const nickname = normalize(body?.nickname);
    const role = String(body?.role ?? "consulta");
    const status = String(body?.approval_status ?? "active");
    if (name.length < 2 || name.length > 120) return reply(req, { error: "Informe o nome completo do funcionário." }, 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return reply(req, { error: "Informe um e-mail válido." }, 400);
    if (!validCPF(cpf)) return reply(req, { error: "Informe um CPF válido." }, 400);
    if (!institutionalFunction || institutionalFunction.length > 120) return reply(req, { error: "Informe a função do funcionário na instituição." }, 400);
    if (!nickname || nickname.length > 40) return reply(req, { error: "Informe um nickname com até 40 caracteres." }, 400);
    if (!ALLOWED_ROLES.has(role)) return reply(req, { error: "Perfil de acesso inválido." }, 400);
    if (!["active", "pending"].includes(status)) return reply(req, { error: "Situação inicial inválida." }, 400);

    const [{ data: emailExists, error: emailError }, { data: cpfExists, error: cpfError }, { data: profiles, error: listError }] = await Promise.all([
      admin.from("user_profiles").select("user_id").eq("email", email).limit(1),
      admin.from("user_profiles").select("user_id").eq("cpf", cpf).limit(1),
      admin.from("user_profiles").select("nickname").not("nickname", "is", null).limit(5000),
    ]);
    if (emailError || cpfError || listError) throw new Error("Não foi possível validar os dados do novo usuário.");
    if (emailExists?.length) return reply(req, { error: "Este e-mail já está cadastrado no sistema." }, 409);
    if (cpfExists?.length) return reply(req, { error: "Este CPF já está vinculado a outro usuário." }, 409);
    if ((profiles ?? []).some((p: { nickname: string }) => normalizeNickname(p.nickname) === normalizeNickname(nickname))) {
      return reply(req, { error: "Este nickname já está em uso. Escolha outro." }, 409);
    }

    // Supabase Auth limita senhas a 72 caracteres. Este token aleatório de 64 caracteres respeita o limite.
    const randomPassword = randomToken();
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email, password: randomPassword, email_confirm: true,
      user_metadata: { full_name: name, nickname, cpf, institutional_function: institutionalFunction, signup_source: "cpam_admin", password_setup_required: true },
    });
    if (createError || !created.user) {
      const message = String(createError?.message ?? "").toLowerCase();
      if (message.includes("already") || message.includes("duplicate")) return reply(req, { error: "Este e-mail já possui uma conta." }, 409);
      console.error("cpam-admin-create-user auth:", createError?.message);
      return reply(req, { error: "Não foi possível criar a conta de autenticação." }, 500);
    }

    const active = status === "active";
    const { error: saveError } = await admin.from("user_profiles").upsert({
      user_id: created.user.id, email, full_name: name, nickname, cpf,
      institutional_function: institutionalFunction, role, active,
      approval_status: status, password_setup_required: true, updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (saveError) {
      await admin.auth.admin.deleteUser(created.user.id);
      console.error("cpam-admin-create-user profile:", saveError.message);
      const msg = String(saveError.message ?? "").toLowerCase();
      if (msg.includes("cpf") || msg.includes("duplicate")) return reply(req, { error: "CPF ou nickname já cadastrado. Confira os dados." }, 409);
      return reply(req, { error: "A conta não pôde ser finalizada. Nenhum usuário foi mantido." }, 500);
    }
    try {
      const link = await issueLink(admin, created.user.id, authData.user.id);
      return reply(req, { ok: true, user: { id: created.user.id, name, email, role, approval_status: status }, ...link });
    } catch (linkError) {
      await admin.auth.admin.deleteUser(created.user.id);
      console.error("cpam-admin-create-user link:", linkError instanceof Error ? linkError.message : linkError);
      return reply(req, { error: "Não foi possível gerar o link de criação de senha. A conta foi cancelada; tente novamente." }, 500);
    }
  } catch (error) {
    console.error("cpam-admin-create-user:", error instanceof Error ? error.message : error);
    return reply(req, { error: "Não foi possível concluir a operação. Tente novamente." }, 500);
  }
});