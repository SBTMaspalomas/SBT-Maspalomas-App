# Roadmap — SBT Maspalomas App

> Qué falta por implementar respecto al **plan de inicio del proyecto**
> (documento *"Resumen de Google del inicio del proyecto"*), contrastado con
> el estado real del código (`PRODUCT_SPEC.md` + revisión de `src/` y
> `supabase/migrations/`).
>
> Fecha de revisión: **2026-12-21**
>
> **Novedad 2026-12-21:** base de datos final aplicada (M1–M6 de
> [`supabase/pendientes/`](./supabase/pendientes/README.md)) y código publicado en
> `main` (PR #29); dependencia de Lovable eliminada (PR #30). Explicación no
> técnica y alternativas: [`GUIA_DECISIONES.md`](./GUIA_DECISIONES.md). Ver §5
> «Estado del plan técnico».
>
> **Novedad 2026-12-21 (bis):** «Próxima jornada» y exportación del cartel de
> partidos de la semana (Fase 1, punto 5).
>
> **Novedad 2026-12-21 (ter):** «Calendarios» (sustituye a «Partidos»): filtros por
> equipo, hijo, fechas, competición y casa/fuera; vista por fecha o por equipo;
> edición de partidos; horario provisional e historial de cambios con aviso a las
> familias (Fase 1, punto 6). **Requiere aplicar la migración `20261221130000`.**
>
> **Novedad 2026-12-21 (quater):** convocatorias que se actualizan solas con su
> partido, notificaciones push al móvil de los cambios de horario y marca
> «Horario cambiado» en la Próxima jornada (Fase 1, punto 7). **Requiere aplicar
> la migración `20261221140000`, desplegar la Edge Function `push-notifications` y
> configurar sus claves.**

---

## 1. Resumen ejecutivo

De los **10 bloques** descritos en el plan de inicio, **8 están implementados y
funcionales** contra Supabase (incluidos, tras las Fases 2-5, la Ficha Federativa
PDF, la asistencia persistida y las convocatorias completas), **2 lo están
parcialmente** (el Módulo 6 —calendario/GesDeportiva— ya tiene tabla `matches`,
creación manual, importación CSV y visualización real, y solo le falta leer el Excel
de GesDeportiva directamente; y el
Módulo 9 tiene dorsales+tallas pero falta la tienda/consola de pedidos).
Las **2 fases "en reserva"** (Galería y Estadísticas) siguen como *"Próximamente"*.

| # | Módulo del plan | Estado | Falta principal |
|---|-----------------|:------:|-----------------|
| 1 | Infraestructura y Stack | ✅ Completo | — |
| 2 | Matriz de Roles (admin/coach/family) | ✅ Completo | — |
| 3 | Flujo "Netflix" + FamilySelector + PIN + Código de referencia | ✅ Completo | — |
| 4 | Admisión y Registro Federativo | ✅ Completo | — (Ficha Federativa PDF por jugador subida por el admin; foto, documento de identidad y tipo/número de documento en `players`) |
| 5 | Asistencia y Retrasos | ✅ Completo | — (persistida en Supabase, tabla `attendance`) |
| 6 | **Calendario e Importación Exprés (GesDeportiva)** | 🟡 Parcial | Tabla `matches` + RLS ✅, creación manual + Casa/Fuera real + visualización a todos los roles ✅; importación **CSV** con UPSERT por `match_number` ✅ (2026-12-21); **falta** leer el Excel de GesDeportiva directamente |
| 7 | Comunicaciones y Canales | ✅ Completo | — (pulir cartelera/tablón) |
| 8 | Financiero (3 cuotas) | ✅ Completo | — |
| 9 | **Equipaciones y Logística de Ropa** | 🟡 Parcial | Dorsales blindados ✅ y packs de viaje/tallas ✅; **falta** tienda + consola de pedidos a fábrica |
| 10 | Convocatorias Múltiples y Bidireccionales | 🟡 Parcial | "Doblar" ✅, contador mínimo ✅, rechazos en vivo ✅; **falta** el vínculo a partido (depende del Módulo 6) |
| — | Galería Multimedia (reserva) | ⏳ Próximamente | Implementación completa |
| — | Estadísticas Técnicas (reserva) | ⏳ Próximamente | Implementación completa |

**Además — deuda técnica transversal:** ~~los tipos de `registrations`,
`payments`, `convocatorias` y `convocatoria_responses` se usan en el código pero
**no están versionados** en migraciones ni en `types.ts` (se acceden con
`as any`)~~. ✅ **Saldada en la Fase 0**: estas tablas ya están versionadas en
`supabase/migrations/` y tipadas en `types.ts` sin `as any`.

---

## 2. Detalle de lo que falta (por módulo)

### 🏀 Módulo 6 — Calendario e Importación Exprés (GesDeportiva) — *parcial (creación manual ✅)*

Ya existe la **tabla `matches`** en Supabase (con RLS) y toda la app la lee de forma
real: `PlayerView` (Jornada/Calendario), `Calendars` («Calendarios», antes `MatchesManager`), el inicio de familias y `FamilyAgenda`,
con orden federativo Local–Visitante, indicador CASA/FUERA y botón a Google Maps del
pabellón (hooks `useMatches` + helpers `lib/matches.ts`). El *demo store* ya no guarda
partidos.

- ✅ **Tabla `matches`** con **`match_number` (nº oficial federativo)** preparado como clave del UPSERT (índice único parcial), `is_home`, fase, fecha/hora, `team_id`, pabellón + dirección.
- ✅ **Creación y edición manual** de partidos por admin/coach (`MatchFormDialog`, desde «Calendarios»), con el coach limitado a sus `coach_teams` (también en la BD: `can_manage_team`).
- ✅ **Calendarios segmentados** (2026-12-21): filtros por equipo(s), hijo/a, fechas, competición (Insular/Autonómica/Otra) y casa/fuera, agrupación por fecha o por equipo, filtros recordados por perfil; la familia ve por defecto solo los partidos de sus hijos (también en su inicio).
- ✅ **Cambios de horario** (2026-12-21): marca de horario provisional e historial automático (`match_schedule_changes`) de cada cambio de fecha, hora o pabellón, manual o por reimportación CSV, con aviso «Horario cambiado · antes: …» a las familias.
- ✅ **Convocatoria vinculada sincronizada** (2026-12-21): al cambiar el horario del partido, la convocatoria se mueve sola (conserva la hora de quedada y el punto de encuentro propios).
- ✅ **Notificación push al móvil** del cambio de horario (2026-12-21) a familias, jugadores y entrenadores del equipo que la activen. En iPhone requiere añadir la app a la pantalla de inicio.
- ✅ **«Horario cambiado» en la Próxima jornada** y en su cartel (2026-12-21).
- ⏳ **Avisos por email** como alternativa para quien no active las notificaciones (no solicitado aún).
- ✅ **Visualización "sagrada"**: orden federativo `Local – Visitante`, indicador **CASA** (color corporativo) / **FUERA**, y **pabellón como enlace a Google Maps**.
- ✅ **Importación CSV** de partidos (2026-12-21, `MatchesCsvImport.tsx` + `src/lib/matchesCsv.ts`): previsualización por fila y UPSERT por `match_number`, que actualiza horarios provisionales o inserta nuevas fases sin duplicar.
- ⏳ **Lectura directa del Excel** de GesDeportiva: pendiente de un fichero de ejemplo (P9); mientras, se exporta a CSV.

### 👕 Módulo 9 — Equipaciones y Logística de Ropa — *parcial (dorsales + tallas ✅)*

- ✅ **Dorsales blindados**: `player_teams.dorsal` con **índice único por `team_id`**, fijado por el entrenador en `DorsalManager.tsx` vía RPC `set_player_dorsal`. Las familias no eligen número.
- ✅ **Packs de viaje automáticos**: `teams.travels` marca el nivel del equipo; `EquipmentSizes.tsx` pide una única talla general y, para equipos que viajan, permite consultar y cambiar aparte la ropa de viaje (chándal, polo, sudadera, mochila). Tallas en `equipment_sizes`.
- ⏳ **Tienda y pedido a fábrica**: catálogo de reposición/merchandising + **consola de pedidos** del admin con **exportación a Excel** — *pendiente* (fuera del alcance actual).

### 📝 Módulo 4 — Ficha Federativa PDF — ✅ *implementado*

- ✅ Resubir la ficha **firmada en PDF** tras el reconocimiento médico (`FederativaDoc.tsx` → Storage `player-docs` + `registrations.federativa_pdf_url`/`federativa_status`).
- ✅ El admin la valida con el **semáforo** como 5º documento en `ValidationConsole`.
- ✅ Descargar la ficha federativa **por jugador**: el admin sube el PDF cumplimentado de cada jugador (`PlayerDocuments.tsx` → `players.federativa_pdf_url`) y la familia/senior lo descarga desde `FederativaDoc.tsx` (sustituye a la plantilla en blanco genérica).
- ✅ El admin sube además **foto** (`players.photo_url`) y **documento de identidad** (`players.id_document_url`) por jugador, y registra **tipo/número de documento** (`players.id_document_type`/`id_document_number`).
- ✅ **Alta e importación de jugadores** por el admin (`PlayerImport.tsx`, embebido en «Fichas jugadores»): alta **manual**, **importación CSV** con indicador de estructura + plantilla descargable (`src/lib/playersCsv.ts`), y **vinculación masiva de fotos desde un ZIP** cuyo nombre de fichero es el identificador del jugador (nº de documento / nombre; lector ZIP sin dependencias en `src/lib/zip.ts`).

### 📋 Módulo 10 — Convocatorias — ✅ *completo (requiere M3/M5/M6)*

- ✅ **"Doblar" jugadores de otras categorías** (`convocatoria_extra_players`).
- ✅ **Contador en tiempo real** en **rojo** si no se llega al mínimo (`convocatorias.min_players`), con roster por jugador y refresco en vivo (Realtime).
- ✅ **Vínculo convocatoria → partido** (`convocatorias.match_id`): al crear una convocatoria de partido se elige el partido del calendario y la familia ve el rival. *(Código hecho; requiere M3.)*
- ✅ Placeholders `current_user_id`/`current_player_id` retirados (integrados con `useAuth`, ya en Fase 0). Corregido el filtrado de `ConvocatoriesPlayer` (mostraba todas).

### ⏱️ Módulo 5 — Asistencia — ✅ *persistida en Supabase*

`Attendance.tsx` (Presente/Retraso/Ausente + motivo + histórico mensual) ahora
persiste en la **tabla `attendance`** de Supabase (upsert por `player_id+team_id+date`)
con RLS (admin/coach gestionan; jugador/familia leen lo suyo). Retirado `localStorage`.

### 🖼️ / 📊 Fases en reserva

- **Galería Multimedia**: repositorio de fotos por partido con **RLS** para que cada familia/jugador solo vea las de su categoría. *(El recuadro «Próximamente» se ha retirado de `PlayerView`; decisión P8.)*
- **Estadísticas Técnicas**: panel del entrenador para anotar puntos/faltas/rebotes/asistencias + **gráficos evolutivos** en el perfil del jugador. *(Ídem.)*

### 🧱 Deuda técnica transversal (bloqueante)

- ✅ **Versionar tipos y migraciones** de `registrations`, `payments`, `convocatorias`, `convocatoria_responses`; regenerar `src/integrations/supabase/types.ts` y eliminar los `as any`. *(Hecho en Fase 0.)*
- ✅ **Cartelera/Tablón general** (`NewsBoard`) implementada contra Supabase (tabla
  `announcements`, RLS + Realtime) y enlazada en la navegación; el `Board.tsx` demo
  se retiró. `PlayersList.tsx` también se ha eliminado.
- ✅ **Store de demostración eliminado** (`clubStore`, `use-club-data`), sin `as any`, 33 componentes y 29 dependencias sin uso retirados, pruebas unitarias y CI. *(2026-12-07.)*

---

## 3. Roadmap por fases

Orden recomendado por dependencias y valor. Estimaciones en jornadas de
desarrollo (orientativas).

### Fase 0 — Saneamiento previo · *bloqueante* — ✅ **Completada**
Base sana antes de construir módulos nuevos.
1. ✅ Versionadas las migraciones de `registrations`, `payments`, `convocatorias`,
   `convocatoria_responses` (más los objetos manuales previos: columnas de
   `players`, `player_teams`, bucket `player-docs` y el RPC
   `set_self_registration_role`). El SQL manual (`supabase/manual/…`) se promovió
   al pipeline de migraciones y se retiró.
2. ✅ `types.ts` completado (se añadieron las columnas del semáforo por documento
   de `registrations`) y retirados los accesos `as any` sobre estas tablas. Queda
   sólo un `as any` residual en `use-club-data` sobre `players.id_card_number`,
   columna heredada que no existe en el esquema real (lectura legada tolerada).
3. ✅ Convocatorias ya usan `useAuth` (`created_by = user.id`, `player_id` del
   perfil activo); no quedaban placeholders `current_user_id`/`current_player_id`.

### Fase 1 — Calendario e Importación GesDeportiva (Módulo 6) · *alta prioridad* — 🟡 **Parcial** (creación manual ✅; importación CSV ✅; Excel directo pendiente)
Es el núcleo deportivo del que dependen Convocatorias, Jornada y Cartelera.
1. ✅ Tabla `matches` (con `match_number` único parcial preparado para el UPSERT, fase, `is_home`, fecha/hora, `team_id`, pabellón + dirección) + RLS + seed de partidos de ejemplo (migración `20260723100000_matches.sql`).
2. ✅ Importador **CSV** con lógica **UPSERT por `match_number`** (botón «Importar CSV», hoy en «Calendarios», 2026-12-21; columnas opcionales `competicion` y `provisional`). ⏳ Falta leer el Excel de GesDeportiva sin convertirlo (P9).
3. ✅ Creación manual de partidos (admin/coach; hoy en «Calendarios») y visualización real conectada a la tabla: `PlayerView` (Jornada + Calendario), «Calendarios» y `FamilyAgenda`, con orden federativo Local–Visitante, indicador CASA/FUERA y botón a Google Maps del pabellón (hooks `useMatches` + helpers `lib/matches.ts`).
4. ✅ Retirado `matches` del *demo store* (`clubStore`): el tipo `Match` y el slice `matches` ya no existen; todo se lee de Supabase.
5. ✅ **«Próxima jornada»** automática (partidos del club en los próximos 7 días) y **cartel «Partidos de la semana» exportable en PNG** por admin/coach, con estilo editable por el admin en «Configuración» (`NextMatchday`, `src/lib/jornada.ts`, `src/lib/jornadaPoster.ts`; 2026-12-21; PRODUCT_SPEC §7.24).
6. ✅ **«Calendarios»** (2026-12-21; PRODUCT_SPEC §7.19, §8.11): filtros y agrupación, partidos de los hijos en el espacio de la familia, edición por admin/coach, competición, horario provisional e historial de cambios con avisos. **Requiere aplicar la migración `20261221130000_calendarios.sql`.**
7. ✅ **Avisos de cambio de horario** (2026-12-21; PRODUCT_SPEC §7.7, §7.24, §7.25, §8.12): convocatorias sincronizadas con su partido, notificaciones push al móvil y marca en la Próxima jornada. **Requiere la migración `20261221140000_avisos_horario.sql` y desplegar `push-notifications` con sus claves VAPID.**

### Fase 2 — Convocatorias completas (Módulo 10) · *alta* — ✅ **Completada**
1. ✅ Vincular convocatoria de partido a un `match` (`convocatorias.match_id`, requiere M3).
2. ✅ **"Doblar"**: jugadores de otras categorías (`convocatoria_extra_players`).
3. ✅ **Contador de mínimo federativo** (`convocatorias.min_players`) en rojo cuando no se alcanza.
4. ✅ Rechazos/confirmaciones en vivo (Supabase Realtime) en el panel del entrenador, con roster por jugador. Corregido además el filtrado de `ConvocatoriesPlayer` (antes mostraba todas).

### Fase 3 — Asistencia en Supabase (Módulo 5) · *media* — ✅ **Completada**
1. ✅ Tabla `attendance` + RLS. 2. ✅ `Attendance.tsx` migrado de `localStorage` a Supabase (upsert por `player_id+team_id+date`) manteniendo el histórico mensual.

### Fase 4 — Ficha Federativa PDF (Módulo 4) · *media* — ✅ **Completada**
1. ✅ Descarga de la ficha **por jugador**: el admin sube el PDF cumplimentado (`PlayerDocuments.tsx` → `players.federativa_pdf_url`) y la familia/senior lo descarga en `FederativaDoc.tsx` (sustituye a la plantilla en blanco genérica). El admin gestiona también foto, documento de identidad y tipo/número de documento por jugador.
2. ✅ Resubida del PDF firmado a Storage + `federativa_pdf_url`/`federativa_status` en `registrations` (`FederativaDoc.tsx`).
3. ✅ Integrado como 5º documento en el semáforo de `ValidationConsole`.

### Fase 5 — Equipaciones y Logística (Módulo 9) · *media/alta esfuerzo* — 🟡 **Parcial** (dorsales + tallas)
1. ✅ Dorsales: `player_teams.dorsal` + **índice único por `team_id`** + RPC `set_player_dorsal` + panel del entrenador (`DorsalManager.tsx`).
2. ✅ Formulario de tallas condicional al nivel del equipo (`teams.travels` + `equipment_sizes` + `EquipmentSizes.tsx`).
3. ⏳ Tienda/merchandising + consola de pedidos del admin con export a Excel — **pendiente** (fuera del alcance actual).

### Fase 6 — Cartelera/Tablón definitivo · *media* — ✅ **Completada**
1. ✅ Consolidada en una cartelera real contra Supabase: tabla `announcements`
   (título, cuerpo, `pinned`, `author_id`) con RLS (admin/coach publican/editan/
   borran; cualquier autenticado lee) y Realtime. `NewsBoard.tsx` reescrito
   (antes *"Próximamente"*) con formulario de publicación para admin/coach, fijado
   de avisos y refresco en vivo; enlazado ya en la navegación (vista `cartelera`).
   Retirado el `Board.tsx` demo (sobre `clubStore`), ahora obsoleto.

### Fase 7 — Fases en reserva · *baja / cuando el MVP esté cerrado*
1. **Galería Multimedia** con RLS por categoría — ~4-5 días.
2. **Estadísticas Técnicas** con captura post-partido y gráficos evolutivos — ~5-7 días.

---

## 4. Ruta crítica (resumen visual)

```
Fase 0 (saneamiento)
   │
   ▼
Fase 1 · Calendario/GesDeportiva ──► Fase 2 · Convocatorias completas
   │
   ├──► Fase 3 · Asistencia en Supabase        (independiente)
   ├──► Fase 4 · Ficha Federativa PDF           (independiente)
   ├──► Fase 5 · Equipaciones y Logística        (independiente)
   └──► Fase 6 · Cartelera definitiva            (independiente)
                         │
                         ▼
               Fase 7 · Galería + Estadísticas (reserva)
```

**Recomendación:** cerrar primero **Fase 0 → 1 → 2** (núcleo deportivo del MVP),
luego paralelizar 3/4/5/6 según recursos, y dejar la Fase 7 para cuando el MVP
esté estabilizado.

---

## 5. Estado del plan técnico (2026-12-07)

| Bloque | Estado |
|---|---|
| Fase 1 — Correcciones de código (1.1–1.18) | ✅ Hecho en `claude/magical-tesla-ndktb8` (1.18 accesibilidad: hecho en formularios nuevos; quedan algunos antiguos). |
| Fase 2 — Calidad (2.1 CI, 2.3 tests unitarios, 2.4 limpieza, cabeceras de seguridad) | ✅ Hecho. Cabeceras en `src/server.ts` en lugar de `vercel.json`. |
| 2.2 Preset de Vercel | ✅ No requiere configuración: Nitro detecta Vercel automáticamente (comprobado 2026-12-21). |
| 2.3 Pruebas E2E | ⏳ Requieren un proyecto de Supabase de pruebas. |
| 2.5 Rutas por sección · 2.6 TanStack Query | ⏳ Pospuesto hasta aplicar la base de datos final (reorganización grande; mejor probar todo junto). |
| Fase 3 — Base de datos (M1–M6) | ✅ Aplicada el 2026-12-21 desde el editor SQL (no consta en el historial de migraciones de Supabase; ver `supabase/pendientes/README.md`). |
| Fase 4 — Código que depende de la BD (4.1–4.7, 4.9–4.11) | ✅ Hecho (asumiendo M1–M6). |
| 4.8 Importador Excel de partidos | 🟡 Importación **CSV** hecha (2026-12-21, UPSERT por `match_number`); el Excel directo sigue esperando un fichero de ejemplo (decisión P9). |
| P6 Descuento por hermanos | ⏳ Falta la regla del club. |

---

## 6. «Detalles a valorar» del club (revisión 2026-12-21)

Contraste del documento del club con el código. Rama `claude/practical-ride-tdwsqv`;
detalle técnico en [`PRODUCT_SPEC.md`](./PRODUCT_SPEC.md).

| # | Detalle | Estado |
|---|---|---|
| 1 | «Registro federativo» → «Registro de usuario» | ✅ |
| 2a | CSV: nombre y apellidos en dos columnas | ✅ |
| 2b | CSV: dorsal opcional | ✅ Columna `dorsal` (§7.16-ter) |
| 3 | Menú admin alineado a la izquierda | ✅ El menú ya lo está. ⏳ Falta que el club concrete si se refiere a otros títulos. |
| 4 | Chats que no envían/reciben | ✅ Arreglado el fallo de suscripción en tiempo real (§7.12). ⏳ Falta confirmarlo con la base de datos real. |
| 5 | Identificador «Nombre.A-00» | ✅ Código de familia y usuarios nuevos creados por el club con ese formato (§9, §7.20). El club decidió después que el código sale del **primer hijo inscrito**, no del mayor (§8.13). Se recalculan todos los códigos. **Requiere aplicar las migraciones `20261221150000` y `20261221160000`, en ese orden.** |
| 6 | Registro con nombre y apellidos, datos precargados | ✅ |
| 7a | «Escoge tu avatar para entrar» | ✅ |
| 7b | PIN con foco automático y oculto | ✅ |
| 7c | Añadir hijos después del registro sin repetir datos del adulto | ✅ «Añadir hijo/a» (§7.1-bis). **Requiere aplicar la migración `20261221120000`.** |
| 7d | Destacados semanales bajo los avatares | ✅ Partidos y entrenamientos de la semana + avisos fijados (§7.10) |
| 7e | Inicio de adultos sin accesos repetidos; avisos sin revisar | ✅ (§6.3) |
| 7f / 7h | «Talla equipación» / «Guardar talla» | ✅ |
| 7g | Una única talla general | ✅ Una sola «Talla»; la ropa de viaje de los equipos que viajan se puede consultar y cambiar como opcional (§7.18). |
| 7i | Icono de camiseta de tirantes | ✅ |
| 8a | Elegir tipo de cuota, confirmar y bloquear | ✅ La familia elige, ve el importe provisional y confirma; después solo el admin lo cambia, en cualquier momento (§7.3). **Requiere aplicar la migración `20261221150000`.** |
| 8b | «Importe pendiente» / «Importe total» | ✅ |
| 8c | Justificantes que no se pueden modificar | ✅ Historial `payment_receipts` (§7.3). **Requiere aplicar la migración `20261221120000`.** |
| 8d | Tabla de cuotas (Fecha límite / Tres pagos / Pago único) | ✅ |

### 6.1 Proceso de registro y creación de la cuenta (club, 2026-12-21)

Rama `claude/sharp-allen-cjp888`. Surge de una prueba en la que un usuario subió el
DNI de su hijo en el hueco del padre y no encontraba dónde corregirlo.

| Punto | Estado |
|---|---|
| Alta con usuario propio o con los datos del club (cambio de contraseña obligatorio) | ✅ Ya existía (§5.4, §5.5) |
| Paso 1: datos del adulto, su documentación (DNI ×2), autorizaciones y «Continuar» | ✅ (§7.1). Se mantienen la foto (opcional) y la firma, que la base de datos exige. |
| Paso 2: datos del hijo, sus documentos opcionales (foto y DNI ×2), otro hijo y «Volver» | ✅ (§7.1). **Requiere aplicar la migración `20261221160000`** para que se guarden los documentos de los hijos. |
| Espacio familiar con el identificador del primer hijo y los avatares de todos (también el del adulto, con su nombre) | ✅ (§7.10, §8.13) |
| Crear el PIN en el avatar propio antes de seguir | ✅ (§5.3) |
| Menú «Documentación» con los documentos de toda la familia, modificables hasta que el club los valide | ✅ (§7.22) |
