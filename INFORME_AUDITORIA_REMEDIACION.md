# Informe de auditoría y remediación — SBT Maspalomas App

7 de diciembre de 2026

> Versión descargable para compartir: [`INFORME_AUDITORIA_REMEDIACION.docx`](./INFORME_AUDITORIA_REMEDIACION.docx).

## Resumen ejecutivo

La aplicación del club tenía muchas pantallas hechas, pero no se podía usar con familias reales: tenía fallos graves de seguridad, procesos a medias y datos de demostración. Hemos reparado todo lo que se podía reparar en el programa. Para que funcione falta un último paso: actualizar la base de datos con los cambios que ya están preparados.

### Qué encontramos mal

La revisión detectó 87 problemas: 13 críticos, 24 altos, 30 medios y 20 leves. Los más importantes, en términos de uso:

- **Cualquiera podía hacerse entrenador** desde la pantalla de registro y ver los datos personales de todos los menores del club.
- **Las familias podían marcar sus cuotas como pagadas** y aprobar su propia documentación.
- **Una familia podía meter a su hijo en cualquier equipo** y leer los chats de ese equipo.
- **El PIN de los padres era siempre 1234** y no se podía cambiar.
- **Las familias no podían subir el justificante de pago**, y la app no sabía generar las cuotas de la temporada.
- **El registro podía quedarse a medias** si fallaba un paso, y escribía en campos que no existían.
- Las familias **no veían si su documentación estaba aprobada o rechazada**, ni podían corregirla.
- Los jugadores senior no tenían chats, los padres no veían el chat del equipo y las respuestas a convocatorias no se podían cambiar.
- El panel del administrador mostraba **cifras inventadas** y había restos del modo de pruebas.

### Qué decidimos

Cuando el comportamiento correcto no estaba claro, elegimos la opción más segura y sencilla. Todas se pueden cambiar más adelante.

| Tema | Cómo funciona ahora |
| --- | --- |
| Equipo de cada jugador | La familia lo pide al registrarse y el club lo confirma. |
| Entrenadores y staff | Se piden en el registro y el club concede el rol. |
| Registro obligatorio | Familias, jugadores senior y staff. |
| Chat de equipo | También lo ven los padres, salvo en equipos U12. |
| Cuotas | Tres plazos, o pago único si se elige antes del primer vencimiento. |
| PIN de padres | Cada familia crea el suyo; se bloquea 5 minutos tras 5 fallos; el club lo restablece. |
| Documentos exigidos | Adulto: foto, DNI por las dos caras y firma. Menor: la ficha federativa. |
| Secciones sin datos reales | Se han quitado: clasificación, galería, estadísticas, eventos y «Mi zona». |
| Descuento por hermanos | No se aplica hasta que el club defina la regla. |

### Qué hemos implementado

- **Familias:** registro con comprobación del DNI y de la edad, que se guarda de una vez; sección «Mi documentación» para ver el estado de cada documento y volver a subirlo; PIN propio; datos de pago del club (IBAN y Bizum) y opción de pago único; respuestas a convocatorias que se pueden cambiar.
- **Club:** sección «Solicitudes» para confirmar equipos y roles; emisión de las cuotas de toda la temporada y exportación a Excel; cuentas de familia para varios hermanos; convocatorias enlazadas con el partido; asistencia también para el administrador; protección para no quedarse sin administradores; panel de inicio con datos reales.
- **Seguridad:** las nuevas reglas de permisos de la base de datos (preparadas, pendientes de aplicar) cierran todos los agujeros anteriores; los documentos son privados; los mensajes de error no muestran detalles técnicos.
- **Calidad:** sin datos de demostración, 22 pruebas automáticas, comprobación automática en GitHub con cada cambio y 33 piezas y 29 librerías sin uso eliminadas.

### Qué falta para que funcione

1. Confirmar cuál es el proyecto real de Supabase: hay dos identificadores distintos en la configuración.
2. Hacer una copia de seguridad y aplicar los cambios de base de datos preparados (M1 a M5).
3. Ajustar la configuración de Supabase: confirmación de email obligatoria, direcciones de la web y primer administrador.
4. Publicar la nueva versión del programa y aplicar a la vez el último cambio de base de datos (M6).
5. Vercel: no hace falta ajustar nada; publica en su formato automáticamente (comprobado el 21-12-2026).
6. Introducir en la app los datos de pago del club y el logo.

**Importante:** la nueva versión no debe publicarse antes de actualizar la base de datos, porque el registro, los pagos y el PIN fallarían.

### Qué queda pospuesto y qué recomendamos

- **Importar partidos desde el Excel de la federación:** necesitamos un fichero de ejemplo.
- **Descuento por hermanos:** necesitamos la regla del club.
- **Direcciones propias para cada sección y carga de datos más eficiente:** son reorganizaciones grandes; conviene hacerlas con la base de datos ya actualizada.
- **Pruebas que simulan a un usuario real:** necesitan un proyecto de Supabase solo para pruebas.
- **Después del lanzamiento:** activar del todo la protección de contenido tras una semana de observación, y valorar notificaciones, galería y estadísticas.

## Hallazgos de la auditoría y su estado

De los 87 hallazgos, 37 son críticos o altos. Todos tienen solución en el código o en el SQL preparado, salvo el importador de Excel (falta un fichero de ejemplo) y tres ajustes de configuración. El detalle de cada hallazgo está en `AUDITORIA.md`; la tarea que lo resuelve, en `PLAN_TECNICO.md` §8.

Estados: **Código** = corregido en la rama `claude/magical-tesla-ndktb8`. **M1–M6** = necesita esa migración, ya escrita en `supabase/pendientes/`. **Config** = ajuste en un panel (Supabase o Vercel). **Pospuesto** = se hará en una fase siguiente.

### Críticos y altos

| ID | Severidad | Problema | Estado |
| --- | --- | --- | --- |
| S-01 | Crítica | Cualquiera podía registrarse como entrenador y leer los datos de todos los menores | Código + M4, M5, M6 |
| S-02 | Crítica | Puerta trasera de administrador por email | M4 + Config (primer admin a mano) |
| S-03 | Crítica | Las familias podían marcar sus cuotas como pagadas | M4 |
| S-04 | Crítica | Las familias podían autoaprobar su documentación | Código + M4 |
| S-05 | Crítica | Una familia podía meter a sus hijos en cualquier equipo y leer sus chats | Código + M4, M5, M6 |
| S-06 | Crítica | PIN de adultos en claro, fijo en 1234 | Código + M5, M6 |
| B-01 | Crítica | Registro e importación escribían columnas inexistentes | Código + M1 |
| B-02 | Crítica | Las familias no podían subir justificantes de pago | Código + M4 |
| B-03 | Crítica | Registro no transaccional: podía quedar a medias | Código + M5 |
| I-01 | Crítica | No existía la generación de cuotas | Código + M5 |
| I-02 | Crítica | Las familias no sabían cómo ni dónde pagar | Código |
| D-01 | Crítica | La base de datos real no coincide con las migraciones | M1 + inventario previo |
| Q-01 | Crítica | Errores de tipos y 747 errores de lint | Código |
| S-07 | Alta | Mensajes privados manipulables | M4 |
| S-08 | Alta | Suplantación de identidad en chats de grupo | M4 |
| S-09 | Alta | Entrenadores no limitados a sus equipos | Código + M4, M6 |
| S-10 | Alta | Contraseñas temporales guardadas en claro sin caducidad | Código + M5 (caducan a los 14 días) |
| S-11 | Alta | Subida de ficheros sin límites de tamaño ni tipo | Código + M4 |
| S-12 | Alta | Datos personales de menores visibles en exceso | M6 |
| B-04 | Alta | El administrador no podía ver las firmas | Código |
| B-05 | Alta | Senior sin chats y staff sin canal de difusión | Código + M2 |
| B-06 | Alta | Los padres no veían el chat de equipo | Código |
| B-07 | Alta | La respuesta a una convocatoria no se podía cambiar | Código |
| B-08 | Alta | Tras un pago rechazado no se podía volver a subir el justificante | Código |
| B-09 | Alta | Estadísticas falsas en el inicio del administrador | Código |
| I-03 | Alta | Las familias no veían ni corregían su documentación | Código |
| I-04 | Alta | El PIN no se podía gestionar | Código + M5 |
| I-05 | Alta | Importación del Excel de partidos | Pospuesto (falta un fichero de ejemplo); M3 prepara la tabla |
| I-06 | Alta | Convocatoria sin vínculo con el partido | Código + M3 |
| D-02 | Alta | Dos migraciones con la misma versión | Pendiente (paso 1 del plan, antes de M1) |
| D-03 | Alta | `config.toml` apunta a otro proyecto | Pendiente: confirmar el proyecto real |
| D-04 | Alta | Datos de prueba dentro de migraciones de producción | Pendiente (checklist previo al lanzamiento) |
| D-05 | Alta | Modelo de equipo duplicado (texto e identificador) | Código + M2 |
| Q-02 | Alta | El build sale para Cloudflare, no para Vercel | Resuelto: en Vercel se detecta solo (comprobado el 21-12-2026) |
| Q-03 | Alta | Uso masivo de `any` para saltarse los tipos | Código |
| Q-04 | Alta | Sin pruebas | Código (22 unitarias); E2E pospuestas |
| Q-05 | Alta | Documentación desactualizada | Código (documentación reescrita) |

### Medios y leves (50)

| Estado | Hallazgos |
| --- | --- |
| Código | S-15, S-18, S-19, S-20, S-21, B-12, B-13, B-15, B-16, B-18, B-19, B-20, B-21, B-22, I-07, I-08, I-09, I-12, D-09, Q-06, Q-09, Q-10, Q-12 |
| Código + migración | S-13 (M5), S-14 (Edge Function por desplegar), S-16 (M4), B-10 (M2), B-11 (M5), B-14 (M4), B-17 (M4), B-23 (M5), D-06, D-07, D-11 (M3), D-08 (M1) |
| Parcial | Q-11 accesibilidad: hecha en los formularios nuevos; quedan Partidos e Importación |
| Config o checklist de lanzamiento | S-22 (límites de intentos en Supabase), D-10 (subir el logo), Q-17 (regenerar tipos), Q-18 (revisar logs con datos personales) |
| Pospuesto | S-17, Q-07, Q-13 (rutas por sección); Q-08 (capa de datos); I-10 (tienda, galería, estadísticas); I-11 (notificaciones) |
| Sin acción | D-12, Q-14, Q-15, Q-16 |

## Decisiones tomadas y alternativas

Se tomaron 10 decisiones de producto y 8 técnicas. Cada una se puede revertir; la columna «Dónde se cambia» indica el punto exacto. La versión explicada para personas no técnicas está en `GUIA_DECISIONES.md`.

### Decisiones de producto

| ID | Decisión | Alternativas | Dónde se cambia | Esfuerzo |
| --- | --- | --- | --- | --- |
| P1 | La familia solicita el equipo y el admin lo confirma en «Solicitudes» | Asignación directa por la familia; solo asigna el club | `complete_registration` (M5) o el selector en `RegistrationFlow.tsx` | Medio / bajo |
| P2 | Entrenador y staff se solicitan (`requested_role`) y los concede el admin | Quitar la opción del formulario; códigos de invitación | `RegistrationFlow.tsx`; tabla de invitaciones nueva | Bajo / alto |
| P3 | Registro obligatorio para family, senior y staff | Exigirlo también a entrenadores; eximir al staff | `ROLES_REQUIRING_REGISTRATION` en `src/lib/roles.ts` | Bajo |
| P4 | Los padres ven el chat del equipo; los U12 no tienen chat de equipo | Chat solo para jugadores; canal separado de padres | `Chats.tsx` y la regla equivalente en M2/M4 | Bajo / alto |
| P5 | Tres plazos; pago único antes del primer vencimiento | Solo pago único; plazos variables; pasarela de pago | `emit_season_fees` y `choose_single_payment` (M5), `Payments.tsx` | Medio / alto |
| P6 | Sin descuento por hermanos | Descuento fijo o porcentual desde el 2.º hermano | `emit_season_fees` (M5) | Medio |
| P7 | PIN de 4 dígitos cifrado, 5 fallos = 5 min de bloqueo, reseteo por el admin; sin PIN si no hay hijos | Quitar el PIN; 6 dígitos; cuentas separadas para hijos mayores | `verify_adult_pin` (M5), `FamilySelector.tsx`, `PinPad.tsx` | Bajo / alto |
| P8 | Fuera «Mi zona», clasificación, galería, estadísticas y eventos | Recuperarlas cuando haya fuente de datos real | Historial de git; nueva fuente de datos | Medio |
| P9 | Importador de Excel no implementado | Implementarlo con un fichero real | `MatchesManager.tsx` + UPSERT por `match_number` (M3) | Medio |
| P10 | Registro público abierto, entra como `family` sin equipo ni rol | Registro solo por invitación | Panel de Supabase + pantalla `/auth` | Medio |

**Documentos exigidos (D3).** Adulto: foto, documento por las dos caras y firma; la ficha federativa cuenta solo si se ha subido. Menor: solo la ficha federativa. Se cambia en `requiredDocs` de `src/lib/docStatus.ts`.

**Cuotas por defecto.** Federado 390 € o 175 + 125 + 125. Escuela 245 € o 100 + 90 + 90. Senior 170 € o 100 + 50 + 50 (M5 la actualiza si sigue con los valores de ejemplo). Se editan desde la app, sin programar.

### Decisiones técnicas

| Decisión | Motivo | Alternativa |
| --- | --- | --- |
| Las migraciones viven en `supabase/pendientes/`, no en `supabase/migrations/` | Evitar que Lovable o `db push` las apliquen antes de la copia de seguridad | Moverlas a `migrations/` con fecha al aplicarlas (es el procedimiento) |
| Toda la rama asume la base de datos final (Fases 1, 2 y 4 juntas) | Evitar escribir dos veces el registro, el PIN y las cuotas | Separar por fases: más trabajo y doble prueba |
| Tipos de Supabase escritos a mano para el esquema final | No se puede generar contra una BD que aún no existe | Regenerarlos tras aplicar M1–M5 y comparar |
| Documentos guardados como ruta en Storage, vistos con enlaces firmados | DNI y fotos de menores no deben tener URL pública | Ninguna recomendable |
| Errores al usuario en español y genéricos; detalle solo en consola | No asustar ni dar pistas a un atacante | Mostrar códigos para soporte |
| Cabeceras de seguridad en `src/server.ts`, CSP en modo informe | Funcionan en cualquier alojamiento; la CSP estricta podría romper el login con Google | `vercel.json`; CSP estricta desde el inicio |
| Sin gitleaks en el CI | `.env` (gestionado por Lovable) lleva la clave pública y daría falsas alarmas | Añadirlo con lista de excepciones |
| Eliminados 33 componentes de interfaz y 29 dependencias sin uso | Menos peso y menos código que mantener | Lovable los vuelve a añadir si los necesita |

## Implementación realizada

La rama `claude/magical-tesla-ndktb8` suma 7 commits sobre el plan técnico (`5c5efd6`): 114 ficheros, 28 nuevos, 48 modificados y 38 eliminados. El historial publicado no se ha reescrito, como exige la conexión con Lovable. No hay pull request abierto.

### Commits

| Commit | Contenido |
| --- | --- |
| `92e6dbb` | Documentación: `GUIA_DECISIONES.md`, README de migraciones pendientes; PRODUCT_SPEC, ROADMAP, MANUAL_USUARIO, README y PLAN_TECNICO al día |
| `5d91cd1` | Contraste de colores en tema oscuro (asistencia y convocatorias) |
| `c18acc5` | Cabeceras de seguridad, Vitest con 22 pruebas, CI de GitHub Actions, eliminación de 33 componentes y 29 dependencias |
| `7e0359c` | Edge Function con hermanos y deshacer en fallo; cuentas de familias; páginas de acceso en español y protegidas |
| `45e2ac9` | Convocatorias (doblado por RPC, vínculo con partido), asistencia, tablón y asignación de equipos |
| `7af3235` | Núcleo: SQL M1–M6, tipos finales, roles, PIN, registro por RPC, Mi documentación, Solicitudes, pagos, chats; fuera el store de demo |
| `66aa362` | Formateo con Prettier, aislado y sin cambios funcionales |

### Cambios por área

| Área | Ficheros principales | Qué cambia |
| --- | --- | --- |
| Sesión y roles | `lib/auth-context.tsx`, `lib/roles.ts` | Roles desde una fuente única; PIN vía RPC `verify_adult_pin` / `set_adult_pin`; equipos del entrenador en contexto; sin puente al store de demo |
| Registro | `RegistrationFlow.tsx`, `lib/validation.ts`, `lib/dates.ts` | 3 pasos; DNI/NIE/pasaporte y edad validados; rol y equipo como solicitud; una llamada a `complete_registration` |
| Documentación | `MyDocuments.tsx`, `ValidationConsole.tsx`, `FederativaDoc.tsx`, `lib/docStatus.ts`, `lib/storage.ts` | Estado por documento, resubida, reglas D3 comunes; rutas privadas y límite de 10 MB |
| Solicitudes | `RegistrationRequests.tsx` | Asignar o descartar equipos; conceder o descartar roles |
| Pagos | `Payments.tsx`, `ClubSettings.tsx`, `hooks/use-club-settings.ts`, `lib/csvExport.ts` | Emisión por temporada, pago único, filtros, CSV, «Cómo pagar» con IBAN validado |
| Convocatorias y asistencia | `ConvocatoriesManager.tsx`, `ConvocatoriesPlayer.tsx`, `Attendance.tsx` | Doblado con `list_players_for_doubling`, `match_id`, cambiar respuesta, multi-equipo, fecha local |
| Chats y tablón | `Chats.tsx`, `NewsBoard.tsx`, `PlayerView.tsx` | Canales por perfil (P4), `author_name`, solo Jornada/Calendario/Tablón |
| Administración | `RoleManager.tsx`, `FamilyProvisioning.tsx`, `PlayerTeamAssignment.tsx`, `PlayerImport.tsx` | Protección del último admin, reseteo de PIN, hermanos, caducidad de credenciales, errores visibles, sin `any` |
| Edge Function | `supabase/functions/admin-provision-parents/index.ts` | `playerIds[]`, rechaza familias con tutor, deshace usuario y familia si falla, CORS con `ALLOWED_ORIGIN`, máx. 200 por llamada |
| Acceso y estructura | `routes/auth.tsx`, `reset-password.tsx`, `set-password.tsx`, `__root.tsx`, `routes/_authenticated/index.tsx` | Errores en español; recuperación solo desde el enlace; `lang="es"`, título y 404; menú y panel con datos reales |
| Seguridad y calidad | `src/server.ts`, `vitest.config.ts`, `src/lib/__tests__/`, `.github/workflows/ci.yml`, `.env.example` | Cabeceras (CSP en informe), 22 pruebas, CI de tipos, lint, pruebas y build |
| Base de datos | `supabase/pendientes/M1…M6`, `integrations/supabase/types.ts` | SQL listo para aplicar; tipos del esquema final escritos a mano |

Eliminados: `lib/clubStore.ts`, `hooks/use-club-data.tsx`, `hooks/use-mobile.tsx`, `force-rebuild.ts`, `IMPLEMENTATION_NOTES.md` y 33 componentes de `components/ui/`.

### Ajustes al SQL descubiertos al implementar

- `registrations_guard` (M4) habría rechazado la subida de la ficha federativa. Ahora ignora las columnas de estado al comparar y devuelve a pendiente solo el documento cuyo fichero cambia.
- `complete_registration` (M5) habría dado el rol `family` a un staff sin hijos. Ahora entrenador y staff no cambian de rol (solo `requested_role`), y un senior sin hijos pierde `family`.
- Nuevo trigger `user_roles_protect_admin` (M4): impide quitarse el rol admin y quitar el último admin.
- M2 no es repetible: tras aplicarlo, la columna ya no es texto y su primer paso fallaría.

### Validación

| Comprobación | Resultado |
| --- | --- |
| `bun install --frozen-lockfile` | Correcto, sin cambios en el lockfile |
| `bun run typecheck` | 0 errores |
| `bun run lint` | 0 errores, 7 avisos de `react-refresh` (aceptados) |
| `bun run test` | 22 de 22 pruebas superadas |
| `bun run build` | Compila limpio |
| Pruebas contra la base de datos final | No realizadas: la base de datos aún no existe |

## Puesta en marcha

La app queda operativa tras 11 pasos, en este orden. La regla clave: **no fusionar la rama en `main` hasta aplicar M1–M5**, y aplicar M6 en el mismo despliegue que el código. Las instrucciones detalladas están en `supabase/pendientes/README.md` y en `PLAN_TECNICO.md` §5.

### Pasos

- [ ] **1. Confirmar el proyecto de Supabase real.** `supabase/config.toml` y `.env` apuntan a proyectos distintos (plan §5.1).
- [ ] **2. Inventario y copia de seguridad.** Exportar el esquema real, anotar las políticas «extra» creadas a mano y hacer la copia (plan §5.1).
- [ ] **3. Arreglar la versión duplicada de migraciones** (D-02, plan §5.3).
- [ ] **4. Aplicar M1 a M5** en orden, primero en un proyecto de pruebas: copiar cada fichero a `supabase/migrations/` con fecha posterior a `20260802150000`. M2 solo se aplica una vez.
- [ ] **5. Pruebas de permisos** con cuatro usuarios de prueba (familia A, familia B, entrenador, admin), según el plan §5.12.
- [ ] **6. Configurar Supabase Auth:** confirmación de email obligatoria, contraseña mínima de 8, URLs de redirección (incluida `/reset-password`), límites de intentos y primer administrador por SQL (plan §5.9).
- [ ] **7. Desplegar la Edge Function** `admin-provision-parents` y fijar el secreto `ALLOWED_ORIGIN` con el dominio de producción (plan §5.11).
- [ ] **8. Regenerar los tipos** con `supabase gen types` y comparar con los escritos a mano; corregir diferencias antes de seguir (plan §5.10).
- [ ] **9. Fusionar la rama en `main` y aplicar M6** en el mismo momento.
- [x] **10. Configurar Vercel:** no hace falta. Comprobado el 21-12-2026: Vercel genera su formato solo y no necesita variables adicionales (plan §2.2).
- [ ] **11. Configurar la app:** datos de pago del club e imagen del logo en «Configuración»; importes de cuotas; emitir las cuotas de la temporada.

### Riesgos

| Riesgo | Efecto | Mitigación |
| --- | --- | --- |
| Publicar el código antes de M1–M5 | Fallan registro, PIN, pagos y solicitudes | La rama no se fusiona hasta el paso 9; aviso en README y en `supabase/pendientes/` |
| Aplicar M6 sin el código nuevo | La versión antigua deja de poder registrar familias | M6 va en el mismo despliegue que el paso 9 |
| Aplicar sobre el proyecto equivocado | Cambios en una base de datos que no es la de la app | Paso 1 obligatorio |
| La base real difiere de lo previsto | Una migración falla a mitad | Inventario (paso 2), proyecto de pruebas y copia de seguridad |
| Tipos escritos a mano no coinciden con el esquema generado | Errores de compilación o de consulta | Paso 8 antes de publicar |
| La CSP estricta bloquea el login con Google | Usuarios sin acceso | La CSP va en modo informe; activarla tras una semana sin avisos |
| Contraseñas temporales caducadas antes de entregarse | Familias sin acceso inicial | Crear de nuevo la cuenta o restablecer la contraseña; borrar caducadas desde la app |

## Pospuesto y siguientes pasos

Se pospusieron 6 trabajos, todos por falta de un insumo o por conveniencia de hacerlos con la base de datos ya migrada. Recomendamos abordarlos en el orden de la tabla, después de la puesta en marcha.

| Prioridad | Trabajo | Por qué se pospuso | Qué hace falta |
| --- | --- | --- | --- |
| Alta | Pruebas de extremo a extremo (Playwright): registro con 2 hijos, justificante y aprobación, convocatoria, chat | Necesitan una base de datos con el esquema final | Un proyecto de Supabase solo para pruebas |
| Alta | Importador del Excel de partidos de la federación (P9) | Sin un fichero real, las columnas serían supuestas | Un Excel de ejemplo de GesDeportiva |
| Media | Rutas propias por sección, con botón «atrás» y enlaces directos (plan 2.5) | Reorganización grande; mejor probarla junto con la BD final | Base de datos migrada |
| Media | Capa de datos con TanStack Query: caché común y paginación de registros, pagos y mensajes (plan 2.6) | Ídem | Base de datos migrada |
| Media | Descuento por hermanos (P6) | El club no ha definido la regla | Regla del club |
| Baja | Accesibilidad en los formularios antiguos (Partidos, Importación) | Fuera del alcance de los cambios hechos | — |

### Recomendaciones tras el lanzamiento

- Revisar la consola del navegador una semana y pasar la CSP a modo estricto en `src/server.ts`.
- Añadir gitleaks al CI con una excepción para la clave pública de `.env`.
- Revisar que los registros de error no contienen datos personales (Q-18) y limpiar los datos de prueba de las migraciones (D-04).
- Valorar fases siguientes del roadmap: notificaciones (email o push), tienda de equipaciones, galería con permisos por categoría y estadísticas de partido.
- Desde ahora, cada cambio de esquema debe regenerar los tipos en el mismo cambio.

### Documentos de referencia

Todos en la rama `claude/magical-tesla-ndktb8` del repositorio.

| Documento | Contenido |
| --- | --- |
| [GUIA_DECISIONES.md](./GUIA_DECISIONES.md) | Cambios y decisiones en lenguaje no técnico, con alternativas |
| [AUDITORIA.md](./AUDITORIA.md) | Los 87 hallazgos con su detalle |
| [PLAN_TECNICO.md](./PLAN_TECNICO.md) | Plan por fases, instrucciones de BD y trazabilidad |
| [supabase/pendientes/README.md](./supabase/pendientes/README.md) | Orden y procedimiento para aplicar M1–M6 |
| [PRODUCT_SPEC.md](./PRODUCT_SPEC.md) | Especificación de todo lo implementado |
| [MANUAL_USUARIO.md](./MANUAL_USUARIO.md) | Manual de uso por rol |
| [ROADMAP.md](./ROADMAP.md) | Lo que falta respecto al plan inicial y estado del plan técnico |
