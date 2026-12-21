import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { userMessage } from "@/lib/errors";
import {
  EMPTY_CHILD,
  childHasData,
  childProblem,
  childToPayload,
  type ChildDraft,
  type TeamOption,
} from "@/lib/childDraft";
import { ChildFields, DataSharingAuthorization, MinorAuthorizations } from "./ChildForm";

const EMPTY_AUTH = { auth_image: false, auth_travel: false, auth_medical: false };

/**
 * «Añadir hijo/a»: el adulto responsable ya registrado inscribe a más menores sin
 * volver a rellenar sus propios datos (se reutilizan su registro, documentos y
 * firma). Llama a la RPC `add_family_children`.
 */
export function AddChildrenDialog() {
  const { reloadFamily } = useAuth();
  const [open, setOpen] = useState(false);
  const [teams, setTeams] = useState<TeamOption[]>([]);
  const [children, setChildren] = useState<ChildDraft[]>([]);
  const [current, setCurrent] = useState<ChildDraft>(EMPTY_CHILD);
  const [auths, setAuths] = useState(EMPTY_AUTH);
  const [dataSharing, setDataSharing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || teams.length > 0) return;
    supabase
      .from("teams")
      .select("id, name, category")
      .order("name")
      .then(({ data }) => setTeams(data ?? []));
  }, [open, teams.length]);

  const reset = () => {
    setChildren([]);
    setCurrent(EMPTY_CHILD);
    setAuths(EMPTY_AUTH);
    setDataSharing(false);
  };

  const setField = <K extends keyof ChildDraft>(field: K, value: ChildDraft[K]) =>
    setCurrent((prev) => ({ ...prev, [field]: value }));

  const addCurrent = (): boolean => {
    const problem = childProblem(current);
    if (problem) {
      toast.error(problem);
      return false;
    }
    setChildren((prev) => [...prev, current]);
    setCurrent(EMPTY_CHILD);
    return true;
  };

  const submit = async () => {
    // Un menor a medio rellenar también se envía (o se avisa del error).
    const pending = childHasData(current);
    if (pending) {
      const problem = childProblem(current);
      if (problem) return toast.error(problem);
    }
    const all = pending ? [...children, current] : children;
    if (all.length === 0) return toast.error("Añade al menos un menor");
    if (!dataSharing) return toast.error("Debes aceptar la autorización de cesión de datos");

    setSaving(true);
    const { error } = await supabase.rpc("add_family_children", {
      _payload: {
        children: all.map(childToPayload),
        authorizations: {
          image: auths.auth_image,
          travel: auths.auth_travel,
          medical: auths.auth_medical,
          data_sharing: dataSharing,
        },
      },
    });
    setSaving(false);
    if (error) return toast.error(userMessage(error, "No se pudo inscribir al menor"));

    toast.success(
      all.length === 1
        ? "Menor inscrito. El club revisará su inscripción."
        : `${all.length} menores inscritos. El club revisará su inscripción.`,
    );
    reset();
    setOpen(false);
    await reloadFamily();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) reset();
      }}
    >
      <DialogTrigger asChild>
        <button className="flex w-full items-center gap-3 rounded-xl border border-border bg-surface p-4 text-left transition-colors hover:border-primary hover:bg-surface-elevated">
          <UserPlus className="h-5 w-5 shrink-0 text-primary" />
          <div>
            <div className="font-semibold">Añadir hijo/a</div>
            <div className="text-xs text-muted-foreground">
              Inscribe a otro menor sin volver a rellenar tus datos
            </div>
          </div>
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Añadir hijo/a</DialogTitle>
          <DialogDescription>
            Tus datos, tu documentación y tu firma ya están registrados. Solo necesitamos los datos
            del menor; su foto y su documento podrás subirlos después desde «Documentación».
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {children.map((child, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between rounded border border-border bg-surface p-3"
            >
              <span>
                {child.firstName} {child.lastName}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setChildren((prev) => prev.filter((_, i) => i !== idx))}
                aria-label={`Quitar a ${child.firstName}`}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}

          <div className="space-y-3 rounded bg-muted p-3">
            <p className="text-sm font-semibold">
              {children.length > 0 ? "¿Otro hijo/a más?" : "Datos del menor"}
            </p>
            <ChildFields value={current} onChange={setField} teams={teams} idPrefix="add-child" />
            {children.length > 0 || childHasData(current) ? (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => addCurrent() && toast.success("Menor añadido a la lista")}
              >
                Añadir otro menor a la lista
              </Button>
            ) : null}
          </div>

          <div className="space-y-3 rounded bg-muted p-3">
            <p className="text-sm font-semibold">Autorizaciones</p>
            <MinorAuthorizations
              value={auths}
              onChange={(field, checked) => setAuths((a) => ({ ...a, [field]: checked }))}
              idPrefix="add-child-auth"
            />
            <DataSharingAuthorization
              checked={dataSharing}
              onChange={setDataSharing}
              id="add-child-auth-data"
            />
          </div>

          <Button className="w-full" onClick={submit} disabled={saving}>
            {saving ? "Enviando…" : "Inscribir"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
