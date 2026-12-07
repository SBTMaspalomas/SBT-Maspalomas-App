"use client";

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
import { toast } from "sonner";
import { Upload, CheckCircle2 } from "lucide-react";
import { useState, useEffect } from "react";

const FileButton = ({
  label,
  value,
  onChange,
  accept = "image/*",
}: {
  label: string;
  value?: string;
  onChange: (file: File) => void;
  accept?: string;
}) => (
  <label className="flex cursor-pointer items-center justify-between rounded-md border border-dashed border-border bg-surface px-3 py-2.5 text-sm hover:border-primary">
    <span className="flex items-center gap-2 text-muted-foreground">
      <Upload className="h-4 w-4" />
      {value ? <span className="text-foreground">{value}</span> : label}
    </span>
    {value && <CheckCircle2 className="h-4 w-4 text-success" />}
    <input
      type="file"
      accept={accept}
      className="hidden"
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) onChange(f);
      }}
    />
  </label>
);

export function RegistrationFlow({ onComplete }: { onComplete?: () => void } = {}) {
  const { user, reloadFamily } = useAuth();
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [teams, setTeams] = useState<Array<{ id: string; name: string; category: string }>>([]);

  // Cargar equipos disponibles
  useEffect(() => {
    const loadTeams = async () => {
      const { data } = await supabase.from("teams").select("id, name, category").order("name");
      if (data) setTeams(data);
    };
    loadTeams();
  }, []);

  // Precarga: leer datos ya existentes del perfil y user_metadata
  useEffect(() => {
    if (!user) return;
    const preload = async () => {
      // Primero intentar leer de profiles (más completo si ya pasó por paso 1 antes)
      const { data: profile } = await supabase
        .from("profiles")
        .select("first_name, last_name, email, phone, doc_type, doc_number, birth_date")
        .eq("id", user.id)
        .maybeSingle();

      // Fallback a user_metadata (disponible desde el signup, antes de cualquier UPDATE)
      const meta = user.user_metadata || {};

      setAdult((prev) => ({
        ...prev,
        firstName: profile?.first_name || meta.first_name || prev.firstName,
        lastName: profile?.last_name || meta.last_name || prev.lastName,
        email: profile?.email || user.email || prev.email,
        phone: profile?.phone || prev.phone,
        docType: profile?.doc_type || prev.docType,
        docNumber: profile?.doc_number || prev.docNumber,
        birthDate: profile?.birth_date || prev.birthDate,
      }));
    };
    preload();
  }, [user]);

  // Tipo principal de usuario adulto que se registra.
  //  - responsible: ADULTO RESPONSABLE de menor(es)  → rol family
  //  - senior:      Jugador SENIOR (+18)             → rol senior
  //  - coach:       ENTRENADOR                        → rol coach
  //  - staff:       STAFF / otras funciones           → rol staff
  type AdultType = "responsible" | "senior" | "coach" | "staff";
  const ROLE_BY_TYPE: Record<AdultType, string> = {
    responsible: "family",
    senior: "senior",
    coach: "coach",
    staff: "staff",
  };

  // Datos del adulto
  const [adult, setAdult] = useState({
    firstName: "",
    lastName: "",
    birthDate: "",
    docType: "DNI",
    docNumber: "",
    phone: "",
    email: "",
    adultType: "responsible" as AdultType,
  });
  const isResponsible = adult.adultType === "responsible";
  const isSenior = adult.adultType === "senior";

  // Datos de hijos
  const [children, setChildren] = useState<
    Array<{
      firstName: string;
      lastName: string;
      birthDate: string;
      docNumber: string;
      teamId: string;
    }>
  >([]);
  const [currentChild, setCurrentChild] = useState({
    firstName: "",
    lastName: "",
    birthDate: "",
    docNumber: "",
    teamId: "",
  });

  // Documentación (nombres para mostrar) + ficheros reales para subir
  const [docs, setDocs] = useState({
    photo: "",
    dniFront: "",
    dniBack: "",
    signature: "",
    auth_image: false,
    auth_travel: false,
    auth_medical: false,
    auth_data_sharing: false,
  });
  const [docFiles, setDocFiles] = useState<Record<string, File>>({});

  const handleDocFile = (field: "photo" | "dniFront" | "dniBack", file: File) => {
    setDocFiles((prev) => ({ ...prev, [field]: file }));
    setDocs((prev) => ({ ...prev, [field]: file.name }));
  };

  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const goFromStep1 = async () => {
    if (!adult.firstName.trim() || !adult.lastName.trim()) {
      toast.error("Nombre y apellidos son obligatorios");
      return;
    }
    if (!adult.docNumber.trim()) {
      toast.error("El número de documento es obligatorio");
      return;
    }
    if (!adult.birthDate) {
      toast.error("La fecha de nacimiento es obligatoria");
      return;
    }
    if (!emailRe.test(adult.email.trim())) {
      toast.error("Introduce un email válido");
      return;
    }

    // Guardado parcial: persistir datos del paso 1 en profiles
    if (user) {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: `${adult.firstName.trim()} ${adult.lastName.trim()}`,
          first_name: adult.firstName.trim(),
          last_name: adult.lastName.trim(),
          email: adult.email.trim(),
          phone: adult.phone.trim() || null,
          doc_type: adult.docType,
          doc_number: adult.docNumber.trim(),
          birth_date: adult.birthDate || null,
        } as any)
        .eq("id", user.id);
      if (error) {
        console.warn("No se pudo guardar el progreso parcial:", error.message);
        // No bloquear el avance — el guardado final lo reintentará
      }
    }

    setStep(isResponsible ? 2 : 3);
  };

  const handleAdultChange = (field: string, value: string | boolean) => {
    setAdult((prev) => ({ ...prev, [field]: value }));
  };

  const handleChildChange = (field: string, value: string) => {
    setCurrentChild((prev) => ({ ...prev, [field]: value }));
  };

  const addChild = () => {
    if (
      !currentChild.firstName ||
      !currentChild.lastName ||
      !currentChild.birthDate ||
      !currentChild.docNumber ||
      !currentChild.teamId
    ) {
      toast.error("Completa todos los datos del hijo (incluido el equipo)");
      return;
    }
    setChildren([...children, currentChild]);
    setCurrentChild({ firstName: "", lastName: "", birthDate: "", docNumber: "", teamId: "" });
    toast.success("Hijo agregado");
  };

  const removeChild = (index: number) => {
    setChildren(children.filter((_, i) => i !== index));
  };

  const handleDocChange = (field: string, value: string | boolean) => {
    setDocs((prev) => ({ ...prev, [field]: value }));
  };

  const submit = async () => {
    // Validar autorizaciones obligatorias
    if (!docs.auth_data_sharing) {
      toast.error("Debes aceptar la autorización de compartir datos");
      return;
    }

    if (!docs.signature) {
      toast.error("Falta la firma");
      return;
    }

    if (!user) {
      toast.error("Debes iniciar sesión");
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Crear o actualizar perfil del adulto
      const { error: profileErr } = await supabase.from("profiles").upsert({
        id: user.id,
        email: adult.email,
        full_name: `${adult.firstName} ${adult.lastName}`,
        phone: adult.phone,
      });
      if (profileErr) throw profileErr;

      // 2. Si es responsable de menores, crear family_meta
      let familyId: string | null = null;
      if (isResponsible && children.length > 0) {
        let { data: family } = await supabase
          .from("families_meta")
          .select("id")
          .eq("head_profile_id", user.id)
          .maybeSingle();
        if (!family) {
          const { data: newFamily, error: famErr } = await supabase
            .from("families_meta")
            .insert({
              head_profile_id: user.id,
              head_email: user.email,
            })
            .select()
            .single();
          if (famErr) throw famErr;
          family = newFamily;
        }
        familyId = family.id;
      }

      // 3. Subir archivos al storage
      const uploadFile = async (file: File, path: string) => {
        const { data, error } = await supabase.storage
          .from("player-docs")
          .upload(path, file, { upsert: true });
        if (error) throw error;
        return supabase.storage.from("player-docs").getPublicUrl(data.path).data.publicUrl;
      };

      const fileMap: Record<string, string> = {};
      const filesToUpload = [
        { key: "photo", label: "foto" },
        { key: "dniFront", label: "dni_anverso" },
        { key: "dniBack", label: "dni_reverso" },
      ];

      for (const { key, label } of filesToUpload) {
        const file = docFiles[key];
        if (file) {
          const fileName = `${Date.now()}_${label}_${file.name}`;
          fileMap[key] = await uploadFile(file, `${user.id}/${fileName}`);
        }
      }

      // 4. Guardar registro del ADULTO en tabla registrations
      const { data: adultReg, error: adultRegErr } = await supabase
        .from("registrations")
        .insert({
          user_id: user.id,
          type: "adult",
          full_name: `${adult.firstName} ${adult.lastName}`,
          doc_type: adult.docType,
          doc_number: adult.docNumber,
          birth_date: adult.birthDate || null,
          phone: adult.phone,
          email: adult.email,
          photo_url: fileMap.photo || null,
          dni_front_url: fileMap.dniFront || null,
          dni_back_url: fileMap.dniBack || null,
          signature_url: docs.signature || null,
          auth_image: docs.auth_image,
          auth_travel: docs.auth_travel,
          auth_medical: docs.auth_medical,
          auth_data_sharing: docs.auth_data_sharing,
          family_id: familyId,
          doc_status: "pending",
        })
        .select()
        .single();
      if (adultRegErr) throw adultRegErr;

      // 5. Guardar registros de MENORES en tabla registrations + players
      if (isResponsible && children.length > 0 && familyId) {
        for (const child of children) {
          // Insertar en registrations
          const { error: childRegErr } = await supabase.from("registrations").insert({
            user_id: user.id,
            type: "minor",
            full_name: `${child.firstName} ${child.lastName}`,
            doc_type: "DNI",
            doc_number: child.docNumber,
            birth_date: child.birthDate || null,
            auth_image: docs.auth_image,
            auth_travel: docs.auth_travel,
            auth_medical: docs.auth_medical,
            auth_data_sharing: docs.auth_data_sharing,
            family_id: familyId,
            parent_registration_id: adultReg?.id || null,
            doc_status: "pending",
          });
          if (childRegErr) throw childRegErr;

          // Insertar en players para gestión de equipos
          const { error: playerErr } = await supabase.from("players").insert({
            family_id: familyId,
            full_name: `${child.firstName} ${child.lastName}`,
            first_name: child.firstName.trim(),
            last_name: child.lastName.trim(),
            birth_date: child.birthDate,
            team_id: child.teamId || null,
          } as any);
          if (playerErr) throw playerErr;
        }
      }

      // 6. SENIOR: crear su propia ficha de jugador (adulto que es jugador) para
      //    que cuotas, equipos y convocatorias funcionen igual que con cualquier
      //    jugador. Se vincula por players.user_id.
      if (isSenior) {
        const { data: existingSelf } = await supabase
          .from("players")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();
        if (!existingSelf) {
          const { error: selfErr } = await supabase.from("players").insert({
            full_name: `${adult.firstName} ${adult.lastName}`,
            first_name: adult.firstName.trim(),
            last_name: adult.lastName.trim(),
            birth_date: adult.birthDate,
            user_id: user.id,
          } as any);
          if (selfErr)
            console.warn("No se pudo crear la ficha de jugador senior:", selfErr.message);
        }
      }

      // 7. Asignar el rol principal según el tipo elegido, vía RPC SECURITY DEFINER
      //    (un usuario no puede escribir en user_roles directamente por RLS). Si el
      //    RPC aún no existe en la BD, el registro no falla: el admin ajustará el rol.
      const desiredRole = ROLE_BY_TYPE[adult.adultType];
      const { error: roleErr } = await supabase.rpc("set_self_registration_role", {
        _role: desiredRole,
      });
      if (roleErr) console.warn("No se pudo asignar el rol de registro:", roleErr.message);

      toast.success("Registro completado exitosamente");
      // Recargar family para que FamilySelector tenga los hijos y el reference_code
      await reloadFamily();
      if (onComplete) {
        onComplete();
      } else {
        setStep(1);
        setAdult({
          firstName: "",
          lastName: "",
          birthDate: "",
          docType: "DNI",
          docNumber: "",
          phone: "",
          email: "",
          adultType: "responsible",
        });
        setChildren([]);
        setDocs({
          photo: "",
          dniFront: "",
          dniBack: "",
          signature: "",
          auth_image: false,
          auth_travel: false,
          auth_medical: false,
          auth_data_sharing: false,
        });
        setDocFiles({});
      }
    } catch (err: any) {
      console.error("Error en registro:", err);
      toast.error(`Error: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* PASO 1: Datos del adulto */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Datos Personales</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Nombre</Label>
                <Input
                  value={adult.firstName}
                  onChange={(e) => handleAdultChange("firstName", e.target.value)}
                />
              </div>
              <div>
                <Label>Apellidos</Label>
                <Input
                  value={adult.lastName}
                  onChange={(e) => handleAdultChange("lastName", e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Tipo de Documento</Label>
                <Select
                  value={adult.docType}
                  onValueChange={(v) => handleAdultChange("docType", v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DNI">DNI</SelectItem>
                    <SelectItem value="Pasaporte">Pasaporte</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Número de Documento</Label>
                <Input
                  value={adult.docNumber}
                  onChange={(e) => handleAdultChange("docNumber", e.target.value)}
                />
              </div>
            </div>
            <div>
              <Label>Fecha de Nacimiento</Label>
              <Input
                type="date"
                value={adult.birthDate}
                onChange={(e) => handleAdultChange("birthDate", e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Teléfono</Label>
                <Input
                  value={adult.phone}
                  onChange={(e) => handleAdultChange("phone", e.target.value)}
                />
              </div>
              <div>
                <Label>Email</Label>
                <Input
                  type="email"
                  value={adult.email}
                  onChange={(e) => handleAdultChange("email", e.target.value)}
                />
              </div>
            </div>
            <div>
              <Label>Tipo de usuario</Label>
              <Select
                value={adult.adultType}
                onValueChange={(v) => handleAdultChange("adultType", v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="responsible">Adulto responsable de un menor</SelectItem>
                  <SelectItem value="senior">Jugador Senior (+18)</SelectItem>
                  <SelectItem value="coach">Entrenador</SelectItem>
                  <SelectItem value="staff">Staff / otras funciones</SelectItem>
                </SelectContent>
              </Select>
              <p className="mt-1 text-xs text-muted-foreground">
                {isResponsible
                  ? "Registrarás tus datos y los de tu(s) hijo(s) menor(es)."
                  : isSenior
                    ? "Te registras como jugador adulto. Verás tu cuota y tus convocatorias."
                    : "Te registras como adulto del club. No se añaden menores ni cuotas."}
              </p>
            </div>
            <Button onClick={goFromStep1} className="w-full">
              Siguiente
            </Button>
          </CardContent>
        </Card>
      )}

      {/* PASO 2: Datos de hijos (solo si es responsable) */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Datos de Menores a Cargo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {children.map((child, idx) => (
              <div
                key={idx}
                className="p-3 bg-surface rounded border border-border flex justify-between items-center"
              >
                <span>
                  {child.firstName} {child.lastName}
                </span>
                <Button variant="destructive" size="sm" onClick={() => removeChild(idx)}>
                  Eliminar
                </Button>
              </div>
            ))}
            <div className="space-y-3 p-3 bg-muted rounded">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-sm">Nombre del menor</Label>
                  <Input
                    value={currentChild.firstName}
                    onChange={(e) => handleChildChange("firstName", e.target.value)}
                    size={1}
                  />
                </div>
                <div>
                  <Label className="text-sm">Apellidos</Label>
                  <Input
                    value={currentChild.lastName}
                    onChange={(e) => handleChildChange("lastName", e.target.value)}
                    size={1}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-sm">Fecha de nacimiento</Label>
                  <Input
                    type="date"
                    value={currentChild.birthDate}
                    onChange={(e) => handleChildChange("birthDate", e.target.value)}
                    size={1}
                  />
                </div>
                <div>
                  <Label className="text-sm">DNI/Documento</Label>
                  <Input
                    value={currentChild.docNumber}
                    onChange={(e) => handleChildChange("docNumber", e.target.value)}
                    size={1}
                  />
                </div>
              </div>
              <div>
                <Label className="text-sm">Equipo</Label>
                <Select
                  value={currentChild.teamId}
                  onValueChange={(v) => handleChildChange("teamId", v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar equipo" />
                  </SelectTrigger>
                  <SelectContent>
                    {teams.map((team) => (
                      <SelectItem key={team.id} value={team.id}>
                        {team.name} ({team.category})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={addChild} variant="outline" className="w-full">
                Agregar otro menor
              </Button>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(1)} className="flex-1">
                Atrás
              </Button>
              <Button
                onClick={() => {
                  // Auto-agregar hijo actual si tiene datos pero no se pulsó "Agregar"
                  if (
                    currentChild.firstName &&
                    currentChild.lastName &&
                    currentChild.birthDate &&
                    currentChild.docNumber &&
                    currentChild.teamId
                  ) {
                    setChildren([...children, currentChild]);
                    setCurrentChild({
                      firstName: "",
                      lastName: "",
                      birthDate: "",
                      docNumber: "",
                      teamId: "",
                    });
                  }
                  setStep(3);
                }}
                className="flex-1"
              >
                Siguiente
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* PASO 3/4: Documentación */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>Documentación</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Documentos del adulto */}
            <div className="space-y-3 p-3 rounded-lg border border-border bg-surface">
              <p className="text-sm font-bold text-primary">
                Documentos del adulto: {adult.firstName} {adult.lastName}
              </p>
              <div>
                <Label className="mb-2 block">Foto carnet</Label>
                <FileButton
                  label="Seleccionar foto"
                  value={docs.photo}
                  onChange={(file) => handleDocFile("photo", file)}
                  accept="image/*"
                />
              </div>
              <div>
                <Label className="mb-2 block">DNI - Anverso</Label>
                <FileButton
                  label="Seleccionar archivo"
                  value={docs.dniFront}
                  onChange={(file) => handleDocFile("dniFront", file)}
                  accept="image/*"
                />
              </div>
              <div>
                <Label className="mb-2 block">DNI - Reverso</Label>
                <FileButton
                  label="Seleccionar archivo"
                  value={docs.dniBack}
                  onChange={(file) => handleDocFile("dniBack", file)}
                  accept="image/*"
                />
              </div>
            </div>

            {/* Documentos de cada hijo (solo adulto responsable) */}
            {isResponsible &&
              children.length > 0 &&
              children.map((child, idx) => (
                <div key={idx} className="space-y-3 p-3 rounded-lg border border-border bg-surface">
                  <p className="text-sm font-bold text-primary">
                    Documentos del menor: {child.firstName} {child.lastName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Los documentos de los menores se pueden aportar más adelante desde el panel de
                    familia.
                  </p>
                </div>
              ))}

            {/* Cuota del jugador SENIOR */}
            {isSenior && (
              <div className="space-y-1 p-3 rounded-lg border border-primary/30 bg-primary/5">
                <p className="text-sm font-bold text-primary">Cuota de jugador Senior</p>
                <p className="text-xs text-muted-foreground">
                  Como jugador Senior se te asignará la cuota que te corresponde abonar. Podrás
                  consultarla y subir tu justificante desde el apartado «Cuotas y pagos» de tu
                  panel.
                </p>
              </div>
            )}

            {/* Autorizaciones */}
            <div className="space-y-3 p-3 bg-muted rounded">
              <p className="font-semibold text-sm">Autorizaciones</p>

              {isResponsible && (
                <>
                  <div className="flex items-start space-x-2">
                    <Checkbox
                      checked={docs.auth_image}
                      onCheckedChange={(v) => handleDocChange("auth_image", v)}
                    />
                    <Label className="text-sm">
                      Autorizo los derechos de imagen del menor en publicaciones del club.
                    </Label>
                  </div>
                  <div className="flex items-start space-x-2">
                    <Checkbox
                      checked={docs.auth_travel}
                      onCheckedChange={(v) => handleDocChange("auth_travel", v)}
                    />
                    <Label className="text-sm">
                      Autorizo sus eventuales traslados en vehículos privados para partidos.
                    </Label>
                  </div>
                  <div className="flex items-start space-x-2">
                    <Checkbox
                      checked={docs.auth_medical}
                      onCheckedChange={(v) => handleDocChange("auth_medical", v)}
                    />
                    <Label className="text-sm">
                      Autorizo su asistencia médica en casos de emergencia que así lo requieran a
                      juicio de los adultos responsables del menor en ese momento.
                    </Label>
                  </div>
                </>
              )}

              <div className="flex items-start space-x-2 p-3 rounded border border-amber-500/50 bg-amber-500/10">
                <Checkbox
                  checked={docs.auth_data_sharing}
                  onCheckedChange={(v) => handleDocChange("auth_data_sharing", v)}
                />
                <Label className="text-sm font-semibold text-foreground">
                  Autorizo que se compartan nuestros datos personales con federaciones, seguros
                  deportivos, entidades públicas de las que dependa nuestra actividad, compañías de
                  transporte e instalaciones hoteleras en caso de viajes, y para cualquier otro uso
                  legítimo requerido por el propio desarrollo de nuestra función esencial.
                </Label>
              </div>
            </div>

            <div>
              <Label className="mb-2 block">Firma del adulto responsable</Label>
              <SignaturePad
                value={docs.signature}
                onChange={(sig) => handleDocChange("signature", sig || "")}
              />
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setStep(isResponsible ? 2 : 1)}
                className="flex-1"
              >
                Atrás
              </Button>
              <Button onClick={submit} disabled={isSubmitting} className="flex-1">
                {isSubmitting ? "Enviando..." : "Completar Registro"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
