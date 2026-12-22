# Especificación de Producto — SBT Maspalomas App

> Documento técnico-funcional que describe **todo lo implementado** en la aplicación de gestión del club de baloncesto **SBT Maspalomas** ("El Baloncesto en el Sur · Gran Canaria").
>
> Última revisión del código: **2026-12-22** (rama `claude/laughing-rubin-4bzzxt`). **Alta individual de usuarios por el admin** (§7.20): «Cuentas de familias» pasa a llamarse **«Cuentas de acceso»** y permite crear una cuenta de cualquier rol eligiendo usuario o correo y contraseña (Edge Function `admin-create-user`). **Mensajes del registro con email** (§5.4): aviso de «revisa tu correo» cuando hay que confirmar la cuenta, y mensajes propios para los fallos de envío de correo. Documenta que el registro **requiere un servidor SMTP propio** en Supabase.
>
> Revisión previa: **2026-12-21** (rama `claude/sharp-allen-cjp888`). **Registro familiar en dos pasos y documentación de toda la familia**, según el proceso definido por el club: paso 1 con los datos, la documentación, la cesión de datos y la firma del adulto («Continuar»); paso 2 con los datos y, opcionalmente, la foto y el documento de identidad de cada hijo («Volver al espacio familiar»; §7.1). El **identificador de la familia** («Nombre.A-AA») sale del **primer hijo inscrito**, no del mayor (§9). En el espacio familiar el avatar del adulto lleva **su nombre** y, si aún no hay PIN, se pide **crearlo antes de entrar en ningún perfil** (RPC `has_adult_pin`; §5.3, §7.10). La sección **«Documentación»** (antes «Mi documentación») permite aportar o sustituir, mientras el club no los valide, la foto y el documento de **todos** los miembros de la familia, y el club los valida en «Validación docs.» (§7.2, §7.22). Cambios de base de datos en `20261221160000_registro_familia_documentos.sql` (§8.13), **pendiente de aplicar a mano**.
>
> Revisión previa: **2026-12-21** (rama `claude/practical-ride-tdwsqv`, decisiones del club). Con las decisiones del club sobre los «detalles a valorar» incorpora el **código de familia y el usuario con formato «Nombre.A-AA»** (§7.20, §9), una **única talla general** con la ropa de viaje opcional (§7.18) y el **tipo de cuota que la familia elige y confirma** y solo el admin puede cambiar después (tabla `payment_plans`, RPC `choose_payment_plan`; §7.3). Los cambios de base de datos están en la migración `20261221150000_codigo_y_plan_cuota.sql` (§8.10), que **hay que aplicar a mano** después de `20261221120000_hijos_y_justificantes.sql`.
>
> Revisión previa: **2026-12-21** (rama `claude/nifty-davinci-gn92yg`, 2.ª entrega). Incorpora los **avisos de cambio de horario**: las **convocatorias vinculadas a un partido se actualizan solas** cuando cambia su fecha, hora o pabellón (§7.7); **notificaciones push al móvil** de esos cambios a familias, jugadores y entrenadores del equipo (Edge Function `push-notifications`, service worker `public/sw.js`, tarjeta «Avisos en este móvil», app instalable con manifest e iconos; §7.25); y la marca **«Horario cambiado»** en la «Próxima jornada» y su cartel (§7.24). Requiere la migración `20261221140000_avisos_horario.sql` (§8.12), desplegar la Edge Function y configurar sus claves VAPID (§8.8), **pendientes de hacer a mano**.
>
> Revisión previa: **2026-12-21** (rama `claude/nifty-davinci-gn92yg`, 1.ª entrega). Incorpora **«Calendarios»** (§7.19), que sustituye a «Partidos»: filtros por equipo(s), hijo/a, fechas (próximos, semana, mes, entre fechas, temporada), competición y casa/fuera, vista **agrupada por fecha o por equipo** y filtros recordados por usuario y perfil; cada perfil abre con «sus» equipos (familia: los de sus hijos). **Edición de partidos** por admin (todos) y entrenador (sus equipos), **competición** (Insular/Autonómica/Otra), **horario provisional** e **historial automático de cambios** de fecha, hora o pabellón (también al reimportar el CSV), con aviso **«Horario cambiado · antes: …»** durante 7 días. El inicio de las familias muestra **«Próximos partidos de tus hijos»** y los **cambios de horario** recientes (§6.3). Requiere la migración `20261221130000_calendarios.sql` (§8.11), **pendiente de aplicar a mano**.
>
> Revisión previa: **2026-12-21** (rama `claude/relaxed-carson-tx5mol`). Incorpora la **«Próxima jornada»** (§7.24): nueva vista del menú para todos los roles con los partidos de todos los equipos del club en los próximos 7 días, calculada automáticamente del calendario (`matches`), y la **exportación del cartel «Partidos de la semana» en PNG** para admin y entrenador (descarga o compartir), cuyo **estilo edita el administrador** en «Configuración» (colores, título, tipografía, logo, pie…; JSON en `app_settings.jornada_poster_style`). Sin cambios de base de datos.
>
> Revisión previa: **2026-12-21** (rama `claude/determined-hypatia-t70vhg`). Incorpora la **importación de partidos desde CSV** en «Partidos» (admin/coach): plantilla descargable, previsualización por fila (nuevo / actualizar / sin cambios / duplicado / error) y un único UPSERT por `match_number`, de modo que reimportar un calendario actualiza horarios en vez de duplicar (§7.19). El parseo CSV común de jugadores y partidos pasa a `src/lib/csv.ts`. Sin cambios de base de datos (usa el `UNIQUE (match_number)` de M3).
>
> Revisión previa: **2026-12-21** (rama `claude/practical-ride-tdwsqv`). Incorpora los **«detalles a valorar»** del club: arreglo del **tiempo real de los chats** (§7.12), columna **`dorsal`** en el CSV de jugadores (§7.16-ter), panel de familia con título «Escoge tu avatar para entrar» y **destacados semanales** (partidos, entrenamientos y avisos fijados; §7.10), inicio de adultos sin accesos repetidos y con **aviso de mensajes del club sin leer** (§6.3), **«Añadir hijo/a»** después del registro (RPC `add_family_children`; §7.1-bis), **historial de justificantes de pago no modificable** (tabla `payment_receipts`, RPC `add_payment_receipt`; §7.3), rótulos «Importe pendiente»/«Importe total» e icono de camiseta de tirantes (§7.18). Los cambios de base de datos están en la migración `20261221120000_hijos_y_justificantes.sql` (§8.10), que **hay que aplicar a mano** como M1–M6.
>
> Revisión previa: **2026-12-21** (rama `claude/magical-tesla-ndktb8`). Adapta **todo el código a la base de datos final** descrita en [`PLAN_TECNICO.md`](./PLAN_TECNICO.md) (migraciones M1–M6 de [`supabase/pendientes/`](./supabase/pendientes/README.md), **aplicadas el 2026-12-21** en el proyecto `kiifznmcpyvalupdtnrq`): registro en una sola transacción (RPC `complete_registration`) con validación de DNI/NIE y edad, solicitudes de rol y de equipo que confirma el admin («Solicitudes», §7.23), PIN de adultos cifrado con bloqueo y reseteo (§5.3), «Mi documentación» (§7.22), emisión de cuotas por temporada y pago único (§7.3), datos de pago del club (§7.21), convocatorias con doblado por RPC y vínculo con partido (§7.7), alta de hermanos en una sola cuenta (§7.20), eliminación del *store* de demostración (§8.1), cabeceras de seguridad, pruebas automáticas y CI (§11). El código está publicado en `main` (PR #29) y desde la PR #30 no depende de Lovable (§8.9). Las decisiones y sus alternativas, en lenguaje no técnico, están en [`GUIA_DECISIONES.md`](./GUIA_DECISIONES.md).
>
> Revisión anterior: **2026-07-23** (rama `claude/admin-dynamic-logo-dfdx41`). Incorpora el **logo del club dinámico y editable por el administrador**: pantalla «Configuración» (`LogoSettings.tsx`) donde el admin sube un fichero **PNG/JPG/GIF** al bucket público `branding`, cuya URL se guarda en la tabla clave/valor `app_settings` (`logo_url`) y se lee con el hook `useLogoUrl` en el login (anónimo) y la cabecera, sustituyendo el logo hardcodeado (§3, §7.21). Incorpora también el **acceso por nombre de usuario** además de por email (cuentas provisionadas por el club con email sintético `@sbtmaspalomas.local`; `src/lib/username.ts`, §5.4), la **provisión masiva de cuentas de familias** por el administrador (pantalla «Cuentas de familias»: genera usuario + contraseña temporal por jugador vía la Edge Function `admin-provision-parents`, las guarda en `provisioned_credentials` y permite copiarlas/exportarlas; `FamilyProvisioning.tsx`, §7.20), el **cambio de contraseña obligatorio en el primer acceso** de esas cuentas (`/set-password`, flag `must_change_password`; §5.5) y la **Cartelera del Club real** (tablón de anuncios con fijado y tiempo real sobre la tabla `announcements`, sustituyendo el placeholder anterior; `NewsBoard.tsx`, §7.13). Incorpora el **alta manual y la importación de jugadores** por el administrador (pantalla «Fichas jugadores»): alta manual, importación CSV con indicador de estructura y plantilla descargable, y vinculación masiva de fotos desde un ZIP donde el nombre de cada archivo es el identificador del jugador (`PlayerImport.tsx`, `src/lib/playersCsv.ts`, `src/lib/zip.ts`; §7.16-ter). Incorpora los chats por rol (Admin/Entrenadores/Staff) y su gestión por el administrador, los tipos de usuario adulto en el registro (Responsable/Senior/Entrenador/Staff), el soporte multi-equipo (`player_teams`), las cuotas editables y el **saneamiento de la Fase 0**. Añade las **Fases 2-5** del roadmap: convocatorias completas (mínimo federativo, roster con estado en vivo y "doblar" jugadores), **asistencia persistida en Supabase**, **Ficha Federativa PDF** integrada en el semáforo del validador, y **dorsales blindados por equipo + tallas de equipación** condicionales al nivel del equipo. Incorpora también la **documentación por jugador gestionada por el administrador**: ficha federativa cumplimentada, foto y documento de identidad subidos por el admin al bucket `player-docs`, y los campos de **tipo y número de documento** en `players` (pantalla «Fichas jugadores»). Incorpora además la **Fase 1 · Calendario/Partidos** (Módulo 6): tabla `matches` con RLS, creación manual de partidos (admin/coach), importación de Excel deshabilitada, y visualización real de jornada/calendario para todos los roles.
>
> El plan de lo que **falta** por construir frente al plan de inicio del proyecto vive en un documento aparte, [`ROADMAP.md`](./ROADMAP.md).

---

## 1. Visión general

**SBT Maspalomas App** es una plataforma web móvil-first para la gestión integral de un club de baloncesto. Cubre el ciclo completo de vida de un miembro del club:

1. **Alta y autenticación** de usuarios (registro público de familias, cuentas de admin/entrenador gestionadas por el club).
2. **Registro federativo** obligatorio con subida de documentación y firma digital.
3. **Validación documental** por parte de la administración (aprobación por documento).
4. **Gestión deportiva**: equipos, asignación de jugadores, convocatorias y control de asistencia.
5. **Gestión económica**: cuotas, comprobantes de pago y seguimiento de deuda.
6. **Comunicación**: chats por equipo, familias, difusión y canal privado con administración (en tiempo real).
7. **Consumo de información** por parte de jugadores y familias: jornada, calendario, clasificación, eventos y tablón.

La aplicación usa un modelo de **roles** con vistas y permisos diferenciados, y un patrón de **"perfiles" estilo Netflix** para las cuentas de familia (adulto protegido por PIN + un perfil por cada hijo/a).

---

## 2. Stack tecnológico

| Capa | Tecnología |
|------|-----------|
| Framework | **React 19** sobre **TanStack Start** (SSR) + **TanStack Router** (file-based routing). Versiones fijadas exactas en `package.json`: `@tanstack/react-start` 1.168.61 (corrige la vulnerabilidad XSS CVE-2026-102989, presente hasta 1.168.59; Vercel bloquea el despliegue de versiones vulnerables), `@tanstack/react-router` 1.170.42 y `@tanstack/router-plugin` 1.168.43, que son las que exige esa versión de Start para no duplicar el router. Al actualizar Start hay que mover las tres juntas. |
| Bundler / dev | **Vite 8** con configuración estándar en `vite.config.ts` (Tailwind, `vite-tsconfig-paths`, TanStack Start, Nitro solo al compilar, React; alias `@`, Lightning CSS, puerto 8080). Desde 2026-12-21 sin dependencias de Lovable. |
| Estilos | **Tailwind CSS 4** (`@tailwindcss/vite`) + `tw-animate-css` |
| Componentes UI | **shadcn/ui** (estilo *new-york*), primitivas **Radix UI**, iconos **lucide-react** |
| Estado servidor | **@tanstack/react-query** |
| Pruebas | Vitest (`bun run test`) y CI en GitHub Actions |
| Backend / BaaS | **Supabase** (PostgreSQL, Auth, Storage, Realtime) |
| Auth OAuth | **Google** vía Supabase Auth (`supabase.auth.signInWithOAuth`); requiere el proveedor Google configurado en Supabase |
| Validación | **zod**, **react-hook-form**, `@hookform/resolvers` |
| Utilidades | `date-fns`, `class-variance-authority`, `clsx`, `tailwind-merge`, `sonner` (toasts) |
| Runtime de build | **Nitro** (target Cloudflare por defecto); el README menciona despliegue en **Vercel** |
| Gestor de paquetes | Soporta **bun**, **pnpm** y **npm** (lockfiles presentes) |

### Variables de entorno

```
VITE_SUPABASE_URL=https://kiifznmcpyvalupdtnrq.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<anon key>
```

El cliente Supabase (`src/integrations/supabase/client.ts`) se instancia de forma perezosa (Proxy) y soporta tanto claves JWT clásicas como las nuevas claves opacas (`sb_publishable_...`), ajustando las cabeceras `apikey`/`Authorization`.

---

## 3. Identidad visual y tema

- **Marca**: SBT Maspalomas, rojo corporativo **#cc0033**.
- **Tema oscuro** por defecto, definido con variables CSS en espacio de color **OKLCH** (`src/styles.css`).
- Tokens de diseño: `background`, `surface`, `surface-elevated`, `primary` (rojo), `success`, `warning`, `destructive`, etc.
- Tipografía display sugerida: *Bebas Neue / Oswald*.
- **Logo dinámico**: el logo del club **no está hardcodeado**. Su URL se guarda en la tabla clave/valor `app_settings` (clave `logo_url`) y el administrador puede reemplazarlo cuando quiera subiendo un fichero **PNG, JPG o GIF** al bucket público de Storage `branding` (pantalla «Configuración», `LogoSettings.tsx`; §7.21). El hook `useLogoUrl` (`src/hooks/use-branding.ts`) lo lee tanto en la pantalla de login (usuario anónimo) como en la cabecera de la app, con respaldo al logo histórico si aún no hay ninguno configurado, y se refresca al instante vía el evento `app-logo-updated`.
- Toasts con `sonner` en tema oscuro, posición `top-center`.

---

## 4. Arquitectura de rutas

Enrutado basado en ficheros (TanStack Router). Árbol generado en `src/routeTree.gen.ts`.

| Ruta | Fichero | Descripción |
|------|---------|-------------|
| `/` (raíz shell) | `src/routes/__root.tsx` | Shell HTML, `QueryClientProvider`, `AuthProvider`, boundaries de error/404, metadatos. |
| `/auth` | `src/routes/auth.tsx` | Login / registro / recuperación de contraseña / Google OAuth. |
| `/reset-password` | `src/routes/reset-password.tsx` | Establecer nueva contraseña tras enlace de recuperación. |
| `/set-password` | `src/routes/set-password.tsx` | Primer acceso de cuentas provisionadas: reemplazar la contraseña temporal (§5.5). |
| `/_authenticated` | `src/routes/_authenticated/route.tsx` | Layout protegido. `beforeLoad` verifica sesión con `supabase.auth.getUser()`; si no hay usuario → redirige a `/auth`. `ssr: false`. |
| `/_authenticated/` | `src/routes/_authenticated/index.tsx` | **Aplicación principal** (`ClubApp`): cabecera, navegación por rol y renderizado de la vista activa. |

### Infraestructura de servidor / errores

- `src/server.ts`: entrada SSR personalizada (envoltura de errores).
- `src/lib/error-capture.ts`, `error-page.ts`: recuperan el error original cuando el render en servidor falla y muestran una página de error genérica. La app opera cliente-directo contra Supabase con RLS; no hay funciones de servidor propias (los ayudantes `client.server.ts` y `auth-middleware.ts` de la plantilla de Lovable se eliminaron por no usarse).

---

## 5. Modelo de autenticación y roles

### 5.1 Roles (`app_role` enum)

`admin` · `coach` · `family` · `senior` · `staff` (más `parent` y `player`, valores históricos del enum que **ya no se asignan** y que la app ignora).

La lista única de roles, sus etiquetas, la prioridad y los roles que deben registrarse viven en `src/lib/roles.ts` (`Role`, `ROLES`, `ROLE_LABELS`, `primaryRole`, `knownRoles`, `ROLES_REQUIRING_REGISTRATION`).

- **`family`** — Adulto responsable de uno o varios menores. **Toda alta nueva** recibe este rol (trigger `handle_new_user`, M4: ya no hay *bootstrap* de admin por email).
- **`senior`** — Jugador adulto (+18) con ficha propia en `players` (`players.user_id`).
- **`coach`** — Entrenador (equipos vía `coach_teams`). **Solo lo concede el admin**, a petición (§7.23) o desde «Miembros».
- **`staff`** — Otras funciones del club. Igual que `coach`: se solicita y lo concede el admin.
- **`admin`** — Administración del club. El primer admin se asigna a mano en SQL (PLAN_TECNICO 5.9). La base de datos impide quitarse a uno mismo el rol admin y quitar el último admin (trigger `user_roles_protect_admin`, M4); `RoleManager` lo comprueba también en pantalla.

### 5.2 `AuthProvider` (`src/lib/auth-context.tsx`)

Expone: `session`, `user`, `role` (principal), `roles`, `fullName`, `family`, `activeProfile`, `selfPlayerId`, `coachTeamIds`, `mustChangePassword` y `loading`; y las acciones `selectAdult(pin): Promise<PinCheck>`, `setAdultPin(newPin, currentPin?)`, `selectChild(id)`, `clearProfile()`, `reloadAll()`, `reloadFamily()` y `signOut()`.

Al iniciar sesión, `loadUser()` carga en paralelo `user_roles`, `profiles` y `coach_teams`; después la familia (`families_meta` + `players` de la familia) y, si tiene rol `senior`, su ficha propia. Prioridad del rol principal: **admin > coach > family > senior > staff**. Perfil inicial: una familia **con hijos** ve el selector de perfiles; cualquier otro usuario entra directamente como adulto. Ya **no existe el puente al store de demostración** ni el PIN fijo.

### 5.3 Perfiles de familia y PIN de adultos

Las familias con hijos eligen perfil al entrar (`FamilySelector`, §7.10):
- **Adultos Responsables** → PIN de 4 dígitos (`PinPad.tsx`). Se comprueba en el servidor con la RPC `verify_adult_pin`, que devuelve `ok | not_set | invalid | locked`. El PIN se guarda **cifrado (bcrypt)** en la tabla `family_pins`, no legible desde el cliente (M5). Tras **5 fallos** se bloquea **5 minutos**.
- Si la familia aún no tiene PIN (`not_set`), se le pide **crearlo** (dos veces) con `set_adult_pin`. Se cambia desde Inicio (`ChangePinCard.tsx`, pide el actual). El admin lo restablece desde «Miembros» (`reset_adult_pin`).
- **Un perfil por hijo/a** → vista de jugador (`PlayerView`).

**Primer acceso tras el registro (2026-12-21).** El selector consulta `has_adult_pin()` (no gasta intentos). Si la familia aún no tiene PIN, avisa «Antes de seguir, entra en tu avatar», resalta el avatar del adulto, que abre directamente la creación del PIN, y **desactiva los avatares de los hijos** hasta que se cree. Si la consulta falla, no se bloquea nada y se sigue el flujo normal (`verify_adult_pin` → `not_set` → crear).

El PIN es una barrera de interfaz para el móvil compartido, no una medida de seguridad fuerte (decisión P7 en `GUIA_DECISIONES.md`).

### 5.4 Flujo de la pantalla `/auth`

> **Actualización (2026-12-07):** los errores de acceso se muestran en español mediante `authMessage` (`src/lib/errors.ts`), sin el texto técnico de Supabase; «¿Olvidaste tu contraseña?» responde siempre lo mismo (salvo exceso de intentos) para no revelar qué correos existen. **`/reset-password`** solo permite cambiar la contraseña si se llega desde el enlace del correo (evento `PASSWORD_RECOVERY` o URL con `type=recovery`/`code`); si no, muestra «Enlace no válido». Pide la contraseña dos veces. La confirmación de email obligatoria se activa en el panel de Supabase (PLAN_TECNICO 5.9).

- **Entrar**: el campo se etiqueta **"Email o usuario"** y admite ambos. `src/lib/username.ts` (`toLoginEmail`) detecta si el texto contiene `@`: si es un email lo usa tal cual; si es un **nombre de usuario** (cuentas provisionadas por el club, §7.20) reconstruye el email sintético `<usuario>@sbtmaspalomas.local` con el que autentica contra Supabase (`signInWithPassword`). Toggle de visibilidad de contraseña.
- **Registrarse**: nombre completo + email + contraseña (mín. 8 caracteres). Con «Confirm email» activado en Supabase (obligatorio, PLAN_TECNICO 5.9), la cuenta se activa desde el enlace del correo. El registro público siempre crea una cuenta de **Padre / Tutor** (rol `family`); las cuentas de admin y entrenador las gestiona el club. Tras registrarse, si no hay sesión se pide **revisar el correo** y se vuelve a «Entrar». **Requiere SMTP propio** (Supabase → Authentication → Emails → SMTP Settings): el servicio de correo incluido en Supabase solo envía unos 2 correos por hora en todo el proyecto y únicamente a miembros del equipo; al superarlo, el registro y la recuperación de contraseña fallan con `over_email_send_rate_limit`.
- **¿Olvidaste tu contraseña?**: `resetPasswordForEmail` → enlace a `/reset-password`.
- **Continuar con Google**: `supabase.auth.signInWithOAuth({ provider: "google" })`, que vuelve a la raíz de la web. Requiere activar Google en Supabase (Authentication → Sign In / Providers) con un cliente OAuth de Google Cloud; sin eso, el botón muestra un error.

### 5.5 Primer acceso de cuentas provisionadas (`/set-password`)

Las cuentas creadas por el administrador para los padres/tutores (§7.20) nacen con una **contraseña temporal** y el flag `user_metadata.must_change_password = true`. `AuthProvider` expone ese flag como `auth.mustChangePassword`. En cuanto el usuario inicia sesión con la contraseña temporal, `ClubApp` lo **redirige a `/set-password`** antes de cualquier otra pantalla (incluso antes del registro federativo). Allí elige su contraseña definitiva (mín. 8 caracteres, con confirmación); al guardar se ejecuta `updateUser({ password, data: { must_change_password: false } })` y la RPC `clear_my_provisioned_password`, que **borra la contraseña temporal** guardada en `provisioned_credentials` y marca la credencial como usada. Solo cuando el contexto refleja el flag limpio se navega al panel.

---

## 6. Aplicación principal (`ClubApp`)

`src/routes/_authenticated/index.tsx` orquesta toda la experiencia autenticada.

### 6.1 Registro obligatorio

Para los roles de `ROLES_REQUIRING_REGISTRATION` (**family, senior, staff**), al entrar se consulta si el usuario tiene un registro de adulto en `registrations`. Si no lo tiene, se muestra `RegistrationFlow` (§7.1) antes de cualquier panel; al terminar se llama a `reloadAll()`. Si la consulta falla, se muestra un aviso con botón **Reintentar** (ya no se deja pasar al panel por error). Admin y entrenador quedan exentos.

### 6.2 Navegación por rol

Menú definido en el array `NAV` de `src/routes/_authenticated/index.tsx`. «Hijo» es el perfil de un menor dentro de una cuenta familiar.

| Vista | admin | coach | family | senior | staff | hijo |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| Inicio | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Cartelera | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Calendarios (§7.19; crear/editar/importar solo admin y coach de sus equipos) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Próxima jornada (§7.24; exportar imagen solo admin/coach) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Documentación (§7.22, incluye la ficha federativa) | | | ✔ | ✔ | ✔ | |
| Miembros | ✔ | | | | | |
| Solicitudes (§7.23) | ✔ | | | | | |
| Cuentas de acceso (§7.20) | ✔ | | | | | |
| Fichas jugadores | ✔ | | | | | |
| Equipos | ✔ | | | | | |
| Convocatorias | ✔ | ✔ | | | | |
| Mis convocatorias | | | | ✔ | | ✔ |
| Dorsales | ✔ | ✔ | | | | |
| Talla equipación | | | ✔ | ✔ | | |
| Validación docs. | ✔ | | | | | |
| Cuotas y pagos | ✔ | | ✔ | ✔ | | |
| Control de asistencia | ✔ | ✔ | | | | |
| Chats | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Configuración (§7.21) | ✔ | | | | | |

Se han retirado «Registro federativo» como entrada de menú (ahora es el paso obligatorio de §6.1), «Mi zona» y la entrada suelta «Ficha federativa» (integrada en «Documentación», antes «Mi documentación»).

### 6.3 Cabecera y `Home`

- Cabecera con logo dinámico, perfil activo, **cambiar de perfil** y **cerrar sesión**. Se ha quitado el botón «Reiniciar datos demo».
- `Home` del admin con **recuentos reales** de Supabase (jugadores, registros pendientes, pagos pendientes/en revisión, próximos partidos), consultados con `count: "exact", head: true`.
- Aviso si el usuario tiene una **solicitud de rol pendiente** (entrenador/staff).
- Tarjeta **Cambiar PIN** para el perfil adulto de una familia (`ChangePinCard`).
- El perfil de Adultos Responsables muestra el código de cuenta (`reference_code`).
- **Familias (2026-12-21):** el inicio de los Adultos Responsables **no repite** los accesos a «Chats» y «Cuotas y pagos» (están en el menú). En su lugar destaca las **comunicaciones importantes sin revisar**: si hay mensajes del club sin leer en el chat privado (`private_messages.is_read = false` de otro remitente), muestra un aviso que abre directamente esa conversación (evento `open-private-chat`). También muestra el botón **«Añadir hijo/a»** (§7.1-bis). Senior, staff, entrenador y admin conservan sus accesos rápidos.
- **Próxima jornada (2026-12-21):** todos los roles tienen en el inicio un acceso rápido **«Próxima jornada»** que abre la vista de §7.24.
- **Calendarios (2026-12-21):** el acceso rápido «Próximos partidos» pasa a ser **«Calendarios»** (§7.19). El inicio de los **Adultos Responsables con hijos** muestra, antes de los accesos rápidos, el panel **`FamilyMatches.tsx`**: un aviso **«Cambios de horario»** con los partidos de sus hijos cuya fecha, hora o pabellón cambió en los últimos 7 días (horario nuevo y anterior), y **«Próximos partidos de tus hijos»** (los 5 siguientes de todos los equipos de cada hijo, con «Juega: …») con el botón «Ver todos en Calendarios».
- **Avisos en este móvil (2026-12-21):** el inicio de los Adultos Responsables, de los jugadores senior y de los entrenadores muestra la tarjeta **`PushToggle.tsx`** para activar o desactivar las notificaciones push de cambios de horario en ese dispositivo (§7.25). No aparece si el club aún no ha configurado las claves.

---

## 7. Módulos funcionales

### 7.1 Registro federativo — `RegistrationFlow.tsx`

> **Actualización (2026-12-21, registro familiar en dos pasos) — prevalece sobre lo descrito abajo.** Proceso definido por el club:
> - **Paso 1 · Tus datos** (todos los tipos de usuario): datos personales y tipo de usuario; **«Tu documentación (nombre del adulto)»**, con un aviso de que son los documentos del adulto que se registra, no los de sus hijos: documento por las dos caras y foto (opcionales, se pueden aportar después); **cesión de datos** (obligatoria) y **firma**. El adulto responsable pulsa **«Continuar»**. Senior, entrenador y staff envían aquí («Completar registro»).
> - **Paso 2 · Tus hijos** (solo adulto responsable): datos del hijo/a y, **opcionalmente**, **sus documentos** (foto y documento por las dos caras). Se puede añadir otro hijo («Guardar y añadir otro hijo/a»). Debajo van las autorizaciones de los menores (imagen, traslados y asistencia médica). Los hijos que ya dio de alta el club aparecen como «Ya registrado» y también se les pueden adjuntar documentos. **«Volver al espacio familiar»** lo envía todo; «Atrás» vuelve al paso 1 sin perder nada.
> - El **primer hijo inscrito da nombre al espacio familiar** (identificador, §9). Al terminar, `reloadAll()` lleva al selector de perfiles (§7.10), donde se pide crear el PIN.
> - Envío: los ficheros se suben a `player-docs/<uid>/registro/…` (prefijos `adulto_`, `menorN_`) y se llama una sola vez a `complete_registration`. Cada menor del payload puede llevar `photo_path`, `dni_front_path` y `dni_back_path`, que `_register_family_children` guarda en su registro `minor` tras comprobar que están en la carpeta del usuario (migración §8.13).

> **Actualización (2026-12-07) — sustituye a lo descrito abajo donde difiera.** El asistente tiene 3 pasos. Valida el documento según su tipo (**DNI**/**NIE** con letra de control, **Pasaporte** de 5–20 caracteres; `src/lib/validation.ts`) y la edad (adulto ≥ 18, menor < 18, senior ≥ 18; `ageOn` en `src/lib/dates.ts`). «Entrenador» y «Staff» aparecen como **(solicitud)**: el usuario sigue como `family` y queda `registrations.requested_role` para que lo confirme el admin (§7.23). El equipo de cada hijo (y el del senior) es una **solicitud** (`requested_team_id`), no una asignación. Los hijos que el club ya dio de alta aparecen como «Ya registrado» y se envían como `existing_player_id`. Los ficheros se suben a `player-docs/<uid>/registro/…` y se guarda la **ruta**, no una URL pública; la firma se sube como PNG. Todo el alta (perfil, familia, registros, jugadores, roles y código de cuenta) se hace en **una sola llamada** a la RPC `complete_registration(_payload)` (M5), que es transaccional: si algo falla no queda nada a medias. Ya no se usa `set_self_registration_role`.

Asistente multi-paso con firma digital y subida de documentación:

- **Paso 1 — Datos personales del adulto**: nombre, apellidos, tipo (DNI/Pasaporte) y nº de documento, fecha de nacimiento, teléfono, email, y un **selector de tipo de usuario** que determina el rol y el flujo:
  - **Adulto responsable de un menor** → rol `family` (ve la sección de hijos, documentos de menores y PIN de adulto).
  - **Jugador Senior (+18)** → rol `senior`: se registra como jugador de sí mismo, ve su cuota y sus convocatorias; no gestiona hijos.
  - **Entrenador** → rol `coach`. **Staff / otras funciones** → rol `staff`. Ni entrenador ni staff ven cuotas ni sección de menores.
  Los no responsables no llevan PIN y se identifican por nombre + apellido.
- **Paso 2 — Menores a cargo** (solo tipo responsable): alta de uno o varios hijos (nombre, apellidos, fecha de nacimiento, documento y **selección de equipo** desde `teams`). Lista editable con opción de eliminar.
- **Paso 3 — Documentación y autorizaciones**:
  - Foto carnet, DNI anverso y DNI reverso (subida a Storage bucket `player-docs`).
  - **Autorizaciones**: derechos de imagen, traslados en vehículos privados, asistencia médica de emergencia (para menores) y **autorización obligatoria de cesión de datos** a federaciones/seguros/etc.
  - **Firma digital** del adulto (componente `SignaturePad`).

Al enviar:
1. *Upsert* del perfil (`profiles`).
2. Creación de `families_meta` si es responsable con hijos.
3. Subida de archivos a Storage y obtención de URLs públicas.
4. Inserción del registro del **adulto** en `registrations` (`type: 'adult'`, `doc_status: 'pending'`).
5. Inserción de cada **menor** en `registrations` (`type: 'minor'`, con `parent_registration_id`) **y** en `players` (con `team_id`).
6. Si el tipo es **Senior**, creación de su **propia ficha de jugador** en `players` vinculada por `players.user_id` (para cuotas/equipos/convocatorias).
7. Fijación del **rol principal** según el tipo elegido mediante la RPC `set_self_registration_role` (`SECURITY DEFINER`).
8. Generación automática del **identificador de cuenta** «Nombre.A-AA» (ej. `Luis.P-10`; §9).

**Componentes compartidos (2026-12-21):** los campos de un menor (`ChildFields`), sus autorizaciones (`MinorAuthorizations`) y la cesión de datos obligatoria (`DataSharingAuthorization`) están en `src/components/club/ChildForm.tsx`; su validación (`childProblem`) y el formato para las RPC (`childToPayload`) en `src/lib/childDraft.ts`. Los usan el registro inicial y «Añadir hijo/a».

### 7.1-bis Añadir hijo/a — `AddChildrenDialog.tsx` (adulto responsable)

- Botón **«Añadir hijo/a»** en el inicio del perfil de Adultos Responsables. Abre un diálogo con los datos de uno o varios menores (nombre, apellidos, fecha de nacimiento, documento y equipo solicitado), sus autorizaciones y la cesión de datos obligatoria. **No** se vuelven a pedir los datos, documentos ni firma del adulto: se reutiliza su registro.
- Llama a la RPC **`add_family_children(_payload)`** (`SECURITY DEFINER`), que exige que el usuario sea el responsable de una familia con registro de adulto, al menos un menor y la cesión de datos. El alta de cada menor (ficha en `players` + registro `minor` enlazado al del adulto con `parent_registration_id`) la hace la función interna **`_register_family_children`**, la misma que usa `complete_registration`; impide registrar dos veces a un menor que ya exista en la familia.
- Al terminar se recarga la familia (`reloadFamily`): el nuevo hijo aparece en el selector de perfiles y queda pendiente de validación en «Validación docs.» y de equipo en «Solicitudes».

**Firma digital — `SignaturePad.tsx`**: canvas 600×200 con captura por puntero (dedo/ratón), exporta PNG en data-URL, botón de borrado.

### 7.2 Validación documental — `ValidationConsole.tsx` (solo admin)

Consola de revisión de todos los `registrations`:
- Filtros por estado: **todos / pendientes / aprobados / rechazados**, con contadores.
- Lista de registros (adulto/menor) con estado global calculado.
- **Aprobación granular por documento**: foto, DNI anverso, DNI reverso, firma y **Ficha Federativa** tienen estado propio (`photo_status`, `dni_front_status`, `dni_back_status`, `signature_status`, `federativa_status`). El estado global se deriva: *rechazado* si alguno lo está, *aprobado* si todos lo están, si no *pendiente*. La **Ficha Federativa** solo cuenta para el estado global cuando ya se ha subido el PDF (`federativa_pdf_url` no nulo); mientras no se aporte no bloquea la validación del resto.
- Vista previa de imágenes con enlace de descarga; la Ficha Federativa, al ser PDF, se muestra como tarjeta con enlace **"Abrir PDF"** (no se previsualiza como imagen).
- Botones de aprobar/rechazar por documento, campo de **motivo de rechazo**, y acción **"Aprobar todos"** (que aprueba también la ficha federativa si hay PDF subido).
- Muestra el estado de las autorizaciones firmadas.
- **Documentos revisables por tipo (2026-12-21)**: `docFieldsFor` en `src/lib/docStatus.ts`. Adulto: foto, documento (delante y detrás), firma y ficha federativa. **Menor**: foto, documento (delante y detrás), aportados por la familia, y ficha federativa.

### 7.3 Gestión de pagos — `Payments.tsx`

> **Actualización (2026-12-07) — sustituye a lo descrito abajo donde difiera.** `payments` añade `season`, `fee_type`, `installment_no` (0 = pago único, 1–3 = plazos) y `due_date` (M5). **Admin:** editor de tarifas (`fee_schedules`), **«Emitir cuotas de temporada»** (RPC `emit_season_fees(_season, _due_dates[3], _player_ids)`, plazos con fecha calculada con `deadlineToDate`), filtros por temporada, estado (incluido «Justificante en revisión»), equipo y búsqueda, **exportación CSV** (`src/lib/csvExport.ts`) y diálogo de detalle. **Familia/senior:** tarjeta **«Cómo pagar»** con IBAN (botón copiar), Bizum, concepto y titular de `app_settings` (§7.21), pagos agrupados por jugador y temporada, subida de justificante a `player-docs/<uid>/payments/<id>/…` mientras el pago no esté pagado (al resubir vuelve a revisión) y botón **«Cambiar a pago único»** antes del primer vencimiento (RPC `choose_single_payment`).

> **Actualización (2026-12-21) — justificantes no modificables.** Cada justificante subido queda en la tabla **`payment_receipts`** (historial de solo lectura) mediante la RPC **`add_payment_receipt(_payment_id, _path)`**: solo para cuotas propias y no pagadas, con la ruta en `player-docs/<uid>/payments/…`, y **solo si no hay otro en revisión** (se admite uno nuevo cuando el club rechazó el anterior). La familia ya no puede actualizar `payments` directamente (se elimina la política `payments_update_own`) ni sobrescribir esos ficheros en Storage. La cuota guarda en `receipt_url` el último justificante, así que el filtro «Justificante en revisión» del admin no cambia. Familia y admin ven la lista de justificantes de cada cuota («Justificante 1, 2…», los anteriores marcados como «sustituido») con enlaces firmados. El resumen de la familia muestra **«Importe pendiente»** e **«Importe total»** (con lo ya pagado).

> **Actualización (2026-12-21) — tipo de cuota confirmado (sustituye a «Cambiar a pago único»).** Mientras no haya confirmado el tipo de cuota de un jugador y temporada, la familia / el senior no ve los plazos sino el recuadro **«Elige el tipo de cuota»**: dos opciones, **Tres pagos** y **Pago único**, con su importe; al elegir una, el **«Importe pendiente (provisional)»** se recalcula debajo (y también el resumen, marcado «provisional»). Con **«Confirmar cuota»** (y un aviso de que después no podrá cambiarlo) se llama a la RPC **`choose_payment_plan(_player_id, _season, _plan)`**, se guarda la elección en la tabla **`payment_plans`** y aparecen las cuotas definitivas con su subida de justificante; ya no se puede cambiar desde la familia («Para cambiarlo, contacta con el club»). El pago único solo se puede elegir con los tres plazos sin pagar ni justificante y antes de que venza el primero. **No se puede subir un justificante de una cuota de temporada sin haber confirmado antes el tipo** (`add_payment_receipt`). **Admin:** en el diálogo de detalle de una cuota de temporada ve el tipo de cuota, si la familia lo ha confirmado y el botón **«Cambiar a pago único / tres pagos»**, disponible **en cualquier momento**: la RPC rehace las cuotas pendientes respetando lo pagado (al pasar a pago único descuenta lo ya pagado; no se puede pasar a tres pagos si el pago único está pagado) y no deja cambiarlo con un justificante pendiente de revisar. Al pasar a pago único se guardan las fechas de los tres plazos (`payment_plans.installment_due_dates`) para poder volver a ellas. `emit_season_fees` no vuelve a emitir plazos a quien tiene pago único. La antigua RPC `choose_single_payment` se elimina.

Dos vistas según rol:

**`PaymentsAdmin`** (admin):
- **Configuración de cuotas** (`FeeSchedulesEditor` en `CuotaAnual.tsx`): editor de los importes y fechas límite de cada tipo de cuota (**Senior / Federado / Escuela**). Los valores se guardan en la tabla `fee_schedules` (upsert por `fee_type`); **no están hardcodeados**. Muestra el total a plazos calculado en vivo.
- Estadísticas (total / pendientes / pagados / rechazados) y resumen de importes (total y pagado en €).
- Lista de pagos (`payments`) cruzada con `players` y `teams`.
- Diálogo de detalle con comprobante y acciones para marcar el pago como **pendiente / pagado / rechazado** (registra `paid_at`).

**`PaymentsParent`** (parent/family):
- **Tarjeta informativa "Cuota anual"** (`CuotaAnual.tsx`) al inicio del panel: muestra el esquema de importes y fechas límite (pago único en septiembre o tres plazos septiembre/noviembre/febrero) según el tipo de cuota —**Senior / Federado / Escuela**— del equipo principal de cada hijo/a. Los importes se leen de `fee_schedules` (hook `useFeeSchedules`, con respaldo a valores por defecto si la tabla no está disponible). Solo se presentan las cuotas de los equipos de los hijos/as (dedup por tipo); a un adulto sin hijos con equipo no se le muestra ninguna referencia. El tipo se deriva de la categoría del equipo con `feeTypeForCategory`.
- Resumen "Al día" vs. pendientes y **deuda pendiente** calculada.
- Tarjetas de importe (total / pagado / pendiente).
- Lista de cuotas de la familia (`payments` filtrado por `family_id`).
- **Subida de comprobante** por cuota pendiente (a Storage `player-docs/payments/...`) y visualización del comprobante subido.

Importes iniciales (semilla de `fee_schedules`, editables por el administrador):

| | Senior | Federado | Escuela |
|---|---|---|---|
| Pago único (15 Sep) | 120€ | 390€ | 245€ |
| Tres pagos (15 Sep) | 50€ | 175€ | 100€ |
| Tres pagos (15 Nov) | 50€ | 125€ | 90€ |
| Tres pagos (15 Feb) | 50€ | 125€ | 90€ |
| **Total a plazos** | **150€** | **425€** | **280€** |

El pago único aplica un descuento sobre el total a plazos (Senior −30€, Federado −35€, Escuela −35€).

### 7.4 Equipos — `TeamsManager.tsx` (solo admin)

CRUD de equipos (`teams`): crear, editar y eliminar (nombre + categoría). Cada tarjeta muestra el recuento de jugadores y un preview de hasta 3 nombres. Desde este panel el admin también accede, mediante botones de cabecera, a la **asignación de jugadores a equipos** (§7.5, ya no es una entrada de menú independiente) y a **"Gestionar chats"**, que abre el `ChatsManager` (§7.15).

### 7.5 Asignación de jugadores a equipos — `PlayerTeamAssignment.tsx` (solo admin)

- Lista de todos los `players` con su equipo oficial.
- Aviso destacado de jugadores **sin equipo asignado**.
- Diálogo para asignar/remover equipo por jugador (actualiza `players.team_id`).
- En cada badge de equipo se muestra el **dorsal** asignado (`#N`) cuando existe, leído de `player_teams.dorsal` (ver §7.17).

### 7.6 Gestión de miembros y roles — `RoleManager.tsx` (solo admin)

> **Actualización (2026-12-07).** Usa `src/lib/roles.ts`. Impide en pantalla quitarse a uno mismo el rol admin o quitar el último admin (la base de datos lo impide también). Botón **«Restablecer PIN»** de una familia (RPC `reset_adult_pin`). Errores con `userMessage`; la asignación de equipos a entrenadores comprueba errores.

Panel de administración de usuarios registrados:
- Carga combinada de `profiles`, `user_roles`, `coach_teams`, `teams`, `players` y `families_meta`.
- Búsqueda por nombre/email y **filtro por rol**.
- **Cambio de rol** de cualquier usuario (borra roles previos e inserta el nuevo; si deja de ser coach, limpia `coach_teams`).
- Para **entrenadores**: asignación de equipos mediante *toggles* (`coach_teams`).
- Para **familias**: vinculación/desvinculación de hijos (`players.family_id`), creación automática de la ficha de familia al vincular, muestra del `reference_code` y acceso directo al **chat privado** con esa familia (evento `open-private-chat`).

### 7.7 Convocatorias — `ConvocatoriesManager.tsx` (admin/coach) y `ConvocatoriesPlayer.tsx` (player)

> **Actualización (2026-12-07).** **Manager:** la lista para **doblar** sale de la RPC `list_players_for_doubling(_convocatoria_id)` (muestra el equipo de cada jugador), porque tras M6 el entrenador solo lee los jugadores de sus equipos. Al crear una convocatoria de **partido** se puede vincular a un partido programado del equipo (`convocatorias.match_id`, M3), lo que rellena fecha, hora y lugar; la tarjeta muestra el rival. El roster se calcula por `players.team_id` y `player_teams` (ya sin coincidencias por nombre). **Jugador:** la respuesta se guarda con *upsert* (`convocatoria_id, player_id`), se puede **cambiar** («Cambiar respuesta») y el motivo es obligatorio si se marca un problema; muestra el partido vinculado.

**Manager**: creación de convocatorias (`convocatorias`) de tipo **entrenamiento** o **partido**, con equipo, fecha, hora, lugar, notas y **mínimo de jugadores exigido en acta** (`min_players`, opcional). Cada tarjeta muestra el **roster** (jugadores del equipo, resuelto por `players.team_id` y `player_teams`) con el **contador de confirmados** `X / mínimo`, que se pinta en **rojo** cuando no se alcanza el mínimo federativo. Un diálogo de **detalle** lista jugador a jugador su estado (confirmado / problema / pendiente) y permite:
- **"Doblar"** jugadores de otras categorías autorizados a jugar con el equipo (se guardan en `convocatoria_extra_players`; aparecen en el roster con la etiqueta *Doblado* y pueden retirarse).
- **Refresco en vivo** de respuestas y doblados mediante **Supabase Realtime** (canal suscrito a `convocatoria_responses` y `convocatoria_extra_players` filtrados por la convocatoria abierta).

**Player**: lista **filtrada** a las convocatorias que le corresponden — las de su(s) equipo(s) (por `players.team_id` o `player_teams`) o aquellas en las que le han **doblado** (`convocatoria_extra_players`) — con opción de **confirmar asistencia** o **reportar un problema** (llegaré tarde / no puedo asistir / lesión / otro, con notas). Las respuestas se guardan en `convocatoria_responses`.

**Sincronización con el partido (2026-12-21, migración §8.12).** Cuando cambia la fecha, la hora o el pabellón de un partido —a mano en «Calendarios» o por reimportación CSV—, el trigger **`matches_sync_convocatorias`** (`AFTER UPDATE` en `matches`, `SECURITY DEFINER`) actualiza las convocatorias vinculadas (`match_id`): la **fecha** se desplaza los mismos días que el partido (una convocatoria del día anterior sigue siendo del día anterior); la **hora** pasa a ser la nueva si coincidía con la del partido o estaba vacía, y si el entrenador había puesto otra (p. ej. quedar 45 minutos antes) se conserva esa diferencia respecto a la nueva hora; el **lugar** pasa a ser el nuevo pabellón si coincidía con el anterior o estaba vacío, y un punto de encuentro distinto se respeta. Las respuestas ya dadas se conservan.

Los identificadores se integran con el contexto de auth: `convocatorias.created_by` toma `user.id` del `useAuth`, y `convocatoria_responses.player_id` el jugador del perfil activo (el `childId` del perfil hijo o el `selfPlayerId` del jugador Senior).

### 7.8 Control de asistencia — `Attendance.tsx` (admin/coach)

> **Actualización (2026-12-07).** Disponible para **admin** (todos los equipos) y **coach** (sus equipos, `coachTeamIds` del contexto). Los jugadores del equipo incluyen los de `player_teams`. «Hoy» es la fecha **local** (`todayLocalISO`), no UTC. Errores de carga y guardado notificados.

- Selector de equipo (los equipos vienen de `coach_teams`; el admin ve todos) y selector de fecha (no permite fechas futuras).
- Por jugador del equipo: marcar **Asiste / Retraso / Falta**. En caso de falta, motivo **justificada / injustificada**.
- Resumen mensual de **retrasos / presencias / ausencias** por jugador.
- **Persistencia en Supabase** (tabla `attendance`): la marca se guarda con **upsert** por `(player_id, team_id, date)` de forma optimista (con reversión si falla) y firma `recorded_by = auth.uid()`. Al cambiar de equipo se recarga su histórico completo, sobre el que se calcula el resumen mensual.

### 7.9 Vista de jugador/familia — `PlayerView.tsx`

> **Actualización (2026-12-21).** Las tarjetas de partido son el componente compartido **`MatchCard.tsx`** (el mismo de «Calendarios», §7.19): muestran competición, **horario provisional**, estado (jugado/suspendido), el aviso **«Horario cambiado · antes: …»** y el historial de cambios. Los equipos del jugador se cargan con `loadPlayerTeams` (`src/hooks/use-my-teams.ts`).

> **Actualización (2026-12-07) — sustituye a la tabla de abajo.** Solo quedan las pestañas **Jornada**, **Calendario** y **Tablón**. El Tablón lee la tabla real `announcements`. Se han retirado Clasificación (`standings`), Eventos (`club_events`), Galería y Stats (decisión P8). Los equipos se resuelven por `players.team_id` y `player_teams`.

Panel del jugador (o del perfil hijo seleccionado vía prop `childId`). La cabecera muestra el nombre del jugador/a y el **nombre legible de su(s) equipo(s)** — resuelto cruzando `players.team_id` y la tabla puente `player_teams` contra `teams` (`nombre (categoría)`), de modo que nunca se pinta el UUID en crudo. A continuación, seis pestañas cuyo **origen de datos difiere** (importante, porque no todo sale de Supabase):

| Pestaña | Fuente de datos | Estado |
|---------|-----------------|--------|
| **Jornada** | Supabase `matches` (vía `useMatches`, filtrado por el/los UUID de equipo) | ✅ Real |
| **Calendario** | Supabase `matches` (mismos datos, lista completa ordenada) | ✅ Real |
| **Clasificación** | Supabase `standings` (filtrado por el UUID del equipo) | ✅ Real |
| **Eventos** | Supabase `club_events` (`order by event_date`) | ✅ Real |
| **Tablón** | *Demo store* `announcements`, que `useClubData` **hidrata desde `club_events`** | ✅ Real (vía puente) |
| **Galería** / **Stats** | — | ⏳ *"Próximamente"* (placeholder) |

Detalle de cada fuente:

- **Jornada** y **Calendario** — leen la tabla real **`matches`** de Supabase mediante el hook `useMatches(teamUuids)` (§7.19), filtrando por los UUID de equipo del jugador (resueltos en `resolveTeams` cruzando `player_teams` y `teams.name` contra `players.team_id`). *Jornada* toma el primer partido tras ordenar por fecha+hora, muestra el enfrentamiento en **orden federativo Local – Visitante** (`localVisitante`), la etiqueta **EN CASA/FUERA** (`is_home`) y, si hay `venue_address`, un enlace al pabellón en **Google Maps** (helper `mapsUrl`). *Calendario* lista todos los partidos del equipo con la misma tarjeta. → Materializa el **Módulo 6 (Fase 1)** del [`ROADMAP.md`](./ROADMAP.md).
- **Clasificación** — tabla `standings` de Supabase, filtrada por el **UUID del equipo** del jugador (se resuelve antes contra `teams`, ya que `players.team_id` puede almacenar un UUID o el nombre del equipo, evitando el error `22P02`). Columnas: posición, equipo rival, G, P, Pts.
- **Eventos** — tabla `club_events` de Supabase (torneos, campus, etc.), ordenada por fecha.
- **Tablón** — lee `announcements` del store demo, **pero** ese array **sí** está poblado: `useClubData` mapea cada fila de `club_events` a un anuncio (`title`/`description`/`event_date`). Es decir, *Eventos* y *Tablón* comparten origen real (`club_events`) por dos caminos distintos.
- **Galería** y **Stats** — recuadros *"Próximamente"* (componente `ComingSoon`); sin datos ni lógica todavía.

### 7.10 Selector de familia — `FamilySelector.tsx`

> **Actualización (2026-12-07).** Modos *elegir perfil*, *introducir PIN* y *crear PIN* (§5.3). Equipos de los hijos por id (sin coincidencias por nombre). La agenda muestra solo partidos programados desde hoy.

> **Actualización (2026-12-21).** Título fijo **«Escoge tu avatar para entrar»**, con el código de cuenta debajo. Debajo de los avatares, **destacados**: avisos del club (anuncios **fijados** de la Cartelera) y **Plan semanal** con los partidos programados y los **entrenamientos** (convocatorias `training`) de la **semana en curso** (lunes a domingo, `weekRangeLocal` en `src/lib/dates.ts`) de todos los equipos de cada hijo (`players.team_id` + `player_teams`, cargados con `loadPlayerTeams`, compartido con «Calendarios») y de las convocatorias en que le han doblado.

> **Actualización (2026-12-21, registro familiar).** El avatar del adulto muestra **su nombre** (`profiles.full_name`) y sus iniciales, con el texto «Adulto responsable · PIN». Si la familia aún no tiene PIN, el título pasa a «Bienvenido a vuestro espacio familiar», aparece el aviso para entrar en el avatar propio y crear el PIN, y los avatares de los hijos quedan desactivados hasta crearlo (§5.3).

- Pantalla "¿Quién está viendo?" con el código de cuenta.
- Tile de **Adultos Responsables** (abre teclado de **PIN OTP** de 4 dígitos).
- Un tile por hijo/a, con avatar personalizable (`AvatarUpload`), equipo y edad calculada.
- Bloques de resumen: **Equipos** de los hijos y **Plan semanal** (agenda de partidos próximos).

### 7.11 Avatares — `AvatarUpload.tsx`

Subida de avatar para jugadores o perfiles: validación de tipo (JPG/PNG/WebP) y tamaño (máx. 2 MB), previsualización, subida a Storage `player-docs/avatars/...` y actualización de `players.avatar_url` o `profiles.avatar_url`.

### 7.12 Chats — `Chats.tsx`

> **Actualización (2026-12-07).** Canales por perfil: **coach** — chat de sus equipos (salvo U12) y de las familias; **adulto de familia** — chat privado con el club, canales de familia, **chat de equipo de sus hijos** (salvo U12; decisión P4) y difusión en solo lectura; **hijo** — chat de sus equipos (salvo U12); **senior** — chat de sus equipos (salvo U12) y difusión; **staff** — difusión. Equipos del entrenador desde `coachTeamIds`; equipos de cada jugador desde `players.team_id` + `player_teams`. Se eliminó la rama del rol `player`. Errores al enviar notificados.

Mensajería en **tiempo real** (Supabase Realtime) con estos tipos de canal:

- **`team`** — chat del equipo (jugadores + staff), oculto para categorías **U12**.
- **`family`** — chat de familias de un equipo (adultos responsables + staff).
- **`broadcast`** — canal de difusión del club (escritura solo admin/coach).
- **`private`** — conversación privada 1-a-1 entre **administración y una familia** (solo visible en el perfil de Adultos Responsables).
- **Canales de rol** (nuevos): **`admins`** (Administradores), **`coaches`** (Entrenadores) y **`staff`** (Staff). Son canales de grupo **sin equipo asociado** (`team_id NULL`) que reutilizan la tabla `team_messages`. Se muestran según el **array de roles** del usuario (un usuario puede tener varios): el admin participa en los tres; entrenadores y staff, en el suyo.

La construcción de la lista de canales depende del rol:
- **Admin**: canales de rol (admins/coaches/staff), canal de equipo y de familias por cada equipo, difusión, y un canal privado por familia.
- **Coach**: canal `coaches`, canales de sus equipos asignados + difusión.
- **Staff**: canal `staff` + difusión.
- **Family**: canal de familias por equipo de cada hijo, difusión (solo lectura) y canal privado con administración; el perfil hijo solo ve el chat de equipo si **no** es U12.
- **Player**: chat de su equipo si no es U12.

**Estado efectivo de cada canal** (`lib/chatChannels.ts` + tabla `chat_channels`): cada canal puede estar `enabled`/deshabilitado y en estado `open` / `closed` / `archived`. La **ausencia de fila equivale a activo y abierto** (compatibilidad hacia atrás). El visor aplica esa configuración: oculta los deshabilitados y los archivados, y marca los cerrados como **solo lectura**. La gestión de estos estados la realiza el admin desde `ChatsManager` (§7.15).

Reglas de acceso reforzadas en base de datos (RLS + función `user_can_access_team_channel`, ampliada para conceder acceso `admins→admin`, `coaches→coach`, `staff→staff`). La escritura además exige que el canal esté abierto (`chat_channel_open`). Marca de leídos en mensajes privados. Escucha el evento `open-private-chat` para saltar a la conversación con una familia concreta.

> **Arreglo (2026-12-21) — mensajes que no llegaban.** `supabase.channel(nombre)` devuelve el canal existente si ya hay uno con ese nombre y `removeChannel` es asíncrono. Como la lista de canales se recalcula varias veces mientras se cargan equipos y configuración, la suscripción se rehacía con el mismo nombre y reutilizaba el canal anterior (aún uniéndose o ya cerrándose): o fallaba al añadir el escuchador o el cierre pendiente se llevaba la suscripción nueva. Ahora cada suscripción usa un nombre único (`uniqueChannelName`, `src/lib/realtime.ts`; también en `ConvocatoriesManager` y `NewsBoard`), el efecto depende solo de la identidad del canal (tipo, equipo, familia) y los fallos de suscripción se registran en consola.

### 7.13 Cartelera / Tablón — `NewsBoard.tsx` (todos los roles)

> **Actualización (2026-12-07).** El nombre del autor se guarda en el propio anuncio (`announcements.author_name`, rellenado por un trigger en M4), así que cualquier usuario lo ve sin leer `profiles`. Pueden publicar quienes tengan rol admin o coach (aunque no sea su rol principal).

Tablón general del club, ya **funcional** sobre la tabla real `announcements` (sustituye al antiguo placeholder). Es la vista **"Cartelera"** del menú:

- **Lectura (todos los roles autenticados)**: lista de anuncios ordenada por **fijados primero** y luego por fecha (más reciente arriba). Cada anuncio muestra título, cuerpo, autor (nombre del admin/coach o "Equipo del club") y fecha/hora local. Los anuncios **fijados** se resaltan con el color corporativo y un icono de chincheta.
- **Gestión (solo admin y coach)**: bloque **"Publicar anuncio"** con título (obligatorio) y cuerpo; por cada anuncio, botones para **fijar/desfijar arriba** (`pinned`) y **eliminar**. El autor se firma con el `uid` de quien publica.
- **Tiempo real**: la cartelera se refresca en vivo (Supabase Realtime sobre `announcements`) cuando cualquier admin/coach publica, edita o borra.

> La pestaña **"Tablón"** de `PlayerView` (§7.9) lee también la tabla `announcements`.

### 7.14 `PlayersList.tsx` *(eliminado)*

Ya no existe; el listado de jugadores está en «Fichas jugadores» (§7.16-bis).

### 7.15 Gestión de chats — `ChatsManager.tsx` (solo admin)

Consola que da al administrador control sobre el **ciclo de vida de cada canal**, accesible desde el botón "Gestionar chats" de `TeamsManager`. Persiste en la tabla `chat_channels` (upsert por `channel_key`):

- **Canales generales**: Difusión y los tres canales de rol (Administradores, Entrenadores, Staff).
- **Canales por equipo y familia**: por cada equipo, su chat de equipo (salvo U12, que solo tiene familias) y su chat de familias.

Por cada canal ofrece: **activar/desactivar** (`enabled`), cambiar el **estado** (`open` = abierto · `closed` = solo lectura · `archived` = archivado/oculto) y **eliminar** — que borra el **historial de mensajes** (`team_messages` filtrados por `channel_type`/`team_id`) y deja el canal desactivado, con diálogo de confirmación por ser irreversible. La lógica de claves y estado efectivo se comparte con el visor vía `lib/chatChannels.ts`.

### 7.16 Ficha Federativa PDF — `FederativaDoc.tsx` (family/senior)

Flujo de la **Ficha Federativa Única** que complementa al registro documental:
- **Descarga de la ficha por jugador**: en lugar de una plantilla en blanco genérica, la sección "Descarga tu ficha federativa" lista los jugadores visibles del usuario (hijos de la familia y/o su propia ficha senior, resueltos por RLS sobre `players`) y ofrece, por cada uno, el **PDF cumplimentado que el administrador ha subido** (`players.federativa_pdf_url`). Si el club aún no la ha subido, se muestra "Aún no disponible".
- Por cada `registrations` del usuario (adulto + menores), **subida del PDF firmado** tras el reconocimiento médico (`accept="application/pdf"`, a Storage `player-docs/${uid}/federativa_...pdf`). Al subir, se fija `registrations.federativa_pdf_url` y `federativa_status = 'pending'`.
- Badge de estado (**en revisión / aprobada / rechazada**) y enlace para ver el PDF subido.

El admin la valida como un documento más en `ValidationConsole` (§7.2). La escritura del PDF firmado por parte de la familia se apoya en la política `registrations_update_own`. La **preparación/subida** de la ficha por jugador la realiza el administrador en `PlayerDocuments` (§7.16-bis).

### 7.16-bis Documentación por jugador — `PlayerDocuments.tsx` (solo admin)

Pantalla **"Fichas jugadores"** (nav admin) donde el administrador gestiona, por cada jugador de `players`, su documentación oficial:
- **Ficha federativa (PDF)** cumplimentada → `players.federativa_pdf_url` (es el PDF que la familia/senior descarga en `FederativaDoc`).
- **Foto** (JPG/PNG/WebP) → `players.photo_url`.
- **Documento de identidad** (imagen o PDF) → `players.id_document_url`.
- **Tipo de documento** (`DNI` · `NIE` · `Pasaporte` · `DNI tutor`) → `players.id_document_type` y **número** → `players.id_document_number`.

Cada archivo se sube al bucket `player-docs` en `players/${playerId}/${tipo}_${timestamp}.${ext}` (política `player_docs_admin_all`) y su URL pública se persiste en la columna correspondiente. La lista muestra buscador por nombre, el identificador de cuenta (código de familia o "Senior") e indicadores de qué documentos ya están aportados; el diálogo "Gestionar" concentra la edición de datos y las subidas, con validación de tipo/tamaño (máx. 5 MB).

### 7.16-ter Alta e importación de jugadores — `PlayerImport.tsx` (solo admin)

Componente embebido en la parte superior de «Fichas jugadores» (`PlayerDocuments`) que permite al administrador dar de alta jugadores sin depender del registro federativo de las familias. Se organiza en tres pestañas:

- **Manual**: un diálogo crea directamente una fila en `players` con `full_name` (obligatorio), `birth_date`, `id_document_type`, `id_document_number` y equipo. Si se elige equipo, se fija `players.team_id` y se inserta también en `player_teams` (equipo principal + soporte multi-equipo).
- **CSV**: importación masiva desde un fichero de texto. Se muestra un **indicador de la estructura del CSV** (tabla de columnas, ejemplo y botón «Descargar plantilla CSV»). Columnas admitidas (cabecera obligatoria, con alias en español; separador `,` o `;` autodetectado): `nombre` y `apellidos` (obligatorias, en dos columnas), `fecha_nacimiento` (obligatoria; `AAAA-MM-DD` o `DD/MM/AAAA`), `tipo_documento` (`DNI`·`NIE`·`Pasaporte`·`DNI tutor`), `numero_documento` y `equipo` (se resuelve por nombre contra un equipo existente y crea el vínculo en `player_teams`). El indicador de estructura **lista los valores posibles de la columna `equipo`** (los equipos existentes cargados de `teams`, con su categoría) para que el admin sepa exactamente qué escribir. Columna opcional **`dorsal`** (2026-12-21; alias `numero_dorsal`, `n_dorsal`): solo para jugadores que ya tienen número; exige equipo, número entre 0 y 999, se marcan como error los repetidos dentro del CSV y los que ya tiene otro jugador de ese equipo, y se asigna tras crear al jugador con la RPC `set_player_dorsal`. El parseo vive en `src/lib/playersCsv.ts` (sobre el lector común `src/lib/csv.ts`, compartido con la importación de partidos, §7.19). Antes de importar se muestra una **previsualización** que clasifica cada fila en nuevo / duplicado (mismo nº de documento o mismo nombre ya existente → se omite) / con errores; solo se insertan las filas válidas.
- **Fotos (ZIP)**: vinculación masiva de fotos. El admin sube un ZIP y **el nombre de cada archivo debe ser el identificador del jugador**: su `numero_documento` (recomendado) o su nombre completo (también se admite el `id` UUID); la comparación ignora mayúsculas, acentos y las carpetas internas del ZIP. El ZIP se lee **sin dependencias externas** con `src/lib/zip.ts` (parseo del *central directory* + `DecompressionStream('deflate-raw')` para las entradas *deflate*). Cada imagen (JPG/PNG/WebP, máx. 5 MB) se sube a `players/${playerId}/photo_${timestamp}.${ext}` en `player-docs` y se persiste en `players.photo_url`. Al finalizar se muestra un resumen por archivo (vinculada / sin coincidencia / con error).

Todas estas operaciones se apoyan en las políticas RLS ya existentes: `players_admin_all` / "Admins manage all players" (INSERT/UPDATE de `players`), `player_teams_admin_all` (INSERT en `player_teams`) y `player_docs_admin_all` (subida al bucket). No se han añadido tablas, columnas ni migraciones nuevas.

### 7.17 Dorsales — `DorsalManager.tsx` (coach/admin)

- Selector de equipo (mismos equipos que en Asistencia: `coach_teams` para el coach, todos para el admin).
- Por jugador del equipo, campo de **dorsal** con guardado individual.
- El dorsal es **único dentro de cada equipo** (índice parcial `UNIQUE(team_id, dorsal)` en `player_teams`); al intentar duplicarlo se muestra un error claro.
- El guardado se hace vía **RPC `set_player_dorsal(_player_id, _team_id, _dorsal)`** (`SECURITY DEFINER`), que valida que el llamante es admin o coach y hace **upsert** del vínculo `player_teams`. Así los entrenadores asignan dorsales **sin** obtener permiso de escritura para reasignar equipos (que sigue siendo tarea del admin). Pasar dorsal vacío lo borra.

### 7.18 Tallas / Equipación — `EquipmentSizes.tsx` (family/senior)

> **Actualización (2026-12-21) — una única talla general.** Cada jugador tiene una sola **«Talla»** general para todo (columna `equipment_sizes.reversible_size`). Si alguno de sus equipos viaja, debajo aparece el bloque **«Ropa de viaje (opcional)»** con chándal, polo, sudadera y mochila, que se pueden **consultar y cambiar**; vacías significan «Igual que la general». Si el equipo no viaja, al guardar solo se envía la talla general y se conservan los valores de ropa de viaje que hubiera. Avisos en singular («Talla guardada»).

Formulario de tallas por jugador **condicional al nivel del equipo**:
- Si alguno de los equipos del jugador tiene `teams.travels = true` (**"equipo que viaja"**, configurable en `TeamsManager`), se muestra además la **ropa de viaje**: chándal, polo de paseo, sudadera y mochila reglamentaria.
- Si el jugador solo juega liga local, se muestra **solo la talla general**.
- Junto al nombre de cada jugador se muestra un icono de **camiseta de tirantes** (`TankTopIcon.tsx`, propio porque la librería de iconos no lo trae).
- Las tallas se guardan (upsert por `player_id`) en la tabla `equipment_sizes`. La familia gestiona las de sus hijos/as; el jugador Senior las suyas (`selfPlayerId`). Admin/coach pueden leerlas (para la futura logística de pedidos del Módulo 9 completo).

### 7.19 Calendarios — `Calendars.tsx` (todos los roles; admin y coach gestionan)

> **Actualización (2026-12-21).** Sustituye a la antigua sección «Partidos» (`MatchesManager.tsx`, eliminado). Núcleo del **Módulo 6**.

Entrada **«Calendarios»** del menú (id de vista `calendarios`). Lee todos los partidos con **`useMatches()`** (la RLS permite leerlos a cualquier autenticado) y los equipos de `teams`.

- **Filtros** (barra superior; lógica pura en **`src/lib/calendar.ts`**, `filterMatches`, con pruebas en `src/lib/__tests__/calendar.test.ts`):
  - **Equipos**: «Mis hijos» / «Mis equipos» (equipos propios del perfil activo, hook **`useMyTeams`** en `src/hooks/use-my-teams.ts`: adulto de familia → todos los equipos de sus hijos; perfil hijo → los del hijo; senior → los suyos; entrenador → sus `coach_teams`; admin y staff no tienen y ven todos), un botón **por hijo** (familias con varios hijos), «Todos los equipos» y «Elegir equipos…» (selección libre de uno o varios equipos).
  - **Fechas**: Próximos (desde hoy, por defecto), Esta semana (lunes a domingo), Este mes, Entre fechas (desde/hasta) y Toda la temporada (incluye los ya jugados).
  - **Competición** (Todas / Insular / Autonómica / Otra) y **Condición** (casa y fuera / solo casa / solo fuera).
  - **Ordenar por**: **Fecha** (grupos por día, cronológicos) o **Equipo** (grupos por equipo, alfabéticos; dentro, cronológicos) — `groupMatches`.
  - Los filtros **se recuerdan** por usuario y perfil en `localStorage` (`sbt.calendar.<uid>.<perfil>`; `parseCalendarPrefs` ignora valores corruptos). Se leen tras montar, sin acceso a `localStorage` en el servidor.
- **Tarjeta de partido** (componente compartido **`MatchCard.tsx`**, también en `PlayerView` y en el inicio de familias): enfrentamiento en **orden federativo Local – Visitante**, **CASA/FUERA**, competición, **«Horario provisional»**, **JUGADO/SUSPENDIDO**, fase, nº de acta, fecha y hora («hora por confirmar» si falta), pabellón con enlace a **Google Maps**, notas, **«Juega: …»** con los hijos de la familia que juegan ese partido, y el aviso **«Horario cambiado · antes: …»** si la fecha, hora o pabellón cambió hace menos de 7 días (`isRecentlyChanged`, `RECENT_CHANGE_DAYS`; solo partidos no pasados). Si el partido ha cambiado alguna vez, **«Ver cambios de horario»** abre el historial completo (antes → ahora, con fecha del cambio).
- **Gestión** (admin: todos los equipos; coach: solo partidos de sus equipos, igual que `can_manage_team` en la BD): **«Nuevo partido»** y **editar** (lápiz) con **`MatchFormDialog.tsx`**: equipo, rival, condición, **competición**, fecha, hora, **horario provisional** (en un partido nuevo se marca solo al elegir *Insular*, salvo que el usuario lo cambie), **estado** (Programado / Jugado / Suspendido; solo al editar), pabellón, dirección, fase, nº de acta y notas. Al editar no se envía `created_by`; la BD registra quién modificó (`updated_by`) y, si cambian fecha/hora/pabellón, el historial. **Eliminar** pide confirmación y recuerda que, si solo cambia el horario, es mejor editar para que las familias vean el aviso.
- **Importación CSV** (solo admin/coach; 2026-12-21): botón **«Importar CSV»** que abre un `Dialog` con el componente **`MatchesCsvImport.tsx`**. Muestra la estructura del CSV (tabla de columnas, valores posibles de `equipo`, ejemplo y botón «Descargar plantilla CSV» con separador `;`). Columnas (cabecera obligatoria, separador `,` o `;` autodetectado, alias en español e inglés): **`equipo`** (nombre exacto —sin distinguir mayúsculas ni acentos— o UUID de un equipo que el usuario gestiona: admin todos, coach sus `coach_teams`), **`rival`**, **`condicion`** (`CASA`/`FUERA`, también `LOCAL`/`VISITANTE`) y **`fecha`** (`AAAA-MM-DD` o `DD/MM/AAAA`) obligatorias; opcionales `hora` (se normaliza a `HH:MM`), `pabellon`, `direccion`, `fase`, **`numero_acta`** (alias `cod. partido`, `acta`, `match_number`…), `notas`, **`competicion`** (`INSULAR`/`AUTONOMICA`/`OTRA`; alias `competition`, `ambito`) y **`provisional`** (`SI`/`NO`; alias `horario_provisional`). Antes de importar se **previsualiza** cada fila: **nuevo**; **actualizar** (ya existe un partido con ese `numero_acta` del mismo equipo y algún dato cambia); **sin cambios**; **duplicado** (mismo equipo + fecha + rival ya guardado sin nº de acta, o sin nº de acta en el CSV → se omite); **error** (columna inválida, equipo no reconocido o ambiguo, nº de acta de otro equipo, fila repetida en el CSV). Las filas nuevas y a actualizar se envían en **un único `upsert(..., { onConflict: "match_number" })`** (todo o nada), posible gracias al `UNIQUE (match_number)` real de M3 (los `NULL` no colisionan). Reglas: las columnas opcionales **ausentes de la cabecera no se envían**, así que al actualizar se conservan; `status` nunca se envía (los nuevos quedan `scheduled`, los existentes mantienen el suyo); `created_by` se firma con el usuario actual, como exige la política `matches_staff_insert`, pero al actualizar la base de datos **conserva el autor original** (trigger `matches_track_changes`, §8.11). `is_provisional` se envía siempre (mismas claves en todas las filas del upsert): el valor del CSV; si la celda o la columna faltan, el ya guardado al actualizar o, en un partido nuevo, *provisional* si la competición es insular. Los cambios de fecha, hora o pabellón de un reimporte quedan en el **historial** y generan el aviso «Horario cambiado». La lógica pura vive en **`src/lib/matchesCsv.ts`** (`parseMatchesCsv`, `planMatchImport`, `toMatchPayload`, con pruebas en `src/lib/__tests__/matchesCsv.test.ts`) y el parseo CSV común (separador, comillas, BOM, alias de cabecera, fechas) en **`src/lib/csv.ts`**, compartido con la importación de jugadores (§7.16-ter).

Los avisos de cambios recientes se leen con **`useRecentScheduleChanges`** (`src/hooks/use-schedule-changes.ts`, último cambio por partido de los últimos 7 días) y el historial con `fetchMatchScheduleHistory`. Los helpers de formato siguen en **`src/lib/matches.ts`** (`sortMatches`, `localVisitante`, `mapsUrl`) y se reutilizan en `PlayerView` (§7.9), `FamilyAgenda` (§7.10) y la «Próxima jornada» (§7.24).

### 7.20 Cuentas de acceso — `FamilyProvisioning.tsx`, `CreateUserCard.tsx` (solo admin)

> **Actualización (2026-12-22).** La sección, antes «Cuentas de familias», incorpora **«Crear un usuario»** (`CreateUserCard.tsx`): alta individual de **cualquier rol** con nombre, apellidos, rol, **usuario o correo** (opcional; vacío genera «Nombre.A») y **contraseña temporal** (opcional, 8-72 caracteres; vacía genera 12). Llama a la Edge Function **`admin-create-user`** (§8.8). No se envía ningún correo; la persona **debe cambiar la contraseña** al entrar (§5.5). Crear un administrador pide confirmación. La credencial se suma a la lista de pendientes de entrega, donde `provisioned_credentials.child_name` guarda el nombre de la persona. Al entrenador se le asignan después sus equipos en «Miembros». La generación por equipo para familias no cambia; el CSV exportado se llama ahora `credenciales.csv`.

> **Actualización (2026-12-07).** Se puede crear **una sola cuenta para varios hermanos**: los seleccionados que ya comparten familia se agrupan siempre, y los que no tienen familia se agrupan si se marca «son hermanos». La Edge Function acepta `playerIds[]`, rechaza familias que ya tienen adulto responsable, **deshace** usuario y familia si algo falla y limita el CORS con el secreto `ALLOWED_ORIGIN` (§8.8). Las credenciales muestran su **caducidad** (`expires_at`, 14 días), ocultan la contraseña si ha caducado o se ha usado, y hay un botón **«Borrar caducadas»** (RPC `purge_expired_credentials`). El CSV se genera con `downloadCsv`.

Pantalla **"Cuentas de acceso"** (nav admin, icono llave) que permite al administrador **crear cuentas de acceso para los padres/tutores sin depender del registro público**. Es el paso natural tras importar los jugadores por CSV (§7.16-ter): el club da de alta a los jugadores y luego genera credenciales para sus familias.

- **Generación por equipo**: el admin elige un equipo y ve la lista de sus jugadores **que aún no tienen un tutor con acceso** (su familia no existe, o existe pero sin adulto responsable vinculado —`families_meta.head_profile_id` nulo—). Puede seleccionar varios (o "Seleccionar todos") y pulsar **"Generar N cuenta(s)"**.
- **Edge Function `admin-provision-parents`** (`service_role`): valida que el llamante es admin y, por cada jugador, crea un usuario de Auth con **email sintético** `<usuario>@sbtmaspalomas.local`, un **nombre de usuario único** con el formato del club **«Nombre.A-AA»** (nombre del hijo/a mayor con la inicial en mayúscula, inicial del apellido y año de nacimiento, sin acentos; si ya existe, `-2`, `-3`…; sin jugadores, a partir del nombre indicado y sin año). Para entrar da igual escribirlo en mayúsculas o minúsculas y una **contraseña temporal** legible (12 caracteres sin símbolos ambiguos). Marca `must_change_password`, asigna rol `family`, **reutiliza o crea la familia** (`families_meta`) y engancha al jugador (`players.family_id`). Guarda las credenciales en `provisioned_credentials`.
- **Reparto de credenciales**: la pantalla muestra el resultado inmediato con las contraseñas visibles y una tabla de **"Credenciales pendientes de entrega"** con acciones **"Copiar todo"** y **"Exportar CSV"** (`credenciales.csv`). La contraseña temporal **desaparece automáticamente** en cuanto el tutor la cambia en su primer acceso (§5.5); las ya usadas se muestran atenuadas y marcadas como "Usada".

Seguridad: la tabla `provisioned_credentials` es **solo admin** (RLS `prov_creds_admin_all`); el padre invalida su propia contraseña temporal con la RPC `clear_my_provisioned_password` (`SECURITY DEFINER`).

---

### 7.21 Configuración · Logo del club — `LogoSettings.tsx` (solo admin)

> **Actualización (2026-12-07).** La vista «Configuración» (`ClubSettings.tsx`) reúne los **datos de pago del club** (`PaymentSettings`: IBAN validado con dígitos de control, Bizum, concepto y titular, guardados en `app_settings` con las claves `payment_iban`, `payment_bizum`, `payment_concept`, `payment_holder`; hook `src/hooks/use-club-settings.ts`) y el logo (`LogoSettings`).

> **Actualización (2026-12-21).** «Configuración» incluye también el editor del **cartel de la próxima jornada** (`JornadaPosterSettings.tsx`, §7.24).

Pantalla **"Configuración"** (nav admin, icono engranaje) para gestionar la **identidad visual dinámica** de la aplicación. En su primera funcionalidad permite al administrador **cambiar el logo del club** cuando quiera:

- **Formatos admitidos**: PNG, JPG y GIF; **tamaño máximo 3 MB**. Se valida el `MIME type` y el tamaño en cliente antes de subir.
- **Flujo**: el admin selecciona una imagen, ve una **vista previa comparada** (logo actual → logo nuevo) y pulsa **"Guardar logo"**. El fichero se sube al bucket público de Storage `branding` con un **nombre único por timestamp** (`logo_<ts>.<ext>`, evita servir una versión cacheada antigua), se obtiene su URL pública y se guarda en `app_settings.logo_url` (upsert por `key`).
- **Propagación en vivo**: al guardar se emite el evento `app-logo-updated`; el hook `useLogoUrl` (`src/hooks/use-branding.ts`) actualiza al instante el logo de la **cabecera** y de la **pantalla de login** sin recargar. La lectura de `app_settings.logo_url` funciona también para el usuario **anónimo** del login (RLS de lectura pública).

Seguridad: la tabla `app_settings` y el bucket `branding` permiten **lectura a cualquiera** (`anon`+`authenticated`) pero **escritura solo al administrador** (RLS `app_settings_admin_write`, `branding_admin_insert/update/delete` comprobando `public.has_role(auth.uid(), 'admin')`). Respaldo: si aún no hay logo configurado o falla la lectura, se usa `DEFAULT_LOGO_URL` (el logo histórico), semilla también de `app_settings.logo_url` en la migración.

### 7.22 Documentación — `MyDocuments.tsx` (family/senior/staff)

> **Actualización (2026-12-21).** La sección se llama **«Documentación»** (menú, título y accesos de Inicio). Muestra una tarjeta por cada miembro: el adulto y **cada hijo/a**. De todos se puede **subir o sustituir la foto y el documento de identidad (delante y detrás)** mientras no estén aprobados por el club; del adulto, también la firma. Las fichas federativas siguen en el apartado de abajo. La escritura usa la política existente `registrations_update_own` y el trigger `registrations_guard` (ruta en la carpeta propia, vuelta a «en revisión», documento aprobado no modificable), así que **no hizo falta ninguna política nueva**. Documentos exigidos para el semáforo: **menor**, ficha federativa y, en cuanto se suben, su foto y su documento (muchos menores no tienen documento de identidad); el adulto, sin cambios. La documentación que gestiona el club en «Fichas jugadores» (§7.16-bis, columnas de `players`) es independiente de esta.

Lista los registros del usuario (el suyo y los de sus hijos) con el estado de cada documento exigido (**sin aportar / en revisión / aprobado / rechazado**), el estado global y el motivo de rechazo. Permite subir o sustituir foto y documento de identidad, y volver a firmar. El fichero se sube a `player-docs/<uid>/documentos/…` y se guarda la ruta; la base de datos (trigger `registrations_guard`, M4) devuelve ese documento a «en revisión». Incluye debajo la **Ficha Federativa** (`FederativaDoc`).

Documentos exigidos (decisión D3, `src/lib/docStatus.ts`): **adulto** — foto, documento por las dos caras y firma (la federativa cuenta solo si se ha subido); **menor** — solo la ficha federativa. `ValidationConsole` usa las mismas reglas («Aprobar todos» solo aprueba lo exigido y aportado).

### 7.23 Solicitudes — `RegistrationRequests.tsx` (solo admin)

- **Equipos solicitados:** jugador, equipo pedido y equipo actual. *Asignar* inserta en `player_teams` y, si no tenía equipo principal, fija `players.team_id`. *Descartar* borra `requested_team_id`. Las solicitudes ya cumplidas no aparecen.
- **Roles solicitados:** adultos que pidieron ser entrenador o staff. *Conceder* añade el rol y, si no tiene hijos, quita `family`; *Descartar* borra `requested_role`.

### 7.24 Próxima jornada — `NextMatchday.tsx` (todos los roles; exportar imagen admin/coach)

Vista **«Próxima jornada»** del menú (icono calendario de rango), añadida el 2026-12-21. Muestra **automáticamente**, sin que nadie la prepare, los partidos de **todos los equipos del club** en los **próximos 7 días contando hoy** (`jornadaWindow`), leídos del calendario real (`useMatches`, tabla `matches`) y agrupados por día (`buildJornada`): día de la semana y fecha larga; por partido, hora, equipo, **CASA/FUERA**, enfrentamiento Local – Visitante con el nombre del club, pabellón con enlace a Google Maps y la marca **SUSPENDIDO** (tachado) si `status = 'cancelled'`. Con las flechas se pasa a la semana siguiente (y se vuelve, nunca antes de hoy). Desde Inicio hay un acceso rápido.

**Exportar imagen (admin y entrenador).** El botón **«Exportar imagen»** abre un diálogo con: casillas para **elegir los equipos** que salen (por defecto todos los que juegan esa semana), la opción **«Incluir partidos suspendidos»** (desactivada por defecto), una **vista previa** y los botones **«Descargar PNG»** (`proxima-jornada-AAAA-MM-DD.png`) y **«Compartir»** (Web Share API con fichero, si el dispositivo lo permite; si no, descarga). El cartel replica el formato «PARTIDOS DE LA SEMANA» del club: cabecera con logo, título y rango de fechas (`21 – 27 / DIC / 2026`), una fila por día y una fila por partido (hora · categoría o equipo · Local – Visitante con el club resaltado · pabellón), con los **partidos en casa resaltados** en el color del club. Se dibuja con **Canvas 2D** (`src/lib/jornadaPoster.ts`, 1080 px de ancho, alto según el número de partidos; sin dependencias nuevas). El logo se carga con CORS; si no se puede, la imagen se genera sin logo. El entrenador puede exportar el cartel de todo el club (los partidos son de lectura para cualquier autenticado) o desmarcar los equipos que no quiera.

**Estilo editable (solo admin).** En «Configuración» → **«Cartel de la próxima jornada»** (`JornadaPosterSettings.tsx`) el admin edita, con vista previa en vivo sobre partidos de ejemplo: título, nombre del club en los partidos, pie de imagen opcional, tipografía (fuentes de sistema: Arial, Arial Black, Impact, Verdana, Tahoma, Trebuchet MS, Georgia), qué muestra la columna de equipo (**categoría** sin el rango de edades, p. ej. «Mini (10-11 años)» → «MINI», o **nombre del equipo**), los 10 colores (principal, cabecera, fila del día, partidos y partidos en casa, líneas) y si se muestran el logo, el pabellón y el resaltado de los partidos en casa. Botón «Valores por defecto». Se guarda como JSON en **`app_settings`** con la clave **`jornada_poster_style`** (`saveJornadaStyle`; la RLS `app_settings_admin_write` impide que otro rol lo cambie) y se lee con el hook **`useJornadaStyle`** (`src/hooks/use-jornada-style.ts`), que se refresca al instante con el evento `jornada-style-updated`. `parseJornadaStyle` valida cada campo (colores `#RRGGBB`, fuentes de la lista, textos de 80 caracteres como máximo) y usa el valor por defecto en cualquier campo ausente o inválido, así que un JSON corrupto nunca rompe la exportación.

**Horario cambiado (2026-12-21).** Los partidos cuya fecha, hora o pabellón cambió en los últimos 7 días (`isRecentlyChanged`, §7.19) llevan la etiqueta **«HORARIO CAMBIADO»** en la lista de la jornada y, en el cartel exportado, el texto **«CAMBIO HORARIO»** bajo la hora (en el color principal, o en el texto de las filas en casa resaltadas). La marca del cartel se puede quitar en el estilo con **«Marcar los cambios de horario recientes»** (`markChanges`, activado por defecto). `buildJornada` recibe los partidos cambiados en `changedIds` y los marca en `JornadaEntry.scheduleChanged`. La marca «provisional» no se muestra en la jornada, por decisión del club.

### 7.25 Notificaciones push de cambios de horario — `PushToggle.tsx`, `src/lib/push.ts`, Edge Function `push-notifications`

Añadidas el 2026-12-21. Avisan **al móvil** cuando cambia la fecha, la hora o el pabellón de un partido.

- **Quién las recibe**: los usuarios que devuelve `match_notification_recipients(equipo)` (§8.12): adultos responsables de los jugadores del equipo (equipo principal o `player_teams`), jugadores senior del equipo y sus entrenadores, **excepto quien hizo el cambio**, y solo en los dispositivos donde hayan activado los avisos.
- **Activación** (tarjeta «Avisos en este móvil» en el inicio de familias, senior y entrenadores): pide permiso al navegador, registra el service worker **`public/sw.js`** (solo muestra notificaciones: no guarda caché ni intercepta peticiones), se suscribe con la clave pública VAPID que devuelve la función (acción `config`) y guarda la suscripción con la RPC `register_push_subscription` (tabla `push_subscriptions`). Estados: activados, desactivados, bloqueados por el navegador, navegador sin soporte y, en **iPhone/iPad, «añade la app a la pantalla de inicio»**: Apple solo permite notificaciones web a apps instaladas (iOS 16.4 o posterior). Para ello la app es instalable: `public/manifest.webmanifest` (modo `standalone`), iconos en `public/icons/` (generados del logo del club; si el logo cambia, hay que regenerarlos) y metaetiquetas en `src/routes/__root.tsx`. Al abrir la app con avisos activados, la suscripción se vuelve a asignar al usuario actual; al **cerrar sesión** se da de baja (`releasePushOnSignOut`, como máximo 3 s) para que un móvil compartido no siga recibiendo avisos de otra cuenta.
- **Envío**: tras guardar un partido con otra fecha, hora o pabellón (`MatchFormDialog`) o tras una reimportación CSV con partidos actualizados (`MatchesCsvImport`), la app llama a la función con la acción `notify` y los partidos afectados (`notifyScheduleChanges`) y muestra cuántos móviles se avisaron. La función comprueba que el llamante es admin o entrenador de esos equipos, **reclama atómicamente** los cambios del historial aún no avisados (`match_schedule_changes.notified_at`), compone un aviso por partido (horario actual frente al primero no avisado, de modo que varios cambios seguidos llegan en uno solo; `message.ts`, con pruebas de Deno en `message_test.ts`), envía con **`web-push`** (cifrado `aes128gcm` y firma VAPID; comprobado en Deno 2) y borra las suscripciones caducadas (404/410). Al tocar la notificación se abre la app.
- **Límites**: si la función no está desplegada o sin claves, la tarjeta no aparece y guardar sigue funcionando (el aviso simplemente no se envía). Los cambios hechos fuera de la app (p. ej. en el editor SQL) no se avisan hasta que alguien guarda de nuevo ese partido desde la app.

Lógica pura en **`src/lib/jornada.ts`** (ventana, agrupación, fechas en español, `posterRange`, estilo por defecto y validación), con pruebas en `src/lib/__tests__/jornada.test.ts`. La descarga de ficheros pasa a un helper común, **`src/lib/download.ts`** (`downloadBlob`), que usa también `csvExport.ts`. Sin cambios de base de datos.

---

## 8. Capa de datos (Supabase)

### 8.1 Sin datos de demostración

Se han eliminado `src/lib/clubStore.ts`, `src/hooks/use-club-data.tsx` y `src/force-rebuild.ts`. Todas las vistas leen Supabase directamente. Utilidades comunes: `src/lib/errors.ts` (`userMessage`, `authMessage`: mensajes en español, detalle solo en consola), `src/lib/dates.ts` (fecha local, edad, temporada julio–junio), `src/lib/storage.ts` (subida a rutas propias `uploadOwnDoc`, límite de 10 MB, tipos permitidos, enlaces firmados con `signPlayerDoc`), `src/lib/csvExport.ts`. Los tipos de `src/integrations/supabase/types.ts` se escribieron a mano para el esquema final y, **el 2026-12-21, tras aplicar M1–M5 en el proyecto `kiifznmcpyvalupdtnrq`, se verificaron contra la base real** (volcado de columnas, funciones y enums desde el editor SQL). Se ajustaron `registrations` (`user_id`, `full_name` y `doc_status` obligatorios; `updated_at`) y `profiles` (columnas heredadas `doc_type`, `doc_number`, `birth_date`, sin uso en el código). Quedan fuera a propósito: `family_pins` (privada, solo vía RPC), `families_meta.adult_pin` (la borra M6) y `family_members`, tabla presente en la base real con RLS activa que no aparece en ninguna migración ni la usa el código (pendiente de decidir si se elimina). Cualquier cambio de esquema posterior debe actualizar los tipos en el mismo cambio (PLAN_TECNICO 5.10).

### 8.2 Esquema PostgreSQL (migraciones `supabase/migrations/`)

Tablas con **Row Level Security (RLS)** activada:

| Tabla | Propósito | Notas de acceso |
|-------|-----------|-----------------|
| `profiles` | Perfil de usuario (email, **`username`**, nombre, avatar, teléfono) | Lectura/edición propia; admin lee todos. `username` único (case-insensitive) para las cuentas provisionadas |
| `user_roles` | Roles por usuario (enum `app_role`) | Lectura propia; admin gestiona todos |
| `coach_teams` | Equipos asignados a un entrenador | Admin gestiona; coach lee lo suyo |
| `teams` | Equipos (nombre, categoría, `age_category`, `travels`) | Lectura para autenticados; admin gestiona |
| `players` | Jugadores (nombre, fecha nac., `team_id`, `family_id`, `avatar_url`, `user_id`, **`federativa_pdf_url`**, **`photo_url`**, **`id_document_url`**, **`id_document_type`**, **`id_document_number`**) | Familia lee/edita sus hijos; el propio jugador Senior gestiona su ficha (`user_id = auth.uid()`); coach lee todos; admin gestiona (incl. subida de ficha federativa, foto y documento) |
| `player_teams` | Puente jugador↔equipo (**multi-equipo**) + `dorsal` (único por equipo) | Lectura autenticados; admin gestiona; dorsal vía RPC `set_player_dorsal` |
| `families_meta` | Ficha de familia (head, email, `reference_code`, `adult_pin`) | Familia lee/gestiona la suya; admin todo |
| `standings` | Clasificación por equipo | Lectura autenticados; admin gestiona |
| `club_events` | Eventos del club (torneos, campus…) | Lectura autenticados; admin gestiona |
| `matches` | Partidos/calendario (rival, `is_home`, fecha/hora, pabellón+dirección, fase, `match_number` único, estado, `competition`, `is_provisional`, `schedule_changed_at`, `updated_by`) | Autenticados leen; `can_manage_team` (admin o coach del equipo) inserta (`created_by = auth.uid()`), edita y borra (§8.11) |
| `match_schedule_changes` | Historial de cambios de fecha/hora/pabellón de cada partido (antes/después, quién y cuándo; `notified_at` cuando se avisó por push) | Autenticados leen; solo lo escribe el trigger `matches_track_changes` (§8.11) y la Edge Function (`notified_at`) |
| `push_subscriptions` | Dispositivos con notificaciones push activadas (endpoint y claves de cifrado del navegador) | Cada usuario lee las suyas; se escriben solo con las RPC `register_push_subscription` / `unregister_push_subscription` (§8.12) |
| `team_messages` | Mensajes de canales team/family/broadcast/admins/coaches/staff | Controlado por `user_can_access_team_channel` + `chat_channel_open`; admin puede borrar |
| `chat_channels` | Config/estado de cada canal (`channel_key`, `kind`, `enabled`, `status`) | Lectura autenticados; gestión solo admin |
| `private_messages` | Mensajes privados admin↔familia | Solo admin y familia receptora; admin puede borrar |
| `registrations` | Registros federativos (adulto/menor, docs, autorizaciones, estados por documento, `federativa_pdf_url`/`federativa_status`) | Admin gestiona todo; cada usuario ve/inserta/**actualiza** los suyos (`user_id = auth.uid()`) |
| `payments` | Cuotas y pagos (importe, periodo, estado, comprobante) | Admin gestiona; familia/jugador ven los suyos (por `family_id` o `players.user_id`) y aportan justificante solo vía RPC `add_payment_receipt` |
| `payment_plans` | Tipo de cuota confirmado por jugador y temporada (`plan` = `installments`/`single`, `installment_due_dates`, `confirmed_by`, `confirmed_at`) | Admin y familia/jugador dueños **leen**; se escribe solo vía `choose_payment_plan` |
| `payment_receipts` | Historial de justificantes por cuota (`payment_id`, `file_path`, `uploaded_by`) | Admin y familia/jugador dueños de la cuota **leen**; nadie lo modifica ni borra; se añade solo vía `add_payment_receipt` |
| `fee_schedules` | Importes y fechas límite de cada tipo de cuota (senior/federado/escuela) | Admin edita; todos leen |
| `convocatorias` | Convocatorias de entreno/partido (+ `min_players`) | Admin/coach gestionan; autenticados leen |
| `convocatoria_responses` | Respuestas de jugadores a convocatorias | Admin/coach todo; jugador/familia gestionan la suya |
| `convocatoria_extra_players` | Jugadores "doblados" en una convocatoria | Admin/coach gestionan; jugador/familia leen lo suyo |
| `attendance` | Asistencia por jugador/equipo/día (`status`, `absent_reason`) | Admin/coach gestionan (`recorded_by = auth.uid()`); jugador/familia leen lo suyo |
| `equipment_sizes` | Tallas de equipación por jugador | Familia/senior gestionan lo suyo; admin/coach leen |
| `announcements` | Cartelera del club (título, cuerpo, `pinned`, autor) | Autenticados leen; admin/coach publican/editan/borran (firmando `author_id`) |
| `provisioned_credentials` | Credenciales generadas por el club (usuario + contraseña temporal por jugador/familia) | **Solo admin** (`prov_creds_admin_all`); el padre borra la suya vía RPC `clear_my_provisioned_password` |
| `app_settings` | Ajustes globales clave/valor de la app (`logo_url`, datos de pago `payment_*` y estilo del cartel de la jornada `jornada_poster_style`, JSON) | **Lectura pública** (`anon`+`authenticated`, para el login); **escritura solo admin** (`app_settings_admin_write`) |

Estas tablas están **versionadas en `supabase/migrations/`** desde el saneamiento de la **Fase 0** (migraciones `20260721090000`–`20260721090300`), las **Fases 2-5** (migraciones `20260722100000`–`20260722100300`) y la **Fase 1 · Calendario/Partidos** (migración `20260723100000_matches.sql`, que además siembra unos partidos de ejemplo), y **tipadas en `src/integrations/supabase/types.ts`** sin accesos `as any`.

**Funciones y triggers relevantes**:
- `handle_new_user()` — crea `profiles` (incluido **`username`** desde la metadata) + rol por defecto (`family`, o `admin` para emails bootstrap) y auto-vincula familias por email.
- `clear_my_provisioned_password()` — RPC `SECURITY DEFINER` que el propio padre/tutor ejecuta en su primer acceso para **invalidar su contraseña temporal** (pone `temp_password = NULL`, `used = true`) en `provisioned_credentials`.
- `has_role(user, role)` — helper `SECURITY DEFINER` usado en las políticas RLS.
- `set_self_registration_role()` — RPC `SECURITY DEFINER` que fija el rol principal del propio usuario al terminar el registro (responsable/senior/coach/staff).
- `add_family_children(_payload)` — RPC `SECURITY DEFINER`: el adulto responsable ya registrado inscribe más menores (§7.1-bis). Usa la función interna `_register_family_children`, compartida con `complete_registration` y no ejecutable por el cliente.
- `add_payment_receipt(_payment_id, _path)` — RPC `SECURITY DEFINER`: añade un justificante al historial y lo deja en revisión; en cuotas de temporada exige el tipo de cuota confirmado (§7.3).
- `choose_payment_plan(_player_id, _season, _plan)` — RPC `SECURITY DEFINER`: la familia/senior confirma una vez el tipo de cuota; el admin lo cambia en cualquier momento, rehaciendo las cuotas pendientes (§7.3).
- `set_player_dorsal(_player_id, _team_id, _dorsal)` — RPC `SECURITY DEFINER` que fija el dorsal de un jugador en un equipo (upsert en `player_teams`); solo admin/coach, con dorsal único por equipo.
- `compute_family_reference_code()` + trigger `refresh_family_reference_code` — genera el código de familia «Nombre.A-AA» a partir del primer hijo inscrito (§9, §8.13).
- `derive_age_category()` — deriva `U12` / `U14+` a partir de la categoría del equipo.
- `user_can_access_team_channel()` — autoriza acceso a canales de chat (menores U12 sin chat de equipo; canales de rol `admins`/`coaches`/`staff`).
- `chat_channel_open(kind, team_id)` — indica si un canal admite escritura ahora mismo (activo y `open`); ausencia de fila ⇒ `true`.
- `update_updated_at_column()` — mantiene `updated_at`.

### 8.3 Storage

- Bucket público **`avatars`** (avatares y logo histórico del club).
- Bucket público **`branding`** (logo del club editable por el administrador; §7.21). **Lectura pública** (`anon`+`authenticated`, para el login sin sesión) y **escritura solo admin** (`branding_admin_insert/update/delete`).
- Bucket **`player-docs`** (documentación de registro, comprobantes de pago, avatares subidos y **documentación por jugador subida por el admin** en `players/${playerId}/…`: ficha federativa, foto y documento de identidad). Además de las políticas por carpeta de usuario (`${auth.uid()}/…`), el administrador tiene acceso total al bucket vía `player_docs_admin_all`.

### 8.4 Realtime

Publicación `supabase_realtime` incluye `team_messages`, `private_messages`, desde la Fase 2 `convocatoria_responses` y `convocatoria_extra_players` (para el refresco en vivo del panel de convocatorias del entrenador) y, desde la Fase 6, **`announcements`** (para el refresco en vivo de la Cartelera, §7.13). `useClubData` también se suscribe a cambios de esquema para refrescar el store demo.

### 8.5 Saneamiento de migraciones (Fase 0)

El repo tuvo temporalmente una carpeta `supabase/manual/` con SQL **aditivo e idempotente que se aplicaba a mano** en el editor de Supabase/Lovable, para objetos creados fuera del pipeline de migraciones. En el **saneamiento de la Fase 0** ese SQL se **promovió a `supabase/migrations/`** y la carpeta manual se retiró:

- `20260721090000_players_columns_player_teams_storage.sql` — columnas `players.avatar_url` y `players.user_id` (+ RLS de Senior/familia), tabla puente `player_teams` (+ RLS) y bucket de Storage `player-docs` (+ políticas por carpeta de usuario).
- `20260721090100_registrations.sql` — tabla `registrations` (incluidas las columnas del semáforo por documento) + RLS.
- `20260721090200_payments.sql` — tabla `payments` + RLS.
- `20260721090300_convocatorias_and_registration_role.sql` — `convocatorias`, `convocatoria_responses` (+ RLS) y la RPC `set_self_registration_role`.

Los valores de enum `senior`/`staff` y el `CHECK` ampliado de `user_roles` ya se habían versionado antes (`20260720100000`, `20260720100001`). Todas las migraciones son idempotentes (`CREATE … IF NOT EXISTS`, `DROP POLICY IF EXISTS` + `CREATE`), por lo que pueden reejecutarse sin romper la BD viva. Asumen la existencia previa del enum `app_role` y del helper `has_role()`, creados fuera de migraciones como el resto del esquema base.

### 8.6 Migraciones de las Fases 2-5

Añadidas de forma aditiva e idempotente, coherentes con las políticas RLS existentes:

- `20260722100000_attendance.sql` — tabla `attendance` (asistencia por jugador/equipo/día) + RLS (admin/coach gestionan; jugador/familia leen lo suyo) + trigger de `updated_at`.
- `20260722100100_federativa_pdf.sql` — columnas `registrations.federativa_pdf_url`/`federativa_status` + política `registrations_update_own` (para que la familia adjunte su ficha).
- `20260722100200_convocatorias_fase2.sql` — columna `convocatorias.min_players`, tabla `convocatoria_extra_players` (+ RLS) y alta de ambas tablas de convocatoria en la publicación `supabase_realtime`.
- `20260722100300_dorsales_tallas.sql` — `player_teams.dorsal` (+ índice único parcial por equipo), RPC `set_player_dorsal`, `teams.travels` y tabla `equipment_sizes` (+ RLS + trigger).
- `20260722100400_players_documents.sql` — columnas `players.federativa_pdf_url`, `players.photo_url`, `players.id_document_url`, `players.id_document_type` (con `CHECK` a `DNI`/`NIE`/`Pasaporte`/`DNI tutor`) y `players.id_document_number`; política de Storage `player_docs_admin_all` (acceso total del admin al bucket `player-docs` para subir la documentación por jugador).

### 8.7 Migraciones de la Fase 6 y de accesos por usuario

- `20260722100400_announcements.sql` — tabla **`announcements`** (cartelera del club: título, cuerpo, `pinned`, `author_id`) + RLS (autenticados leen; admin/coach gestionan firmando su `uid`) + trigger de `updated_at` + alta en la publicación `supabase_realtime`. *(Nota: comparte marca de tiempo con `players_documents` pero es una migración distinta.)*
- `20260723100000_matches.sql` — tabla `matches` de la Fase 1 (ver §8.2), con siembra de partidos de ejemplo.
- `20260723110000_username_and_provisioning.sql` — columna **`profiles.username`** (+ índice único case-insensitive), `handle_new_user` actualizada para copiar `username`, tabla **`provisioned_credentials`** (+ RLS solo admin) y la RPC **`clear_my_provisioned_password`**. Da soporte al login por usuario (§5.4) y a la provisión de cuentas (§7.20).
- `20260723120000_enable_rls_disabled_tables.sql` — **reactiva Row Level Security** en tablas que tenían políticas definidas pero RLS apagado desde el dashboard (`club_events`, `coach_teams`, `families_meta`, `players`, `private_messages`, `profiles`, `standings`, `team_messages`, `teams`, `user_roles`). Idempotente.

### 8.8 Edge Functions (`supabase/functions/`)

> **Actualización (2026-12-07).** `admin-provision-parents` acepta varios jugadores por cuenta (`playerIds`), comprueba antes que la familia no tenga ya adulto responsable y que los hermanos no pertenezcan a familias distintas, comprueba el error de cada paso y, si algo falla, **deshace** lo creado (desvincula y borra la familia nueva y borra el usuario). CORS: si existe el secreto `ALLOWED_ORIGIN` (una o varias URLs separadas por comas), solo esas webs pueden llamarla. Máximo 200 cuentas por llamada.

> **Actualización (2026-12-21).** Las cabeceras CORS comunes están en `supabase/functions/_shared/cors.ts` (las usan las dos funciones).

- **`push-notifications`** — notificaciones push de cambios de horario (§7.25). Acciones `config` (clave pública) y `notify` (admin o entrenador del equipo). `verify_jwt = true` en `config.toml`. **Secretos**: `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY` (se generan una vez con `npx web-push generate-vapid-keys`), `VAPID_SUBJECT` opcional (`mailto:` del club; por defecto la URL del proyecto) y `ALLOWED_ORIGIN` opcional. Despliegue: `supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:…` y `supabase functions deploy push-notifications`. **Si se cambian las claves, todos los móviles tienen que volver a activar los avisos.**
- **`admin-create-user`** (2026-12-22) — función `service_role` que crea **una** cuenta de cualquier rol (§7.20). Solo admin, `verify_jwt = true`. Valida los datos, crea el usuario confirmado sin enviar correo, marca `must_change_password`, asigna el rol (retira `family` salvo que el correo ya estuviera vinculado a una familia) y guarda la credencial; si algo falla, borra el usuario. Comparte con `admin-provision-parents` el módulo `_shared/accounts.ts` (comprobación de admin, usuarios y contraseñas). Despliegue: `supabase functions deploy admin-create-user`.
- **`admin-provision-parents`** — función `service_role` que crea cuentas de padre/tutor a partir de una lista de jugadores (§7.20). Verifica que el llamante es admin (consultando `user_roles`), genera usuario único con formato «Nombre.A-AA» (§7.20; desde 2026-12-21, que hay que volver a publicar con `supabase functions deploy admin-provision-parents`) + contraseña temporal + email sintético (en minúsculas), marca `must_change_password`, vincula/crea la familia y el jugador, y persiste las credenciales en `provisioned_credentials`. El dominio sintético (`sbtmaspalomas.local`) debe coincidir con `SYNTHETIC_EMAIL_DOMAIN` de `src/lib/username.ts`.

### 8.9 Migraciones M1–M6 (aplicadas el 2026-12-21)

En `supabase/pendientes/` (ver su [README](./supabase/pendientes/README.md)), **fuera** de `supabase/migrations/`. Se aplicaron a mano desde el editor SQL, por lo que no constan en el historial de migraciones de Supabase (ver el README antes de usar `supabase db push`): M1 esquema y nombre/apellidos · M2 equipos como `uuid` · M3 integridad, índices y `convocatorias.match_id` · M4 seguridad (RLS, guardas, admin protegido, `author_name`) · M5 `complete_registration`, solicitudes, `family_pins`, cuotas por temporada, `list_players_for_doubling`, caducidad de credenciales · M6 cierre. **El código depende de ellas.**

### 8.10 Migración de los «detalles a valorar» (2026-12-21) — **pendiente de aplicar**

`supabase/migrations/20261221120000_hijos_y_justificantes.sql` y `20261221150000_codigo_y_plan_cuota.sql`, idempotentes, que **requieren M1–M6** (y la segunda, la primera):
- `_register_family_children` (interna), `complete_registration` recreada para usarla (mismo comportamiento) y nueva `add_family_children`.
- Tabla `payment_receipts` con RLS de solo lectura, relleno con los justificantes ya existentes, RPC `add_payment_receipt`, eliminación de `payments_update_own` y política de Storage `player_docs_update_own_folder` que excluye `<uid>/payments/…`.
- (`20261221150000`) `compute_family_reference_code` con el formato «Nombre.A-AA» y **recálculo de los códigos de todas las familias** (el club confirmó que aún no hay datos reales); tabla `payment_plans` con RLS de solo lectura, RPC `choose_payment_plan`, `emit_season_fees` y `add_payment_receipt` recreadas, y **eliminación de `choose_single_payment`**.

Se probaron en un PostgreSQL 16 local tras aplicar todas las migraciones y M1–M6: se aplican dos veces sin errores y se comprobaron los casos de éxito y de rechazo de las RPC, que la familia no puede cambiar cuotas, historial ni tipo de cuota confirmado, que los justificantes no se pueden sobrescribir en Storage, los cambios de tipo de cuota del admin con plazos ya pagados y el formato del código con acentos y sin apellido. Como M1–M6, se aplican **pegándolas en el editor SQL** de Supabase, **en orden**. **El código de esta rama depende de ellas** («Añadir hijo/a», justificantes y tipo de cuota): hay que aplicarlas al publicar el código.


### 8.11 Migración de «Calendarios» (2026-12-21) — **pendiente de aplicar**

`supabase/migrations/20261221130000_calendarios.sql`, aditiva e idempotente, que **requiere M1–M6** (usa `can_manage_team` de M4) y es independiente de la de §8.10:
- `matches`: columnas `competition` (`insular`/`autonomica`/`otra` o `NULL`, con `CHECK`), `is_provisional` (`boolean NOT NULL DEFAULT false`), `schedule_changed_at` y `updated_by`.
- Tabla **`match_schedule_changes`** (partido, fecha/hora/pabellón anteriores y nuevos, `changed_by`, `changed_at`) con índices, RLS de **solo lectura** para autenticados y sin permisos de escritura para los clientes.
- Trigger **`matches_track_changes`** (`BEFORE UPDATE`, `SECURITY DEFINER`): conserva `created_by`, rellena `updated_by = auth.uid()` y, si cambia la fecha, la hora o el pabellón, pone `schedule_changed_at = now()` e inserta la fila del historial; si no, mantiene el `schedule_changed_at` anterior (el cliente no puede falsear el aviso).
- RLS de `matches`: la política única `matches_staff_manage` (`FOR ALL`, que exigía `created_by = auth.uid()` también al actualizar e impedía al admin editar partidos creados por otros) se sustituye por **`matches_staff_insert`** (`can_manage_team(team_id) AND created_by = auth.uid()`), **`matches_staff_update`** (`can_manage_team` en `USING` y `WITH CHECK`) y **`matches_staff_delete`**. La lectura (`matches_select_all_auth`) no cambia.

Se probó en un PostgreSQL 16 local tras aplicar todas las migraciones, M1–M6 y `20261221120000`: se aplica dos veces sin errores; el entrenador edita los partidos de su equipo aunque los creara otro (se conserva el autor y se registra el historial) y no puede editar, borrar ni mover partidos a otros equipos; la familia lee el historial pero no puede escribirlo; un cambio que no toca fecha/hora/pabellón no genera historial ni se puede falsear el aviso; la reimportación `INSERT … ON CONFLICT (match_number) DO UPDATE` registra el cambio; y borrar un partido borra su historial.

Se aplica igual que M1–M6, **pegándola en el editor SQL** de Supabase, **al publicar el código**: sin ella, «Calendarios» se ve, pero **crear o editar un partido falla** (columnas nuevas) y no hay avisos ni historial de cambios.


### 8.12 Migración de los avisos de cambio de horario (2026-12-21) — **pendiente de aplicar**

`supabase/migrations/20261221140000_avisos_horario.sql`, aditiva e idempotente, que **requiere M1–M6 y la de §8.11**:
- Trigger **`matches_sync_convocatorias`** (`AFTER UPDATE OF match_date, match_time, venue`, solo si alguno cambia): actualiza las convocatorias vinculadas como se describe en §7.7.
- Tabla **`push_subscriptions`** (usuario, `endpoint` único, `p256dh`, `auth`, navegador) con RLS de lectura propia y sin escritura directa; RPC **`register_push_subscription`** (alta o reasignación del dispositivo al usuario actual; valida que el endpoint sea `https://` y los tamaños) y **`unregister_push_subscription`** (baja de un dispositivo propio). Ninguna es ejecutable por `anon`.
- Columna **`match_schedule_changes.notified_at`** e índice parcial de cambios pendientes de avisar.
- Función **`match_notification_recipients(_team_id)`** (`SECURITY DEFINER`, solo `service_role`): responsables de los jugadores del equipo (principal o `player_teams`), jugadores senior del equipo y entrenadores (`coach_teams`).

Se probó en un PostgreSQL 16 local con todas las migraciones anteriores: se aplica dos veces sin errores; al mover un partido dos días y cambiar hora y pabellón, la convocatoria que copiaba el partido toma los datos nuevos, la de «el día antes a las 9:15 en la puerta del colegio» pasa al nuevo día anterior a la misma distancia horaria y conserva el lugar, y la que no tenía hora ni lugar toma los del partido; cambiar solo las notas no las toca; los destinatarios incluyen a la familia de un jugador de otro equipo que juega en este por `player_teams`; un usuario no ve las suscripciones de otro ni puede escribir en la tabla; un dispositivo se reasigna al cambiar de cuenta; `anon` y `authenticated` no pueden ejecutar `match_notification_recipients`.

Se aplica **pegándola en el editor SQL** de Supabase **al publicar el código**. Sin ella el código sigue funcionando, pero las convocatorias no se sincronizan y la tarjeta de avisos falla al activarse.

### 8.13 Migración del registro familiar y la documentación de la familia (2026-12-21) — **pendiente de aplicar**

`supabase/migrations/20261221160000_registro_familia_documentos.sql`, idempotente. **Requiere M1–M6 y las migraciones §8.10** (`20261221120000` y `20261221150000`) y se aplica **la última**, pegándola en el editor SQL de Supabase:
- `_register_family_children`: acepta `photo_path`, `dni_front_path` y `dni_back_path` por menor (comprueba que la ruta empieza por `<uid>/`) y los guarda en `registrations.photo_url`, `dni_front_url` y `dni_back_url` del registro `minor`. Inserta los jugadores con `created_at = clock_timestamp()` para conservar el orden de inscripción dentro de la misma operación.
- `compute_family_reference_code`: mismo formato «Nombre.A-AA» que fijó `20261221150000`, pero el identificador sale del **primer hijo inscrito** (`ORDER BY created_at, birth_date, id`), no del mayor. **Recalcula los códigos de todas las familias**, igual que hizo `20261221150000` (el club confirmó que aún no hay datos reales). Los códigos son solo de referencia: no cambian el usuario con el que se entra.
- `has_adult_pin()`: indica si la familia del usuario ya tiene PIN, sin contar como intento.

Se probó en un PostgreSQL 16 local tras aplicar todas las migraciones y M1–M6: se aplica dos veces sin errores. Se comprobaron estos casos:
- se guardan los documentos de los hijos y se rechazan las rutas de otra carpeta;
- el código sale del primer hijo, también con hijos ya dados de alta por el club;
- `has_adult_pin` funciona antes y después de crear el PIN;
- la familia sustituye un documento pendiente, pero no uno aprobado.

Hasta aplicarla, el registro funciona, pero **no se guardan los documentos de los hijos** adjuntados en el paso 2 (la versión anterior de la función los ignora; se pueden subir después desde «Documentación»). Además, el selector de perfiles no puede saber si falta el PIN (sigue el flujo anterior). Hay que aplicarla al publicar el código.

---

## 9. Reglas de negocio destacadas

- **Registro obligatorio**: sin registro de adulto, family/senior/staff no acceden al panel (§6.1).
- **Identificador de cuenta** autogenerado **«Nombre.A-AA»** a partir del **primer hijo/a inscrito**: primer nombre con la inicial en mayúscula y el resto en minúsculas, inicial del apellido en mayúscula y las dos últimas cifras del año de nacimiento, sin acentos (p. ej. `Luis.P-15`; si se repite, `Luis.P-15-2`; §8.13). Los usuarios que crea el club siguen el mismo formato.
- **Registro familiar**: primero el adulto (datos, documentos, cesión de datos y firma), después los hijos (datos y documentos opcionales); al volver al espacio familiar hay que crear el PIN antes de entrar en ningún perfil (§7.1, §5.3).
- **Documentación de toda la familia**: la familia aporta o sustituye la foto y el documento de cada miembro mientras el club no los haya aprobado (§7.22).
- **Categoría U12**: los menores de categoría U12 **no** tienen chat de equipo; su comunicación pasa por el chat de familias con los adultos responsables (aplicado tanto en UI como en RLS).
- **Prioridad de roles**: admin > coach > family > senior > staff (el *responsable* prevalece sobre *senior*/*staff* cuando coexisten).
- **Jugador Senior**: un adulto +18 se registra como jugador de sí mismo (`players.user_id`) y ve su propia cuota, equipos y convocatorias.
- **Aprobación documental granular**: cada documento del registro se aprueba/rechaza por separado y el estado global se deriva.
- **PIN de adulto** por familia, cifrado, con bloqueo de 5 minutos tras 5 fallos y reseteo por el admin (§5.3). Sin PIN por defecto.
- **Roles y equipos solicitados**: entrenador/staff y el equipo de cada jugador se solicitan en el registro y los confirma el admin (§7.23).
- **Cuotas**: tres plazos por temporada o pago único antes del primer vencimiento. La familia elige y **confirma** el tipo; después solo el admin puede cambiarlo, en cualquier momento (§7.3).
- **Justificantes de pago**: no se pueden sustituir ni borrar; solo se aporta uno nuevo si el club rechazó el anterior, y todos quedan en el historial (§7.3).
- **Hijos después del registro**: el adulto responsable inscribe más hijos sin repetir sus datos (§7.1-bis).
- **Documentos privados**: se guarda la ruta en Storage y se muestran con enlaces firmados temporales.
- **Canal de difusión**: solo escriben admin/coach; las familias lo tienen en modo lectura.
- **Ciclo de vida de los chats**: el admin puede activar/desactivar, cerrar (solo lectura), archivar (ocultar) o eliminar cualquier canal; la ausencia de configuración equivale a activo y abierto.
- **Acceso por usuario o email**: en el login, un texto sin `@` se trata como **nombre de usuario** y se convierte al email sintético `<usuario>@sbtmaspalomas.local`; con `@`, como email normal.
- **Cuentas provisionadas por el club**: el admin puede generar usuario + contraseña temporal para los tutores (§7.20). Esas cuentas **deben cambiar la contraseña** en el primer acceso (`/set-password`), momento en el que la contraseña temporal se borra de forma permanente.

---

## 10. Estado del desarrollo, deuda técnica y pendientes

**Implementado y funcional** (contra Supabase): autenticación por **email o nombre de usuario** y **provisión de cuentas de familias** por el admin con cambio de contraseña obligatorio en el primer acceso, registro federativo con tipos de usuario (responsable/senior/coach/staff), validación documental, gestión de equipos, asignación de jugadores (multi-equipo), gestión de miembros/roles, alta e importación de jugadores (manual/CSV/fotos ZIP) y documentación por jugador, pagos con cuotas editables (admin y familia), **partidos/calendario reales** (`matches`), **convocatorias completas** con doblado y mínimo federativo, **asistencia persistida** (`attendance`), dorsales y tallas, **Cartelera del club real** (`announcements`), y chats en tiempo real (team/family/broadcast/privado + canales de rol) y su gestión por el admin, selector de familia con PIN, avatares.

**Saldado en la Fase 0** (saneamiento previo):
- ✅ **Migraciones versionadas**: `registrations`, `payments`, `convocatorias`, `convocatoria_responses` (y los objetos que vivían en `supabase/manual/`: columnas de `players`, `player_teams`, bucket `player-docs`, RPC de rol) ya están en `supabase/migrations/` — ver §8.5. `chat_channels` ya estaba versionada.
- ✅ **Tipos sin `as any`**: `types.ts` completado (columnas del semáforo por documento de `registrations`) y retirados los accesos `as any` sobre estas tablas. Queda un único `as any` residual sobre `players.id_card_number`, columna heredada inexistente en el esquema real (lectura legada tolerada en `use-club-data`).
- ✅ **Convocatorias con `useAuth`**: `created_by` = `user.id` y `player_id` = jugador del perfil activo; ya no hay placeholders `current_user_id`/`current_player_id`.

**Saldado después de la Fase 0**:
- ✅ **Asistencia persistida** en Supabase (`attendance`, §7.8) — ya no vive en localStorage.
- ✅ **Partidos/Calendario reales** (`matches`, §7.9/§7.19) — `PlayerView` y `Calendars` (antes `MatchesManager`) leen la tabla real; el *demo store* ya no guarda partidos.
- ✅ **Cartelera del club** (`announcements`, §7.13) — `NewsBoard` es funcional; ya no es placeholder.

**Saldado el 2026-12-07** (rama `claude/magical-tesla-ndktb8`, pendiente de aplicar M1–M6): store de demostración eliminado, `as any` eliminados, Galería/Stats/Clasificación/Eventos retirados, botón «Reiniciar datos demo» retirado, componentes y dependencias sin uso eliminados, pruebas y CI añadidos. Detalle en [`GUIA_DECISIONES.md`](./GUIA_DECISIONES.md).

**Puntos de atención / deuda técnica pendiente** *(los puntos 2, 5 y 6 quedan resueltos en la rama anterior)*:
1. ~~Importación de partidos~~: resuelta el 2026-12-21 con la **importación CSV** y UPSERT por `match_number` (§7.19). Sigue sin leerse el **Excel** de GesDeportiva directamente: hay que exportarlo o pasarlo a CSV.
2. **Secciones "Próximamente" en `PlayerView`**: Galería y Stats siguen como placeholders (§7.9).
3. **Tienda / consola de pedidos de equipación**: dorsales y tallas están, pero falta la logística de pedidos a fábrica (Módulo 9, ver [`ROADMAP.md`](./ROADMAP.md)).
4. ~~Componentes no enlazados~~: `PlayersList.tsx` y `Board.tsx` ya no existen.
5. **Un `as any` residual** sobre `players.id_card_number` (columna heredada) tolerado en `use-club-data`.
6. El botón *"Reiniciar datos demo"* en la cabecera resetea el store local (utilidad de desarrollo).
7. ~~Convocatoria vinculada a un partido sin sincronizar~~: resuelto el 2026-12-21 con el trigger `matches_sync_convocatorias` (§7.7, §8.12).
8. **Iconos de la app instalable** (`public/icons/`): se generaron a partir del logo actual; si el admin cambia el logo en «Configuración», los iconos de la pantalla de inicio no cambian hasta regenerarlos.

> El plan priorizado de lo que falta (Calendario/GesDeportiva, Equipaciones, Ficha Federativa PDF, Convocatorias completas, Asistencia en Supabase, etc.) se mantiene en [`ROADMAP.md`](./ROADMAP.md).

### Fases (según README)

- ✅ Fase 1: Conexión a Supabase
- ✅ Fase 2: Registro de jugadores
- ✅ Fase 3: Subida de documentos a Storage
- 🔄 Fase 4: Gestión deportiva (partidos, asistencia)
- ⏳ Fase 5: Comunicaciones en tiempo real *(los chats ya están operativos; pendiente pulir cartelera/tablón)*
- ⏳ Fase 6: Gestión de pagos *(ya hay flujo admin/familia implementado)*

---

## 11. Scripts y desarrollo

Gestor de paquetes: **bun** (`bun.lock`).

```bash
bun install          # dependencias
bun run dev          # servidor de desarrollo (vite dev)
bun run typecheck    # tipos TypeScript
bun run lint         # ESLint
bun run test         # pruebas unitarias (Vitest, src/**/*.test.ts)
bun run build        # build de producción
```

- **Pruebas** (`vitest.config.ts`, `src/lib/__tests__/`): validación de documentos e IBAN, fechas y temporada, semáforo documental, roles, partidos, calendarios (filtros, agrupación, cambios de horario, preferencias), CSV de jugadores y de partidos, login por usuario y exportación CSV.
- **CI** (`.github/workflows/ci.yml`): en cada push y PR, `bun install --frozen-lockfile`, tipos, lint, pruebas y build.
- **Cabeceras de seguridad** (`src/server.ts`): `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security` y una CSP en modo **Report-Only**.
- `.env.example` documenta las variables (`.env` solo puede contener valores públicos).

---

## 12. Estructura del proyecto (resumen)

```
src/
├── routes/                    # Rutas (TanStack Router, file-based)
│   ├── __root.tsx             # Shell + providers + error boundaries
│   ├── auth.tsx               # Login/registro/recuperación/Google
│   ├── reset-password.tsx
│   └── _authenticated/
│       ├── route.tsx          # Guard de sesión
│       └── index.tsx          # ClubApp (app principal)
├── components/
│   ├── club/                  # Módulos de dominio (41 componentes)
│   │   ├── RegistrationFlow.tsx   ValidationConsole.tsx
│   │   ├── Payments.tsx           CuotaAnual.tsx
│   │   ├── Chats.tsx              ChatsManager.tsx
│   │   ├── TeamsManager.tsx       PlayerTeamAssignment.tsx
│   │   ├── RoleManager.tsx        Attendance.tsx
│   │   ├── ConvocatoriesManager.tsx  ConvocatoriesPlayer.tsx
│   │   ├── PlayerView.tsx         FamilySelector.tsx
│   │   ├── AvatarUpload.tsx       SignaturePad.tsx
│   │   ├── FamilyProvisioning.tsx FederativaDoc.tsx
│   │   ├── PlayerDocuments.tsx    PlayerImport.tsx
│   │   ├── DorsalManager.tsx      EquipmentSizes.tsx
│   │   ├── Calendars.tsx          MatchesCsvImport.tsx
│   │   ├── MatchCard.tsx          MatchFormDialog.tsx        FamilyMatches.tsx
│   │   ├── PushToggle.tsx
│   │   ├── NewsBoard.tsx
│   │   ├── NextMatchday.tsx       JornadaPosterPreview.tsx   JornadaPosterSettings.tsx
│   │   ├── MyDocuments.tsx        RegistrationRequests.tsx
│   │   ├── ClubSettings.tsx       LogoSettings.tsx
│   │   ├── PinPad.tsx             ChangePinCard.tsx
│   │   ├── ChildForm.tsx          AddChildrenDialog.tsx
│   │   ├── TankTopIcon.tsx
│   └── ui/                    # shadcn/ui (primitivas)
├── lib/
│   ├── auth-context.tsx       # AuthProvider + perfiles de familia + roles
│   ├── roles.ts               # Roles, etiquetas y prioridad (fuente única)
│   ├── errors.ts              # Mensajes de error en español
│   ├── dates.ts, validation.ts, docStatus.ts, csvExport.ts, storage.ts
│   ├── __tests__/             # Pruebas unitarias (Vitest)
│   ├── chatChannels.ts        # Claves/estado efectivo de canales de chat
│   ├── username.ts            # Login unificado email / nombre de usuario
│   ├── csv.ts                 # Lector CSV común (separador, comillas, alias, fechas)
│   ├── playersCsv.ts, matchesCsv.ts, zip.ts, matches.ts
│   ├── jornada.ts, jornadaPoster.ts  # Próxima jornada y su cartel PNG (Canvas)
│   ├── download.ts            # Descarga de ficheros generados (downloadBlob)
│   ├── childDraft.ts          # Datos/validación de un menor (registro y «Añadir hijo/a»)
│   ├── realtime.ts            # Nombres únicos para suscripciones en tiempo real
│   ├── calendar.ts            # Calendarios: filtros, agrupación, competición, cambios de horario
│   ├── push.ts                # Notificaciones push: activar/desactivar, avisar de cambios
│   └── utils.ts, error-*.ts
├── hooks/
│   ├── use-matches.ts, use-branding.ts
│   ├── use-my-teams.ts        # Equipos propios del perfil (hijos, jugador, coach) · loadPlayerTeams
│   ├── use-schedule-changes.ts # Cambios de horario recientes e historial de un partido
│   ├── use-jornada-style.ts   # Estilo del cartel de la jornada (app_settings)
│   └── use-club-settings.ts   # Datos de pago del club (app_settings)
├── integrations/
│   └── supabase/              # client, types
├── styles.css                 # Tema (OKLCH, rojo #cc0033)
└── server.ts, start.ts, router.tsx

supabase/migrations/           # Esquema, RLS, triggers, funciones, seeds
supabase/functions/            # Edge Functions (admin-create-user, admin-provision-parents, push-notifications, _shared/)
public/                        # sw.js (service worker de notificaciones), manifest.webmanifest, icons/
supabase/pendientes/           # Migraciones M1–M6, aplicadas a mano el 2026-12-21 (ver su README)
```

---

*Documento generado a partir del análisis del código fuente. Última revisión: 2026-12-21 (rama `claude/nifty-davinci-gn92yg`). El plan de trabajo pendiente vive en [`ROADMAP.md`](./ROADMAP.md).*
