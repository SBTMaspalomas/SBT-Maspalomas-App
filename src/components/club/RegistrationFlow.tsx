import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Upload, CheckCircle2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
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
import { checkUploadFile, dataUrlToBlob, uploadOwnDoc } from "@/lib/storage";
import { userMessage } from "@/lib/errors";

// -----------------------------------------------------------------------------
// Registro obligatorio de adultos (y de sus hijos menores).
//
// 1. Datos personales y tipo de usuario.
// 2. (Solo adulto responsable) hijos: los que el club ya dio de alta + nuevos.
// 3. Documentación, autorizaciones y firma.
//
// Al enviar: se suben los ficheros a la carpeta propia del usuario y se llama
// UNA sola vez a la función de base de datos `complete_registration`, que lo
// guarda todo en una única operación (si algo falla, no se guarda nada).
//
// Entrenador y Staff se registran como SOLICITUD: el club concede el rol desde
// «Solicitudes». El equipo elegido también es una solicitud que confirma el club.
// -----------------------------------------------------------------------------

type AdultType = "responsible" | "senior" | "coach" | "staff";
type DocTypeOption = "DNI" | "NIE" | "Pasaporte";

const ADULT_TYPE_HELP: Record<AdultType, string> = {
  responsible: "Registrarás tus datos y los de tu(s) hijo(s) menor(es).",
  senior: "Te registras como jugador adulto. Verás tu cuota y tus convocatorias.",
  coach:
    "Te registras como adulto del club y solicitas ser entrenador. El club revisará la solicitud.",
  staff:
    "Te registras como adulto del club y solicitas el rol de staff. El club revisará la solicitud.",
};

interface ChildDraft {
  firstName: string;
  lastName: string;
  birthDate: string;
  docType: DocTypeOption;
  docNumber: string;
  teamId: string;
}

const EMPTY_CHILD: ChildDraft = {
  firstName: "",
  lastName: "",
  birthDate: "",
  docType: "DNI",
  docNumber: "",
  teamId: "",
};

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
      <span className="flex items-center gap-2 text-muted-foreground">
        <Upload className="h-4 w-4" />
        {value ? <span className="text-foreground">{value}</span> : label}
      </span>
      {value && <CheckCircle2 className="h-4 w-4 text-success" />}
      <input
        id={id}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onChange(f);
        }}
      />
    </label>
  );
}

/** Valida un menor. Devuelve el mensaje de error o null. */
function childProblem(c: ChildDraft): string | null {
  if (!c.firstName.trim() || !c.lastName.trim()) return "Nombre y apellidos del menor";
  if (!c.birthDate) return "Fecha de nacimiento del menor";
  if (ageOn(c.birthDate) >= 18) return "El menor debe tener menos de 18 años";
  if (c.docNumber.trim() && !isValidDocument(c.docType, c.docNumber))
    return `El ${c.docType} del menor no es válido`;
  return null;
}

export function RegistrationFlow({ onComplete }: { onComplete: () => void | Promise<void> }) {
  const { user, roles, family } = useAuth();
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [teams, setTeams] = useState<Array<{ id: string; name: string; category: string }>>([]);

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

  // Hijos que el club ya dio de alta en esta cuenta (cuentas creadas por el club).
  const existingChildren = family?.children ?? [];
  const [children, setChildren] = useState<ChildDraft[]>([]);
  const [currentChild, setCurrentChild] = useState<ChildDraft>(EMPTY_CHILD);

  const [docs, setDocs] = useState({
    auth_image: false,
    auth_travel: false,
    auth_medical: false,
    auth_data_sharing: false,
  });
  const [docFiles, setDocFiles] = useState<
    Partial<Record<"photo" | "dniFront" | "dniBack", File>>
  >({});
  const [signature, setSignature] = useState("");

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

  const goFromStep1 = () => {
    if (!adult.firstName.trim() || !adult.lastName.trim())
      return toast.error("Nombre y apellidos son obligatorios");
    if (!isValidDocument(adult.docType, adult.docNumber))
      return toast.error(`El número de ${adult.docType} no es válido`);
    if (!adult.birthDate) return toast.error("La fecha de nacimiento es obligatoria");
    if (ageOn(adult.birthDate) < 18) return toast.error("Debes ser mayor de edad para registrarte");
    if (!emailRe.test(adult.email.trim())) return toast.error("Introduce un email válido");
    setStep(isResponsible ? 2 : 3);
  };

  const currentChildHasData = Object.entries(currentChild).some(
    ([k, v]) => k !== "docType" && String(v).trim() !== "",
  );

  const addChild = (): boolean => {
    const problem = childProblem(currentChild);
    if (problem) {
      toast.error(problem);
      return false;
    }
    setChildren((prev) => [...prev, currentChild]);
    setCurrentChild(EMPTY_CHILD);
    return true;
  };

  const goFromStep2 = () => {
    // Si hay un menor a medio rellenar, se añade (o se avisa del error).
    if (currentChildHasData && !addChild()) return;
    const total = existingChildren.length + children.length + (currentChildHasData ? 1 : 0);
    if (total === 0) return toast.error("Añade al menos un menor a tu cargo");
    setStep(3);
  };

  const handleDocFile = (field: "photo" | "dniFront" | "dniBack", file: File) => {
    const problem = checkUploadFile(file);
    if (problem) return toast.error(problem);
    setDocFiles((prev) => ({ ...prev, [field]: file }));
  };

  const submit = async () => {
    if (!user) return toast.error("Debes iniciar sesión");
    if (!docs.auth_data_sharing)
      return toast.error("Debes aceptar la autorización de cesión de datos");
    if (!signature) return toast.error("Falta la firma");

    setIsSubmitting(true);
    try {
      // 1. Ficheros → carpeta propia. Se guardan RUTAS, no enlaces públicos.
      const upload = async (field: "photo" | "dniFront" | "dniBack", label: string) => {
        const f = docFiles[field];
        return f ? uploadOwnDoc(user.id, "registro", f, `${label}_${f.name}`) : null;
      };
      const [photoPath, dniFrontPath, dniBackPath] = await Promise.all([
        upload("photo", "foto"),
        upload("dniFront", "documento_anverso"),
        upload("dniBack", "documento_reverso"),
      ]);
      const signaturePath = await uploadOwnDoc(
        user.id,
        "registro",
        await dataUrlToBlob(signature),
        "firma.png",
      );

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
          photo_path: photoPath,
          dni_front_path: dniFrontPath,
          dni_back_path: dniBackPath,
          signature_path: signaturePath,
        },
        senior_team_id: isSenior && adult.seniorTeamId ? adult.seniorTeamId : null,
        children: isResponsible
          ? [
              ...existingChildren.map((c) => ({ existing_player_id: c.id })),
              ...children.map((c) => ({
                first_name: c.firstName.trim(),
                last_name: c.lastName.trim(),
                birth_date: c.birthDate,
                doc_type: c.docType,
                doc_number: c.docNumber.trim() ? normalizeDocument(c.docNumber) : null,
                team_id: c.teamId || null,
              })),
            ]
          : [],
        authorizations: {
          image: docs.auth_image,
          travel: docs.auth_travel,
          medical: docs.auth_medical,
          data_sharing: docs.auth_data_sharing,
        },
      };
      const { error } = await supabase.rpc("complete_registration", { _payload: payload });
      if (error) throw error;

      toast.success(
        adult.adultType === "coach" || adult.adultType === "staff"
          ? "Registro completado. El club revisará tu solicitud de rol."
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
            <CardTitle>Paso 1 de 3 · Datos personales</CardTitle>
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
                <p className="mt-1 text-xs text-muted-foreground">
                  El club confirmará el equipo.
                </p>
              </div>
            )}
            <Button onClick={goFromStep1} className="w-full">
              Siguiente
            </Button>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Paso 2 de 3 · Menores a tu cargo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {existingChildren.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  El club ya ha dado de alta en tu cuenta a:
                </p>
                {existingChildren.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded border border-border bg-surface p-3"
                  >
                    <span>{c.full_name}</span>
                    <span className="text-xs text-success">Ya registrado</span>
                  </div>
                ))}
              </div>
            )}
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
                {existingChildren.length + children.length > 0
                  ? "¿Tienes otro hijo/a que quieras inscribir?"
                  : "Datos del menor"}
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="child-first">Nombre</Label>
                  <Input
                    id="child-first"
                    value={currentChild.firstName}
                    onChange={(e) => setChildField("firstName", e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="child-last">Apellidos</Label>
                  <Input
                    id="child-last"
                    value={currentChild.lastName}
                    onChange={(e) => setChildField("lastName", e.target.value)}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="child-birth">Fecha de nacimiento</Label>
                <Input
                  id="child-birth"
                  type="date"
                  value={currentChild.birthDate}
                  onChange={(e) => setChildField("birthDate", e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="child-doctype">Tipo de documento</Label>
                  <Select
                    value={currentChild.docType}
                    onValueChange={(v) => setChildField("docType", v as DocTypeOption)}
                  >
                    <SelectTrigger id="child-doctype">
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
                  <Label htmlFor="child-docnum">Número (si lo tiene)</Label>
                  <Input
                    id="child-docnum"
                    value={currentChild.docNumber}
                    onChange={(e) => setChildField("docNumber", e.target.value)}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="child-team">Equipo solicitado</Label>
                <Select
                  value={currentChild.teamId}
                  onValueChange={(v) => setChildField("teamId", v)}
                >
                  <SelectTrigger id="child-team">
                    <SelectValue placeholder="Seleccionar equipo" />
                  </SelectTrigger>
                  <SelectContent>{teamOptions}</SelectContent>
                </Select>
                <p className="mt-1 text-xs text-muted-foreground">
                  El club confirmará el equipo según la edad y las plazas disponibles.
                </p>
              </div>
              <Button
                onClick={() => addChild() && toast.success("Menor añadido")}
                variant="outline"
                className="w-full"
              >
                Añadir este menor
              </Button>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(1)} className="flex-1">
                Atrás
              </Button>
              <Button onClick={goFromStep2} className="flex-1">
                Siguiente
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>Paso 3 de 3 · Documentación y firma</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3 rounded-lg border border-border bg-surface p-3">
              <p className="text-sm font-bold text-primary">
                Tus documentos ({adult.firstName} {adult.lastName})
              </p>
              <p className="text-xs text-muted-foreground">
                Imagen o PDF, máximo 10 MB. Si ahora no los tienes a mano, podrás subirlos después
                desde «Mi documentación».
              </p>
              <FileButton
                id="doc-photo"
                label="Foto tipo carnet"
                value={docFiles.photo?.name}
                accept="image/*"
                onChange={(f) => handleDocFile("photo", f)}
              />
              <FileButton
                id="doc-front"
                label={`${adult.docType} – parte delantera`}
                value={docFiles.dniFront?.name}
                onChange={(f) => handleDocFile("dniFront", f)}
              />
              <FileButton
                id="doc-back"
                label={`${adult.docType} – parte trasera`}
                value={docFiles.dniBack?.name}
                onChange={(f) => handleDocFile("dniBack", f)}
              />
            </div>

            {isResponsible && (
              <p className="text-xs text-muted-foreground">
                La ficha federativa de cada menor la prepara el club; la descargarás y subirás
                firmada desde «Mi documentación».
              </p>
            )}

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
              {isResponsible && (
                <>
                  <div className="flex items-start gap-2">
                    <Checkbox
                      id="auth-image"
                      checked={docs.auth_image}
                      onCheckedChange={(v) => setDocs((d) => ({ ...d, auth_image: v === true }))}
                    />
                    <Label htmlFor="auth-image" className="text-sm">
                      Autorizo los derechos de imagen del menor en publicaciones del club.
                    </Label>
                  </div>
                  <div className="flex items-start gap-2">
                    <Checkbox
                      id="auth-travel"
                      checked={docs.auth_travel}
                      onCheckedChange={(v) => setDocs((d) => ({ ...d, auth_travel: v === true }))}
                    />
                    <Label htmlFor="auth-travel" className="text-sm">
                      Autorizo sus eventuales traslados en vehículos privados para partidos.
                    </Label>
                  </div>
                  <div className="flex items-start gap-2">
                    <Checkbox
                      id="auth-medical"
                      checked={docs.auth_medical}
                      onCheckedChange={(v) => setDocs((d) => ({ ...d, auth_medical: v === true }))}
                    />
                    <Label htmlFor="auth-medical" className="text-sm">
                      Autorizo su asistencia médica en casos de emergencia que así lo requieran a
                      juicio de los adultos responsables del menor en ese momento.
                    </Label>
                  </div>
                </>
              )}
              <div className="flex items-start gap-2 rounded border border-amber-500/50 bg-amber-500/10 p-3">
                <Checkbox
                  id="auth-data"
                  checked={docs.auth_data_sharing}
                  onCheckedChange={(v) =>
                    setDocs((d) => ({ ...d, auth_data_sharing: v === true }))
                  }
                />
                <Label htmlFor="auth-data" className="text-sm font-semibold text-foreground">
                  (Obligatoria) Autorizo que se compartan nuestros datos personales con
                  federaciones, seguros deportivos, entidades públicas de las que dependa nuestra
                  actividad, compañías de transporte e instalaciones hoteleras en caso de viajes, y
                  para cualquier otro uso legítimo requerido por el propio desarrollo de nuestra
                  función esencial.
                </Label>
              </div>
            </div>

            <div>
              <Label className="mb-2 block">
                {isResponsible ? "Firma del adulto responsable" : "Tu firma"}
              </Label>
              <SignaturePad value={signature} onChange={(sig) => setSignature(sig || "")} />
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setStep(isResponsible ? 2 : 1)}
                className="flex-1"
                disabled={isSubmitting}
              >
                Atrás
              </Button>
              <Button onClick={submit} disabled={isSubmitting} className="flex-1">
                {isSubmitting ? "Enviando..." : "Completar registro"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
