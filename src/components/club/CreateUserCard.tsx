import { useState } from "react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { ROLES, ROLE_LABELS, type Role } from "@/lib/roles";
import { copyText } from "@/lib/clipboard";
import { CheckCircle2, Copy, Loader2, UserPlus } from "lucide-react";

interface CreatedUser {
  fullName: string;
  username: string;
  tempPassword: string;
}

/** Texto del error que devuelve la función (ya en español y para el admin). */
async function functionError(error: unknown): Promise<string> {
  console.error(error);
  if (error instanceof FunctionsHttpError) {
    const body = await (error.context as Response).json().catch(() => null);
    if (typeof body?.error === "string") return body.error;
  }
  return "El servicio para crear usuarios no está disponible. Inténtalo más tarde";
}

/**
 * Alta individual de una cuenta de cualquier rol (Edge Function
 * `admin-create-user`). No envía correos: el admin entrega el acceso.
 */
export function CreateUserCard({ onCreated }: { onCreated: () => void }) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [role, setRole] = useState<Role | "">("");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<CreatedUser | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!role) return toast.error("Elige un rol");
    if (
      role === "admin" &&
      !window.confirm("Esta persona tendrá acceso TOTAL a la app. ¿Crear un administrador?")
    )
      return;
    setSaving(true);
    setCreated(null);
    const { data, error } = await supabase.functions.invoke<CreatedUser>("admin-create-user", {
      body: { firstName, lastName, role, login, password },
    });
    setSaving(false);
    if (error || !data) {
      toast.error(await functionError(error));
      return;
    }
    setCreated(data);
    toast.success("Usuario creado");
    setFirstName("");
    setLastName("");
    setRole("");
    setLogin("");
    setPassword("");
    onCreated();
  };

  return (
    <Card className="p-4 space-y-4">
      <div>
        <h3 className="flex items-center gap-2 font-semibold">
          <UserPlus className="h-4 w-4 text-primary" /> Crear un usuario
        </h3>
        <p className="text-xs text-muted-foreground">
          Para entrenadores, staff o cualquier persona suelta. Si es el tutor de un jugador ya dado
          de alta, usa mejor «Generar por equipo»: así queda vinculado a su hijo/a.
        </p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="cu-first">Nombre</Label>
            <Input
              id="cu-first"
              required
              autoComplete="off"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="cu-last">Apellidos</Label>
            <Input
              id="cu-last"
              required
              autoComplete="off"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="cu-role">Rol</Label>
            <Select value={role} onValueChange={(v) => setRole(v as Role)}>
              <SelectTrigger id="cu-role">
                <SelectValue placeholder="Elige un rol…" />
              </SelectTrigger>
              <SelectContent>
                {ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="cu-login">Usuario o correo (opcional)</Label>
            <Input
              id="cu-login"
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              placeholder="Vacío: se genera solo"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="cu-pass">Contraseña temporal (opcional)</Label>
            <Input
              id="cu-pass"
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              minLength={8}
              maxLength={72}
              placeholder="Vacía: se genera sola"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Mínimo 8 caracteres. Tendrá que cambiarla la primera vez que entre.
            </p>
          </div>
        </div>
        <Button type="submit" disabled={saving}>
          {saving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <UserPlus className="mr-2 h-4 w-4" />
          )}
          Crear usuario
        </Button>
      </form>

      {created && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-green-500/30 bg-green-500/5 p-3 text-sm">
          <div className="min-w-0 space-y-1">
            <p className="flex items-center gap-2 font-semibold text-green-600">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> {created.fullName}
            </p>
            <p className="break-all">
              Usuario: <span className="font-mono">{created.username}</span>
            </p>
            <p className="break-all">
              Contraseña: <span className="font-mono">{created.tempPassword}</span>
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              copyText(`usuario: ${created.username}\ncontraseña: ${created.tempPassword}`)
            }
          >
            <Copy className="mr-2 h-4 w-4" /> Copiar
          </Button>
        </div>
      )}
    </Card>
  );
}
