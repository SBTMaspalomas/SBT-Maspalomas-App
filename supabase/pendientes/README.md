# Cambios de base de datos M1–M6

> ✅ **Estado (2026-12-21): M1–M6 aplicadas** en el proyecto
> `kiifznmcpyvalupdtnrq` (el real, ya fijado en `config.toml`) desde el editor SQL, con datos de prueba y sin copia previa.
> Edge Function desplegada, tipos verificados contra la base real y código
> publicado en `main` (PR #29).
>
> ⚠️ **No vuelvas a ejecutarlas.** M2 no es repetible. Como se aplicaron desde el
> editor SQL, **no constan** en el historial de migraciones de Supabase: antes de
> usar `supabase db push` contra este proyecto hay que llevar estos ficheros a
> `supabase/migrations/` y marcarlos como aplicados con
> `supabase migration repair --status applied <versión>`, o `db push` intentaría
> aplicarlos otra vez.

## ⏳ Siguientes migraciones pendientes de aplicar (2026-12-21)

Detalle en `PRODUCT_SPEC.md` §8.10. **El código de la rama
`claude/practical-ride-tdwsqv` depende de las dos.** Aplicarlas **en este orden**:

1. `supabase/migrations/20261221120000_hijos_y_justificantes.sql` — «Añadir
   hijo/a» después del registro y justificantes de pago que no se pueden cambiar.
2. `supabase/migrations/20261221150000_codigo_y_plan_cuota.sql` — código de
   familia «Nombre.A-00» (**recalcula los códigos de todas las familias**) y tipo
   de cuota que la familia confirma y el admin puede cambiar (sustituye a
   `choose_single_payment`).

- Requieren M1–M6 (ya aplicadas). Son **idempotentes**: se pueden repetir. Son
  independientes de las de «Calendarios» y avisos (`20261221130000`,
  `20261221140000`, más abajo): se pueden aplicar antes o después que ellas.
- Se aplica igual que M1–M6: **copia de seguridad** → pegar el fichero completo
  en el **editor SQL** de Supabase → ejecutar.
- Aplicarlas **en el mismo momento** en que se publique el código: con el código
  nuevo y sin las migraciones, «Añadir hijo/a», la subida de justificantes y la
  elección del tipo de cuota fallan; con las migraciones y el código antiguo, la
  familia no puede subir justificantes ni pasar a pago único.
- Publicar también la Edge Function `admin-provision-parents`
  (`supabase functions deploy admin-provision-parents`) para que los usuarios
  nuevos sigan el formato «Nombre.A-00».
- Si más adelante se usa `supabase db push`, marcarlas como aplicadas con
  `supabase migration repair --status applied 20261221120000` y
  `supabase migration repair --status applied 20261221150000`.

## ⏳ Segunda migración pendiente de aplicar (2026-12-21)

`supabase/migrations/20261221130000_calendarios.sql` — «Calendarios»: edición de
partidos, competición, horario provisional e historial de cambios de horario
(detalle en `PRODUCT_SPEC.md` §8.11). **El código de la rama
`claude/nifty-davinci-gn92yg` depende de ella.**

- Requiere M1–M6 (ya aplicadas). **No depende** de `20261221120000`: se pueden
  aplicar en cualquier orden. Es **aditiva e idempotente**: se puede repetir.
- Se aplica igual: **copia de seguridad** → pegar el fichero completo en el
  **editor SQL** de Supabase → ejecutar.
- Aplicarla **al publicar el código**: con el código nuevo y sin la migración,
  «Calendarios» se ve pero **crear o editar partidos falla** (columnas nuevas) y
  no hay avisos de cambios. Con la migración y el código antiguo todo sigue
  funcionando (las columnas nuevas tienen valor por defecto y la reimportación CSV
  sigue pudiendo actualizar).
- Si más adelante se usa `supabase db push`, marcarla como aplicada con
  `supabase migration repair --status applied 20261221130000`.

## ⏳ Tercera migración pendiente de aplicar (2026-12-21)

`supabase/migrations/20261221140000_avisos_horario.sql` — convocatorias que se
actualizan solas con su partido y notificaciones push de cambios de horario
(detalle en `PRODUCT_SPEC.md` §8.12).

- Requiere M1–M6 y **`20261221130000_calendarios.sql`** (aplicar después de ella).
  Es **aditiva e idempotente**.
- Se aplica igual: **copia de seguridad** → pegar el fichero completo en el
  **editor SQL** → ejecutar.
- Además hay que **desplegar la Edge Function `push-notifications`** y configurar
  sus claves VAPID (pasos en el `README.md` principal, «Despliegue»). Conviene
  volver a desplegar también `admin-provision-parents`, porque ahora comparte el
  código CORS de `supabase/functions/_shared/` (su comportamiento no cambia).
- Sin la migración la app sigue funcionando, pero las convocatorias no se
  sincronizan y activar los avisos falla. Sin la función o sin las claves, la
  tarjeta de avisos simplemente no aparece.
- Si más adelante se usa `supabase db push`, marcarla como aplicada con
  `supabase migration repair --status applied 20261221140000`.

## ⏳ Cuarta migración pendiente de aplicar (2026-12-21): registro familiar

`supabase/migrations/20261221160000_registro_familia_documentos.sql` — documentos
de los hijos en el registro, identificador de la familia a partir del **primer
hijo inscrito** (en lugar del mayor) y `has_adult_pin()` (detalle en
`PRODUCT_SPEC.md` §8.13). **El código de la rama `claude/sharp-allen-cjp888`
depende de ella.**

- Requiere M1–M6, `20261221120000` y **`20261221150000`**: aplicarla **después
  de esta última**, porque redefine `compute_family_reference_code` con su mismo
  formato «Nombre.A-00». Si se aplicara antes, `20261221150000` volvería a sacar
  el código del hijo mayor. Es **idempotente** y **recalcula los códigos de todas
  las familias**, igual que `20261221150000`.
- No depende de las de «Calendarios» ni de avisos.
- Se aplica igual: **copia de seguridad**, pegar el fichero completo en el
  **editor SQL** de Supabase y ejecutar.
- Sin ella, el registro funciona, pero no se guardan los documentos de los hijos
  adjuntados en el registro (se pueden subir después desde «Documentación») y el
  espacio familiar no puede saber si falta crear el PIN.
- Si más adelante se usa `supabase db push`, marcarla como aplicada con
  `supabase migration repair --status applied 20261221160000`.

Lo que sigue describe cómo se aplicaron M1–M6, como referencia.

Explicación para no técnicos: [`GUIA_DECISIONES.md`](../../GUIA_DECISIONES.md).
Detalle completo, pruebas y marcha atrás: [`PLAN_TECNICO.md`](../../PLAN_TECNICO.md),
sección 5.

## Qué hace cada fichero

| Orden | Fichero | Qué hace | ¿Se puede repetir? |
|---|---|---|---|
| 1 | `M1_esquema_y_nombres.sql` | Recoge columnas que existen en la base real pero no estaban registradas; separa nombre y apellidos; código de referencia de familia único. | Sí |
| 2 | `M2_equipos_uuid.sql` | El equipo de cada jugador y entrenador pasa de «texto» a identificador real con relación a `teams`; chats multi-equipo y para senior. | **No**: tras aplicarlo, la columna ya no es texto y el paso 1 fallaría. Aplicar una sola vez. |
| 3 | `M3_integridad.sql` | Limpia datos huérfanos de prueba, añade relaciones, catálogos e índices; convocatoria ↔ partido. | Sí |
| 4 | `M4_seguridad.sql` | Permisos (RLS): sin puerta trasera de admin, entrenadores limitados a sus equipos, guardas en pagos, registros, jugadores y perfiles; nunca quedarse sin admin; límites de Storage; autor de anuncios. | Sí |
| 5 | `M5_funcionalidades.sql` | Registro en una sola operación, solicitudes de rol y equipo, PIN cifrado con bloqueo, emisión de cuotas y pago único, lista para «doblar», caducidad de contraseñas temporales, cuota senior 170 €. | Sí |
| 6 | `M6_cierre.sql` | Retira las vías antiguas (altas directas, PIN en claro, lecturas amplias de entrenadores). **Rompe la versión antigua de la app.** | Sí |

## Cómo aplicarlos

1. **Confirmar el proyecto.** El `project_id` de `supabase/config.toml` no
   coincide con el de `.env`. Averiguar cuál es el real (PLAN_TECNICO 5.1).
2. **Copia de seguridad** de la base de datos (Supabase → Database → Backups, o
   `pg_dump`).
3. Para cada fichero, en orden (M1 → M5):
   1. Copiarlo a `supabase/migrations/` con nombre `AAAAMMDDHHMMSS_<nombre>.sql`
      (fecha posterior a la última migración existente,
      `20260802150000_fix_chat_read_permission.sql`).
   2. Aplicarlo en un **proyecto de pruebas** o rama de Supabase y comprobar.
   3. Aplicarlo en producción (`supabase db push` o pegándolo en el editor SQL).
4. Hacer las **pruebas de permisos** (PLAN_TECNICO 5.12).
5. Configuración del panel de Supabase (PLAN_TECNICO 5.9): confirmar email,
   contraseña mínima de 8, URLs de redirección y primer administrador.
6. Desplegar la Edge Function `admin-provision-parents` y fijar el secreto
   `ALLOWED_ORIGIN` (PLAN_TECNICO 5.11).
7. Regenerar `src/integrations/supabase/types.ts` (PLAN_TECNICO 5.10). Los tipos
   actuales están escritos a mano para el esquema final: si el generado difiere,
   revisar las diferencias antes de seguir.
8. **Publicar el código y aplicar M6** en el mismo momento.

## Si algo sale mal

Restaurar la copia de seguridad del paso 2. Las instrucciones de marcha atrás
por migración están en PLAN_TECNICO 5.13.
