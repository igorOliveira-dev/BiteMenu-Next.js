"use client";

import BrandLogo from "@/components/BrandLogo";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import Link from "next/link";
import { useAlert } from "@/providers/AlertProvider";
import { staffEmail } from "@/lib/staff";

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const customAlert = useAlert();
  // repassa ?tipo= e ?next= pro cadastro, pra quem veio de um cardápio voltar pra ele
  const [query, setQuery] = useState("");
  useEffect(() => setQuery(window.location.search), []);

  useEffect(() => {
    if (error != null) {
      customAlert(error, "error");
      setError(null);
    }
  }, [error]);

  const handleSignIn = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      // sem "@" = usuário da equipe (caixa/cozinha), que por baixo tem um e-mail interno
      const login = email.trim().toLowerCase();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: login.includes("@") ? login : staffEmail(login),
        password,
      });

      if (error) {
        if (error.message === "Invalid login credentials") {
          setError("Email/usuário ou senha inválidos. Verifique suas credenciais.");
        } else {
          setError("Ocorreu um erro ao fazer login. Tente novamente.");
        }
        setLoading(false);
        return;
      }

      // Salvar cookies da sessão para o middleware reconhecer
      await fetch("/api/auth/supabase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "SIGNED_IN", session: data.session }),
      });

      // Cliente volta para o cardápio de origem (só caminho interno); dono e equipe seguem para getstart
      const { data: profile } = await supabase
        .from("profiles")
        .select("account_type")
        .eq("id", data.user.id)
        .maybeSingle();
      const next = new URLSearchParams(window.location.search).get("next") || "";
      if (profile?.account_type === "customer") {
        router.push(next.startsWith("/") && !next.startsWith("//") ? next : "/");
        return;
      }
      // link do pedido no WhatsApp: dono e equipe também vão pra ele (a página leva ao pedido no painel)
      // e quem saiu do cardápio para finalizar um pedido volta pra lá
      if (next.startsWith("/pedido/") || /^\/menu\/.*[?&]finalizar=/.test(next)) {
        router.push(next);
        return;
      }

      // Redireciona para getstart (middleware depois decide se vai pro dashboard)
      router.push("/getstart");
    } catch (err) {
      console.error(err);
      setError("Erro inesperado. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center px-4 py-6">
      <div className="max-w-[350px] w-full rounded-2xl mt-6 p-6 space-y-6 bg-translucid border border-brand-line">
        <h1 className="text-2xl font-semibold text-center mb-6">Login</h1>
        <form onSubmit={handleSignIn} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Email ou usuário</label>
            <input
              name="email"
              className="w-[300px] px-3 py-2 bg-translucid border border-[var(--low-gray)] rounded-xl focus:outline-none focus:ring-2 focus:ring-bite"
              type="text"
              autoCapitalize="none"
              autoComplete="username"
              placeholder="Seu email (equipe: seu usuário)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Senha</label>
            <input
              name="password"
              className="w-[300px] px-3 py-2 bg-translucid border border-[var(--low-gray)] rounded-xl focus:outline-none focus:ring-2 focus:ring-bite"
              type="password"
              placeholder="Sua senha"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <Link href="/recuperar-senha" className="underline text-brand-red hover:opacity-80 text-sm">
              Esqueci minha senha
            </Link>
          </div>

          <button
            className="w-full py-2 rounded-full bg-verde text-white font-medium hover:opacity-90 disabled:opacity-50 flex justify-center items-center max-h-[40px]"
            type="submit"
            disabled={loading}
          >
            {loading ? (
              <div className="flex justify-center items-center h-full">
                <div className="w-6 h-6 border-3 -rotate-45 border-[var(--foreground)] border-t-transparent rounded-full animate-[spin_1s_cubic-bezier(0.3,0,0.5,1)_infinite]"></div>
              </div>
            ) : (
              "Entrar"
            )}
          </button>
        </form>

        <div>
          <p className="text-center">
            Ainda não tem uma conta?{" "}
            <Link href={`/register${query}`} className="underline text-brand-red hover:opacity-80">
              Registre-se
            </Link>
          </p>
        </div>
      </div>
      <div className="ml-20 text-center max-w-[500px] hidden lg:block">
        <div className="mb-4 flex justify-center">
          <BrandLogo large />
        </div>
        <h2 style={{ fontSize: "30px" }}>Que bom te ter de volta! Entre na sua conta e administre seu cardápio.</h2>
      </div>
    </div>
  );
}
