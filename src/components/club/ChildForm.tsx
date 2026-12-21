import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ChildDraft, DocTypeOption, TeamOption } from "@/lib/childDraft";

// Campos y autorizaciones de un menor, compartidos por el registro inicial
// (RegistrationFlow) y «Añadir hijo/a» (AddChildrenDialog). La lógica de datos
// (validación y formato para las RPC) está en src/lib/childDraft.ts.

/** Campos del formulario de un menor. `idPrefix` evita ids repetidos en la página. */
export function ChildFields({
  value,
  onChange,
  teams,
  idPrefix = "child",
}: {
  value: ChildDraft;
  onChange: <K extends keyof ChildDraft>(field: K, v: ChildDraft[K]) => void;
  teams: TeamOption[];
  idPrefix?: string;
}) {
  const id = (s: string) => `${idPrefix}-${s}`;
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor={id("first")}>Nombre</Label>
          <Input
            id={id("first")}
            value={value.firstName}
            onChange={(e) => onChange("firstName", e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor={id("last")}>Apellidos</Label>
          <Input
            id={id("last")}
            value={value.lastName}
            onChange={(e) => onChange("lastName", e.target.value)}
          />
        </div>
      </div>
      <div>
        <Label htmlFor={id("birth")}>Fecha de nacimiento</Label>
        <Input
          id={id("birth")}
          type="date"
          value={value.birthDate}
          onChange={(e) => onChange("birthDate", e.target.value)}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor={id("doctype")}>Tipo de documento</Label>
          <Select
            value={value.docType}
            onValueChange={(v) => onChange("docType", v as DocTypeOption)}
          >
            <SelectTrigger id={id("doctype")}>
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
          <Label htmlFor={id("docnum")}>Número (si lo tiene)</Label>
          <Input
            id={id("docnum")}
            value={value.docNumber}
            onChange={(e) => onChange("docNumber", e.target.value)}
          />
        </div>
      </div>
      <div>
        <Label htmlFor={id("team")}>Equipo solicitado</Label>
        <Select value={value.teamId} onValueChange={(v) => onChange("teamId", v)}>
          <SelectTrigger id={id("team")}>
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
        <p className="mt-1 text-xs text-muted-foreground">
          El club confirmará el equipo según la edad y las plazas disponibles.
        </p>
      </div>
    </>
  );
}

interface MinorAuthorizationValues {
  auth_image: boolean;
  auth_travel: boolean;
  auth_medical: boolean;
}

/** Autorizaciones propias de los menores (imagen, traslados y asistencia médica). */
export function MinorAuthorizations({
  value,
  onChange,
  idPrefix = "auth",
}: {
  value: MinorAuthorizationValues;
  onChange: (field: keyof MinorAuthorizationValues, checked: boolean) => void;
  idPrefix?: string;
}) {
  const items: { field: keyof MinorAuthorizationValues; text: string }[] = [
    {
      field: "auth_image",
      text: "Autorizo los derechos de imagen del menor en publicaciones del club.",
    },
    {
      field: "auth_travel",
      text: "Autorizo sus eventuales traslados en vehículos privados para partidos.",
    },
    {
      field: "auth_medical",
      text: "Autorizo su asistencia médica en casos de emergencia que así lo requieran a juicio de los adultos responsables del menor en ese momento.",
    },
  ];
  return (
    <>
      {items.map(({ field, text }) => (
        <div key={field} className="flex items-start gap-2">
          <Checkbox
            id={`${idPrefix}-${field}`}
            checked={value[field]}
            onCheckedChange={(v) => onChange(field, v === true)}
          />
          <Label htmlFor={`${idPrefix}-${field}`} className="text-sm">
            {text}
          </Label>
        </div>
      ))}
    </>
  );
}

/** Autorización obligatoria de cesión de datos (común a adultos y menores). */
export function DataSharingAuthorization({
  checked,
  onChange,
  id = "auth-data",
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  id?: string;
}) {
  return (
    <div className="flex items-start gap-2 rounded border border-amber-500/50 bg-amber-500/10 p-3">
      <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      <Label htmlFor={id} className="text-sm font-semibold text-foreground">
        (Obligatoria) Autorizo que se compartan nuestros datos personales con federaciones, seguros
        deportivos, entidades públicas de las que dependa nuestra actividad, compañías de transporte
        e instalaciones hoteleras en caso de viajes, y para cualquier otro uso legítimo requerido
        por el propio desarrollo de nuestra función esencial.
      </Label>
    </div>
  );
}
