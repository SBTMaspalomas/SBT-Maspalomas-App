# Plan técnico de remediación — SBT Maspalomas App

- **Fecha:** 2026-12-07
- **Base:** [`AUDITORIA.md`](./AUDITORIA.md). Los identificadores (S-xx, B-xx, I-xx, D-xx, Q-xx) remiten a sus hallazgos.
- **Contexto:** la app **no está en producción**, y los datos actuales son de prueba (placeholders). Eso simplifica mucho:
  - No hace falta migrar ni conservar datos reales. Las limpiezas pueden ser agresivas.
  - Lo que en la auditoría era «contención urgente» pasa a ser **requisito previo al lanzamiento** (Fase 5).
- **Estado (2026-12-07, rama `claude/magical-tesla-ndktb8`):**
  - **Fases 1, 2 y 4 — código: hechas**, asumiendo la base de datos final. Excepciones: 2.2 (configuración en Vercel), E2E de 2.3, 2.5 y 2.6 (pospuestas) y 4.8 (falta el Excel de ejemplo). Detalle en [`ROADMAP.md`](./ROADMAP.md) §5 y, en lenguaje no técnico, en [`GUIA_DECISIONES.md`](./GUIA_DECISIONES.md).
  - Como el código de la Fase 4 se ha hecho a la vez que el de las Fases 1 y 2, **la rama entera depende de M1–M6**: no se puede publicar por partes con la BD actual.
  - **Fase 3 — BD: pendiente.** El SQL está en [`supabase/pendientes/`](./supabase/pendientes/README.md) (un fichero por migración). Ajustes respecto a la primera versión de este plan: `registrations_guard` (M4) ignora las columnas de estado al comparar y devuelve a «pendiente» solo el documento cuyo fichero cambia; nuevo trigger `user_roles_protect_admin` (M4); en `complete_registration` (M5) coach/staff no cambian de rol (solo `requested_role`) y senior sin hijos pierde `family`; M5 fija la cuota senior a 170/100/50/50 si sigue con los valores de ejemplo.
  - Las cabeceras de seguridad (2.2.5) se pusieron en `src/server.ts` en lugar de `vercel.json`, para que valgan en cualquier alojamiento.
- **Restricción:** **ahora no se puede tocar la base de datos.** Por eso el plan se divide así:
  - **Fases 1 y 2 — Solo código, se pueden hacer ya.** Todo lo que incluyen funciona con la BD tal como está hoy.
  - **Fase 3 — Base de datos.** Instrucciones paso a paso y SQL completo para ejecutarlo más adelante.
  - **Fase 4 — Código que depende de la Fase 3.** Se despliega junto con la última migración (M6).
  - **Fase 5 — Checklist previo al lanzamiento.**

---

## Índice

0. [Reglas de trabajo](#0-reglas-de-trabajo)
1. [Decisiones de producto pendientes](#1-decisiones-de-producto-pendientes)
2. [Mapa de fases y dependencias](#2-mapa-de-fases-y-dependencias)
3. [Fase 1 — Correcciones de código (ya)](#3-fase-1--correcciones-de-código-ya)
4. [Fase 2 — Calidad y arquitectura (ya, en paralelo)](#4-fase-2--calidad-y-arquitectura-ya-en-paralelo)
5. [Fase 3 — Base de datos (instrucciones para ejecutar después)](#5-fase-3--base-de-datos-instrucciones-para-ejecutar-después)
6. [Fase 4 — Código que depende de la Fase 3](#6-fase-4--código-que-depende-de-la-fase-3)
7. [Fase 5 — Checklist previo al lanzamiento](#7-fase-5--checklist-previo-al-lanzamiento)
8. [Trazabilidad auditoría → tareas](#8-trazabilidad-auditoría--tareas)

Tallas de esfuerzo orientativas: **S** < ½ día · **M** 1-2 días · **L** 3-5 días.

---

## 0. Reglas de trabajo

1. **Ramas y PR.** Cada tarea (o grupo pequeño de tareas) va en su propia rama y su propio PR contra `main`. **Nunca** se reescribe historia publicada: el repo está conectado a Lovable (ver `AGENTS.md`).
2. **Verde antes de fusionar.** `bun install`, `bunx tsc -p tsconfig.json --noEmit`, `bun run lint` y `bun run build`. Desde la tarea 1.2 en adelante, `tsc` y `lint` tienen que quedar en verde en cada PR.
3. **`PRODUCT_SPEC.md` en el mismo PR** cuando el cambio sea sustancial (regla del `AGENTS.md`). `ROADMAP.md` también, si se cierra un punto pendiente.
4. **Fuera de `supabase/migrations/` hasta el día de ejecutarlas.** Los ficheros SQL de la Fase 3 **no** se commitean ahí antes de tiempo. Si Lovable o un `db push` los aplicara a destiempo, el código desplegado y la BD quedarían desalineados. El SQL vive en este documento; el día de la ejecución se crean los ficheros (ver §5.2).
5. **Sin `as any` ni `as never` nuevos.** Si falta un tipo, se añade al tipo, no se silencia el compilador.

---

## 1. Decisiones de producto pendientes

Estas decisiones cambian lo que hay que construir. Para cada una propongo una opción por defecto, que es la que asume este plan. Si el club decide otra cosa, hay que ajustar las tareas indicadas.

| # | Decisión | Opción por defecto (asumida) | Afecta a |
|---|---|---|---|
| P1 | ¿Quién asigna el equipo de un jugador? | La familia **solicita** un equipo en el registro y el **admin lo confirma**. Hasta entonces el jugador no tiene acceso a chats ni cuotas de equipo. | M5, 4.3 |
| P2 | ¿Pueden entrenadores y staff autorregistrarse? | Se registran como cualquier adulto y **solicitan** el rol. El admin lo aprueba en «Miembros». | 1.6, M4, M5, 4.2 |
| P3 | ¿Registro obligatorio para Senior y Staff? | Sí, para Senior y Staff. No para Admin ni Entrenador (los da de alta el club). | 1.10 |
| P4 | ¿Ven los adultos de la familia el chat de **equipo** (no U12)? | Sí. La RLS ya lo permite; solo falta en la interfaz. | 1.8 |
| P5 | Modalidad de pago (único o tres plazos) | Se emiten tres plazos. La familia puede cambiar a **pago único** antes del primer vencimiento. | M5, 4.6 |
| P6 | Descuento por hermanos | **No se implementa** hasta que el club lo defina. | — |
| P7 | PIN de adultos | Se mantiene como **barrera de interfaz** (no es seguridad real), con hash, bloqueo por intentos y reseteo por el admin. Si no se quiere, se elimina. | M5, 4.5 |
| P8 | «Mi zona», Clasificación (`standings`) y Eventos (`club_events`) | «Mi zona» se elimina del menú. La Clasificación se oculta hasta tener fuente de datos. Los eventos se unifican en la Cartelera (`announcements`). | 1.15 |
| P9 | Formato del Excel de partidos (GesDeportiva) | **Hace falta un fichero de ejemplo real** antes de implementar el importador. | 4.8 |
| P10 | Registro público abierto | Abierto, pero con **confirmación de email obligatoria** y aprobación del admin para equipo y rol. | 5.6 |

---

## 2. Mapa de fases y dependencias

```
Fase 1 (código, ya) ──┐
Fase 2 (código, ya) ──┼──► Fase 3 (BD: M1 → M2 → M3 → M4 → M5) ──► Fase 4 (código) + M6 (cierre) ──► Fase 5 (lanzamiento)
                      │                                                ▲
                      └── 1.13 Edge Function (código ya, despliegue en §5.11) ─┘
```

- **M1-M5 son compatibles con el código de las Fases 1 y 2.** Se pueden aplicar sin desplegar nada nuevo y la app sigue funcionando.
- **M6 rompe el código antiguo**: retira los `INSERT` directos y la lectura amplia de los entrenadores. Por eso **se aplica a la vez que se despliega la Fase 4**. Como no hay usuarios reales, basta con hacerlo en la misma sesión de trabajo.

---

## 3. Fase 1 — Correcciones de código (ya)

> Todo lo de esta fase funciona con la BD actual. Para cada tarea: objetivo, archivos, cambios y criterio de aceptación.

### 1.1 Formateo masivo aislado — S · Q-12
- `bun run format`, seguido de `bun run lint` para comprobar que solo quedan los errores que no son de formato.
- **Un único commit** «style: prettier» sin ningún otro cambio, para que el diff funcional de los PR siguientes sea legible.
- **Aceptación:** `lint` solo muestra `no-explicit-any` y avisos de `react-refresh`.

### 1.2 `tsc` en verde y fuera las columnas inexistentes — M · B-01, Q-03
**Objetivo:** que el registro, el alta manual y la importación CSV funcionen **con la BD actual**, sin las columnas `first_name`/`last_name` que hoy no existen.

- `src/components/club/RegistrationFlow.tsx`:
  - **Precarga:** dejar de leer columnas que no existen en `profiles`. Leer:
    1. `profiles`: `full_name`, `email`, `phone`.
    2. El último `registrations` del usuario con `type = 'adult'`: `doc_type`, `doc_number`, `birth_date`, `phone`.
    3. `user_metadata.first_name` / `last_name` (vienen del alta).
  - **Guardado parcial del paso 1:** escribir solo `full_name` y `phone` en `profiles`. Quitar el `as any`.
  - **Inserción de `players`** (menores y senior): solo `full_name`, `birth_date`, `team_id` y `family_id`/`user_id`. Quitar `first_name`, `last_name` y el `as any`.
- `src/components/club/PlayerImport.tsx` (alta manual en la línea ~162 e importación CSV en la ~477): insertar sin `first_name`/`last_name`. Se siguen pidiendo nombre y apellidos por separado en el formulario y en el CSV; se concatenan en `full_name`.
- `src/hooks/use-club-data.tsx:609`: quitar `(p as any).id_card_number`. Esa columna pertenece a la tabla antigua; usar `id_document_number`.
- `src/integrations/supabase/types.ts`: añadir a mano las tablas que **sí** están en las migraciones pero faltan en los tipos (`fee_schedules`, `app_settings`). Copiar el formato que ya usan las demás tablas. Se sobrescribirá al regenerar en §5.10, con el mismo resultado.
- `CuotaAnual.tsx`, `LogoSettings.tsx` y `use-branding.ts`: quitar los `as never`.
- Quitar los `catch (err: any)` y sustituirlos por `catch (err: unknown)` con `err instanceof Error ? err.message : …`.
- **Aceptación:** `tsc` pasa sin errores, `lint` sin `no-explicit-any`, y el registro completo de una familia con 2 hijos crea 1 `families_meta`, 3 `registrations` y 2 `players`.
- **Nota:** el nombre y los apellidos por separado se recuperan en la tarea 4.1, después de M1.

### 1.3 Justificantes de pago — S · B-02, B-08
- `Payments.tsx` → `handleUploadReceipt`:
  - Subir a **`${user.id}/payments/${paymentId}/${Date.now()}_${nombreSaneado}`**. La política actual de carpeta propia lo permite, y la lectura por el admin ya está cubierta.
  - Guardar en `receipt_url` **la ruta**, no `getPublicUrl` (el bucket es privado). `signPlayerDoc` ya admite rutas.
- Mostrar el botón «Subir comprobante» también cuando `status === "rejected"` («Volver a subir»). El update pone `status: "pending"`.
- **Aceptación:** una familia sube un justificante, el admin lo ve y lo rechaza, y la familia lo vuelve a subir.

### 1.4 Guardar rutas, no URLs públicas — S · coherencia de Storage
- En `RegistrationFlow`, `AvatarUpload`, `FederativaDoc`, `PlayerDocuments`, `PlayerImport` y `Payments`, sustituir `getPublicUrl(...).data.publicUrl` por la ruta (`data.path`).
- `src/lib/storage.ts` → `signPlayerDoc`: si el valor empieza por `data:`, devolverlo tal cual (compatibilidad con las firmas antiguas).
- **Aceptación:** las nuevas filas guardan rutas y todas las vistas siguen mostrando los ficheros.

### 1.5 Firma como fichero — S · B-04
- `RegistrationFlow.submit`: convertir el *data URL* del `SignaturePad` en `Blob` (`await (await fetch(dataUrl)).blob()`), subirlo a `${user.id}/firma_${Date.now()}.png` y guardar la ruta en `signature_url`.
- **Aceptación:** el admin ve la firma en `ValidationConsole`, en lugar de «Preparando…».

### 1.6 Registro: quitar «Entrenador» y «Staff» del formulario público — S · S-01 (mitigación en la interfaz)
- `RegistrationFlow.tsx`: el desplegable «Tipo de usuario» deja solo «Adulto responsable de un menor» y «Jugador Senior (+18)». Añadir el texto: «Si eres entrenador o colaboras con el club, regístrate y pide al club que te asigne el rol».
- El RPC sigue aceptando `coach` hasta que se aplique M4: esto solo es una mitigación de interfaz.
- Quitar «Registro de Usuario» del menú de quien ya completó el registro (`index.tsx`, `NAV`). El registro es una sola vez; las correcciones se hacen desde el panel de la tarea 1.12.

### 1.7 Convocatorias: poder cambiar la respuesta — S · B-07
- `ConvocatoriesPlayer.handleRespond`: `upsert(..., { onConflict: "convocatoria_id,player_id" })`. Las políticas `INSERT` y `UPDATE` propias ya existen.
- La interfaz debe permitir cambiar de «Confirmado» a «Problema» y al revés.

### 1.8 Chats por rol — M · B-05, B-06, B-19
- `Chats.tsx` → construcción de `channels`:
  - **senior y staff:** añadir «Canal de Difusión» en solo lectura. El chat de equipo para senior llega en la tarea 4.4, porque necesita M2.
  - **adulto de familia:** añadir `team-<id>` para equipos que no sean U12, de lectura y escritura (decisión P4).
  - **Eliminar la rama `role === "player"`** (código muerto).
- Mostrar un toast si falla el envío de un mensaje (ahora solo hay `console.error`).
- **Aceptación:** un senior y un staff ven la difusión; un adulto de familia con un hijo en un equipo no U12 ve «Equipo · X».

### 1.9 Asistencia multi-equipo y fecha local — S · B-10 (parte de interfaz), B-13
- `Attendance.tsx`: la lista de jugadores = `players.team_id = equipo` ∪ `player_teams.team_id = equipo`. Hay que cargar `player_teams`; el entrenador ya puede leerla.
- Crear `src/lib/dates.ts` con `todayLocalISO()` (fecha local `YYYY-MM-DD`) y usarlo en lugar de `toISOString().slice(0,10)` en todo el código (`grep -rn "toISOString().slice(0, 10)" src`).
- Permitir que el **admin** también acceda a «Control de asistencia» (`NAV`: `roles: ["admin","coach"]`). El componente ya contempla `role === "admin"`.

### 1.10 Registro obligatorio: sin saltárselo ante un error — S · B-12
- `index.tsx`: si la consulta de `registrations` falla, mostrar un error con el botón «Reintentar», **no** dar el registro por completado.
- Aplicar el registro obligatorio a `family`, `senior` y `staff` (decisión P3).

### 1.11 Panel del admin con datos reales — M · B-09, B-15, B-16
- `index.tsx` → `Home`: sustituir las estadísticas del `clubStore` por consultas directas:
  - Número de jugadores: `players` con `count: 'exact', head: true`.
  - Registros pendientes, aprobados y rechazados: `registrations.doc_status`.
  - Cuotas pendientes: `payments.status = 'pending'`.
- «Próximos partidos»: contar solo `match_date >= hoy` y `status = 'scheduled'`.
- `use-club-data.tsx`:
  - Suscribirse solo a `teams` y `players`, no a todo el esquema.
  - Dependencias del efecto: `[session?.user.id, role]`, no `session`.
  - Dejar de cargar `club_events` aquí (ver 1.15).
- **Aceptación:** con 3 registros pendientes, el panel muestra 3. Enviar un mensaje de chat **no** dispara la recarga de jugadores (comprobarlo en la pestaña Network).

### 1.12 Panel «Mi documentación» para familias y senior — M · I-03
- Nuevo componente `src/components/club/MyDocuments.tsx` y nueva entrada de menú «Mi documentación» (`family` adulto y `senior`).
- Lista los `registrations` propios (adulto y menores) con el semáforo de cada documento y el `reject_reason`.
- Para cada documento **rechazado o sin aportar** (foto, DNI anverso y reverso, firma), permite subirlo a `${uid}/…` y actualizar la URL correspondiente. Hoy la política `registrations_update_own` lo permite. Desde M4, el *trigger* de guarda solo deja cambiar los ficheros y pone el estado en `pending`, así que **el componente sigue funcionando después de M4 sin cambios**.
- Absorbe la subida de la Ficha Federativa (`FederativaDoc`), o enlaza con ella.
- `ValidationConsole.computeOverallStatus`: para `type = 'minor'`, calcular el estado solo con los documentos exigibles a menores (ficha federativa y, si se decide, DNI) y no con foto, DNI y firma del adulto (B-22).

### 1.13 Edge Function `admin-provision-parents`: atomicidad y hermanos — M · S-14, S-20
*Se edita ahora y se despliega en §5.11.*
- Validar el resultado de cada operación. Si falla cualquier paso posterior a `createUser`, **compensar**: `admin.auth.admin.deleteUser(newUserId)` y borrar la familia si se acaba de crear.
- Si llega un `familyId` que **ya tiene** `head_profile_id`, rechazar esa entrada («La familia ya tiene responsable»).
- Aceptar `playerIds: string[]` por tutor (y seguir aceptando `playerId` por compatibilidad): **una cuenta para varios hermanos**.
- `FamilyProvisioning.tsx`: agrupar por `family_id` existente y añadir la acción «Crear una cuenta para los seleccionados (hermanos)».
- CORS: leer el origen permitido de una variable de entorno (`ALLOWED_ORIGIN`), con `*` como respaldo solo en desarrollo.

### 1.14 Seguridad del cliente — S · S-15, S-21, S-18, I-12
- `reset-password.tsx`: solo permitir el cambio si hubo un evento `PASSWORD_RECOVERY` (`onAuthStateChange`) o si la URL trae `type=recovery`. Si no, redirigir a `/auth`.
- Mensajes genéricos al usuario («No se pudo iniciar sesión», «No se pudo completar la operación») y el detalle técnico solo en `console.error`. Revisar `auth.tsx` y todos los `toast.error(\`…${error.message}\`)`.
- Añadir `.env.example` con las variables documentadas y una nota en el README: **`.env` solo puede contener valores públicos**. No sacarlo de git: Lovable lo gestiona.
- `__root.tsx`: título «SBT Maspalomas», descripción real, quitar `@Lovable`, poner `lang="es"` y traducir las páginas 404 y de error.

### 1.15 Eliminar restos del modo demo y la interfaz sin uso — M · B-20, I-07, I-08, I-09, B-17, B-19, D-09
- **Quitar el botón «Reiniciar datos demo»** (`index.tsx:244`).
- **Eliminar `clubStore`** y el puente `DEMO_USER_BY_ROLE` (`auth-context.tsx`). Sus usos (`useClub(currentUser)`, `players`, `announcements`) se sustituyen por datos de `useAuth` y por consultas a Supabase (1.11).
- Quitar «Mi zona» del `NAV`.
- `PlayerView`: ocultar la pestaña «Clasificación» y sustituir los «Eventos» (`club_events`) por los últimos anuncios de `announcements` (decisión P8).
- Quitar las ramas y etiquetas de los roles `parent` y `player` en `NAV`, `index.tsx`, `RoleManager.tsx` y `clubStore.Role`. Crear `src/lib/roles.ts` con el tipo `Role = "admin" | "coach" | "family" | "senior" | "staff"` y una única función `primaryRole(roles)` que sustituya a las dos copias actuales (Q-09).
- `RoleManager.toggleRole`: impedir quitarse **a uno mismo** el rol admin y quitar el rol admin al **último** administrador.
- Mostrar un toast en los errores silenciosos: `toggleTeam`, inserciones de `player_teams` en la importación… (B-18).

### 1.16 Datos de pago del club — S · I-02
- `LogoSettings` pasa a llamarse «Configuración» y añade los campos **IBAN**, **Bizum** y **Concepto de pago**, guardados en `app_settings` con las claves `payment_iban`, `payment_bizum` y `payment_concept` (el admin ya puede escribir ahí).
- `PaymentsParent`: tarjeta «Cómo pagar» con esos datos y un botón para copiar el IBAN.
- Validar el formato del IBAN (ES + 22 dígitos, con dígito de control) en el editor.

### 1.17 Validaciones del formulario de registro — S · B-21
- Crear `src/lib/validation.ts` con `isValidDNI` (letra de control), `isValidNIE` y `ageOn(date)`.
- Adulto: tipo de documento DNI, NIE o Pasaporte, y edad de 18 años o más. Menor: edad menor de 18 y tipo de documento seleccionable. Senior: 18 años o más.
- Usar `zod` en estos formularios (ya está instalado). Si al final no se usa, se elimina en la tarea 2.4.

### 1.18 Accesibilidad básica — S · Q-11
- Asociar `Label htmlFor` con el `id` de cada `Input` (`RegistrationFlow`, `PlayerImport`, `MatchesManager`…).
- Poner en español los `aria-label` («Abrir menú»), y revisar el contraste de las insignias `*-50`/`*-700` sobre el tema oscuro en `Payments` y `ConvocatoriesPlayer`.

---

## 4. Fase 2 — Calidad y arquitectura (ya, en paralelo)

### 2.1 CI en GitHub Actions — S · Q-01
`.github/workflows/ci.yml`. En cada PR: `bun install --frozen-lockfile`, `tsc`, `lint`, `build` y los tests (2.3). Añadir **gitleaks** (escaneo de secretos) para detectar a tiempo una service key commiteada por error (S-18).

### 2.2 Despliegue en Vercel con el preset correcto — S · Q-02
> **Actualización 2026-12-21: no requiere configuración.** La configuración de Lovable solo usa Cloudflare como preset *por defecto* (`defaultPreset`); en Vercel, Nitro detecta el proveedor y genera el preset `vercel` automáticamente (comprobado simulando el entorno de Vercel: salida `.vercel/output` con `"preset": "vercel"`; las vistas previas de la rama despliegan correctamente). Tampoco hacen falta `SUPABASE_URL` ni `SUPABASE_PUBLISHABLE_KEY`: `client.ts` usa las `VITE_*`, que se incrustan en el build desde `.env`, y los helpers de servidor (`client.server.ts`, `auth-middleware.ts`) no se usan. `NITRO_PRESET=vercel` solo sería necesario si un build de Vercel mostrara `cloudflare-module` en el log.
5. **Cabeceras de seguridad (S-19)**: añadir `vercel.json` con `headers` para todas las rutas:
   - `Content-Security-Policy` con `default-src 'self'`, `connect-src` y `img-src` de `https://<ref>.supabase.co wss://<ref>.supabase.co`, más los dominios de autenticación de Lovable/Google que use el login, y `frame-ancestors 'none'`.
   - `Referrer-Policy: strict-origin-when-cross-origin`.
   - `X-Content-Type-Options: nosniff`.
   - `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
   - Empezar con `Content-Security-Policy-Report-Only` durante una semana y después activarla.

### 2.3 Tests — M · Q-04
- **Unitarios (Vitest)** sobre funciones puras:
  - `playersCsv`, `zip`, `feeTypeForCategory`, `computeOverallStatus`, `toLoginEmail`, `playerDocPath`.
  - `matches.sortMatches`, `validation.ts`, `roles.primaryRole`.
- **E2E (Playwright)** contra un proyecto Supabase **de pruebas** (no el principal): registro de una familia con 2 hijos, subida de justificante y aprobación del admin, convocatoria con respuesta y cambio de respuesta, chat.
- Las pruebas de RLS se describen en §5.12 y se automatizan cuando exista ese proyecto de pruebas.

### 2.4 Limpieza de dependencias y componentes — S · Q-06
- **Desinstalar** `react-hook-form`, `@hookform/resolvers`, `date-fns`, `dotenv`, `recharts`, `cmdk`, `vaul`, `input-otp`, `embla-carousel-react`, `react-day-picker` y `react-resizable-panels` (`zod` solo si al final no se usa en 1.17).
- **Borrar** los 28 componentes de `src/components/ui/` que no se usan (lista en la auditoría, Q-06), `src/force-rebuild.ts` y `IMPLEMENTATION_NOTES.md`.
- Quitar `'use client'` de `RegistrationFlow.tsx`.
- **Comprobación:** `build`, y un `grep` de cada nombre borrado sin resultados.

### 2.5 Rutas reales por sección — L · Q-07, Q-13, S-17
- Crear rutas de TanStack bajo `src/routes/_authenticated/`: `index.tsx` (inicio), `pagos.tsx`, `chats.tsx` (con `?familia=<id>` para abrir el privado), `convocatorias.tsx`, `asistencia.tsx`, `equipos.tsx`, `miembros.tsx`, etc.
- Un `route.tsx` de layout con la cabecera y el menú (lo que hoy hay en `ClubApp`), con `<Outlet/>`.
- Control de rol **en `beforeLoad`** de cada ruta (UX), sin olvidar que la seguridad real es la RLS.
- Sustituir el evento global `open-private-chat` por la navegación a `/chats?familia=<id>`.
- `routeTree.gen.ts` lo regenera el plugin; no editarlo.
- **Aceptación:** el botón «atrás» del navegador funciona, se puede enlazar a cada sección y el chunk inicial baja de 500 kB.

### 2.6 Capa de datos con TanStack Query — L · Q-08
- `src/lib/queries/` con hooks: `useTeams()`, `usePlayers(scope)`, `usePlayerTeams()`, `useMyFamily()`, `usePayments(scope)`… con claves de caché comunes, e invalidación tras cada mutación.
- Sustituir las más de 12 cargas repetidas de `teams` y `players`.
- Paginar `registrations`, `payments` y `team_messages` (cargar más al hacer scroll).

### 2.7 Documentación — S · Q-05
README actualizado (estructura real, cómo desplegar, variables de entorno) y `PRODUCT_SPEC.md` al día con todo lo de las Fases 1 y 2.

---

## 5. Fase 3 — Base de datos (instrucciones para ejecutar después)

> **Leer entero antes de empezar.** El orden importa. Cada migración es **aditiva e idempotente** salvo M6, que es de cierre. Tiempo estimado de ejecución: 2-3 horas, incluidas las comprobaciones.

### 5.0 Requisitos previos

- **Saber quién gestiona Supabase:**
  - Si tenéis acceso al **dashboard de Supabase** del proyecto (supabase.com/dashboard), usad la vía A (CLI) o la B (editor SQL).
  - Si el proyecto está **gestionado por Lovable Cloud** y no tenéis acceso directo, la vía es pedir a Lovable que ejecute cada migración (pegando el SQL en su chat). En ese caso, igualmente hay que comprobar en el panel de Lovable que cada migración se ha aplicado.
- Herramientas para la vía A: `bunx supabase --version` (la CLI ya está en devDependencies), un token (`bunx supabase login`) y la contraseña de la BD.
- **Variables que se usan en las instrucciones:**
  - `REF` = ref del proyecto. Es el subdominio de `VITE_SUPABASE_URL` en `.env`: hoy `kiifznmcpyvalupdtnrq`.
  - `ADMIN_EMAIL` = email de la cuenta que será administradora.

### 5.1 Paso 0 — Confirmar el proyecto, inventario y copia de seguridad

1. **Confirmar el proyecto correcto (D-03).** En el dashboard, comprobar que el proyecto `REF` es el que usa la app. Corregir `supabase/config.toml` → `project_id = "<REF>"` en un PR. ✅ Hecho el 2026-12-21: el proyecto real es `kiifznmcpyvalupdtnrq` (el que usa Vercel) y `config.toml` ya lo refleja.
2. **Enlazar la CLI:** `bunx supabase link --project-ref <REF>`.
3. **Copia de seguridad**, aunque los datos sean de prueba:
   ```bash
   mkdir -p backups
   bunx supabase db dump --linked -f backups/schema_$(date +%F).sql
   bunx supabase db dump --linked --data-only -f backups/data_$(date +%F).sql
   ```
   Guardarla **fuera del repo**: contiene datos personales de prueba.
4. **Estado de las migraciones:** `bunx supabase migration list --linked`. Anotar qué versiones figuran como aplicadas en remoto.
5. **Inventario de la deriva (D-01).** En el editor SQL, ejecutar y guardar el resultado:
   ```sql
   -- Columnas reales de las tablas de la app
   SELECT table_name, column_name, data_type, is_nullable
   FROM information_schema.columns
   WHERE table_schema = 'public'
   ORDER BY table_name, ordinal_position;

   -- Políticas reales
   SELECT tablename, policyname, cmd, roles, qual, with_check
   FROM pg_policies WHERE schemaname IN ('public','storage')
   ORDER BY tablename, policyname;

   -- RLS activada por tabla
   SELECT c.relname, c.relrowsecurity
   FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind = 'r' ORDER BY 1;

   -- Funciones propias
   SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args, p.prosecdef
   FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' ORDER BY 1;

   -- Buckets
   SELECT id, public, file_size_limit, allowed_mime_types FROM storage.buckets;
   ```
6. **Comparar con lo que esperan las migraciones.** Atajo: `bunx supabase db diff --linked --schema public -f drift_check`. Genera un fichero con las diferencias; **no aplicarlo**, solo leerlo.
   - Si hay **tablas o políticas** en la BD que no salen en las migraciones, anotarlas. M1-M6 recrean las relevantes. Cualquier política extra en las tablas tocadas en M4/M6 debe borrarse a mano antes de M4 (lista del punto 5).
   - Si la RLS sale **desactivada** en alguna tabla, M4 la vuelve a activar.

### 5.2 Cómo crear y aplicar cada migración

- **Vía A (CLI, recomendada):**
  1. Crear el fichero: `bunx supabase migration new <nombre>`. Genera `supabase/migrations/<timestamp>_<nombre>.sql`.
  2. Pegar el SQL de la sección correspondiente.
  3. Ensayar: `bunx supabase db push --linked --dry-run`.
  4. Aplicar: `bunx supabase db push --linked`.
  5. Commit del fichero en la rama de la Fase 3.
- **Vía B (editor SQL del dashboard):**
  1. Pegar el SQL **entero** dentro de `BEGIN; … COMMIT;` y ejecutarlo.
  2. Crear también el fichero en `supabase/migrations/` con el mismo contenido y registrarlo como aplicado: `bunx supabase migration repair --status applied <timestamp> --linked`.
- **Orden y nombres:** M1 a M6, con timestamps crecientes y **posteriores** a `20260802150000`. Ejemplo: `20261215100000_m1_schema_sync_names.sql`, `20261215100100_m2_team_ids_uuid.sql`…
- **Tras cada migración:** ejecutar las comprobaciones de su apartado. Si algo falla, **parar** y ver §5.13 (marcha atrás).

### 5.3 Paso 1 — Arreglar la versión duplicada (D-02)

1. Con el resultado de `migration list` (5.1.4), ver qué fichero de `20260722100400` figura como aplicado en remoto. Solo puede haber uno registrado con esa versión.
2. En una rama, renombrar el otro: `git mv supabase/migrations/20260722100400_players_documents.sql supabase/migrations/20260722100450_players_documents.sql` (o el de `announcements`, según el caso).
3. Comprobar en la BD que el contenido del fichero renombrado **ya existe**: columnas `players.federativa_pdf_url`, `id_document_*` y la política `player_docs_admin_all` (o, para el otro fichero, la tabla `announcements`).
   - **Si existe:** `bunx supabase migration repair --status applied 20260722100450 --linked`.
   - **Si no existe:** aplicarlo con `bunx supabase db push --linked`. Es idempotente.
4. `bunx supabase migration list --linked` debe mostrar local y remoto alineados.

### 5.4 M1 — Sincronizar la deriva y separar nombre y apellidos (D-01, D-08, B-01)

**Diagnóstico previo (opcional):** `SELECT full_name FROM public.players WHERE full_name !~ ' ';` muestra los nombres de una sola palabra, que se quedarán sin apellidos.

> **SQL completo:** [`supabase/pendientes/M1_esquema_y_nombres.sql`](./supabase/pendientes/M1_esquema_y_nombres.sql). Se movió a un fichero (2026-12-07) para tener una sola copia; el fichero es la versión vigente e incluye los ajustes hechos al implementar el código (ver nota de estado arriba).

**Comprobación:**
```sql
SELECT full_name, first_name, last_name FROM public.players LIMIT 10;          -- columnas rellenas
SELECT reference_code, count(*) FROM public.families_meta
 WHERE reference_code IS NOT NULL GROUP BY 1 HAVING count(*) > 1;              -- 0 filas
```

### 5.5 M2 — Identificadores de equipo como `uuid` con FK (D-05, B-10)

**Diagnóstico previo:** muestra qué filas se van a corregir o a poner en `NULL`. Revisarlo antes de aplicar.
```sql
SELECT 'players' AS t, id::text, team_id FROM public.players
 WHERE team_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.teams x WHERE x.id::text = players.team_id)
UNION ALL
SELECT 'coach_teams', id::text, team_id FROM public.coach_teams
 WHERE NOT EXISTS (SELECT 1 FROM public.teams x WHERE x.id::text = coach_teams.team_id);
```

> **SQL completo:** [`supabase/pendientes/M2_equipos_uuid.sql`](./supabase/pendientes/M2_equipos_uuid.sql). Se movió a un fichero (2026-12-07) para tener una sola copia; el fichero es la versión vigente e incluye los ajustes hechos al implementar el código (ver nota de estado arriba).

> **Si `ALTER COLUMN … TYPE uuid` falla** con *«cannot alter type of a column used in a policy definition»*, hay una política hecha a mano que no está versionada. Localizarla con `SELECT * FROM pg_policies WHERE qual ILIKE '%team_id%' OR with_check ILIKE '%team_id%';`, borrarla (`DROP POLICY …`) y repetir la migración. M4/M6 recrean las políticas correctas.

**Comprobación:**
```sql
SELECT data_type FROM information_schema.columns
 WHERE table_schema = 'public' AND table_name = 'players' AND column_name = 'team_id';   -- uuid
SELECT count(*) FROM public.players p
 WHERE p.team_id IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.player_teams pt WHERE pt.player_id = p.id AND pt.team_id = p.team_id);  -- 0
```
La app sigue funcionando: el cliente maneja los ids como texto en ambos casos.

### 5.6 M3 — Integridad: claves foráneas, CHECKs, índices y `matches` (D-06, D-07, D-11, I-05, I-06)

**Diagnóstico previo** de valores fuera de catálogo. Si sale algo, decidir si se corrige o se borra; son datos de prueba.
```sql
SELECT 'payments.status' c, status v, count(*) FROM public.payments GROUP BY 2
UNION ALL SELECT 'registrations.type', type, count(*) FROM public.registrations GROUP BY 2
UNION ALL SELECT 'registrations.doc_type', doc_type, count(*) FROM public.registrations GROUP BY 2
UNION ALL SELECT 'convocatorias.type', type, count(*) FROM public.convocatorias GROUP BY 2
UNION ALL SELECT 'responses.status', status, count(*) FROM public.convocatoria_responses GROUP BY 2
UNION ALL SELECT 'attendance.status', status, count(*) FROM public.attendance GROUP BY 2
UNION ALL SELECT 'matches.status', status, count(*) FROM public.matches GROUP BY 2;

SELECT head_profile_id, count(*) FROM public.families_meta
 WHERE head_profile_id IS NOT NULL GROUP BY 1 HAVING count(*) > 1;   -- debe dar 0 filas
```

> **SQL completo:** [`supabase/pendientes/M3_integridad.sql`](./supabase/pendientes/M3_integridad.sql). Se movió a un fichero (2026-12-07) para tener una sola copia; el fichero es la versión vigente e incluye los ajustes hechos al implementar el código (ver nota de estado arriba).

**Comprobación:** `SELECT conname FROM pg_constraint WHERE conname LIKE '%_check' AND NOT convalidated;` debe dar 0 filas.

### 5.7 M4 — Endurecimiento de seguridad (S-01…S-05, S-07, S-08, S-09, S-11, S-16, B-14)

> Compatible con el código de las Fases 1 y 2. Antes de aplicarla, borrar a mano las políticas «extra» detectadas en 5.1.5 sobre `payments`, `registrations`, `players`, `private_messages`, `team_messages`, `convocatorias`, `attendance` y `matches`.

> **SQL completo:** [`supabase/pendientes/M4_seguridad.sql`](./supabase/pendientes/M4_seguridad.sql). Se movió a un fichero (2026-12-07) para tener una sola copia; el fichero es la versión vigente e incluye los ajustes hechos al implementar el código (ver nota de estado arriba).

**Comprobación:** ejecutar las pruebas de §5.12 (bloque M4). Comprobar también en la app que, como familia, el avatar, la subida de la ficha federativa, la subida de justificantes y el chat siguen funcionando.

### 5.8 M5 — Funcionalidades nuevas en BD (I-01, I-04, S-06, S-10, P1, P2, P5)

> **SQL completo:** [`supabase/pendientes/M5_funcionalidades.sql`](./supabase/pendientes/M5_funcionalidades.sql). Se movió a un fichero (2026-12-07) para tener una sola copia; el fichero es la versión vigente e incluye los ajustes hechos al implementar el código (ver nota de estado arriba).

**Opcional (purga automática diaria):** en el dashboard, Database → Extensions → activar `pg_cron`. Después:
```sql
SELECT cron.schedule('purge-temp-passwords', '15 3 * * *',
  $$UPDATE public.provisioned_credentials SET temp_password = NULL
     WHERE temp_password IS NOT NULL AND expires_at < now()$$);
```

**Comprobación:** pruebas de §5.12 (bloque M5).

### 5.9 Configuración fuera de SQL (dashboard)

1. **Primer administrador.** Tras M4 ya no hay puerta trasera, así que se asigna a mano en el editor SQL:
   ```sql
   INSERT INTO public.user_roles (user_id, role)
   SELECT id, 'admin' FROM auth.users WHERE email = 'ADMIN_EMAIL'
   ON CONFLICT (user_id, role) DO NOTHING;
   ```
   Comprobar que **nadie más** tiene el rol admin: `SELECT u.email FROM public.user_roles r JOIN auth.users u ON u.id = r.user_id WHERE r.role = 'admin';`.
2. **Auth → Providers → Email:**
   - Activar **«Confirm email»**. Es imprescindible: `handle_new_user` vincula familias por `head_email` (P10).
   - Longitud mínima de contraseña: **8** (coincide con el formulario).
   - Activar **«Leaked password protection»**, si el plan de Supabase la incluye.
3. **Auth → URL Configuration:** *Site URL* = dominio de producción. *Redirect URLs* = `https://<dominio>/`, `https://<dominio>/reset-password` y las URLs de *preview* de Vercel que se usen.
4. **Auth → Rate Limits:** revisar los límites de inicio de sesión, alta y recuperación (S-22).
5. **Cuota senior (B-23):** desde la app, Admin → «Cuotas y pagos» → Configuración de cuotas → Senior = 170 / 100 / 50 / 50. Es un dato, no requiere migración.
6. **Logo (D-10):** Admin → «Configuración» → subir el logo. Así `app_settings.logo_url` deja de apuntar al bucket `avatars`, que no está versionado.

### 5.10 Regenerar los tipos de TypeScript

```bash
bunx supabase gen types typescript --project-id <REF> --schema public > src/integrations/supabase/types.ts
bunx prettier --write src/integrations/supabase/types.ts
bunx tsc -p tsconfig.json --noEmit
```
Commit en la rama de la Fase 4. Desde aquí, **cualquier cambio de esquema exige regenerar los tipos en el mismo PR.**

### 5.11 Desplegar la Edge Function (código de la tarea 1.13)

```bash
bunx supabase functions deploy admin-provision-parents --project-ref <REF>
# Origen permitido para CORS (1.13):
bunx supabase secrets set ALLOWED_ORIGIN=https://<dominio-produccion> --project-ref <REF>
```
Si Supabase lo gestiona Lovable Cloud, comprobar en su panel si la función se despliega sola al sincronizar el repo. Si no, pedírselo.

**Comprobación:** desde «Cuentas de familias», crear una cuenta para dos hermanos. Debe salir **una** cuenta, con los dos jugadores en la misma familia y sus credenciales en la lista.

### 5.12 Pruebas de RLS (manuales en el editor SQL)

**Preparación.** Crear (desde la app) los usuarios de prueba **A** (familia con 1 hijo en el equipo T1), **B** (otra familia, hijo en T2), **C** (entrenador de T1) y **D** (admin). Anotar sus `id` (`SELECT id, email FROM auth.users`) y algún `payment.id` y `registration.id` de A.

**Plantilla** (simula una petición de un usuario; siempre termina en `ROLLBACK`):
```sql
BEGIN;
SELECT set_config('request.jwt.claims', json_build_object('sub', '<UID>', 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
-- … sentencia a probar …
ROLLBACK;
```

| # | Como | Sentencia | Resultado esperado | Cubre |
|---|---|---|---|---|
| 1 | A | `UPDATE public.payments SET status='paid' WHERE id='<PAY_A>';` | ERROR «No puedes cambiar el estado…» | S-03 |
| 2 | A | `UPDATE public.payments SET amount=0 WHERE id='<PAY_A>';` | ERROR «Solo puedes adjuntar…» | S-03 |
| 3 | A | `UPDATE public.payments SET receipt_url='<UID_A>/payments/x.pdf' WHERE id='<PAY_A>' RETURNING status;` | `pending` | S-03, B-02 |
| 4 | A | `UPDATE public.registrations SET photo_status='approved' WHERE id='<REG_A>';` | ERROR «Solo puedes aportar…» | S-04 |
| 5 | A | `UPDATE public.players SET team_id='<T2>' WHERE family_id='<FAM_A>';` | ERROR «Solo puedes cambiar la foto…» | S-05 |
| 6 | A | `SELECT public.set_self_registration_role('coach');` | ERROR «Rol de registro no permitido» | S-01 |
| 7 | A | `SELECT count(*) FROM public.team_messages WHERE team_id='<T2>';` | 0 | S-05 |
| 8 | A | `UPDATE public.private_messages SET message_text='x' WHERE receiver_family_id='<FAM_A>';` | ERROR «Solo se puede marcar…» | S-07 |
| 9 | A | `INSERT INTO public.team_messages(channel_type,team_id,sender_id,sender_name,message_text) VALUES ('family','<T1>','<UID_A>','Administración','hola') RETURNING sender_name;` | nombre real de A | S-08 |
| 10 | C | `DELETE FROM public.matches WHERE team_id='<T2>';` | `DELETE 0` | S-09 |
| 11 | C | `INSERT INTO public.convocatorias(team_id,date,created_by) VALUES ('<T2>',current_date,'<UID_C>');` | ERROR de RLS | S-09 |
| 12 | anon | `SET LOCAL ROLE anon; SELECT * FROM public.players;` | ERROR permiso o 0 filas | — |
| 13 | A | `SELECT * FROM public.family_pins;` | ERROR de permiso | S-06 |
| 14 | A | `SELECT public.complete_registration('{"adult_type":"coach", ...}'::jsonb);` con un usuario nuevo y sin registro | OK, rol sigue `family`, `requested_role='coach'` | S-01, P2 |
| 15 | A | `SELECT public.emit_season_fees('2026-2027', ARRAY['2026-09-15','2026-11-15','2027-02-15']::date[]);` | ERROR «Solo administradores» | I-01 |
| 16 | D | la misma que la 15 | entero > 0; repetirla da 0 | I-01 |
| **Tras M6** | | | | |
| 17 | A | `INSERT INTO public.players(full_name,family_id) VALUES ('x','<FAM_A>');` | ERROR de RLS | S-05 |
| 18 | C | `SELECT count(*) FROM public.players;` | solo los de T1 y doblados | S-12 |
| 19 | B | `SELECT count(*) FROM public.convocatorias WHERE team_id='<T1>';` | 0 | S-12 |

Guardar las sentencias en `supabase/tests/rls_manual.sql` para repetirlas. Cuando exista un proyecto de pruebas, automatizarlas (pgTAP o un script que haga `supabase db reset` y lance este fichero).

### 5.13 Marcha atrás

- Cada migración se ejecuta en una transacción: **si falla, no se aplica nada**. Corregir y repetir.
- Si una migración ya aplicada causa problemas en la app:
  1. **Opción rápida, solo porque los datos son de prueba:** restaurar la copia de 5.1.3 (`psql "<cadena de conexión>" -f backups/schema_….sql` y luego `-f backups/data_….sql` sobre una BD vacía), o hacer *Restore* desde el dashboard si el plan incluye backups.
  2. **Opción quirúrgica:** escribir una migración nueva que deshaga el cambio concreto (por ejemplo, `DROP TRIGGER payments_guard ON public.payments;`). **No editar** migraciones ya aplicadas.
- Si hace falta volver al código anterior, revertir el PR de la Fase 4 con un commit `revert`, **no** con `push --force`.

### 5.14 M6 — Cierre (aplicar **junto con** el despliegue de la Fase 4)

> **No aplicar hasta que la Fase 4 esté fusionada y lista para desplegar.** Esta migración elimina las vías antiguas que usa el código de las Fases 1 y 2.

> **SQL completo:** [`supabase/pendientes/M6_cierre.sql`](./supabase/pendientes/M6_cierre.sql). Se movió a un fichero (2026-12-07) para tener una sola copia; el fichero es la versión vigente e incluye los ajustes hechos al implementar el código (ver nota de estado arriba).

**Orden el día del cierre:**
1. Fusionar el PR de la Fase 4 (tipos regenerados incluidos).
2. Aplicar M6.
3. Desplegar en Vercel.
4. Ejecutar las pruebas 17-19 de §5.12 y la batería E2E (2.3).

---

## 6. Fase 4 — Código que depende de la Fase 3

> En una rama que se fusiona después de aplicar M1-M5 y regenerar los tipos (5.10). Se despliega a la vez que M6.

### 4.1 Nombre y apellidos en todas partes — S (requiere M1)
- `RegistrationFlow` y `PlayerImport`: volver a enviar `first_name` y `last_name`, ahora tipados y sin `as any`.
- Las vistas que separan `full_name` por espacios (`use-club-data`, listas) pasan a usar `first_name` y `last_name`.

### 4.2 Registro mediante `complete_registration` — M (requiere M5)
- `RegistrationFlow.submit`:
  1. Subir los ficheros (foto, DNI y firma) a la carpeta propia y obtener las **rutas**.
  2. **Una sola llamada** `supabase.rpc("complete_registration", { _payload })`.
  3. `reloadFamily()`.
- El formulario vuelve a ofrecer «Entrenador» y «Staff», presentados como **solicitud**: «El club revisará tu solicitud».
- **Paso 2:** si la familia ya tiene hijos (cuenta provisionada), se muestran marcados como «ya registrados» y se envían como `existing_player_id` (B-11).
- **Equipo:** el desplegable pasa a ser «Equipo solicitado» (P1).
- Si falla la subida de ficheros, no se llama al RPC. Si falla el RPC, se informa y se puede reintentar sin duplicar nada.
- **Inicio:** si el registro del usuario tiene `requested_role` de coach o staff y aún no tiene ese rol, mostrar el aviso «Solicitud de rol pendiente de aprobación».

### 4.3 Solicitudes de equipo y de rol para el admin — M (requiere M5)
- `PlayerTeamAssignment` (o una pestaña «Solicitudes»): lista de `registrations.requested_team_id` cuyo jugador no tiene equipo o tiene otro, con los botones «Asignar» (actualiza `players.team_id` e inserta en `player_teams`) y «Descartar».
- `RoleManager`: insignia «Solicita: Entrenador/Staff» a partir de `registrations.requested_role`, con un botón que añade el rol y retira `family` si no tiene hijos.

### 4.4 Chat de equipo para senior — S (requiere M2)
`Chats.tsx`: para `senior`, añadir `team-<id>` de sus equipos no U12 (vía `selfPlayerId`, `players.team_id` y `player_teams`).

### 4.5 PIN seguro — M (requiere M5 y M6)
- `auth-context.tsx`: **eliminar** `ADULT_PIN` y la lectura de `adult_pin`. `selectAdult(pin)` pasa a ser asíncrono y llama a `verify_adult_pin`:
  - `ok` → entra.
  - `not_set` → pantalla «Crea tu PIN» que llama a `set_adult_pin`.
  - `locked` → «Demasiados intentos, espera 5 minutos».
- En el perfil de adulto: «Cambiar PIN» (actual + nuevo).
- `RoleManager` o «Miembros» (admin): «Restablecer PIN» de una familia (`reset_adult_pin`).
- Quitar el `1234` de `MANUAL_USUARIO.md`.

### 4.6 Cuotas: emisión y pago único — M (requiere M5)
- `PaymentsAdmin`: tarjeta «Emitir cuotas de temporada» con temporada (`2026-2027`), las 3 fechas límite (precargadas a partir de `fee_schedules.deadline_n` y el año), selección opcional de jugadores, y llamada a `emit_season_fees`. Muestra cuántas se han emitido.
- `PaymentsAdmin`: filtros por temporada, estado y equipo, y exportación CSV.
- `PaymentsParent`: si hay tres plazos pendientes y sin justificante antes del primer vencimiento, botón «Cambiar a pago único (X €)» que llama a `choose_single_payment`.
- Agrupar las cuotas por jugador y temporada.

### 4.7 Convocatorias: doblados y vínculo con partido — S (requiere M3, M5 y M6)
- El selector de «doblar» se alimenta de `list_players_for_doubling(conv.id)`, no de la lectura de `players`.
- Al crear una convocatoria de tipo `match`: selector opcional de partido (`matches` del equipo) que se guarda en `match_id`. En la tarjeta, mostrar rival, hora y pabellón del partido (I-06).

### 4.8 Importador Excel de partidos — L (requiere M3 y la decisión P9)
- Necesita **un fichero real de GesDeportiva** para definir el mapeo de columnas.
- Librería: `read-excel-file` (ligera). Evitar el paquete `xlsx` de npm, que está abandonado y tiene vulnerabilidades conocidas.
- Previsualización con validación por fila (equipo reconocido, fecha válida) y `upsert(rows, { onConflict: "match_number" })` gracias al `UNIQUE` de M3.
- Activar el botón que hoy está deshabilitado en `MatchesManager.tsx:154`.

### 4.9 Credenciales provisionadas — S (requiere M5)
`FamilyProvisioning`: mostrar `expires_at`, ocultar las contraseñas caducadas y añadir el botón «Purgar caducadas» (`purge_expired_credentials`).

### 4.10 Anuncios con autor — S (requiere M4)
`NewsBoard`: usar `announcements.author_name` y quitar la consulta a `profiles`.

### 4.11 Limpieza final — S
- Borrar `src/lib/clubStore.ts` si aún queda algo.
- Borrar las referencias a `set_self_registration_role`.
- Ningún `as any` ni `as never` (`grep -rn "as any\|as never" src` sin resultados).
- Actualizar `PRODUCT_SPEC.md`, `ROADMAP.md` y `MANUAL_USUARIO.md`.

---

## 7. Fase 5 — Checklist previo al lanzamiento

1. **Purga de datos de prueba (D-04).** Revisar y ejecutar en el editor SQL. Ajustar los filtros a las cuentas de prueba reales:
   ```sql
   BEGIN;
   -- Partidos, clasificaciones y eventos sembrados
   DELETE FROM public.matches   WHERE id::text LIKE 'd0000000-0000-0000-0000-%';
   DELETE FROM public.standings WHERE team_id IN ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222');
   DELETE FROM public.club_events;
   -- Familias y jugadores sembrados (los players caen en cascada)
   DELETE FROM public.families_meta WHERE id IN ('f0000000-0000-0000-0000-000000000001','f0000000-0000-0000-0000-000000000002');
   -- Equipos sembrados (solo si no se usan de verdad)
   DELETE FROM public.teams WHERE id IN ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222');
   -- Usuarios de prueba: listar primero y borrar uno a uno desde Auth → Users
   SELECT id, email, created_at FROM auth.users ORDER BY created_at;
   COMMIT;
   ```
   - Vaciar las carpetas de prueba del bucket `player-docs` (Storage → player-docs).
2. **Semillas para desarrollo.** Mover las semillas a `supabase/seed.sql`, que solo se usa con `supabase db reset` en local. Las migraciones históricas no se editan. Para que un entorno nuevo de producción quede limpio, se aplica el script anterior después de `db push`.
3. **Administradores:** solo las cuentas previstas (5.9.1).
4. **Pruebas de RLS 1-19 en verde** y E2E en verde.
5. **Vercel:** preset `vercel`, variables de entorno, cabeceras de seguridad (2.2), dominio y HTTPS.
6. **Auth:** confirmación de email activada, URLs de redirección y límites de intentos (5.9).
7. **Privacidad y RGPD (S-12):**
   - Texto informativo y política de privacidad enlazados en el registro.
   - Base legal para tratar datos de menores.
   - Plazo de conservación de documentos y procedimiento de baja: borrado de la cuenta → `registrations` en cascada, más el borrado manual de su carpeta en Storage.
   - Que el responsable del tratamiento (el club) lo valide.
8. **Copias de seguridad:** confirmar que el plan de Supabase incluye backups diarios, o programar `supabase db dump`.
9. **Monitorización:** revisar los logs de Supabase (Auth y API) la primera semana y valorar Sentry en el frontend (Q-10).
10. **Documentación:** `PRODUCT_SPEC.md` con fecha y rama actualizadas, `ROADMAP.md` sin pendientes que ya estén cerrados, y `MANUAL_USUARIO.md` coherente (PIN, solicitudes de rol, pago único).

---

## 8. Trazabilidad auditoría → tareas

| Hallazgo | Tareas |
|---|---|
| S-01 | 1.6, M4 §3, M5 §2, M6 §1, 4.2, 4.3 |
| S-02 | M4 §2, 5.9.1 |
| S-03 | M4 §4 |
| S-04 | M4 §5, 1.12 |
| S-05 | M4 §6, M5 §2, M6 §1, 4.2, 4.3 |
| S-06 | M5 §3, M6 §4, 4.5 |
| S-07 | M4 §8 |
| S-08 | M4 §9 |
| S-09 | M4 §11 |
| S-10 | M5 §6, 4.9 |
| S-11 | M4 §13 |
| S-12 | M6 §2-3, 7.7 |
| S-13 | M5 §2, 4.3, 5.9.2 |
| S-14 | 1.13, 5.11 |
| S-15 | 1.14 |
| S-16 | M4 §12 |
| S-17 | 2.5 |
| S-18 | 1.14, 2.1 |
| S-19 | 2.2 |
| S-20 | 1.13, 5.11 |
| S-21 | 1.14 |
| S-22 | 5.9.4 |
| B-01 | 1.2, M1, 4.1 |
| B-02 | 1.3, M4 §4 |
| B-03 | M5 §2, 4.2 |
| B-04 | 1.5 |
| B-05 | 1.8, M2 §5, 4.4 |
| B-06 | 1.8 |
| B-07 | 1.7 |
| B-08 | 1.3 |
| B-09 | 1.11 |
| B-10 | 1.9, M2 |
| B-11 | 4.2 |
| B-12 | 1.10 |
| B-13 | 1.9 |
| B-14 | M4 §10, 4.10 |
| B-15 | 1.11 |
| B-16 | 1.11 |
| B-17 | 1.15 |
| B-18 | 1.8, 1.15 |
| B-19 | 1.8, 1.15 |
| B-20 | 1.15 |
| B-21 | 1.17, M3 §3, M5 §2 |
| B-22 | 1.12 |
| B-23 | 5.9.5 |
| I-01 | M5 §4, 4.6 |
| I-02 | 1.16 |
| I-03 | 1.12 |
| I-04 | M5 §3, 4.5 |
| I-05 | M3 §4, 4.8 |
| I-06 | M3 §5, 4.7 |
| I-07 | 1.15 |
| I-08 | 1.15 |
| I-09 | 1.15, 4.11 |
| I-10 | Fuera de alcance (ROADMAP) |
| I-11 | Fuera de alcance; fase posterior (Edge Function más proveedor de email o push) |
| I-12 | 1.14 |
| D-01 | 5.1, M1 |
| D-02 | 5.3 |
| D-03 | 5.1.1 |
| D-04 | 7.1, 7.2 |
| D-05 | M2 |
| D-06 | M3 §1-2 |
| D-07 | M3 §3 |
| D-08 | M1 §6 |
| D-09 | 1.15 |
| D-10 | 5.9.6 |
| D-11 | M3 §6 |
| D-12 | Sin acción |
| Q-01 | 1.1, 1.2, 2.1 |
| Q-02 | 2.2 |
| Q-03 | 1.2, 4.11 |
| Q-04 | 2.3, 5.12 |
| Q-05 | 2.7, 4.11 |
| Q-06 | 2.4 |
| Q-07 | 2.5 |
| Q-08 | 2.6 |
| Q-09 | 1.15 |
| Q-10 | 1.8, 1.15, 7.9 |
| Q-11 | 1.18 |
| Q-12 | 1.1 |
| Q-13 | 2.5 |
| Q-14 | Sin acción (correcto) |
| Q-15 | Sin acción |
| Q-16 | Sin acción (lo fija Lovable) |
| Q-17 | 5.10, scripts `db:types` en `package.json` |
| Q-18 | 1.14, 7.9 |
