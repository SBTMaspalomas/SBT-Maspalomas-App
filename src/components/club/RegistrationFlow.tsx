import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Upload, CheckCircle2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SignaturePad } from "./SignaturePad";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { ageOn } from "@/lib/dates";
import { isValidDocument, normalizeDocument } from "@/lib/validation";
import {
  EMPTY_CHILD,
  childHasData,
  childProblem,
  childToPayload,
  type ChildDraft,
  type DocTypeOption,
  type TeamOption,
} from "@/lib/childDraft";
import { ChildFields, DataSharingAuthorization, MinorAuthorizations } from "./ChildForm";
import { checkUploadFile, dataUrlToBlob, uploadOwnDoc } from "@/lib/storage";
import { userMessage } from "@/lib/errors";

// -----------------------------------------------------------------------------
// Registro obligatorio del adulto (y, si es responsable, de sus hijos menores).
//
// Paso 1 · El adulto: datos personales, SU documentación (documento de identidad
//          por las dos caras y foto), autorización de cesión de datos y firma.
//          Responsable → «Continuar». Senior / entrenador / staff → se envía aquí.
// Paso 2 · (Solo adulto responsable) los hijos: datos de cada menor y, si se
//          tienen a mano, SUS documentos (foto y documento por las dos caras).
//          El primer hijo inscrito da nombre al espacio familiar. «Volver al
//          espacio familiar» lo envía todo.
//
// Al enviar: se suben los ficheros a la carpeta propia del usuario y se llama
// UNA sola vez a la función de base de datos `complete_registration`, que lo
// guarda todo en una única operación (si algo falla, no se guarda nada).
// Los documentos que falten se aportan después desde «Documentación».
//
// Entrenador y Staff se registran como SOLICITUD: el club concede el rol desde
// «Solicitudes». El equipo elegido también es una solicitud que confirma el club.
// -----------------------------------------------------------------------------

type AdultType = "responsible" | "senior" | "coach" | "staff";

const ADULT_TYPE_HELP: Record<AdultType, string> = {
  responsible:
    "Primero registras tus datos y tu documentación; después, los de tu(s) hijo(s) menor(es).",
  senior: "Te registras como jugador adulto. Verás tu cuota y tus convocatorias.",
  coach:
    "Te registras como adulto del club y solicitas ser entrenador. El club revisará la solicitud.",
  staff:
    "Te registras como adulto del club y solicitas el rol de staff. El club revisará la solicitud.",
};

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Documentos de identidad que se pueden aportar en el registro (adulto o menor). */
type DocKey = "photo" | "dniFront" | "dniBack";
type DocFiles = Partial<Record<DocKey, File>>;

interface ChildEntry {
  draft: ChildDraft;
  files: DocFiles;
}

const docCount = (files: DocFiles) => Object.values(files).filter(Boolean).length;

function FileButton({
  id,
  label,
  value,
  onChange,
  accept = "image/*,application/pdf",
}: {
  id: string;
  label: string;
  value?: string;
  onChange: (file: File) => void;
  accept?: string;
}) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-center justify-between rounded-md border border-dashed border-border bg-surface px-3 py-2.5 text-sm hover:border-primary"
    >
      <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
        <Upload className="h-4 w-4 shrink-0" />
        {value ? <span className="truncate text-foreground">{value}</span> : label}
      </span>
      {value && <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />}
      <input
        id={id}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onChange(f);
          e.target.value = "";
        }}
      />
    </label>
  );
}

/** Foto y documento de identidad (dos caras) de una persona. */
function IdentityDocFields({
  idPrefix,
  docType,
  files,
  onChange,
}: {
  idPrefix: string;
  docType: string;
  files: DocFiles;
  onChange: (files: DocFiles) => void;
}) {
  const pick = (key: DocKey, file: File) => {
    const problem = checkUploadFile(file);
    if (problem) return toast.error(problem);
    onChange({ ...files, [key]: file });
  };
  return (
    <div className="space-y-2">
      <FileButton
        id={`${idPrefix}-front`}
        label={`${docType} – parte delantera`}
        value={files.dniFront?.name}
        onChange={(f) => pick("dniFront", f)}
      />
      <FileButton
        id={`${idPrefix}-back`}
        label={`${docType} – parte trasera`}
        value={files.dniBack?.name}
        onChange={(f) => pick("dniBack", f)}
      />
      <FileButton
        id={`${idPrefix}-photo`}
        label="Foto tipo carnet"
        value={files.photo?.name}
        accept="image/*"
        onChange={(f) => pick("photo", f)}
      />
    </div>
  );
}

export function RegistrationFlow({ onComplete }: { onComplete: () => void | Promise<void> }) {
  const { user, roles, family } = useAuth();
  const [step, setStep] = useState<1 | 2>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [teams, setTeams] = useState<TeamOption[]>([]);

  const [adult, setAdult] = useState({
    firstName: "",
    lastName: "",
    birthDate: "",
    docType: "DNI" as DocTypeOption,
    docNumber: "",
    phone: "",
    email: "",
    // Valor inicial según el rol que ya tenga la cuenta (p. ej. staff dado por el club).
    adultType: (roles.includes("staff")
      ? "staff"
      : roles.includes("senior")
        ? "senior"
        : "responsible") as AdultType,
    seniorTeamId: "",
  });
  const isResponsible = adult.adultType === "responsible";
  const isSenior = adult.adultType === "senior";
  const adultName = `${adult.firstName} ${adult.lastName}`.trim();

  const [adultFiles, setAdultFiles] = useState<DocFiles>({});
  const [dataSharing, setDataSharing] = useState(false);
  const [signature, setSignature] = useState("");

  // Hijos que el club ya dio de alta en esta cuenta (cuentas creadas por el club).
  const existingChildren = family?.children ?? [];
  const [existingFiles, setExistingFiles] = useState<Record<string, DocFiles>>({});
  const [children, setChildren] = useState<ChildEntry[]>([]);
  const [currentChild, setCurrentChild] = useState<ChildDraft>(EMPTY_CHILD);
  const [currentFiles, setCurrentFiles] = useState<DocFiles>({});
  const [minorAuth, setMinorAuth] = useState({
    auth_image: false,
    auth_travel: false,
    auth_medical: false,
  });

  useEffect(() => {
    supabase
      .from("teams")
      .select("id, name, category")
      .order("name")
      .then(({ data }) => setTeams(data ?? []));
  }, []);

  // Precarga: perfil + datos que se dieron al crear la cuenta.
  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("first_name, last_name, full_name, phone")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data: profile }) => {
        const meta = user.user_metadata || {};
        setAdult((prev) => ({
          ...prev,
          firstName: profile?.first_name || meta.first_name || prev.firstName,
          lastName: profile?.last_name || meta.last_name || prev.lastName,
          email: prev.email || user.email || "",
          phone: profile?.phone || prev.phone,
        }));
      });
  }, [user]);

  const setAdultField = <K extends keyof typeof adult>(field: K, value: (typeof adult)[K]) =>
    setAdult((prev) => ({ ...prev, [field]: value }));
  const setChildField = <K extends keyof ChildDraft>(field: K, value: ChildDraft[K]) =>
    setCurrentChild((prev) => ({ ...prev, [field]: value }));

  /** Comprueba el paso 1. Devuelve true si está completo. */
  const step1Ok = (): boolean => {
    const fail = (msg: string) => {
      toast.error(msg);
      return false;
    };
    if (!adult.firstName.trim() || !adult.lastName.trim())
      return fail("Nombre y apellidos son obligatorios");
    if (!isValidDocument(adult.docType, adult.docNumber))
      return fail(`El número de ${adult.docType} no es válido`);
    if (!adult.birthDate) return fail("La fecha de nacimiento es obligatoria");
    if (ageOn(adult.birthDate) < 18) return fail("Debes ser mayor de edad para registrarte");
    if (!emailRe.test(adult.email.trim())) return fail("Introduce un email válido");
    if (!dataSharing) return fail("Debes aceptar la autorización de cesión de datos");
    if (!signature) return fail("Falta la firma");
    return true;
  };

  const currentChildHasData = childHasData(currentChild) || docCount(currentFiles) > 0;

  const addChild = (): boolean => {
    const problem = childProblem(currentChild);
    if (problem) {
      toast.error(problem);
      return false;
    }
    setChildren((prev) => [...prev, { draft: currentChild, files: currentFiles }]);
    setCurrentChild(EMPTY_CHILD);
    setCurrentFiles({});
    return true;
  };

  const submit = async () => {
    if (!user) return toast.error("Debes iniciar sesión");
    if (!step1Ok()) {
      setStep(1);
      return;
    }

    // Responsable: si hay un menor a medio rellenar, también se envía.
    let newChildren = children;
    if (isResponsible) {
      if (currentChildHasData) {
        const problem = childProblem(currentChild);
        if (problem) return toast.error(problem);
        newChildren = [...children, { draft: currentChild, files: currentFiles }];
      }
      if (existingChildren.length + newChildren.length === 0)
        return toast.error("Añade al menos un menor a tu cargo");
    }

    setIsSubmitting(true);
    try {
      // 1. Ficheros → carpeta propia. Se guardan RUTAS, no enlaces públicos.
      const uploadDocs = async (files: DocFiles, who: string) => {
        const up = (key: DocKey, label: string) => {
          const f = files[key];
          return f ? uploadOwnDoc(user.id, "registro", f, `${who}_${label}_${f.name}`) : null;
        };
        const [photo, front, back] = await Promise.all([
          up("photo", "foto"),
          up("dniFront", "documento_anverso"),
          up("dniBack", "documento_reverso"),
        ]);
        return { photo_path: photo, dni_front_path: front, dni_back_path: back };
      };

      const [adultDocs, signaturePath] = await Promise.all([
        uploadDocs(adultFiles, "adulto"),
        uploadOwnDoc(user.id, "registro", await dataUrlToBlob(signature), "firma.png"),
      ]);
      const childPayload = isResponsible
        ? await Promise.all([
            ...existingChildren.map(async (c, i) => ({
              existing_player_id: c.id,
              ...(await uploadDocs(existingFiles[c.id] ?? {}, `menor${i + 1}`)),
            })),
            ...newChildren.map(async (c, i) => ({
              ...childToPayload(c.draft),
              ...(await uploadDocs(c.files, `menor${existingChildren.length + i + 1}`)),
            })),
          ])
        : [];

      // 2. Todo lo demás, en una sola operación de base de datos.
      const payload = {
        adult_type: adult.adultType,
        adult: {
          first_name: adult.firstName.trim(),
          last_name: adult.lastName.trim(),
          birth_date: adult.birthDate,
          doc_type: adult.docType,
          doc_number: normalizeDocument(adult.docNumber),
          phone: adult.phone.trim(),
          email: adult.email.trim(),
          ...adultDocs,
          signature_path: signaturePath,
        },
        senior_team_id: isSenior && adult.seniorTeamId ? adult.seniorTeamId : null,
        children: childPayload,
        authorizations: {
          image: isResponsible && minorAuth.auth_image,
          travel: isResponsible && minorAuth.auth_travel,
          medical: isResponsible && minorAuth.auth_medical,
          data_sharing: dataSharing,
        },
      };
      const { error } = await supabase.rpc("complete_registration", { _payload: payload });
      if (error) throw error;

      toast.success(
        adult.adultType === "coach" || adult.adultType === "staff"
          ? "Registro completado. El club revisará tu solicitud de rol."
          : isResponsible
            ? "Registro completado. Bienvenido a vuestro espacio familiar."
            : "Registro completado. El club revisará tu documentación.",
      );
      await onComplete();
    } catch (err) {
      toast.error(userMessage(err, "No se pudo completar el registro. Inténtalo de nuevo."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const teamOptions = teams.map((team) => (
    <SelectItem key={team.id} value={team.id}>
      {team.name} ({team.category})
    </SelectItem>
  ));

  return (
    <div className="space-y-6">
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>{isResponsible ? "Paso 1 de 2 · Tus datos" : "Tus datos"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="reg-first">Nombre</Label>
                <Input
                  id="reg-first"
                  value={adult.firstName}
                  onChange={(e) => setAdultField("firstName", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="reg-last">Apellidos</Label>
                <Input
                  id="reg-last"
                  value={adult.lastName}
                  onChange={(e) => setAdultField("lastName", e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="reg-doctype">Tipo de documento</Label>
                <Select
                  value={adult.docType}
                  onValueChange={(v) => setAdultField("docType", v as DocTypeOption)}
                >
                  <SelectTrigger id="reg-doctype">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DNI">DNI</SelectItem>
                    <SelectItem value="NIE">NIE</SelectItem>
                    <SelectItem value="Pasaporte">Pasaporte</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="reg-docnum">Número de documento</Label>
                <Input
                  id="reg-docnum"
                  value={adult.docNumber}
                  placeholder={adult.docType === "DNI" ? "12345678Z" : undefined}
                  onChange={(e) => setAdultField("docNumber", e.target.value)}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="reg-birth">Fecha de nacimiento</Label>
              <Input
                id="reg-birth"
                type="date"
                value={adult.birthDate}
                onChange={(e) => setAdultField("birthDate", e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="reg-phone">Teléfono</Label>
                <Input
                  id="reg-phone"
                  type="tel"
                  value={adult.phone}
                  onChange={(e) => setAdultField("phone", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="reg-email">Email de contacto</Label>
                <Input
                  id="reg-email"
                  type="email"
                  value={adult.email}
                  onChange={(e) => setAdultField("email", e.target.value)}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="reg-type">Tipo de usuario</Label>
              <Select
                value={adult.adultType}
                onValueChange={(v) => setAdultField("adultType", v as AdultType)}
              >
                <SelectTrigger id="reg-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="responsible">Adulto responsable de un menor</SelectItem>
                  <SelectItem value="senior">Jugador Senior (+18)</SelectItem>
                  <SelectItem value="coach">Entrenador (solicitud)</SelectItem>
                  <SelectItem value="staff">Staff / otras funciones (solicitud)</SelectItem>
                </SelectContent>
              </Select>
              <p className="mt-1 text-xs text-muted-foreground">
                {ADULT_TYPE_HELP[adult.adultType]}
              </p>
            </div>
            {isSenior && (
              <div>
                <Label htmlFor="reg-senior-team">Equipo en el que quieres jugar (opcional)</Label>
                <Select
                  value={adult.seniorTeamId}
                  onValueChange={(v) => setAdultField("seniorTeamId", v)}
                >
                  <SelectTrigger id="reg-senior-team">
                    <SelectValue placeholder="Seleccionar equipo" />
                  </SelectTrigger>
                  <SelectContent>{teamOptions}</SelectContent>
                </Select>
                <p className="mt-1 text-xs text-muted-foreground">El club confirmará el equipo.</p>
              </div>
            )}

            <div className="space-y-3 rounded-lg border border-border bg-surface p-3">
              <p className="text-sm font-bold text-primary">
                Tu documentación{adultName ? ` (${adultName})` : ""}
              </p>
              <p className="text-xs text-muted-foreground">
                Sube aquí <strong>tus</strong> documentos, los del adulto que se está registrando.
                {isResponsible && " Los de tus hijos se piden en el paso siguiente."} Imagen o PDF,
                máximo 10 MB. Si ahora no los tienes a mano, podrás subirlos después desde
                «Documentación».
              </p>
              <IdentityDocFields
                idPrefix="doc-adult"
                docType={adult.docType}
                files={adultFiles}
                onChange={setAdultFiles}
              />
            </div>

            {isSenior && (
              <div className="space-y-1 rounded-lg border border-primary/30 bg-primary/5 p-3">
                <p className="text-sm font-bold text-primary">Cuota de jugador Senior</p>
                <p className="text-xs text-muted-foreground">
                  Cuando el club emita las cuotas de la temporada las verás en «Cuotas y pagos»,
                  junto con los datos para pagar.
                </p>
              </div>
            )}

            <div className="space-y-3 rounded bg-muted p-3">
              <p className="text-sm font-semibold">Autorizaciones</p>
              <DataSharingAuthorization checked={dataSharing} onChange={setDataSharing} />
            </div>

            <div>
              <Label className="mb-2 block">
                {isResponsible ? "Firma del adulto responsable" : "Tu firma"}
              </Label>
              <SignaturePad value={signature} onChange={(sig) => setSignature(sig || "")} />
            </div>

            {isResponsible ? (
              <Button onClick={() => step1Ok() && setStep(2)} className="w-full">
                Continuar
              </Button>
            ) : (
              <Button onClick={submit} disabled={isSubmitting} className="w-full">
                {isSubmitting ? "Enviando..." : "Completar registro"}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Paso 2 de 2 · Tus hijos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              El primer hijo/a que inscribas da nombre a vuestro espacio familiar. Sus documentos
              son opcionales ahora: si no los tienes a mano, podrás subirlos después desde
              «Documentación».
            </p>

            {existingChildren.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  El club ya ha dado de alta en tu cuenta a:
                </p>
                {existingChildren.map((c) => (
                  <div key={c.id} className="space-y-2 rounded border border-border bg-surface p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{c.full_name}</span>
                      <span className="text-xs text-success">Ya registrado</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Documentos de {c.full_name} (opcional):
                    </p>
                    <IdentityDocFields
                      idPrefix={`doc-existing-${c.id}`}
                      docType="Documento"
                      files={existingFiles[c.id] ?? {}}
                      onChange={(files) => setExistingFiles((prev) => ({ ...prev, [c.id]: files }))}
                    />
                  </div>
                ))}
              </div>
            )}

            {children.map((child, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded border border-border bg-surface p-3"
              >
                <div>
                  <div>
                    {child.draft.firstName} {child.draft.lastName}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {docCount(child.files) > 0
                      ? `${docCount(child.files)} documento(s) adjunto(s)`
                      : "Sin documentos (podrás subirlos desde «Documentación»)"}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setChildren((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label={`Quitar a ${child.draft.firstName}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}

            <div className="space-y-3 rounded bg-muted p-3">
              <p className="text-sm font-semibold">
                {existingChildren.length + children.length > 0
                  ? "¿Tienes otro hijo/a que quieras inscribir?"
                  : "Datos de tu hijo/a"}
              </p>
              <ChildFields value={currentChild} onChange={setChildField} teams={teams} />
              <div className="space-y-2 rounded-lg border border-border bg-surface p-3">
                <p className="text-sm font-bold text-primary">
                  Documentos de{" "}
                  {currentChild.firstName.trim()
                    ? `${currentChild.firstName.trim()} ${currentChild.lastName.trim()}`.trim()
                    : "tu hijo/a"}{" "}
                  (opcional)
                </p>
                <IdentityDocFields
                  idPrefix="doc-child"
                  docType={currentChild.docType}
                  files={currentFiles}
                  onChange={setCurrentFiles}
                />
              </div>
              <Button
                onClick={() => addChild() && toast.success("Menor añadido")}
                variant="outline"
                className="w-full"
              >
                Guardar y añadir otro hijo/a
              </Button>
            </div>

            <div className="space-y-3 rounded bg-muted p-3">
              <p className="text-sm font-semibold">Autorizaciones para los menores</p>
              <MinorAuthorizations
                value={minorAuth}
                onChange={(field, checked) => setMinorAuth((a) => ({ ...a, [field]: checked }))}
              />
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setStep(1)}
                className="flex-1"
                disabled={isSubmitting}
              >
                Atrás
              </Button>
              <Button onClick={submit} disabled={isSubmitting} className="flex-1">
                {isSubmitting ? "Enviando..." : "Volver al espacio familiar"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
