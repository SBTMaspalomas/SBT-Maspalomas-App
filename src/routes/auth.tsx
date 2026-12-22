import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toLoginEmail } from "@/lib/username";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast, Toaster } from "sonner";
import { authMessage } from "@/lib/errors";
import { Eye, EyeOff } from "lucide-react";
import { useLogoUrl } from "@/hooks/use-branding";

function PasswordInput({
  id,
  value,
  onChange,
  minLength,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  minLength?: number;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? "text" : "password"}
        required
        minLength={minLength}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pr-10"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted-foreground hover:text-foreground"
        aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
        tabIndex={-1}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Acceso · SBT Maspalomas" }] }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { logoUrl } = useLogoUrl();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");

  // If already signed in, bounce to home
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/" });
    });
  }, [navigate]);

  const onLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // El campo admite email o nombre de usuario; toLoginEmail construye el email
    // sintético cuando se teclea un usuario (sin `@`).
    const { error } = await supabase.auth.signInWithPassword({
      email: toLoginEmail(email),
      password,
    });
    setLoading(false);
    if (error) return toast.error(authMessage(error, "No se pudo iniciar sesión"));
    toast.success("¡Bienvenido!");
    navigate({ to: "/" });
  };

  const onSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/`,
        data: { first_name: firstName, last_name: lastName, full_name: `${firstName} ${lastName}` },
      },
    });
    setLoading(false);
    if (error) return toast.error(authMessage(error, "No se pudo crear la cuenta"));
    if (data.session) {
      toast.success("Cuenta creada. Iniciando sesión...");
      navigate({ to: "/" });
      return;
    }
    // Con «Confirm email» activado no hay sesión hasta abrir el enlace. Supabase
    // responde igual si el correo ya estaba registrado, así que el texto cubre
    // ambos casos sin afirmar cuál es.
    toast.success(
      "Revisa tu correo y abre el enlace para activar la cuenta. Si ya tenías una, inicia sesión.",
      { duration: 10000 },
    );
    setMode("login");
  };

  const onForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    // Salvo por exceso de intentos, se muestra siempre el mismo mensaje: así no se
    // revela si un correo está registrado o no.
    if (error && /rate_limit/.test(error.code ?? "")) return toast.error(authMessage(error));
    if (error) console.error(error);
    toast.success("Si el correo existe, te enviaremos instrucciones.");
    setMode("login");
  };

  // Google mediante el proveedor OAuth de Supabase (Authentication → Sign In /
  // Providers → Google). El navegador sale a Google y vuelve a la raíz de la web,
  // donde el cliente de Supabase recoge la sesión de la URL.
  const onGoogle = async () => {
    setLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/` },
    });
    if (error) {
      console.error(error);
      setLoading(false);
      toast.error("No se pudo iniciar sesión con Google");
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
      <Toaster theme="dark" position="top-center" />
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <img
            src={logoUrl}
            alt="SBT Maspalomas"
            className="mx-auto h-16 w-16 rounded-full object-cover"
          />
          <h1 className="text-2xl font-black uppercase tracking-wider">SBT Maspalomas</h1>
          <p className="text-sm text-muted-foreground">El Baloncesto en el Sur · Gran Canaria</p>
        </div>

        {mode === "forgot" ? (
          <form
            onSubmit={onForgot}
            className="space-y-4 rounded-2xl border border-border bg-surface p-5"
          >
            <h2 className="font-semibold">Recuperar contraseña</h2>
            <div className="space-y-2">
              <Label htmlFor="fe">Email</Label>
              <Input
                id="fe"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              Enviar enlace
            </Button>
            <button
              type="button"
              onClick={() => setMode("login")}
              className="block w-full text-xs text-muted-foreground hover:text-foreground"
            >
              ← Volver
            </button>
          </form>
        ) : (
          <Tabs value={mode} onValueChange={(v) => setMode(v as "login" | "signup")}>
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="login">Entrar</TabsTrigger>
              <TabsTrigger value="signup">Registrarse</TabsTrigger>
            </TabsList>

            <TabsContent value="login">
              <form
                onSubmit={onLogin}
                className="space-y-4 rounded-2xl border border-border bg-surface p-5"
              >
                <div className="space-y-2">
                  <Label htmlFor="le">Email o usuario</Label>
                  <Input
                    id="le"
                    type="text"
                    autoCapitalize="none"
                    autoCorrect="off"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lp">Contraseña</Label>
                  <PasswordInput id="lp" value={password} onChange={setPassword} />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  Entrar
                </Button>
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => setMode("forgot")}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>
              </form>
            </TabsContent>

            <TabsContent value="signup">
              <form
                onSubmit={onSignup}
                className="space-y-4 rounded-2xl border border-border bg-surface p-5"
              >
                <p className="text-xs text-muted-foreground">
                  El registro público crea una cuenta de{" "}
                  <span className="font-semibold text-primary">Padre / Tutor</span>. Las cuentas de
                  administrador y entrenador las gestiona el club.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="sfn">Nombre</Label>
                    <Input
                      id="sfn"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="sln">Apellidos</Label>
                    <Input
                      id="sln"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="se">Email</Label>
                  <Input
                    id="se"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sp">Contraseña</Label>
                  <PasswordInput id="sp" value={password} onChange={setPassword} minLength={8} />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  Crear cuenta
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        )}

        {mode !== "forgot" && (
          <>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <div className="h-px flex-1 bg-border" /> o <div className="h-px flex-1 bg-border" />
            </div>
            <Button variant="outline" className="w-full" onClick={onGoogle} disabled={loading}>
              Continuar con Google
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
