# Plan técnico de remediación — SBT Maspalomas App

- **Fecha:** 2026-12-07
- **Base:** [`AUDITORIA.md`](./AUDITORIA.md). Los identificadores (S-xx, B-xx, I-xx, D-xx, Q-xx) remiten a sus hallazgos.
- **Contexto:** la app **no está en producción**, y los datos actuales son de prueba (placeholders). Eso simplifica mucho:
  - No hace falta migrar ni conservar datos reales. Las limpiezas pueden ser agresivas.
  - Lo que en la auditoría era «contención urgente» pasa a ser **requisito previo al lanzamiento** (Fase 5).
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
1. En Vercel → Deployments → abrir el último build → buscar en el log `preset`. Si dice `cloudflare-module`, el despliegue no está usando el preset de Vercel.
2. Vercel → Project Settings → Environment Variables: añadir **`NITRO_PRESET=vercel`**. Nitro respeta esa variable, así que no hay que tocar `vite.config.ts` (gestionado por Lovable).
3. En la misma pantalla, comprobar que existen `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` y, **para SSR**, `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` (`client.ts` las lee en el servidor; `/auth` se renderiza en servidor y lee el logo).
4. Volver a desplegar. El log debe mostrar el preset `vercel` y `/auth` debe cargar sin errores 500.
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

1. **Confirmar el proyecto correcto (D-03).** En el dashboard, comprobar que el proyecto `REF` es el que usa la app. Corregir `supabase/config.toml` → `project_id = "<REF>"` en un PR. Hoy pone `yudkyfqlcsvybzlbhwyn`, que **no** coincide.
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

```sql
-- =============================================================================
-- M1 · Deriva de esquema + nombre/apellidos separados + código de referencia
-- ADITIVO e IDEMPOTENTE.
-- =============================================================================

-- 1. Columnas que existen en la BD real pero no estaban versionadas.
ALTER TABLE public.families_meta ADD COLUMN IF NOT EXISTS adult_pin text;
ALTER TABLE public.profiles      ADD COLUMN IF NOT EXISTS phone text;

-- 2. Nombre y apellidos separados (players y profiles).
ALTER TABLE public.players  ADD COLUMN IF NOT EXISTS first_name text;
ALTER TABLE public.players  ADD COLUMN IF NOT EXISTS last_name  text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS first_name text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_name  text;

-- 3. Partición "Nombre Apellidos" (1ª palabra = nombre, resto = apellidos).
CREATE OR REPLACE FUNCTION public.split_full_name(_full text, OUT first_name text, OUT last_name text)
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT NULLIF(split_part(btrim(_full), ' ', 1), ''),
         NULLIF(btrim(substr(btrim(_full), length(split_part(btrim(_full), ' ', 1)) + 1)), '')
$$;

-- 4. Backfill.
UPDATE public.players
   SET first_name = (public.split_full_name(full_name)).first_name,
       last_name  = (public.split_full_name(full_name)).last_name
 WHERE first_name IS NULL;

UPDATE public.profiles
   SET first_name = (public.split_full_name(full_name)).first_name,
       last_name  = (public.split_full_name(full_name)).last_name
 WHERE first_name IS NULL AND full_name IS NOT NULL;

-- 5. players.full_name se mantiene sincronizado con first_name/last_name
--    (y viceversa si el código antiguo solo envía full_name).
CREATE OR REPLACE FUNCTION public.players_sync_names()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE s record;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF COALESCE(btrim(NEW.first_name), '') <> '' THEN
      NEW.full_name := btrim(concat_ws(' ', btrim(NEW.first_name), NULLIF(btrim(NEW.last_name), '')));
    ELSE
      SELECT * INTO s FROM public.split_full_name(NEW.full_name);
      NEW.first_name := s.first_name;
      NEW.last_name  := s.last_name;
    END IF;
  ELSIF NEW.first_name IS DISTINCT FROM OLD.first_name OR NEW.last_name IS DISTINCT FROM OLD.last_name THEN
    NEW.full_name := btrim(concat_ws(' ', btrim(NEW.first_name), NULLIF(btrim(NEW.last_name), '')));
  ELSIF NEW.full_name IS DISTINCT FROM OLD.full_name THEN
    SELECT * INTO s FROM public.split_full_name(NEW.full_name);
    NEW.first_name := s.first_name;
    NEW.last_name  := s.last_name;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS players_sync_names ON public.players;
CREATE TRIGGER players_sync_names
  BEFORE INSERT OR UPDATE ON public.players
  FOR EACH ROW EXECUTE FUNCTION public.players_sync_names();

-- 6. Código de referencia: usa nombre/apellidos y garantiza unicidad (D-08).
CREATE OR REPLACE FUNCTION public.compute_family_reference_code(_family_id uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE base text; candidate text; n int := 1;
BEGIN
  SELECT COALESCE(p.first_name, split_part(p.full_name, ' ', 1)) || '.' ||
         COALESCE(NULLIF(left(COALESCE(p.last_name, split_part(p.full_name, ' ', 2)), 1), ''), 'X') || '-' ||
         to_char(p.birth_date, 'YY')
    INTO base
    FROM public.players p
   WHERE p.family_id = _family_id AND p.birth_date IS NOT NULL
   ORDER BY p.birth_date, p.created_at
   LIMIT 1;
  IF base IS NULL THEN RETURN NULL; END IF;
  candidate := base;
  WHILE EXISTS (SELECT 1 FROM public.families_meta WHERE reference_code = candidate AND id <> _family_id) LOOP
    n := n + 1;
    candidate := base || '-' || n;
  END LOOP;
  RETURN candidate;
END $$;

-- Refresca la familia nueva Y la antigua cuando un jugador cambia de familia.
CREATE OR REPLACE FUNCTION public.refresh_family_reference_code()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE fid uuid;
BEGIN
  FOREACH fid IN ARRAY ARRAY[
    CASE WHEN TG_OP <> 'DELETE' THEN NEW.family_id END,
    CASE WHEN TG_OP <> 'INSERT' THEN OLD.family_id END
  ] LOOP
    IF fid IS NOT NULL THEN
      UPDATE public.families_meta
         SET reference_code = public.compute_family_reference_code(fid)
       WHERE id = fid;
    END IF;
  END LOOP;
  RETURN NULL;
END $$;

-- Solo se dispara cuando cambian columnas que influyen en el código.
DROP TRIGGER IF EXISTS players_refresh_reference_code ON public.players;
CREATE TRIGGER players_refresh_reference_code
  AFTER INSERT OR DELETE OR UPDATE OF family_id, birth_date, first_name, last_name, full_name
  ON public.players
  FOR EACH ROW EXECUTE FUNCTION public.refresh_family_reference_code();
```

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

```sql
-- =============================================================================
-- M2 · players.team_id y coach_teams.team_id: text → uuid con FK.
-- Normaliza los valores heredados (nombres de equipo), rellena player_teams y
-- reescribe el control de acceso a chats para uuid + multi-equipo + senior.
-- =============================================================================

-- 1. players.team_id: nombres de equipo heredados → uuid del equipo.
UPDATE public.players p
   SET team_id = t.id::text
  FROM public.teams t
 WHERE p.team_id IS NOT NULL
   AND p.team_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   AND lower(btrim(p.team_id)) = lower(btrim(t.name));

-- Lo que no se puede resolver queda sin equipo (datos de prueba).
UPDATE public.players
   SET team_id = NULL
 WHERE team_id IS NOT NULL
   AND (team_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        OR NOT EXISTS (SELECT 1 FROM public.teams t WHERE t.id::text = players.team_id));

-- 2. coach_teams.team_id: mismo tratamiento, evitando duplicados.
DELETE FROM public.coach_teams c USING public.teams t
 WHERE c.team_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   AND lower(btrim(c.team_id)) = lower(btrim(t.name))
   AND EXISTS (SELECT 1 FROM public.coach_teams c2 WHERE c2.user_id = c.user_id AND c2.team_id = t.id::text);

UPDATE public.coach_teams c
   SET team_id = t.id::text
  FROM public.teams t
 WHERE c.team_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   AND lower(btrim(c.team_id)) = lower(btrim(t.name));

DELETE FROM public.coach_teams
 WHERE team_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    OR NOT EXISTS (SELECT 1 FROM public.teams t WHERE t.id::text = coach_teams.team_id);

-- 3. Cambio de tipo + FK.
ALTER TABLE public.players     ALTER COLUMN team_id TYPE uuid USING team_id::uuid;
ALTER TABLE public.coach_teams ALTER COLUMN team_id TYPE uuid USING team_id::uuid;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'players_team_id_fkey') THEN
    ALTER TABLE public.players ADD CONSTRAINT players_team_id_fkey
      FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'coach_teams_team_id_fkey') THEN
    ALTER TABLE public.coach_teams ADD CONSTRAINT coach_teams_team_id_fkey
      FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 4. player_teams como fuente completa: todo equipo principal figura también aquí.
INSERT INTO public.player_teams (player_id, team_id)
SELECT id, team_id FROM public.players WHERE team_id IS NOT NULL
ON CONFLICT (player_id, team_id) DO NOTHING;

-- 5. Acceso a canales: uuid, multi-equipo (player_teams) y SENIOR (players.user_id).
--    Misma firma que antes para no romper las políticas existentes.
CREATE OR REPLACE FUNCTION public.user_can_access_team_channel(_user_id uuid, _team_id uuid, _channel text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN _channel = 'broadcast' THEN true
    WHEN public.has_role(_user_id, 'admin') THEN true
    WHEN _channel = 'admins'  THEN false
    WHEN _channel = 'coaches' THEN public.has_role(_user_id, 'coach')
    WHEN _channel = 'staff'   THEN public.has_role(_user_id, 'staff')
    WHEN _team_id IS NULL THEN false
    WHEN EXISTS (SELECT 1 FROM public.coach_teams ct
                  WHERE ct.user_id = _user_id AND ct.team_id = _team_id) THEN true
    -- Chat de familias: solo el adulto responsable de un jugador del equipo.
    WHEN _channel = 'family' THEN EXISTS (
      SELECT 1 FROM public.players p
      JOIN public.families_meta f ON f.id = p.family_id
      WHERE f.head_profile_id = _user_id
        AND (p.team_id = _team_id OR EXISTS (
              SELECT 1 FROM public.player_teams pt WHERE pt.player_id = p.id AND pt.team_id = _team_id)))
    -- Chat de equipo (no U12): responsable de un jugador del equipo o el propio jugador senior.
    WHEN _channel = 'team' THEN
      EXISTS (SELECT 1 FROM public.teams t
               WHERE t.id = _team_id AND COALESCE(t.age_category, 'U14+') <> 'U12')
      AND EXISTS (
        SELECT 1 FROM public.players p
        LEFT JOIN public.families_meta f ON f.id = p.family_id
        WHERE (f.head_profile_id = _user_id OR p.user_id = _user_id)
          AND (p.team_id = _team_id OR EXISTS (
                SELECT 1 FROM public.player_teams pt WHERE pt.player_id = p.id AND pt.team_id = _team_id)))
    ELSE false
  END;
$$;
```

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

```sql
-- =============================================================================
-- M3 · Integridad referencial y de catálogo, índices, partidos.
-- =============================================================================

-- 1. Limpiar huérfanos (datos de prueba) antes de crear las FK.
DELETE FROM public.registrations r
 WHERE r.user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = r.user_id);
UPDATE public.registrations r SET family_id = NULL
 WHERE family_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.families_meta f WHERE f.id = r.family_id);
UPDATE public.registrations r SET parent_registration_id = NULL
 WHERE parent_registration_id IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.registrations x WHERE x.id = r.parent_registration_id);
UPDATE public.payments p SET family_id = NULL
 WHERE family_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.families_meta f WHERE f.id = p.family_id);
UPDATE public.payments p SET player_id = NULL
 WHERE player_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.players x WHERE x.id = p.player_id);
UPDATE public.provisioned_credentials c SET family_id = NULL
 WHERE family_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.families_meta f WHERE f.id = c.family_id);

-- 2. Claves foráneas.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registrations_user_id_fkey') THEN
    ALTER TABLE public.registrations ADD CONSTRAINT registrations_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registrations_family_id_fkey') THEN
    ALTER TABLE public.registrations ADD CONSTRAINT registrations_family_id_fkey
      FOREIGN KEY (family_id) REFERENCES public.families_meta(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registrations_parent_registration_id_fkey') THEN
    ALTER TABLE public.registrations ADD CONSTRAINT registrations_parent_registration_id_fkey
      FOREIGN KEY (parent_registration_id) REFERENCES public.registrations(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_family_id_fkey') THEN
    ALTER TABLE public.payments ADD CONSTRAINT payments_family_id_fkey
      FOREIGN KEY (family_id) REFERENCES public.families_meta(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_player_id_fkey') THEN
    ALTER TABLE public.payments ADD CONSTRAINT payments_player_id_fkey
      FOREIGN KEY (player_id) REFERENCES public.players(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'provisioned_credentials_family_id_fkey') THEN
    ALTER TABLE public.provisioned_credentials ADD CONSTRAINT provisioned_credentials_family_id_fkey
      FOREIGN KEY (family_id) REFERENCES public.families_meta(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 3. Catálogos (CHECK). Se crean NOT VALID y se validan después para que el
--    error, si lo hay, sea explícito.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_status_check') THEN
    ALTER TABLE public.payments ADD CONSTRAINT payments_status_check
      CHECK (status IN ('pending','paid','rejected')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registrations_type_check') THEN
    ALTER TABLE public.registrations ADD CONSTRAINT registrations_type_check
      CHECK (type IN ('adult','minor')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registrations_doc_type_check') THEN
    ALTER TABLE public.registrations ADD CONSTRAINT registrations_doc_type_check
      CHECK (doc_type IS NULL OR doc_type IN ('DNI','NIE','Pasaporte','DNI tutor')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registrations_statuses_check') THEN
    ALTER TABLE public.registrations ADD CONSTRAINT registrations_statuses_check CHECK (
      (doc_status        IS NULL OR doc_status        IN ('pending','approved','rejected')) AND
      (photo_status      IS NULL OR photo_status      IN ('pending','approved','rejected')) AND
      (dni_front_status  IS NULL OR dni_front_status  IN ('pending','approved','rejected')) AND
      (dni_back_status   IS NULL OR dni_back_status   IN ('pending','approved','rejected')) AND
      (signature_status  IS NULL OR signature_status  IN ('pending','approved','rejected')) AND
      (federativa_status IS NULL OR federativa_status IN ('pending','approved','rejected'))
    ) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'convocatorias_type_check') THEN
    ALTER TABLE public.convocatorias ADD CONSTRAINT convocatorias_type_check
      CHECK (type IN ('training','match')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'convocatoria_responses_status_check') THEN
    ALTER TABLE public.convocatoria_responses ADD CONSTRAINT convocatoria_responses_status_check
      CHECK (status IN ('pending','confirmed','problem')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attendance_status_check') THEN
    ALTER TABLE public.attendance ADD CONSTRAINT attendance_status_check CHECK (
      status IN ('present','late','absent')
      AND (absent_reason IS NULL OR absent_reason IN ('justified','unjustified'))
    ) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'matches_status_check') THEN
    ALTER TABLE public.matches ADD CONSTRAINT matches_status_check
      CHECK (status IN ('scheduled','played','cancelled')) NOT VALID;
  END IF;
END $$;

ALTER TABLE public.payments               VALIDATE CONSTRAINT payments_status_check;
ALTER TABLE public.registrations          VALIDATE CONSTRAINT registrations_type_check;
ALTER TABLE public.registrations          VALIDATE CONSTRAINT registrations_doc_type_check;
ALTER TABLE public.registrations          VALIDATE CONSTRAINT registrations_statuses_check;
ALTER TABLE public.convocatorias          VALIDATE CONSTRAINT convocatorias_type_check;
ALTER TABLE public.convocatoria_responses VALIDATE CONSTRAINT convocatoria_responses_status_check;
ALTER TABLE public.attendance             VALIDATE CONSTRAINT attendance_status_check;
ALTER TABLE public.matches                VALIDATE CONSTRAINT matches_status_check;

-- 4. matches.match_number: UNIQUE real (no parcial) para que PostgREST pueda
--    hacer upsert ON CONFLICT (match_number). Los NULL no colisionan entre sí.
DROP INDEX IF EXISTS public.matches_match_number_key;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'matches_match_number_unique') THEN
    ALTER TABLE public.matches ADD CONSTRAINT matches_match_number_unique UNIQUE (match_number);
  END IF;
END $$;

-- 5. Convocatoria ↔ partido (I-06).
ALTER TABLE public.convocatorias
  ADD COLUMN IF NOT EXISTS match_id uuid REFERENCES public.matches(id) ON DELETE SET NULL;

-- 6. Índices para las subconsultas de RLS y las consultas frecuentes.
CREATE INDEX IF NOT EXISTS players_family_id_idx              ON public.players(family_id);
CREATE INDEX IF NOT EXISTS players_team_id_idx                ON public.players(team_id);
CREATE INDEX IF NOT EXISTS coach_teams_team_idx               ON public.coach_teams(team_id);
CREATE INDEX IF NOT EXISTS convocatoria_responses_player_idx  ON public.convocatoria_responses(player_id);
CREATE INDEX IF NOT EXISTS convocatorias_team_date_idx        ON public.convocatorias(team_id, date);
CREATE INDEX IF NOT EXISTS convocatorias_match_idx            ON public.convocatorias(match_id);
-- Una familia por adulto responsable (loadFamily usa maybeSingle()).
CREATE UNIQUE INDEX IF NOT EXISTS families_meta_head_profile_unique
  ON public.families_meta(head_profile_id) WHERE head_profile_id IS NOT NULL;
```

**Comprobación:** `SELECT conname FROM pg_constraint WHERE conname LIKE '%_check' AND NOT convalidated;` debe dar 0 filas.

### 5.7 M4 — Endurecimiento de seguridad (S-01…S-05, S-07, S-08, S-09, S-11, S-16, B-14)

> Compatible con el código de las Fases 1 y 2. Antes de aplicarla, borrar a mano las políticas «extra» detectadas en 5.1.5 sobre `payments`, `registrations`, `players`, `private_messages`, `team_messages`, `convocatorias`, `attendance` y `matches`.

```sql
-- =============================================================================
-- M4 · Endurecimiento de seguridad.
-- =============================================================================

-- 0. RLS activada en todas las tablas de la app (por si se desactivó a mano).
ALTER TABLE public.payments               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registrations          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.families_meta          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.private_messages       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_messages          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.convocatorias          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.convocatoria_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_teams           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_teams            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment_sizes        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements          ENABLE ROW LEVEL SECURITY;

-- 1. Helpers de autorización.
-- Contexto privilegiado: service_role (Edge Functions), editor SQL (sin JWT) o admin.
-- `anon` NO es privilegiado aunque no tenga auth.uid().
CREATE OR REPLACE FUNCTION public.is_privileged_context()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', 'service_role') = 'service_role'
      OR public.has_role(auth.uid(), 'admin')
$$;

CREATE OR REPLACE FUNCTION public.is_coach_of(_team_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _team_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.coach_teams WHERE user_id = auth.uid() AND team_id = _team_id)
$$;

CREATE OR REPLACE FUNCTION public.can_manage_team(_team_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'admin')
      OR (public.has_role(auth.uid(), 'coach') AND public.is_coach_of(_team_id))
$$;

CREATE OR REPLACE FUNCTION public.can_manage_convocatoria(_conv uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.convocatorias c
                  WHERE c.id = _conv AND public.can_manage_team(c.team_id))
$$;

-- ¿El usuario es responsable del jugador o es el propio jugador (senior)?
CREATE OR REPLACE FUNCTION public.owns_player(_player uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.players p
    LEFT JOIN public.families_meta f ON f.id = p.family_id
    WHERE p.id = _player AND (p.user_id = auth.uid() OR f.head_profile_id = auth.uid()))
$$;

-- ¿El usuario tiene algún jugador (hijo o él mismo) en ese equipo?
CREATE OR REPLACE FUNCTION public.has_player_in_team(_team_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.players p
    LEFT JOIN public.families_meta f ON f.id = p.family_id
    WHERE (p.user_id = auth.uid() OR f.head_profile_id = auth.uid())
      AND (p.team_id = _team_id OR EXISTS (
            SELECT 1 FROM public.player_teams pt WHERE pt.player_id = p.id AND pt.team_id = _team_id)))
$$;

-- ¿El entrenador "ve" a este jugador? (de sus equipos o doblado en sus convocatorias)
CREATE OR REPLACE FUNCTION public.coach_sees_player(_player uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.players p WHERE p.id = _player AND public.is_coach_of(p.team_id))
      OR EXISTS (SELECT 1 FROM public.player_teams pt WHERE pt.player_id = _player AND public.is_coach_of(pt.team_id))
      OR EXISTS (SELECT 1 FROM public.convocatoria_extra_players e
                 JOIN public.convocatorias c ON c.id = e.convocatoria_id
                 WHERE e.player_id = _player AND public.is_coach_of(c.team_id))
$$;

-- Ruta de un objeto de player-docs a partir del valor guardado (URL antigua o ruta).
CREATE OR REPLACE FUNCTION public.player_doc_path(_stored text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN _stored IS NULL THEN NULL
    WHEN position('/player-docs/' IN _stored) > 0
      THEN split_part(substr(_stored, position('/player-docs/' IN _stored) + length('/player-docs/')), '?', 1)
    ELSE ltrim(_stored, '/')
  END
$$;

DO $$
DECLARE fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.is_privileged_context()', 'public.is_coach_of(uuid)', 'public.can_manage_team(uuid)',
    'public.can_manage_convocatoria(uuid)', 'public.owns_player(uuid)', 'public.has_player_in_team(uuid)',
    'public.coach_sees_player(uuid)', 'public.player_doc_path(text)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', fn);
  END LOOP;
END $$;

-- 2. S-02 · Sin puerta trasera de admin: todo alta nueva es 'family'.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, first_name, last_name, username)
  VALUES (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'first_name',
    new.raw_user_meta_data->>'last_name',
    new.raw_user_meta_data->>'username'
  );
  -- Los administradores se asignan a mano (ver §5.9). Nunca por email.
  INSERT INTO public.user_roles (user_id, role) VALUES (new.id, 'family');
  UPDATE public.families_meta
     SET head_profile_id = new.id
   WHERE head_email = new.email AND head_profile_id IS NULL;
  RETURN new;
END $$;

-- 3. S-01 · El autoregistro solo puede elegir family/senior y nunca rebajar roles del club.
CREATE OR REPLACE FUNCTION public.set_self_registration_role(_role text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _role NOT IN ('family', 'senior') THEN
    RAISE EXCEPTION 'Rol de registro no permitido: %', _role USING ERRCODE = '42501';
  END IF;
  IF public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coach')
     OR public.has_role(auth.uid(), 'staff') THEN
    RAISE EXCEPTION 'Tu rol lo gestiona el club' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.user_roles
   WHERE user_id = auth.uid() AND role::text IN ('family', 'senior', 'parent', 'player');
  INSERT INTO public.user_roles (user_id, role)
  VALUES (auth.uid(), _role::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;
END $$;

-- 4. S-03 · Cuotas: el no-admin solo adjunta justificante (vuelve a 'pending').
CREATE OR REPLACE FUNCTION public.payments_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.is_privileged_context() THEN RETURN NEW; END IF;
  IF (to_jsonb(NEW) - 'receipt_url' - 'status') IS DISTINCT FROM (to_jsonb(OLD) - 'receipt_url' - 'status') THEN
    RAISE EXCEPTION 'Solo puedes adjuntar el justificante de pago' USING ERRCODE = '42501';
  END IF;
  IF NEW.receipt_url IS DISTINCT FROM OLD.receipt_url THEN
    IF OLD.status = 'paid' THEN
      RAISE EXCEPTION 'Esta cuota ya está pagada' USING ERRCODE = '42501';
    END IF;
    IF NEW.receipt_url IS NOT NULL
       AND public.player_doc_path(NEW.receipt_url) NOT LIKE auth.uid()::text || '/%' THEN
      RAISE EXCEPTION 'Ruta de justificante no válida' USING ERRCODE = '42501';
    END IF;
    NEW.status := 'pending';
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'No puedes cambiar el estado de una cuota' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS payments_guard ON public.payments;
CREATE TRIGGER payments_guard BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.payments_guard();

-- 5. S-04 · Registros: el no-admin no fija estados; solo aporta/sustituye ficheros,
--    y cada fichero nuevo vuelve a 'pending'. Un documento aprobado no se toca.
CREATE OR REPLACE FUNCTION public.registrations_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  allowed text[] := ARRAY['photo_url','dni_front_url','dni_back_url','signature_url','federativa_pdf_url'];
  d record;
  new_url text;
BEGIN
  IF public.is_privileged_context() THEN RETURN NEW; END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.user_id           := auth.uid();
    NEW.doc_status        := 'pending';
    NEW.photo_status      := NULL;
    NEW.dni_front_status  := NULL;
    NEW.dni_back_status   := NULL;
    NEW.signature_status  := NULL;
    NEW.federativa_status := CASE WHEN NEW.federativa_pdf_url IS NULL THEN NULL ELSE 'pending' END;
    NEW.reject_reason     := NULL;
    RETURN NEW;
  END IF;

  IF (to_jsonb(NEW) - allowed) IS DISTINCT FROM (to_jsonb(OLD) - allowed) THEN
    RAISE EXCEPTION 'Solo puedes aportar o sustituir documentos' USING ERRCODE = '42501';
  END IF;

  FOR d IN SELECT * FROM (VALUES
      ('photo_url', 'photo_status'), ('dni_front_url', 'dni_front_status'),
      ('dni_back_url', 'dni_back_status'), ('signature_url', 'signature_status'),
      ('federativa_pdf_url', 'federativa_status')) AS v(url_col, status_col)
  LOOP
    new_url := to_jsonb(NEW) ->> d.url_col;
    IF new_url IS DISTINCT FROM (to_jsonb(OLD) ->> d.url_col) THEN
      IF (to_jsonb(OLD) ->> d.status_col) = 'approved' THEN
        RAISE EXCEPTION 'Ese documento ya está aprobado' USING ERRCODE = '42501';
      END IF;
      IF new_url IS NOT NULL AND public.player_doc_path(new_url) NOT LIKE auth.uid()::text || '/%' THEN
        RAISE EXCEPTION 'Ruta de documento no válida' USING ERRCODE = '42501';
      END IF;
      NEW := jsonb_populate_record(NEW, jsonb_build_object(d.status_col, 'pending'));
      NEW.doc_status := 'pending';
    END IF;
  END LOOP;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS registrations_guard ON public.registrations;
CREATE TRIGGER registrations_guard BEFORE INSERT OR UPDATE ON public.registrations
  FOR EACH ROW EXECUTE FUNCTION public.registrations_guard();

-- 6. S-05 (parte) · Jugadores: el no-admin solo cambia el avatar.
CREATE OR REPLACE FUNCTION public.players_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.is_privileged_context() THEN RETURN NEW; END IF;
  IF (to_jsonb(NEW) - 'avatar_url' - 'updated_at') IS DISTINCT FROM (to_jsonb(OLD) - 'avatar_url' - 'updated_at') THEN
    RAISE EXCEPTION 'Solo puedes cambiar la foto de perfil del jugador' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS players_guard ON public.players;
CREATE TRIGGER players_guard BEFORE UPDATE ON public.players
  FOR EACH ROW EXECUTE FUNCTION public.players_guard();

-- 7. Perfiles: el usuario no cambia email/username/id por PostgREST.
CREATE OR REPLACE FUNCTION public.profiles_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE allowed text[] := ARRAY['full_name','first_name','last_name','phone','avatar_url','updated_at'];
BEGIN
  IF public.is_privileged_context() THEN RETURN NEW; END IF;
  IF (to_jsonb(NEW) - allowed) IS DISTINCT FROM (to_jsonb(OLD) - allowed) THEN
    RAISE EXCEPTION 'Campo de perfil no editable' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS profiles_guard ON public.profiles;
CREATE TRIGGER profiles_guard BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_guard();

-- 8. S-07 · Mensajes privados: solo se puede marcar como leído (también el admin).
CREATE OR REPLACE FUNCTION public.private_messages_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF (to_jsonb(NEW) - 'is_read') IS DISTINCT FROM (to_jsonb(OLD) - 'is_read') THEN
    RAISE EXCEPTION 'Solo se puede marcar el mensaje como leído' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS private_messages_guard ON public.private_messages;
CREATE TRIGGER private_messages_guard BEFORE UPDATE ON public.private_messages
  FOR EACH ROW EXECUTE FUNCTION public.private_messages_guard();

-- 9. S-08 · El nombre del remitente lo pone el servidor.
CREATE OR REPLACE FUNCTION public.team_messages_set_sender()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n text;
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.sender_id := auth.uid();
    SELECT NULLIF(btrim(full_name), '') INTO n FROM public.profiles WHERE id = auth.uid();
    NEW.sender_name := COALESCE(n, 'Usuario');
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS team_messages_set_sender ON public.team_messages;
CREATE TRIGGER team_messages_set_sender BEFORE INSERT ON public.team_messages
  FOR EACH ROW EXECUTE FUNCTION public.team_messages_set_sender();

-- 10. B-14 · Nombre del autor de los anuncios, legible por todos.
ALTER TABLE public.announcements ADD COLUMN IF NOT EXISTS author_name text;
CREATE OR REPLACE FUNCTION public.announcements_set_author()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.author_id := auth.uid();
    SELECT full_name INTO NEW.author_name FROM public.profiles WHERE id = auth.uid();
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS announcements_set_author ON public.announcements;
CREATE TRIGGER announcements_set_author BEFORE INSERT ON public.announcements
  FOR EACH ROW EXECUTE FUNCTION public.announcements_set_author();
UPDATE public.announcements a SET author_name = p.full_name
  FROM public.profiles p WHERE p.id = a.author_id AND a.author_name IS NULL;

-- 11. S-09 · Entrenadores limitados a sus equipos.
DROP POLICY IF EXISTS "convocatorias_manage" ON public.convocatorias;
CREATE POLICY "convocatorias_manage" ON public.convocatorias FOR ALL TO authenticated
  USING (public.can_manage_team(team_id))
  WITH CHECK (public.can_manage_team(team_id) AND created_by = auth.uid());

DROP POLICY IF EXISTS "convocatoria_responses_staff_all" ON public.convocatoria_responses;
CREATE POLICY "convocatoria_responses_staff_all" ON public.convocatoria_responses FOR ALL TO authenticated
  USING (public.can_manage_convocatoria(convocatoria_id))
  WITH CHECK (public.can_manage_convocatoria(convocatoria_id));

DROP POLICY IF EXISTS "extra_players_staff_manage" ON public.convocatoria_extra_players;
CREATE POLICY "extra_players_staff_manage" ON public.convocatoria_extra_players FOR ALL TO authenticated
  USING (public.can_manage_convocatoria(convocatoria_id))
  WITH CHECK (public.can_manage_convocatoria(convocatoria_id) AND created_by = auth.uid());

DROP POLICY IF EXISTS "attendance_staff_manage" ON public.attendance;
CREATE POLICY "attendance_staff_manage" ON public.attendance FOR ALL TO authenticated
  USING (public.can_manage_team(team_id))
  WITH CHECK (public.can_manage_team(team_id) AND recorded_by = auth.uid());

DROP POLICY IF EXISTS "matches_staff_manage" ON public.matches;
CREATE POLICY "matches_staff_manage" ON public.matches FOR ALL TO authenticated
  USING (public.can_manage_team(team_id))
  WITH CHECK (public.can_manage_team(team_id) AND created_by = auth.uid());

DROP POLICY IF EXISTS "equipment_sizes_coach_read" ON public.equipment_sizes;
CREATE POLICY "equipment_sizes_coach_read" ON public.equipment_sizes FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'coach') AND public.coach_sees_player(player_id));

CREATE OR REPLACE FUNCTION public.set_player_dorsal(_player_id uuid, _team_id uuid, _dorsal integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.can_manage_team(_team_id) THEN
    RAISE EXCEPTION 'No autorizado para asignar dorsales en este equipo' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.player_teams (player_id, team_id, dorsal)
  VALUES (_player_id, _team_id, _dorsal)
  ON CONFLICT (player_id, team_id) DO UPDATE SET dorsal = EXCLUDED.dorsal;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'El dorsal % ya está asignado en este equipo', _dorsal;
END $$;

-- 12. S-16 · Acceso a canales sin parámetro de usuario.
CREATE OR REPLACE FUNCTION public.can_access_channel(_team_id uuid, _channel text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.user_can_access_team_channel(auth.uid(), _team_id, _channel)
$$;
REVOKE ALL ON FUNCTION public.can_access_channel(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_channel(uuid, text) TO authenticated;

DROP POLICY IF EXISTS "team_messages_select" ON public.team_messages;
CREATE POLICY "team_messages_select" ON public.team_messages FOR SELECT TO authenticated
  USING (public.can_access_channel(team_id, channel_type));

DROP POLICY IF EXISTS "team_messages_insert" ON public.team_messages;
CREATE POLICY "team_messages_insert" ON public.team_messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND public.can_access_channel(team_id, channel_type)
    AND public.chat_channel_open(channel_type, team_id)
    AND (channel_type <> 'broadcast'
         OR public.has_role(auth.uid(), 'admin')
         OR EXISTS (SELECT 1 FROM public.coach_teams WHERE user_id = auth.uid()))
  );

REVOKE EXECUTE ON FUNCTION public.user_can_access_team_channel(uuid, uuid, text) FROM PUBLIC, anon, authenticated;

-- 13. S-11 · Límites de Storage.
UPDATE storage.buckets
   SET file_size_limit = 10485760,  -- 10 MB
       allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','application/pdf']
 WHERE id = 'player-docs';
UPDATE storage.buckets
   SET file_size_limit = 3145728,   -- 3 MB (igual que LogoSettings)
       allowed_mime_types = ARRAY['image/png','image/jpeg','image/gif']
 WHERE id = 'branding';
```

**Comprobación:** ejecutar las pruebas de §5.12 (bloque M4). Comprobar también en la app que, como familia, el avatar, la subida de la ficha federativa, la subida de justificantes y el chat siguen funcionando.

### 5.8 M5 — Funcionalidades nuevas en BD (I-01, I-04, S-06, S-10, P1, P2, P5)

```sql
-- =============================================================================
-- M5 · Registro transaccional, solicitudes de rol/equipo, PIN seguro,
--      emisión de cuotas, doblados y caducidad de credenciales.
-- =============================================================================

-- 1. Solicitudes de rol y de equipo + vínculo registro ↔ jugador.
ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS requested_role text;
ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS requested_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL;
ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS player_id uuid REFERENCES public.players(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS registrations_player_idx ON public.registrations(player_id);
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registrations_requested_role_check') THEN
    ALTER TABLE public.registrations ADD CONSTRAINT registrations_requested_role_check
      CHECK (requested_role IS NULL OR requested_role IN ('family','senior','coach','staff'));
  END IF;
END $$;

-- 2. Registro completo en UNA transacción (B-01, B-03, B-11, S-01, S-05).
--    Payload:
--    {
--      "adult_type": "responsible" | "senior" | "coach" | "staff",
--      "adult": { first_name, last_name, birth_date, doc_type, doc_number, phone, email,
--                 photo_path, dni_front_path, dni_back_path, signature_path },
--      "senior_team_id": uuid | null,
--      "children": [ { existing_player_id? , first_name, last_name, birth_date,
--                      doc_type, doc_number, team_id } ],
--      "authorizations": { image, travel, medical, data_sharing }
--    }
CREATE OR REPLACE FUNCTION public.complete_registration(_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid       uuid  := auth.uid();
  _type      text  := _payload ->> 'adult_type';
  _adult     jsonb := COALESCE(_payload -> 'adult', '{}'::jsonb);
  _auth      jsonb := COALESCE(_payload -> 'authorizations', '{}'::jsonb);
  _prefix    text;
  _path      text;
  _full      text;
  _family_id uuid;
  _self_pid  uuid;
  _adult_reg uuid;
  _child     jsonb;
  _pid       uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'No autenticado' USING ERRCODE = '42501'; END IF;
  IF _type IS NULL OR _type NOT IN ('responsible','senior','coach','staff') THEN
    RAISE EXCEPTION 'Tipo de usuario no válido';
  END IF;
  IF EXISTS (SELECT 1 FROM public.registrations WHERE user_id = _uid AND type = 'adult') THEN
    RAISE EXCEPTION 'Ya has completado tu registro';
  END IF;
  IF COALESCE(btrim(_adult->>'first_name'), '') = '' OR COALESCE(btrim(_adult->>'last_name'), '') = ''
     OR COALESCE(btrim(_adult->>'doc_number'), '') = '' OR NULLIF(_adult->>'birth_date', '') IS NULL THEN
    RAISE EXCEPTION 'Faltan datos obligatorios del adulto';
  END IF;
  IF (_adult->>'birth_date')::date > (current_date - interval '18 years')::date THEN
    RAISE EXCEPTION 'Debes ser mayor de edad';
  END IF;
  IF NOT COALESCE((_auth->>'data_sharing')::boolean, false) THEN
    RAISE EXCEPTION 'Debes aceptar la autorización de cesión de datos';
  END IF;
  IF NULLIF(_adult->>'signature_path', '') IS NULL THEN RAISE EXCEPTION 'Falta la firma'; END IF;

  -- Los ficheros deben estar en la carpeta del propio usuario.
  _prefix := _uid::text || '/';
  FOREACH _path IN ARRAY ARRAY[_adult->>'photo_path', _adult->>'dni_front_path',
                               _adult->>'dni_back_path', _adult->>'signature_path'] LOOP
    IF NULLIF(_path, '') IS NOT NULL AND left(_path, length(_prefix)) <> _prefix THEN
      RAISE EXCEPTION 'Ruta de documento no válida';
    END IF;
  END LOOP;

  _full := btrim(_adult->>'first_name') || ' ' || btrim(_adult->>'last_name');

  UPDATE public.profiles
     SET first_name = btrim(_adult->>'first_name'),
         last_name  = btrim(_adult->>'last_name'),
         full_name  = _full,
         phone      = NULLIF(btrim(_adult->>'phone'), '')
   WHERE id = _uid;

  -- Familia (responsable de menores).
  IF _type = 'responsible' THEN
    SELECT id INTO _family_id FROM public.families_meta WHERE head_profile_id = _uid;
    IF _family_id IS NULL THEN
      INSERT INTO public.families_meta (head_profile_id, head_email)
      VALUES (_uid, (SELECT email FROM auth.users WHERE id = _uid))
      RETURNING id INTO _family_id;
    END IF;
  END IF;

  -- Ficha de jugador propia (senior). Sin equipo: lo confirma el admin.
  IF _type = 'senior' THEN
    SELECT id INTO _self_pid FROM public.players WHERE user_id = _uid;
    IF _self_pid IS NULL THEN
      INSERT INTO public.players (user_id, first_name, last_name, full_name, birth_date,
                                  id_document_type, id_document_number)
      VALUES (_uid, btrim(_adult->>'first_name'), btrim(_adult->>'last_name'), _full,
              (_adult->>'birth_date')::date, NULLIF(_adult->>'doc_type', ''),
              NULLIF(btrim(_adult->>'doc_number'), ''))
      RETURNING id INTO _self_pid;
    END IF;
  END IF;

  -- Registro del adulto.
  INSERT INTO public.registrations (
    user_id, type, full_name, doc_type, doc_number, birth_date, phone, email,
    photo_url, dni_front_url, dni_back_url, signature_url,
    auth_image, auth_travel, auth_medical, auth_data_sharing,
    family_id, player_id, doc_status, requested_role, requested_team_id)
  VALUES (
    _uid, 'adult', _full, COALESCE(NULLIF(_adult->>'doc_type', ''), 'DNI'), btrim(_adult->>'doc_number'),
    (_adult->>'birth_date')::date, NULLIF(btrim(_adult->>'phone'), ''), NULLIF(btrim(_adult->>'email'), ''),
    NULLIF(_adult->>'photo_path', ''), NULLIF(_adult->>'dni_front_path', ''),
    NULLIF(_adult->>'dni_back_path', ''), _adult->>'signature_path',
    COALESCE((_auth->>'image')::boolean, false), COALESCE((_auth->>'travel')::boolean, false),
    COALESCE((_auth->>'medical')::boolean, false), true,
    _family_id, _self_pid, 'pending',
    CASE _type WHEN 'responsible' THEN 'family' ELSE _type END,
    CASE WHEN _type = 'senior' THEN NULLIF(_payload->>'senior_team_id', '')::uuid END)
  RETURNING id INTO _adult_reg;

  -- Menores (nuevos o ya existentes en la familia, p. ej. cuentas provisionadas).
  IF _type = 'responsible' THEN
    FOR _child IN SELECT * FROM jsonb_array_elements(COALESCE(_payload->'children', '[]'::jsonb)) LOOP
      _pid := NULL;
      IF NULLIF(_child->>'existing_player_id', '') IS NOT NULL THEN
        SELECT id INTO _pid FROM public.players
         WHERE id = (_child->>'existing_player_id')::uuid AND family_id = _family_id;
        IF _pid IS NULL THEN RAISE EXCEPTION 'El jugador indicado no pertenece a tu familia'; END IF;
      ELSE
        IF COALESCE(btrim(_child->>'first_name'), '') = '' OR COALESCE(btrim(_child->>'last_name'), '') = ''
           OR NULLIF(_child->>'birth_date', '') IS NULL THEN
          RAISE EXCEPTION 'Faltan datos de un menor';
        END IF;
        IF (_child->>'birth_date')::date <= (current_date - interval '18 years')::date THEN
          RAISE EXCEPTION 'Un menor no puede tener 18 años o más';
        END IF;
        INSERT INTO public.players (family_id, first_name, last_name, full_name, birth_date,
                                    id_document_type, id_document_number)
        VALUES (_family_id, btrim(_child->>'first_name'), btrim(_child->>'last_name'),
                btrim(_child->>'first_name') || ' ' || btrim(_child->>'last_name'),
                (_child->>'birth_date')::date, NULLIF(_child->>'doc_type', ''),
                NULLIF(btrim(_child->>'doc_number'), ''))
        RETURNING id INTO _pid;
      END IF;

      INSERT INTO public.registrations (
        user_id, type, full_name, doc_type, doc_number, birth_date,
        auth_image, auth_travel, auth_medical, auth_data_sharing,
        family_id, parent_registration_id, player_id, doc_status, requested_team_id)
      SELECT _uid, 'minor', p.full_name, COALESCE(p.id_document_type, 'DNI'), p.id_document_number, p.birth_date,
             COALESCE((_auth->>'image')::boolean, false), COALESCE((_auth->>'travel')::boolean, false),
             COALESCE((_auth->>'medical')::boolean, false), true,
             _family_id, _adult_reg, p.id, 'pending', NULLIF(_child->>'team_id', '')::uuid
        FROM public.players p WHERE p.id = _pid;
    END LOOP;
  END IF;

  -- Rol: senior → senior; resto → family (coach/staff quedan como SOLICITUD).
  DELETE FROM public.user_roles
   WHERE user_id = _uid AND role::text IN ('family','senior','parent','player');
  INSERT INTO public.user_roles (user_id, role)
  VALUES (_uid, (CASE WHEN _type = 'senior' THEN 'senior' ELSE 'family' END)::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN jsonb_build_object('registration_id', _adult_reg, 'family_id', _family_id, 'player_id', _self_pid);
END $$;
REVOKE ALL ON FUNCTION public.complete_registration(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_registration(jsonb) TO authenticated;

-- 3. PIN de adultos (S-06, I-04): hash en tabla NO legible por el cliente.
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.family_pins (
  family_id       uuid PRIMARY KEY REFERENCES public.families_meta(id) ON DELETE CASCADE,
  pin_hash        text NOT NULL,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until    timestamptz,
  updated_at      timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.family_pins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.family_pins FROM anon, authenticated;
GRANT ALL ON public.family_pins TO service_role;
-- Sin políticas: solo accesible desde las funciones SECURITY DEFINER de abajo.

INSERT INTO public.family_pins (family_id, pin_hash)
SELECT id, extensions.crypt(adult_pin, extensions.gen_salt('bf'))
  FROM public.families_meta WHERE adult_pin ~ '^\d{4}$'
ON CONFLICT (family_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.set_adult_pin(_new_pin text, _current_pin text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE _fid uuid; _hash text;
BEGIN
  IF _new_pin IS NULL OR _new_pin !~ '^\d{4}$' THEN RAISE EXCEPTION 'El PIN debe tener 4 dígitos'; END IF;
  SELECT id INTO _fid FROM public.families_meta WHERE head_profile_id = auth.uid();
  IF _fid IS NULL THEN RAISE EXCEPTION 'No tienes una familia asociada' USING ERRCODE = '42501'; END IF;
  SELECT pin_hash INTO _hash FROM public.family_pins WHERE family_id = _fid;
  IF _hash IS NOT NULL AND (_current_pin IS NULL OR crypt(_current_pin, _hash) <> _hash) THEN
    RAISE EXCEPTION 'El PIN actual no es correcto' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.family_pins (family_id, pin_hash)
  VALUES (_fid, crypt(_new_pin, gen_salt('bf')))
  ON CONFLICT (family_id) DO UPDATE
    SET pin_hash = EXCLUDED.pin_hash, failed_attempts = 0, locked_until = NULL, updated_at = now();
END $$;

-- Devuelve 'ok' | 'not_set' | 'invalid' | 'locked'.
CREATE OR REPLACE FUNCTION public.verify_adult_pin(_pin text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE _fid uuid; r public.family_pins%ROWTYPE;
BEGIN
  SELECT id INTO _fid FROM public.families_meta WHERE head_profile_id = auth.uid();
  IF _fid IS NULL THEN RETURN 'invalid'; END IF;
  SELECT * INTO r FROM public.family_pins WHERE family_id = _fid;
  IF NOT FOUND THEN RETURN 'not_set'; END IF;
  IF r.locked_until IS NOT NULL AND r.locked_until > now() THEN RETURN 'locked'; END IF;
  IF crypt(COALESCE(_pin, ''), r.pin_hash) = r.pin_hash THEN
    UPDATE public.family_pins SET failed_attempts = 0, locked_until = NULL WHERE family_id = _fid;
    RETURN 'ok';
  END IF;
  UPDATE public.family_pins
     SET failed_attempts = failed_attempts + 1,
         locked_until = CASE WHEN failed_attempts + 1 >= 5 THEN now() + interval '5 minutes' END
   WHERE family_id = _fid;
  RETURN 'invalid';
END $$;

CREATE OR REPLACE FUNCTION public.reset_adult_pin(_family_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Solo administradores' USING ERRCODE = '42501'; END IF;
  DELETE FROM public.family_pins WHERE family_id = _family_id;
END $$;

REVOKE ALL ON FUNCTION public.set_adult_pin(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.verify_adult_pin(text)    FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reset_adult_pin(uuid)     FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_adult_pin(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_adult_pin(text)    TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_adult_pin(uuid)     TO authenticated;

-- 4. Emisión de cuotas (I-01, P5).
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS season text;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS fee_type text;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS installment_no smallint;  -- 0 = pago único; 1..3 = plazos
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS due_date date;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_fee_fields_check') THEN
    ALTER TABLE public.payments ADD CONSTRAINT payments_fee_fields_check CHECK (
      (fee_type IS NULL OR fee_type IN ('senior','federado','escuela'))
      AND (installment_no IS NULL OR installment_no BETWEEN 0 AND 3)
      AND (season IS NULL OR season ~ '^\d{4}-\d{4}$'));
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS payments_player_season_installment_unique
  ON public.payments(player_id, season, installment_no)
  WHERE player_id IS NOT NULL AND season IS NOT NULL;

CREATE OR REPLACE FUNCTION public.fee_type_for_category(_category text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN lower(COALESCE(_category, '')) ~ 's[eé]nior' THEN 'senior'
    WHEN lower(COALESCE(_category, '')) ~ '(escuela|baby.?basket|chupet|pre.?benjam)' THEN 'escuela'
    ELSE 'federado'
  END
$$;

-- Emite los 3 plazos de la temporada a los jugadores con equipo principal
-- (todos, o los indicados). Idempotente: no duplica plazos ya emitidos.
CREATE OR REPLACE FUNCTION public.emit_season_fees(_season text, _due_dates date[], _player_ids uuid[] DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _count integer := 0; _n integer; r record; fs public.fee_schedules%ROWTYPE; i integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Solo administradores' USING ERRCODE = '42501'; END IF;
  IF _season !~ '^\d{4}-\d{4}$' THEN RAISE EXCEPTION 'Temporada con formato AAAA-AAAA'; END IF;
  IF COALESCE(array_length(_due_dates, 1), 0) <> 3 THEN RAISE EXCEPTION 'Indica las 3 fechas límite'; END IF;

  FOR r IN
    SELECT p.id, p.full_name, p.family_id, public.fee_type_for_category(t.category) AS fee_type
      FROM public.players p JOIN public.teams t ON t.id = p.team_id
     WHERE _player_ids IS NULL OR p.id = ANY(_player_ids)
  LOOP
    -- Si ya eligió pago único esta temporada, no se emiten plazos.
    CONTINUE WHEN EXISTS (SELECT 1 FROM public.payments
                           WHERE player_id = r.id AND season = _season AND installment_no = 0);
    SELECT * INTO fs FROM public.fee_schedules WHERE fee_type = r.fee_type;
    CONTINUE WHEN NOT FOUND;
    FOR i IN 1..3 LOOP
      INSERT INTO public.payments (family_id, player_id, player_name, amount, period, status,
                                   season, fee_type, installment_no, due_date)
      VALUES (r.family_id, r.id, r.full_name,
              CASE i WHEN 1 THEN fs.installment_1 WHEN 2 THEN fs.installment_2 ELSE fs.installment_3 END,
              format('Temporada %s · Plazo %s/3', _season, i), 'pending',
              _season, r.fee_type, i, _due_dates[i])
      ON CONFLICT (player_id, season, installment_no)
        WHERE player_id IS NOT NULL AND season IS NOT NULL DO NOTHING;
      GET DIAGNOSTICS _n = ROW_COUNT;
      _count := _count + _n;
    END LOOP;
  END LOOP;
  RETURN _count;
END $$;

-- La familia/senior (o el admin) cambia a pago único antes del primer vencimiento.
CREATE OR REPLACE FUNCTION public.choose_single_payment(_player_id uuid, _season text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE first public.payments%ROWTYPE; fs public.fee_schedules%ROWTYPE;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin') OR public.owns_player(_player_id)) THEN
    RAISE EXCEPTION 'No autorizado' USING ERRCODE = '42501';
  END IF;
  IF (SELECT count(*) FROM public.payments
       WHERE player_id = _player_id AND season = _season AND installment_no BETWEEN 1 AND 3
         AND status = 'pending' AND receipt_url IS NULL) <> 3 THEN
    RAISE EXCEPTION 'Solo es posible antes de pagar el primer plazo';
  END IF;
  SELECT * INTO first FROM public.payments
   WHERE player_id = _player_id AND season = _season AND installment_no = 1;
  IF current_date > first.due_date THEN RAISE EXCEPTION 'Ha vencido el plazo para elegir pago único'; END IF;
  SELECT * INTO fs FROM public.fee_schedules WHERE fee_type = first.fee_type;
  DELETE FROM public.payments
   WHERE player_id = _player_id AND season = _season AND installment_no BETWEEN 1 AND 3;
  INSERT INTO public.payments (family_id, player_id, player_name, amount, period, status,
                               season, fee_type, installment_no, due_date)
  VALUES (first.family_id, _player_id, first.player_name, fs.single_amount,
          format('Temporada %s · Pago único', _season), 'pending',
          _season, first.fee_type, 0, first.due_date);
END $$;

REVOKE ALL ON FUNCTION public.emit_season_fees(text, date[], uuid[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.choose_single_payment(uuid, text)      FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.emit_season_fees(text, date[], uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.choose_single_payment(uuid, text)      TO authenticated;

-- 5. Jugadores elegibles para "doblar" (el entrenador ya no lee todos los players en M6).
CREATE OR REPLACE FUNCTION public.list_players_for_doubling(_convocatoria_id uuid)
RETURNS TABLE (id uuid, full_name text, team_id uuid, team_name text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
  IF NOT public.can_manage_convocatoria(_convocatoria_id) THEN
    RAISE EXCEPTION 'No autorizado' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT p.id, p.full_name, p.team_id, t.name
      FROM public.players p LEFT JOIN public.teams t ON t.id = p.team_id
     ORDER BY p.full_name;
END $$;
REVOKE ALL ON FUNCTION public.list_players_for_doubling(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_players_for_doubling(uuid) TO authenticated;

-- 6. Contraseñas temporales con caducidad (S-10).
ALTER TABLE public.provisioned_credentials
  ADD COLUMN IF NOT EXISTS expires_at timestamptz NOT NULL DEFAULT (now() + interval '14 days');

CREATE OR REPLACE FUNCTION public.purge_expired_credentials()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _n integer;
BEGIN
  IF NOT public.is_privileged_context() THEN RAISE EXCEPTION 'Solo administradores' USING ERRCODE = '42501'; END IF;
  UPDATE public.provisioned_credentials SET temp_password = NULL
   WHERE temp_password IS NOT NULL AND expires_at < now();
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN _n;
END $$;
REVOKE ALL ON FUNCTION public.purge_expired_credentials() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.purge_expired_credentials() TO authenticated;
```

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

```sql
-- =============================================================================
-- M6 · Cierre: retira INSERT directos, acota lecturas y elimina restos.
-- =============================================================================

-- 1. Altas solo mediante complete_registration() (RPC SECURITY DEFINER).
DROP POLICY IF EXISTS "registrations_insert_own"  ON public.registrations;
DROP POLICY IF EXISTS "players_insert_own_family" ON public.players;
DROP POLICY IF EXISTS "players_insert_self_user"  ON public.players;
DROP POLICY IF EXISTS "families_meta_insert_own"  ON public.families_meta;
DROP POLICY IF EXISTS "families_meta_update_own"  ON public.families_meta;
REVOKE EXECUTE ON FUNCTION public.set_self_registration_role(text) FROM authenticated;

-- 2. Entrenadores: solo jugadores de sus equipos (o doblados en sus convocatorias).
DROP POLICY IF EXISTS "Coaches read all players" ON public.players;
DROP POLICY IF EXISTS "players_select_coach_scoped" ON public.players;
CREATE POLICY "players_select_coach_scoped" ON public.players FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'coach') AND public.coach_sees_player(id));

DROP POLICY IF EXISTS "player_teams_select_visible" ON public.player_teams;
CREATE POLICY "player_teams_select_visible" ON public.player_teams FOR SELECT TO authenticated
  USING (
    (public.has_role(auth.uid(), 'coach') AND public.is_coach_of(team_id))
    OR public.owns_player(player_id)
  );

-- 3. Convocatorias: solo las ve quien está implicado.
DROP POLICY IF EXISTS "convocatorias_select_all_auth" ON public.convocatorias;
DROP POLICY IF EXISTS "convocatorias_select_involved" ON public.convocatorias;
CREATE POLICY "convocatorias_select_involved" ON public.convocatorias FOR SELECT TO authenticated
  USING (
    public.can_manage_team(team_id)
    OR public.has_player_in_team(team_id)
    OR EXISTS (SELECT 1 FROM public.convocatoria_extra_players e
                WHERE e.convocatoria_id = convocatorias.id AND public.owns_player(e.player_id))
  );

-- 4. PIN en claro: fuera (ya migrado a family_pins en M5).
ALTER TABLE public.families_meta DROP COLUMN IF EXISTS adult_pin;
```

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
