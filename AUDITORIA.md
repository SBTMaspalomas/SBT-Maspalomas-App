# Auditoría técnica y de seguridad — SBT Maspalomas App

- **Fecha:** 2026-12-07
- **Commit auditado:** `1cc283e` (rama `claude/magical-tesla-ndktb8`, igual a `main` en ese punto)
- **Alcance:** todo el código de `src/`, las 32 migraciones de `supabase/migrations/`, la Edge Function `admin-provision-parents`, la configuración (Vite, TS, ESLint, Supabase, `.env`) y la documentación (`README`, `PRODUCT_SPEC`, `ROADMAP`).
- **Método:** revisión manual del código y de las políticas RLS, y ejecución de los comandos de validación del repositorio (`bun install`, `tsc`, `lint`, `build`).
- **Limitación importante:** **no he tenido acceso a la base de datos real** de Supabase. Todo lo relativo a la BD sale de las migraciones y de `types.ts`. Hay indicios claros de que la BD real **no coincide** con las migraciones (ver §5). Los hallazgos que dependen de eso están marcados como **«verificar en BD real»**.

---

## 0. Resumen ejecutivo

La aplicación tiene bastante funcionalidad construida, pero **ahora mismo no está en condiciones de producción**. Hay cuatro bloques de problemas:

1. **Seguridad (lo más grave).** Cualquier persona puede crear una cuenta desde la pantalla pública y ponerse el rol **Entrenador**. Con ese rol puede leer los datos personales de **todos los menores** del club y crear o borrar convocatorias, partidos, asistencia y anuncios. Además, las familias pueden **marcar sus cuotas como pagadas**, **aprobar su propia documentación** y **cambiar a sus hijos de equipo** para entrar en chats ajenos. Todo esto se puede hacer llamando directamente a la API de Supabase con la clave pública, que está en el bundle del navegador.
2. **El código no compila los tipos y los últimos commits rompen flujos clave.** `tsc` falla. Los cuatro últimos commits escriben columnas (`players.first_name`, `players.last_name`, `profiles.first_name`, `profiles.doc_type`…) que **no existen en ninguna migración ni en los tipos**, y lo ocultan con `as any`. Si la BD real tampoco las tiene, **fallan el registro de familias con hijos, el alta manual de jugadores y la importación CSV**.
3. **Módulos a medias.** Nada en la app **crea cuotas** (`payments`): el módulo de pagos solo puede mostrar filas que alguien haya metido a mano. Las familias **no pueden subir justificantes**, porque la política de Storage lo impide. El PIN de adultos es siempre `1234` y no se puede cambiar. Los Senior no tienen chats. Las familias no ven el estado de su documentación ni pueden volver a subir la que se rechaza.
4. **Deuda técnica y despliegue.** Hay 747 errores de ESLint y deriva entre la BD y las migraciones (tablas y columnas creadas a mano). Hay dos migraciones con la misma versión. El build genera salida para **Cloudflare**, no para Vercel. Quedan restos del modo demo (`clubStore`, IBAN ficticio, botón «Reiniciar datos demo»), datos de prueba en migraciones de producción y mucho código sin usar.

### Recuento por severidad

| Severidad | Seguridad | Bugs funcionales | Incompleto | BD / despliegue / calidad | Total |
|---|---|---|---|---|---|
| 🔴 Crítica | 6 | 3 | 2 | 2 | **13** |
| 🟠 Alta | 6 | 6 | 4 | 8 | **24** |
| 🟡 Media | 6 | 8 | 4 | 12 | **30** |
| 🔵 Baja | 4 | 6 | 2 | 8 | **20** |

---

## 1. Estado de la validación (ejecutada en esta auditoría)

| Comando | Resultado | Detalle |
|---|---|---|
| `bun install` | ✅ OK | 503 paquetes |
| `bunx tsc -p tsconfig.json --noEmit` | ❌ **FALLA** | 7 errores en `src/components/club/RegistrationFlow.tsx:66-72`: `column 'first_name' does not exist on 'profiles'` |
| `bun run lint` | ❌ **FALLA** | **758 problemas (747 errores, 11 avisos)**. Unos 737 son de formato Prettier (se arreglan con `--fix`). El resto: `no-explicit-any` en 9 sitios y `react-refresh/only-export-components` |
| `bun run build` | ⚠️ Compila, con avisos | Chunk `index-*.js` de **549 kB** (> 500 kB). **Preset de Nitro: `cloudflare-module`** (ver §6.1) |

> El `AGENTS.md` del propio repo exige `tsc` + `lint` + `build` en verde antes de cerrar cualquier cambio. **Hoy la rama no cumple su propio protocolo.** Vite no comprueba tipos, por eso el build «pasa» aunque `tsc` falle.

---

## 2. Seguridad

> Contexto: es una SPA que habla directamente con Supabase (PostgREST) usando la **anon key**, que va en el bundle del navegador. **La única barrera real son las políticas RLS y los permisos (GRANT)**. Las comprobaciones de rol en React (`auth.role === "admin"`, menús ocultos, PIN) **son solo cosméticas**: cualquier usuario autenticado puede llamar a la API REST directamente con su JWT.

### 🔴 S-01 · Cualquiera puede hacerse Entrenador (escalada de privilegios)
- **Dónde:** `supabase/migrations/20260721090300_convocatorias_and_registration_role.sql` (función `set_self_registration_role`) y `src/components/club/RegistrationFlow.tsx:83-86, 408, 324-326`.
- **Qué pasa:** el RPC `SECURITY DEFINER` acepta `_role IN ('family','senior','staff','coach')` y lo puede ejecutar cualquier `authenticated`. El registro público (`/auth` → «Registrarse») está abierto. El propio formulario de registro ofrece «Entrenador» en un desplegable.
- **Impacto:** con el rol `coach`, las RLS dan:
  - `SELECT` de **todos los jugadores**, menores incluidos: nombre, fecha de nacimiento, número y tipo de documento, URL de la ficha federativa (`"Coaches read all players"`).
  - Gestión completa de `convocatorias`, `convocatoria_responses`, `attendance`, `matches`, `announcements` y `convocatoria_extra_players` **de cualquier equipo** (las políticas no se limitan a los equipos del entrenador).
  - Lectura de `equipment_sizes` y `player_teams`, y asignación de dorsales vía `set_player_dorsal`.
  - Además, el RPC se puede llamar **en cualquier momento**, no solo al registrarse: una familia ya validada puede cambiarse de rol cuando quiera. «Registro de Usuario» sigue en el menú de `family`.
- **Corrección:** quitar `coach` (y probablemente `staff`) del RPC. Que esos roles los asigne solo el admin desde `RoleManager`. Limitar el RPC a una única llamada (por ejemplo, solo si el usuario no tiene ya un registro) y quitar «Entrenador»/«Staff» del formulario público, o convertirlos en una *solicitud* que el admin aprueba.

### 🔴 S-02 · Puerta trasera de administrador por email
- **Dónde:** `handle_new_user()` en `20260627233325_…sql:49`, `20260704205337_…sql:125` y `20260723110000_username_and_provisioning.sql:41`.
- **Qué pasa:** `IF new.email IN ('admin@club.com','admin@club.es') THEN assigned_role := 'admin'`. El registro es público y el código asume que la autoconfirmación está activa (`auth.tsx:90`: «auto-confirm is on»). Así que **quien registre primero cualquiera de esos dos emails se convierte en administrador**. Lo mismo ocurre por Google OAuth si alguien controla ese buzón.
- **Verificar en BD real:** si esas dos cuentas ya existen, el riesgo hoy es menor, pero la puerta sigue ahí (basta con borrar la cuenta para reabrirla). **Hay que eliminarla.**

### 🔴 S-03 · Las familias pueden marcar sus cuotas como pagadas
- **Dónde:** `20260721090200_payments.sql:59-69` (política `payments_update_own`) y `GRANT UPDATE ON payments TO authenticated`.
- **Qué pasa:** la política permite a la familia o al senior hacer `UPDATE` de **cualquier columna** de sus cuotas. Un simple `PATCH /rest/v1/payments?id=eq.X {"status":"paid","amount":0,"paid_at":"…"}` funciona.
- **Corrección:** restringir a nivel de columna (`REVOKE UPDATE` + `GRANT UPDATE (receipt_url) ON payments`), o mover la subida del justificante a un RPC `SECURITY DEFINER` que solo toque `receipt_url` y deje `status='pending'`. Se puede añadir un trigger que impida cambiar `status`/`amount`/`paid_at` si no es admin.

### 🔴 S-04 · Las familias pueden autoaprobar su documentación
- **Dónde:** `20260722100100_federativa_pdf.sql:18-23` (`registrations_update_own`).
- **Qué pasa:** el usuario puede poner `doc_status`, `photo_status`, `dni_front_status`, `federativa_status`, etc. a `'approved'` en sus propios registros. El semáforo de validación pierde todo su valor.
- **Corrección:** permiso de columna (`GRANT UPDATE (federativa_pdf_url) …`) más un trigger que fuerce `federativa_status='pending'` cuando no sea el admin quien actualiza.

### 🔴 S-05 · Una familia puede meter a sus hijos en cualquier equipo y leer sus chats
- **Dónde:** `players_insert_own_family` (`20260714120000_fix_rls_registration.sql`), `players_update_own_family_or_self` y `players_insert_self_user` (`20260721090000_…sql:33-48`), y `families_meta_insert_own`.
- **Qué pasa:** la familia puede hacer `INSERT`/`UPDATE` de `players` con **cualquier `team_id`**. Además, el registro deja elegir libremente el equipo del menor (`RegistrationFlow.tsx:459-473`). `user_can_access_team_channel()` concede acceso a los chats `family`/`team` según `players.team_id`. Resultado: cualquier usuario registrado puede leer y escribir en el chat de familias y de equipo de **cualquier equipo**, crear menores ficticios o cambiar `federativa_pdf_url`, `id_document_*` y `photo_url`, que deberían ser campos solo del admin.
  - `players_insert_self_user` permite además crear fichas de jugador con `user_id = auth.uid()` sin límite de número y con cualquier equipo.
- **Corrección:** el equipo lo asigna el admin (el registro puede guardar un «equipo solicitado» en otro campo). Permisos de columna en `players` para que la familia solo edite `avatar_url`. Quitar `players_insert_self_user` o limitarlo a una fila por usuario con rol `senior`.

### 🔴 S-06 · El PIN de «Adultos responsables» no protege nada
- **Dónde:** `src/lib/auth-context.tsx:53, 106, 215-220` y `FamilySelector.tsx`.
- **Qué pasa:** el PIN se comprueba **en el cliente**. El valor real (`families_meta.adult_pin`) se **descarga al navegador** en `loadFamily`, y si no existe se usa `"1234"` hardcodeado (también publicado en `MANUAL_USUARIO.md`). **No hay ninguna pantalla para cambiarlo**, así que en la práctica siempre es `1234`. La RLS no distingue entre el perfil «hijo» y el «adulto»: comparten JWT. Un menor con el móvil del padre accede a pagos, documentos, chat privado con administración, etc.
- **Corrección:** si la separación adulto/menor es un requisito real, hay que modelarla en el servidor (por ejemplo, cuentas separadas o un RPC que verifique un hash del PIN y emita un claim). Como mínimo: no enviar el PIN al cliente, guardarlo con hash, darle una pantalla para cambiarlo y quitar `1234` del manual.

### 🟠 S-07 · Mensajes privados manipulables
- **Dónde:** `private_messages_update_read` (`20260709145816_…sql:14-22`) más `GRANT UPDATE ON private_messages`.
- **Qué pasa:** la familia puede hacer `UPDATE` de **cualquier columna** de los mensajes de su canal, incluidos `message_text` y `sender_id` de los mensajes del administrador. Se pueden reescribir conversaciones.
- **Corrección:** `GRANT UPDATE (is_read)` únicamente.

### 🟠 S-08 · Suplantación de identidad en los chats de grupo
- **Dónde:** `Chats.tsx:366-369` y política `team_messages_insert`.
- **Qué pasa:** `sender_name` lo pone el cliente y nadie lo valida. Cualquiera puede publicar como «Administración» o como el entrenador. Desde el perfil «hijo», los mensajes salen además con el nombre del padre.
- **Corrección:** derivar `sender_name` en el servidor con un trigger `BEFORE INSERT` desde `profiles`, o no guardarlo y resolverlo al leer.

### 🟠 S-09 · Los entrenadores no están limitados a sus equipos
- Las políticas de `convocatorias`, `attendance`, `matches`, `announcements` y `convocatoria_extra_players` comprueban solo `has_role('coach')`. Las migraciones lo reconocen: «el scoping por equipo se hace en la UI». Un entrenador puede borrar partidos o convocatorias de otros equipos y falsear asistencia.
- **Corrección:** helper `is_coach_of(team_id)` y usarlo en `USING`/`WITH CHECK`.

### 🟠 S-10 · Contraseñas temporales en texto plano
- **Dónde:** `provisioned_credentials.temp_password` (`20260723110000_…sql`).
- **Qué pasa:** se guardan en claro y sin caducidad. Se limpian solo si el padre llega a cambiarla. Cualquier admin, o una fuga de la BD, las expone todas.
- **Corrección:** mostrarlas una sola vez (en la respuesta de la Edge Function) y no persistirlas, o cifrarlas y caducarlas automáticamente (por ejemplo, a los 7 días).

### 🟠 S-11 · Storage sin límites de tamaño ni de tipo
- Los buckets `player-docs` y `branding` se crean sin `file_size_limit` ni `allowed_mime_types`. Cualquier usuario autenticado puede subir ficheros de cualquier tamaño y tipo a su carpeta (abuso de cuota o alojamiento de contenido). La validación de tipo de `FederativaDoc`/`LogoSettings` es solo del cliente.
- **Corrección:** configurar límites en los buckets (por ejemplo, 10 MB; `image/*`, `application/pdf`).

### 🟠 S-12 · Datos personales de menores sin minimizar
- Los entrenadores leen **todas** las columnas de **todos** los jugadores (incluido el número de documento). Los chats y convocatorias cargan `players` completo. No hay registro de accesos, política de retención ni flujo de borrado (RGPD, datos de menores).
- **Corrección:** vistas o columnas mínimas por rol, y documentar la base legal, la retención y el procedimiento de supresión.

### 🟡 S-13 · Doble flujo de alta de familias sin control
El registro público crea cuentas `family` sin vincularlas a ningún jugador real. Cualquiera puede darse de alta como familia del club e inventarse hijos, lo que combinado con S-05 da acceso a chats. Hace falta una aprobación del admin antes de dar acceso a los canales.

### 🟡 S-14 · La Edge Function no es atómica y puede secuestrar familias
`supabase/functions/admin-provision-parents/index.ts:146-176`:
- Ignora los errores de `profiles.update`, `families_meta.update`, `players.update` y `provisioned_credentials.insert`. Si falla el último, queda un usuario de Auth creado **cuya contraseña nadie conoce**.
- Si se pasa un `familyId` que ya tiene responsable, **sobrescribe `head_profile_id`** sin comprobarlo (el filtro solo existe en el cliente). Requiere ser admin, pero es un riesgo de error humano.
- Crea **una cuenta por jugador**: dos hermanos generan dos cuentas y dos familias distintas.

### 🟡 S-15 · `reset-password` sin comprobar la sesión de recuperación
`src/routes/reset-password.tsx` llama a `updateUser({password})` sin comprobar que haya un evento `PASSWORD_RECOVERY`. Cualquiera con sesión abierta en ese dispositivo puede cambiar la contraseña sin conocer la actual. El riesgo es bajo, pero conviene exigirlo.

### 🟡 S-16 · `user_can_access_team_channel` ejecutable por cualquiera
Al reconceder `EXECUTE` a `authenticated` (`20260802150000_fix_chat_read_permission.sql`), cualquier usuario puede consultar el acceso de **otro** `_user_id` (función `SECURITY DEFINER`). Es una fuga menor de información. Mejor reescribirla para que use `auth.uid()` internamente en lugar de recibir el usuario como parámetro.

### 🟡 S-17 · Ver «Miembros» o el chat de otra familia vía evento global
`window.dispatchEvent("open-private-chat")` es un bus global. No es explotable por sí mismo (la RLS manda), pero es un patrón frágil.

### 🟡 S-18 · `.env` versionado
`.env` está en git (commit `501f757`) y **no** está en `.gitignore`. Hoy solo contiene la URL y la anon key, que son públicas por diseño, pero es una trampa: el día que alguien añada `SUPABASE_SERVICE_ROLE_KEY` acabará en el historial. Hay que añadir `.env*` a `.gitignore` y usar `.env.example`.

### 🔵 S-19 · Seguridad de cabeceras
No se configuran CSP, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy` ni `Permissions-Policy`. Las URLs firmadas de documentos sensibles se abren con `target="_blank"` (con `noopener`, bien), pero sin CSP.

### 🔵 S-20 · CORS `*` en la Edge Function
Es aceptable porque exige JWT de admin, pero se puede restringir al dominio de producción.

### 🔵 S-21 · Mensajes de error de Supabase mostrados tal cual
Por ejemplo `auth.tsx:72` y `ConvocatoriesManager.tsx:143`. Facilitan la enumeración (de emails o de esquema). Mejor mensajes genéricos al usuario y el detalle solo en los logs.

### 🔵 S-22 · Sin límite de intentos en el PIN ni en el login por usuario
El login por usuario sintético (`toLoginEmail`) permite enumerar nombres de usuario predecibles (`nombre.apellido`) y lanzar fuerza bruta contra contraseñas. El rate-limit depende de la configuración de Supabase Auth.

---

## 3. Bugs funcionales

### 🔴 B-01 · Registro, alta manual e importación CSV usan columnas que no existen
- **Dónde:** `RegistrationFlow.tsx:55-59, 132-141, 287-294, 310-316`, `PlayerImport.tsx:162-172, 477-487`, todos con `as any`.
- **Qué pasa:** se insertan o actualizan `players.first_name`, `players.last_name`, `profiles.first_name`, `profiles.last_name`, `profiles.doc_type`, `profiles.doc_number` y `profiles.birth_date`. **No están en ninguna migración ni en `types.ts`** (los añadieron los commits `e49e778`, `43be3f1`, `1d05956` y `1cc283e`, sin migración). `tsc` lo detecta.
- **Impacto si la BD real tampoco las tiene (muy probable):**
  - `INSERT players` devuelve un error PGRST204 «column not found». **El registro de una familia con hijos falla a mitad de camino.** Para entonces ya ha creado `families_meta`, ha subido ficheros y ha insertado el `registration` del adulto y del primer menor, pero no el `player`.
  - Al recargar, `registrationComplete` es `true` (ya existe el registro del adulto), así que **la familia entra sin hijos** y no puede repetir el registro de forma limpia.
  - **El alta manual de jugadores y la importación CSV del admin fallan en el 100 % de las filas.**
  - La ficha senior no se crea (el error solo se avisa con `console.warn`), así que `selfPlayerId` queda a `null` y fallan pagos, convocatorias y tallas del senior.
  - El guardado parcial del paso 1 falla en silencio.
- **Corrección:** crear la migración (`ALTER TABLE players ADD COLUMN IF NOT EXISTS first_name text, last_name text`, lo mismo en `profiles` y *backfill* desde `full_name`), regenerar `types.ts` y quitar los `as any`. **Verificar en BD real** antes de nada.

### 🔴 B-02 · Las familias no pueden subir justificantes de pago
- **Dónde:** `Payments.tsx:331` sube a `payments/${paymentId}/...`.
- **Qué pasa:** la única política `INSERT` de Storage para no admins (`player_docs_insert_own_folder`) exige que el primer segmento de la ruta sea `auth.uid()`. **La subida se rechaza siempre** con el toast «Error al subir comprobante». La política `player_docs_select_own_payments` sí existe, pero no hay su equivalente para `INSERT`.
- **Corrección:** añadir una política `INSERT` para `payments/<id>/…` cuando el pago pertenezca al usuario, o subir a `${uid}/payments/${paymentId}/…`.

### 🔴 B-03 · El registro no es transaccional
`RegistrationFlow.submit()` hace unas ocho operaciones independientes (perfil, familia, subidas, registro del adulto, N × (registro del menor + jugador), RPC de rol) sin compensación. Cualquier fallo intermedio deja datos huérfanos o duplicados, y el usuario no puede reintentar: B-01 es un ejemplo concreto. **Corrección:** un RPC `SECURITY DEFINER` `complete_registration(jsonb)` que lo haga todo en una transacción (las subidas se hacen antes, en la carpeta propia).

### 🟠 B-04 · El administrador no puede ver las firmas
`SignaturePad` devuelve un *data URL* `data:image/png;base64,…` que se guarda tal cual en `registrations.signature_url`. `ValidationConsole` intenta firmar ese valor como ruta de Storage (`signPlayerDoc`), falla, y la tarjeta se queda **«Preparando…» para siempre**. Además, guardar imágenes base64 en una columna de texto engorda la tabla. **Corrección:** subir la firma como PNG a `${uid}/firma_*.png`, o tratar los `data:` como URL directa.

### 🟠 B-05 · Los Senior no tienen chats y el Staff no ve el canal de difusión
`Chats.tsx:156-224` solo construye canales para `admin`, `coach`, `family` y `player`. Un `senior` ve «No hay chats disponibles» aunque el menú y la bienvenida le prometen «los chats de tus equipos» (`index.tsx:375`). `staff` solo ve el canal Staff, sin difusión.

### 🟠 B-06 · Los adultos de la familia no ven el chat de equipo
El comentario de `Chats.tsx:203` dice que el adulto ve el chat de equipo si no es U12, pero el código solo añade el chat de `family`. El chat de equipo solo aparece en el perfil «hijo». O se corrige el comentario o el código, según lo que se quiera.

### 🟠 B-07 · Una respuesta a convocatoria no se puede cambiar
`ConvocatoriesPlayer.tsx:109` hace `insert`. Hay `UNIQUE(convocatoria_id, player_id)`, así que una segunda respuesta (por ejemplo, pasar de «Confirmado» a «Problema») falla con «Error al responder». Debería ser `upsert` con `onConflict`.

### 🟠 B-08 · Pago rechazado: no se puede volver a subir el justificante
El botón de subida solo aparece si `status === "pending" && !receipt_url` (`Payments.tsx:441`). Un pago `rejected` se queda bloqueado.

### 🟠 B-09 · Estadísticas falsas en el inicio del administrador
`use-club-data.tsx:615` pone `docStatus: "approved"` y `payments: []` a **todos** los jugadores. El panel de inicio muestra «Aprobados = total», «Pendientes = 0» y «Pagos pendientes = 0» siempre (`index.tsx:341-346`). El acceso rápido «Validar documentos · 0 pendientes» también miente.

### 🟡 B-10 · Asistencia y chats ignoran el multi-equipo (`player_teams`)
`Attendance.tsx:96-99`, `user_can_access_team_channel()` y `PaymentsParent` usan solo `players.team_id`. `ConvocatoriesManager`, `FamilyProvisioning`, `EquipmentSizes` y `PlayerView` sí usan `player_teams`. Un jugador «doblado» en un segundo equipo aparece en sus convocatorias, pero **no en su lista de asistencia ni en su chat**.

### 🟡 B-11 · Las familias provisionadas acaban duplicando a sus hijos
Una cuenta creada por el admin (con el hijo ya vinculado) entra, no tiene `registration` y se ve **obligada** a pasar por `RegistrationFlow`. Ahí se le piden los hijos de nuevo y, si los añade, **se crean jugadores duplicados**. El flujo no precarga los hijos existentes.

### 🟡 B-12 · Si falla la comprobación del registro, se salta el registro obligatorio
`index.tsx:94`: si la consulta a `registrations` da error, se marca `registrationComplete = true`. Además, solo se obliga a `family`/`parent`. `senior` y `staff` nunca pasan por el registro obligatorio.

### 🟡 B-13 · La fecha de asistencia usa UTC
`Attendance.tsx:40`: `new Date().toISOString().slice(0,10)`. En Canarias (UTC+1 en verano), entre las 00:00 y la 01:00 marca el día anterior. Pasa lo mismo en otros `toISOString()` usados como fecha local.

### 🟡 B-14 · Las familias no ven el autor de los anuncios
`NewsBoard.tsx:55-63` lee `profiles` de los autores, pero la RLS de `profiles` solo deja leer el propio perfil o, al admin, todos. Para familias y entrenadores el autor no aparece.

### 🟡 B-15 · «Próximos partidos» cuenta también los ya jugados
`index.tsx:398` usa `matches.length` (todos los partidos, también los pasados y cancelados).

### 🟡 B-16 · El refresco global en tiempo real recarga todo con cada cambio
`use-club-data.tsx:646-648` se suscribe a **todos los cambios de todo el esquema `public`** y, con cada evento (cada mensaje de chat, cada respuesta, cada marca de asistencia), vuelve a descargar `teams`, `players` (todos, si es admin o entrenador) y `club_events`. Con muchos usuarios esto se convierte en un DoS autoinfligido. Además, la dependencia `[session]` vuelve a crear la suscripción en cada refresco del token.

### 🟡 B-17 · El admin puede quitarse su propio rol de administrador
`RoleManager.toggleRole` no lo impide. Se puede quedar el club sin ningún administrador.

### 🔵 B-18 · Errores que no se ven
`toggleTeam` (RoleManager), el envío de mensajes de chat (solo `console.error`), las subidas de `player_teams` en la importación y otros fallan sin avisar al usuario.

### 🔵 B-19 · Rama «player» muerta en los chats
`Chats.tsx:219` compara `p.id === user.id` (id de jugador contra id de usuario). Nunca coincide. El rol `player` ya no se puede asignar (el `CHECK` de `user_roles` lo excluye), así que es código muerto.

### 🔵 B-20 · Botón «Reiniciar datos demo» visible para todos
`index.tsx:244` vacía el store en memoria para cualquier usuario. Es un resto del prototipo.

### 🔵 B-21 · Validaciones de registro débiles
No se valida que el menor sea menor ni que el senior tenga 18 años o más. No se valida el formato de DNI/NIE. El adulto no puede elegir NIE (solo DNI/Pasaporte), al menor se le asigna siempre «DNI», y `registrations.doc_type` no tiene `CHECK`.

### 🔵 B-22 · Los menores siempre quedan «pendientes» en la validación
`computeOverallStatus` exige foto, DNI y firma, que el registro **nunca** pide para menores. Sus registros quedan en «Pendiente» para siempre, salvo que el admin «apruebe» documentos que no existen.

### 🔵 B-23 · Fecha de la cuota senior incoherente
El commit `e5f134d` «importe cuota senior 170 €» solo cambió el **valor por defecto del cliente**. La migración `fee_schedules` siembra `senior = 120/50/50/50`, y si la tabla existe se usa el valor de la BD. El cambio **no tiene efecto** salvo que la tabla no exista (**verificar en BD real**).

---

## 4. Funcionalidad incompleta

### 🔴 I-01 · No existe la generación de cuotas
No hay **ningún** `insert` en `payments` en todo el código. El admin puede editar `fee_schedules` (importes informativos), pero **no puede emitir los cargos** a las familias ni a los senior. Todo el módulo «Cuotas y pagos» depende de filas creadas a mano en la BD. Faltan la emisión por temporada/plazo según `fee_type`, el pago único frente a los plazos, los descuentos por hermanos (si aplica), los recordatorios y la exportación.

### 🔴 I-02 · Las familias no saben cómo ni dónde pagar
La app pide un justificante de pago, pero **en ningún sitio muestra los datos de pago** del club (IBAN, Bizum, concepto). Lo único que hay es `clubIban: "ES00 0000 0000 0000 0000 0000"` y `clubBizum: "+34 000 000 000"` en `clubStore.ts:96-97`: son valores de relleno que **ningún componente usa**, es decir, código muerto. Hacen falta un ajuste en `app_settings` editable por el admin y su visualización en «Cuotas y pagos».

### 🟠 I-03 · Las familias no ven el estado de su documentación ni pueden corregirla
No hay pantalla donde la familia vea el semáforo y el `reject_reason`, ni donde vuelva a subir un documento rechazado. El propio registro dice «Los documentos de los menores se pueden aportar más adelante desde el panel de familia» (`RegistrationFlow.tsx:519`), pero **ese panel no existe**.

### 🟠 I-04 · El PIN de adultos no se puede gestionar
No hay pantalla para fijarlo ni para cambiarlo (ver S-06). `families_meta.adult_pin` ni siquiera está en las migraciones (ver §5).

### 🟠 I-05 · Importación del Excel de partidos (GesDeportiva)
El botón existe pero está deshabilitado (`MatchesManager.tsx:154`). Figura como pendiente en el ROADMAP.

### 🟠 I-06 · Convocatoria ↔ partido sin vincular
Figura como pendiente en el ROADMAP (Fase 2). Las convocatorias no saben a qué partido corresponden.

### 🟡 I-07 · Sección «Mi zona» oculta
`index.tsx:50`, `roles: []` («pendiente de desarrollo»).

### 🟡 I-08 · Dos sistemas de anuncios y clasificaciones sembradas
`club_events` (usado en `PlayerView` y `use-club-data`) convive con `announcements` (Cartelera). `standings` solo tiene datos de semilla y no hay pantalla para mantenerla. Ninguno de los dos tiene interfaz de gestión.

### 🟡 I-09 · Restos del modo demo mezclados con producción
`clubStore` y `DEMO_USER_BY_ROLE` (`auth-context.tsx:56-64, 197-204`) mantienen un «usuario demo» paralelo. `index.tsx` usa `useClub(currentUser)` como respaldo del nombre y del rol. Conviene eliminarlo y leer todo de Supabase.

### 🟡 I-10 · Tienda y equipaciones, galería y estadísticas
Figuran como pendientes en el ROADMAP. Las tallas se recogen, pero no hay consola de pedidos.

### 🔵 I-11 · Sin notificaciones
No hay push ni email para convocatorias nuevas, cuotas, rechazos de documentos ni mensajes privados.

### 🔵 I-12 · Metadatos e i18n del shell sin terminar
`__root.tsx:81-88`: `title "Lovable App"`, `description "Lovable Generated Project"`, `twitter:site "@Lovable"` y `<html lang="en">`. La página 404 y la de error están en inglés.

---

## 5. Base de datos, migraciones y deriva de esquema

### 🔴 D-01 · La BD real no coincide con las migraciones
Hay pruebas en el propio repo:
- **Columnas que están en `types.ts` y no en ninguna migración:** `families_meta.adult_pin` y `profiles.phone`. La BD real se modificó a mano.
- **Columnas que usa el código y no están en ningún sitio:** `players.first_name/last_name` y `profiles.first_name/last_name/doc_type/doc_number/birth_date` (B-01).
- **Tablas que están en migraciones y no en `types.ts`:** `fee_schedules` y `app_settings`. Se accede a ellas con `as never`, y `types.ts` está desactualizado.
- Las migraciones de «Fase 0 · Saneamiento» admiten que `registrations`, `payments`, `convocatorias`, `player_teams` y el bucket se crearon fuera de migraciones. La migración `20260723150000` tuvo que **borrar políticas con nombres desconocidos**.
- `20260723120000_enable_rls_disabled_tables.sql` reconoce que **se desactivó la RLS desde el dashboard** en 10 tablas. Hay que volver a comprobar el estado real.
- **Consecuencia:** reconstruir la BD desde las migraciones (entorno nuevo, staging o recuperación ante desastre) **no da el mismo sistema**, y la seguridad real es desconocida.
- **Acción:** `supabase db diff --linked` / `supabase db pull` contra producción, consolidar en migraciones, regenerar `types.ts` (`supabase gen types`) y prohibir cambios en el dashboard.

### 🟠 D-02 · Dos migraciones con la misma versión
`20260722100400_announcements.sql` y `20260722100400_players_documents.sql`. La CLI de Supabase usa el prefijo como clave primaria en `supabase_migrations.schema_migrations`, así que **`supabase db push`/`db reset` falla o se salta una**. Hay que renombrar una (por ejemplo, `20260722100500_players_documents.sql`) y comprobar el historial en la BD real.

### 🟠 D-03 · `config.toml` apunta a otro proyecto
`supabase/config.toml`: `project_id = "yudkyfqlcsvybzlbhwyn"`, mientras que `.env`, el README y la semilla del logo usan `kiifznmcpyvalupdtnrq`. Hay riesgo de **desplegar migraciones o la Edge Function en el proyecto equivocado**.

### 🟠 D-04 · Datos de prueba en migraciones de producción
Las migraciones siembran equipos («Mini A», «Cadete B»), clasificaciones, `club_events`, familias `familia@club.com`/`familia2@club.com` con 4 menores ficticios y 5 partidos falsos (`20260723100000_matches.sql`). En producción, alguien que registre `familia@club.com` **hereda una familia con hijos** (por el auto-vinculado de `handle_new_user`). Hay que sacar las semillas a `supabase/seed.sql` y limpiar la BD real.

### 🟠 D-05 · Modelo de equipo duplicado e incoherente
`players.team_id` es **`text`** sin FK (y a veces contiene **nombres** de equipo; el código usa `teamByAnyKey` y `keyOf(name|category)` como parche), mientras que `player_teams.team_id` es `uuid` con FK. `coach_teams.team_id` también es `text`. Hay dos fuentes de verdad, comparaciones `::text` en la RLS y bugs como B-10. Conviene migrar a `uuid` con FK y usar `player_teams` (con un campo `is_primary`) como única fuente.

### 🟡 D-06 · Columnas sin claves foráneas
`registrations.user_id`, `registrations.family_id`, `registrations.parent_registration_id`, `payments.family_id`, `payments.player_id` y `provisioned_credentials.family_id` no tienen FK. Al borrar quedan registros huérfanos.

### 🟡 D-07 · Estados en texto libre, sin `CHECK`
`payments.status`, `registrations.*_status`, `convocatorias.type`, `convocatoria_responses.status`, `attendance.status` y `matches.status` no tienen restricción de valores.

### 🟡 D-08 · Código de referencia frágil
`compute_family_reference_code` usa `split_part(full_name,' ',…)` y es `NULL` si ningún hijo tiene fecha de nacimiento. No es único, así que dos familias pueden compartir código. El trigger se dispara con **cada** `UPDATE` de `players`.

### 🟡 D-09 · Rastros del esquema antiguo
El enum `app_role` contiene `parent` y `player`, pero el `CHECK` los prohíbe. El frontend mantiene ramas para ellos (`NAV`, `Chats`, `RoleManager`, `index.tsx:308, 316`). Es código muerto.

### 🟡 D-10 · Bucket `avatars` no versionado
La semilla del logo apunta a `…/object/public/avatars/SBT%20logo-.png`, un bucket que no se crea en ninguna migración.

### 🟡 D-11 · Índices
Falta índice en `players.family_id` (usado en casi todas las RLS: `family_id IN (SELECT … families_meta WHERE head_profile_id = auth.uid())`), en `families_meta.head_profile_id` y en `convocatoria_responses.player_id`. Las subconsultas de la RLS se evalúan por fila: con volumen, las consultas se degradan.

### 🔵 D-12 · `GRANT` redundantes
Se repiten `GRANT`s, y la migración `20260714120000` concede `INSERT` a `players` cuando ya existía `GRANT ALL`. No es un problema funcional, es ruido.

---

## 6. Despliegue, configuración y calidad de código

### 🔴 Q-01 · `tsc` y `lint` en rojo
Ver §1. Hay que dejarlos en verde y añadirlos a CI (GitHub Actions) para que no vuelva a pasar. Ahora mismo no existe ningún workflow de CI.

### 🟠 Q-02 · El build sale para Cloudflare, no para Vercel
`@lovable.dev/vite-tanstack-config` usa por defecto el preset Nitro `cloudflare-module` (`.output/nitro.json`, genera `_headers` y `wrangler`). El README y `AGENTS.md` dicen que se despliega en **Vercel**, y no hay `vercel.json` ni preset `vercel`. Nitro puede autodetectar Vercel por la variable `VERCEL` durante el build, pero **hay que verificar el despliegue real** y fijar el preset explícitamente.
- Relacionado: `client.ts:33-34` cae a `process.env.SUPABASE_URL` en SSR. Hay que comprobar que esas variables existen en Vercel o que las rutas con SSR no tocan Supabase. `/_authenticated` tiene `ssr:false`, pero `/auth` sí se renderiza en el servidor y `useLogoUrl` usa Supabase.

### 🟠 Q-03 · Uso masivo de `any` y casts para saltarse los tipos
`as any` y `as never` en `RegistrationFlow`, `PlayerImport`, `use-club-data`, `CuotaAnual` y `LogoSettings`. Ocultaron exactamente el bug B-01. Hay que regenerar los tipos y eliminarlos.

### 🟠 Q-04 · Sin tests
No hay tests unitarios, de integración ni de RLS. Como mínimo harían falta tests de políticas (pgTAP o scripts con distintos JWT) para los hallazgos de §2, y E2E con Playwright del registro y los pagos.

### 🟠 Q-05 · Documentación desactualizada o incorrecta
- `PRODUCT_SPEC.md`: «Última revisión 2026-07-23». No refleja los commits de agosto (nombre y apellidos separados, `birth_date` obligatorio, permiso de chats, cuota senior). Incumple la regla del propio `AGENTS.md`.
- `README.md`: menciona `src/pages/` (no existe) y un estado de fases obsoleto («⏳ Fase 5 Comunicaciones», ya hecha).
- `IMPLEMENTATION_NOTES.md`: notas de trabajo antiguas en la raíz.

### 🟡 Q-06 · Dependencias y componentes sin usar
- **Paquetes sin usar:** `react-hook-form`, `zod`, `@hookform/resolvers`, `date-fns`, `dotenv`, `recharts`, `cmdk`, `vaul`, `input-otp`, `embla-carousel-react`, `react-day-picker` y `react-resizable-panels` (solo los importan componentes de `ui/` que a su vez nadie usa). `@tanstack/react-query` está configurado (`QueryClientProvider`), pero **no hay ni un `useQuery`**.
- **28 componentes de `src/components/ui/` sin usar:** accordion, alert, aspect-ratio, avatar, breadcrumb, calendar, carousel, chart, collapsible, command, context-menu, drawer, dropdown-menu, form, hover-card, input-otp, menubar, navigation-menu, pagination, popover, progress, radio-group, resizable, scroll-area, sidebar, slider, table y toggle-group.
- `src/force-rebuild.ts` (un comentario con un timestamp) y la directiva `'use client'` en `RegistrationFlow.tsx:1`, que es de Next.js y no aplica en TanStack Start.
- **Nota:** el `AGENTS.md` prohíbe introducir código muerto, pero ya existe. Su limpieza debe planificarse aparte para no romper la sincronización con Lovable.

### 🟡 Q-07 · Un único componente-página gigante sin rutas
Toda la app autenticada es **una sola ruta** (`/_authenticated/index.tsx`) con un `useState<View>`. No hay URLs por sección, el botón «Atrás» del navegador no funciona dentro de la app, no se puede enlazar a una convocatoria y no hay *code splitting* por sección (de ahí el chunk de 549 kB).

### 🟡 Q-08 · Acceso a datos disperso y repetido
Cada componente vuelve a cargar `teams`, `players`, `player_teams`, etc. sin caché. Por ejemplo, `teams` se pide en más de 12 sitios. Debería centralizarse con hooks de TanStack Query, que ya está instalado. Además se cargan tablas **completas** sin paginar (`players`, `convocatorias`, `convocatoria_responses`, `registrations`, `payments`, `team_messages` con un límite de 200).

### 🟡 Q-09 · Lógica duplicada
- La prioridad de roles está duplicada en `auth-context.tsx:84-93` y `RoleManager.tsx:105-115`.
- El tipo `Role` está duplicado en `clubStore.ts` y `RoleManager.tsx`.
- `keyOf`/`teamByAnyKey` están reimplementados en varios componentes.
- `createSupabaseFetch` aparece tres veces en archivos autogenerados.

### 🟡 Q-10 · Manejo de errores inconsistente
Unas veces toast, otras `console.warn` y otras nada (B-18). No hay telemetría de errores en producción más allá del *reporter* de Lovable.

### 🟡 Q-11 · Accesibilidad
Muchos `<button>` sin `aria-label`, por ejemplo el menú móvil con `aria-label="menu"` en inglés. Los `Label` no están asociados a sus `Input` en `RegistrationFlow` (falta `htmlFor`/`id`). El contraste de los colores `*-50`/`*-700` claros dentro de un tema oscuro en `Payments` es mejorable.

### 🔵 Q-12 · 737 errores de formato
Se arreglan con `bun run lint --fix` / `bun run format`. Conviene hacerlo en un commit aislado para no mezclarlo con cambios funcionales.

### 🔵 Q-13 · Bundle
549 kB minificado en el chunk principal. Se puede dividir por sección cuando existan rutas (Q-07).

### 🔵 Q-14 · `bunfig.toml`
`minimumReleaseAge` está bien como defensa de la cadena de suministro. Las excepciones de `@lovable.dev/*` están documentadas.

### 🔵 Q-15 · Aviso de Nitro en el build
`inlineDynamicImports option is ignored…` aparece en el build del SSR. Es inofensivo, pero es ruido.

### 🔵 Q-16 · Versión beta en dependencias
`nitro: "3.0.260603-beta"` está fijada a una versión beta en devDependencies.

### 🔵 Q-17 · Paquete `supabase` (CLI)
Está en devDependencies, pero no hay scripts (`db:push`, `gen:types`) que lo usen.

### 🔵 Q-18 · Logs con datos personales
`console.error`/`console.warn` con objetos de Supabase en producción. Pueden contener datos personales.

---

## 7. Plan de remediación recomendado (por orden)

**Fase A — Contención de seguridad (inmediato, antes de abrir a más usuarios)**
1. Revisar en la BD real: cuentas `admin@club.*`, usuarios con rol `coach`/`staff` creados por autorregistro, cambios sospechosos en `payments.status`/`registrations.*_status` y el estado de la RLS por tabla (`select relname, relrowsecurity from pg_class …`).
2. Migración de seguridad (aditiva, idempotente):
   - Quitar el *bootstrap* de admin por email de `handle_new_user`.
   - `set_self_registration_role`: solo `family`/`senior`, y solo si el usuario no tiene registro previo.
   - Permisos de columna en `payments`, `registrations`, `players` y `private_messages`, más triggers de protección de estados.
   - Limitar a los entrenadores a sus equipos (`is_coach_of`) en convocatorias, asistencia, partidos y doblados.
   - Asignación de equipo solo por el admin; quitar `players_insert_self_user` o limitarlo.
   - Trigger que derive `sender_name`.
   - Límites de tamaño y tipo en los buckets.
3. Quitar «Entrenador»/«Staff» del formulario público de registro.
4. Desactivar el autorregistro abierto mientras tanto, o exigir aprobación del admin.

**Fase B — Recuperar la integridad de la BD y del build**
5. `supabase db pull`/`diff` contra producción, consolidar la deriva (D-01), corregir el `project_id` (D-03) y renombrar la migración duplicada (D-02).
6. Migración de `first_name`/`last_name` (y los campos de `profiles` que se necesiten), regenerar `types.ts` y eliminar los `as any`/`as never`. Con eso `tsc` queda en verde.
7. `lint --fix` en un commit aislado, corregir los `any` restantes y añadir CI (tsc + lint + build).
8. Sacar las semillas a `seed.sql` y limpiar los datos de prueba de producción.
9. Fijar el preset de despliegue (Vercel) y documentar las variables de entorno de SSR.

**Fase C — Flujos rotos**
10. Registro transaccional por RPC (B-01, B-03) con precarga de los hijos ya existentes (B-11).
11. Política de Storage para justificantes y resubida tras rechazo (B-02, B-08).
12. Firmas subidas a Storage (B-04).
13. Chats para senior y staff; decidir el chat de equipo para los adultos (B-05, B-06).
14. `upsert` en las respuestas a convocatorias (B-07). Usar `player_teams` en asistencia y RLS de chats (B-10).
15. Estadísticas reales en el inicio del admin (B-09) y suscripción de tiempo real acotada (B-16).

**Fase D — Completar el producto**
16. Emisión de cuotas (I-01) y configuración de IBAN/Bizum (I-02).
17. Panel de documentación de la familia con estados, motivos y resubida (I-03).
18. PIN real (I-04 / S-06), o decidir eliminarlo.
19. Importador Excel y vínculo convocatoria ↔ partido (I-05, I-06).
20. Eliminar el `clubStore` demo, las dependencias y componentes sin usar, rutas reales por sección (Q-07) y TanStack Query para los datos (Q-08).
21. Actualizar `PRODUCT_SPEC.md`, `README.md` y `ROADMAP.md`; añadir tests de RLS y E2E.

---

## 8. Qué **está bien** (para no perderlo)

- El bucket `player-docs` ya es **privado** con URLs firmadas de una hora y políticas `SELECT` por ámbito (`20260723130000`). Es un buen diseño.
- La Edge Function de provisión verifica el rol admin con `service_role` y `verify_jwt = true`, y genera contraseñas con `crypto.getRandomValues`.
- Las migraciones recientes son aditivas e idempotentes y están bien comentadas.
- Las funciones `SECURITY DEFINER` fijan `search_path = public`.
- El dorsal único por equipo se garantiza con un índice parcial y un RPC con un error claro.
- `bunfig.toml` incluye una protección de 24 h contra paquetes recién publicados.
