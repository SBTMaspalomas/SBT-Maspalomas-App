# Guía de decisiones y cambios — SBT Maspalomas App

> **Para quién es este documento:** para cualquier persona del club, sepa o no de
> programación. Explica qué se ha cambiado en la aplicación, **por qué** se ha
> hecho así y **qué otras opciones hay** si en el futuro se quiere cambiar.
>
> Fecha: 7 de diciembre de 2026 · Rama de trabajo: `claude/magical-tesla-ndktb8`

---

## Índice

1. [Lo más importante: antes de publicar](#1-lo-más-importante-antes-de-publicar)
2. [Qué se ha cambiado, en pocas palabras](#2-qué-se-ha-cambiado-en-pocas-palabras)
3. [Decisiones tomadas y alternativas](#3-decisiones-tomadas-y-alternativas)
4. [Decisiones técnicas (también explicadas)](#4-decisiones-técnicas-también-explicadas)
5. [Lo que NO se ha hecho todavía y por qué](#5-lo-que-no-se-ha-hecho-todavía-y-por-qué)
6. [Lista de tareas para terminar](#6-lista-de-tareas-para-terminar)
7. [Pequeño glosario](#7-pequeño-glosario)

---

## 1. Lo más importante: antes de publicar

La aplicación tiene dos partes:

- **El programa** (pantallas, botones y formularios). Es lo que se ha cambiado ahora.
- **La base de datos** (donde se guardan usuarios, jugadores, pagos y mensajes),
  alojada en Supabase. Se actualizó el 21-12-2026 con los cambios M1 a M6.

> ✅ **Estado (21-12-2026):** base de datos actualizada y programa nuevo
> publicado. Lo que sigue explica por qué había que hacerlo en ese orden.

El programa nuevo ya está preparado para la **base de datos definitiva**, pero
esa base de datos todavía no existe: hay que aplicarle seis paquetes de cambios
que están escritos y listos en la carpeta `supabase/pendientes/` (M1 a M6).

**Consecuencia práctica:**

| Si… | Entonces… |
|---|---|
| Se publica este programa **antes** de aplicar M1–M6 | Muchas pantallas fallarán (registro, PIN, pagos, solicitudes…). **No hacerlo.** |
| Se aplican M1–M6 y **después** se publica el programa | Todo funciona como se describe aquí. |

Por eso los cambios están en una **rama aparte** (`claude/magical-tesla-ndktb8`)
y **no deben pasar a la rama principal (`main`)** hasta que se haya actualizado
la base de datos. La rama principal es la que se publica sola en Vercel.

Las instrucciones paso a paso para la base de datos están en
[`supabase/pendientes/README.md`](./supabase/pendientes/README.md) y, con todo
detalle, en [`PLAN_TECNICO.md`](./PLAN_TECNICO.md) (sección 5).

---

## 2. Qué se ha cambiado, en pocas palabras

### Para las familias y los jugadores

- **Registro más seguro y completo.** El formulario comprueba que el DNI o NIE
  sea válido (la letra de control), que el adulto sea mayor de edad y que el
  menor no lo sea. Todo se guarda de una sola vez: si algo falla, no queda un
  registro a medias.
- **«Documentación»** (antes «Mi documentación»). Sección donde cada familia ve el estado de cada
  documento (sin aportar, en revisión, aprobado o rechazado), el motivo si se
  ha rechazado, y puede volver a subirlo.
- **PIN de adultos de verdad.** Ya no existe el PIN fijo «1234». Cada familia
  crea el suyo la primera vez y lo puede cambiar. Tras 5 intentos fallidos se
  bloquea 5 minutos. Si se olvida, el administrador lo restablece.
- **Cómo pagar.** La pantalla de cuotas muestra el IBAN, el Bizum y el concepto
  que el club configure, con un botón para copiar el IBAN.
- **Pago único.** Antes del primer vencimiento, la familia puede cambiar sus
  tres plazos por un único pago.
- **Convocatorias.** Se puede cambiar la respuesta (voy / no puedo), y si no se
  puede ir hay que indicar el motivo. Si la convocatoria es de un partido, se ve
  el rival.
- **Chats según el perfil.** Los adultos de la familia ven también el chat del
  equipo de sus hijos (salvo equipos U12, que no tienen chat de equipo).
- **Recuperar contraseña** solo funciona desde el enlace del correo.
- **Mensajes de error en español** y sin detalles técnicos.

### Para el club (administración y entrenadores)

- **Datos reales en el panel de inicio** (ya no hay datos de demostración).
- **«Solicitudes».** Nueva sección donde el club confirma el equipo que cada
  familia pide para sus hijos y las peticiones de ser entrenador o staff.
- **Cuotas por temporada.** El administrador emite de golpe las cuotas de la
  temporada (tres plazos con sus fechas), filtra por estado, equipo o temporada,
  y exporta a Excel (CSV).
- **«Configuración».** Datos de pago del club (IBAN validado, Bizum, concepto,
  titular) y logo.
- **Convocatorias.** Para «doblar» a un jugador de otra categoría se ve la lista
  de todo el club (con su equipo), aunque el entrenador solo vea en el resto de
  la app a sus propios jugadores. Se puede vincular la convocatoria con un
  partido del calendario y rellena fecha, hora y lugar.
- **Asistencia.** El administrador también puede pasarla. Incluye a los
  jugadores que están en varios equipos. La fecha de «hoy» es la de Canarias.
- **Miembros.** No se puede quitar uno mismo el rol de administrador ni dejar
  al club sin ningún administrador. Botón para restablecer el PIN de una familia.
- **Cuentas de acceso** (antes «Cuentas de familias»). El club puede crear un
  usuario de cualquier rol con su contraseña temporal. Además, se puede crear **una sola cuenta para varios
  hermanos**. Si algo falla al crear una cuenta, se deshace sola (no quedan
  cuentas a medias). Las contraseñas temporales caducan a los 14 días y hay un
  botón para borrar las caducadas.

### Por dentro (no se ve, pero importa)

- Los documentos (DNI, fotos, justificantes) se guardan como **privados**: solo
  se ven con un enlace temporal, no con una dirección pública.
- **Pruebas automáticas**: 22 comprobaciones que se ejecutan solas en GitHub
  cada vez que se suben cambios (validación de DNI, IBAN, fechas, roles…).
- **Cabeceras de seguridad** en todas las páginas (protegen contra que la web se
  incruste en otra o cargue contenido de sitios no autorizados).
- Se han quitado **33 piezas de interfaz y 29 librerías** que no se usaban. La
  app es más ligera y hay menos código que mantener.

---

## 3. Decisiones tomadas y alternativas

Cada ficha sigue el mismo formato:

- **Qué hace ahora** la aplicación.
- **Por qué** se eligió así.
- **Alternativas** posibles.
- **Cómo cambiarlo**: qué hay que tocar y lo difícil que es
  (🟢 fácil · 🟡 medio · 🔴 grande).

---

### P1 · ¿Quién decide el equipo de cada jugador?

- **Qué hace ahora:** en el registro, la familia **pide** un equipo para cada
  hijo (y el jugador senior para sí mismo). El club lo **confirma** en
  «Solicitudes». Hasta entonces el jugador no aparece en ese equipo (ni en su
  chat ni en sus convocatorias).
- **Por qué:** las familias a menudo no saben en qué categoría o grupo exacto
  va su hijo; si eligieran directamente, habría jugadores en el equipo
  equivocado viendo chats que no les corresponden.
- **Alternativas:**
  1. La familia elige y queda asignado directamente (más rápido, menos control).
  2. La familia no elige nada y el club asigna todo desde «Equipos».
- **Cómo cambiarlo:** 🟡 La opción 1 requiere cambiar la función de registro de
  la base de datos (`complete_registration`, en `M5`) para que guarde el equipo
  directamente. La opción 2 es 🟢: quitar el selector de equipo del formulario
  (`RegistrationFlow.tsx`).

### P2 · ¿Puede alguien registrarse como entrenador o staff?

- **Qué hace ahora:** sí, pero **como solicitud**. La persona entra con el perfil
  normal y el club le concede el rol en «Solicitudes».
- **Por qué:** antes cualquiera podía registrarse como entrenador y ver datos de
  menores. Era el fallo de seguridad más grave de la auditoría.
- **Alternativas:**
  1. Quitar esas opciones del formulario: el club da los roles solo desde
     «Miembros».
  2. Códigos de invitación que da el club.
- **Cómo cambiarlo:** 🟢 opción 1 (quitar las dos opciones del formulario).
  🔴 opción 2 (requiere tabla nueva de códigos y cambios en el registro).

### P3 · ¿Quién tiene que completar el registro antes de usar la app?

- **Qué hace ahora:** familias, jugadores senior y staff. Administradores y
  entrenadores no.
- **Por qué:** el club necesita los datos y documentos de quien tiene relación
  con menores o juega. Admin y entrenadores los da de alta el propio club.
- **Alternativas:** exigirlo también a entrenadores (por ejemplo, para el
  certificado de delitos sexuales), o no exigirlo al staff.
- **Cómo cambiarlo:** 🟢 una línea: la lista `ROLES_REQUIRING_REGISTRATION` en
  `src/lib/roles.ts`.

### P4 · ¿Ven los padres el chat del equipo?

- **Qué hace ahora:** sí. Los adultos de la familia ven el chat del equipo de
  sus hijos, además del chat privado con el club y los avisos generales (solo
  lectura). Los equipos **U12 no tienen chat de equipo** (ni para niños ni para
  padres).
- **Por qué:** en categorías pequeñas la comunicación es con los padres; los
  permisos de la base de datos ya lo permitían.
- **Alternativas:** chat de equipo solo para jugadores, o un chat separado
  «padres del equipo».
- **Cómo cambiarlo:** 🟢 quitar el chat de equipo a los adultos (`Chats.tsx`).
  🟡 cambiar la regla U12 (`Chats.tsx` y la regla equivalente de la base de
  datos). 🔴 chat separado de padres (canales nuevos en la base de datos).

### P5 · ¿Cómo se pagan las cuotas?

- **Qué hace ahora:** el administrador emite tres plazos por jugador con las
  fechas que elija. Antes de que venza el primero, la familia puede pasar a un
  **pago único**. La familia sube el justificante y el club lo valida.
- **Importes por defecto** (se cambian desde «Configuración de cuotas», sin
  programar): Federado 390 € o 175+125+125 · Escuela 245 € o 100+90+90 ·
  Senior 170 € o 100+50+50.
- **Alternativas:** solo pago único; número de plazos variable; pago con
  tarjeta en la propia app (pasarela de pago).
- **Cómo cambiarlo:** 🟢 importes y fechas (desde la app). 🟡 número de plazos
  (funciones `emit_season_fees` y `choose_single_payment` de `M5` y la pantalla
  de pagos). 🔴 pago con tarjeta (contratar una pasarela como Stripe o Redsys).

### P6 · ¿Descuento por hermanos?

- **Qué hace ahora:** no hay descuento automático.
- **Por qué:** el club no ha definido la regla (¿cuánto?, ¿desde el segundo
  hermano?, ¿también en escuela?).
- **Cómo añadirlo:** 🟡 en cuanto el club fije la regla, se añade al emitir las
  cuotas (`emit_season_fees`). Mientras tanto el administrador puede ajustar el
  importe de un pago a mano.

### P7 · El PIN de los adultos

- **Qué hace ahora:** en el móvil de la familia, para entrar al perfil del
  adulto (pagos, documentos) hay que poner un PIN de 4 dígitos. Se crea la
  primera vez (se pide dos veces), se puede cambiar desde «Inicio», se guarda
  **cifrado**, se bloquea 5 minutos tras 5 fallos y el club lo puede restablecer.
  Las familias sin hijos no tienen PIN (no hace falta).
- **Por qué:** el móvil suele compartirse con los hijos; el PIN evita que un
  menor entre por error en pagos o documentos. **No es una medida de seguridad
  fuerte**: quien conoce la contraseña de la cuenta puede entrar igualmente.
- **Alternativas:**
  1. Quitar el PIN.
  2. PIN de 6 dígitos o bloqueo más largo.
  3. Cuentas separadas para los hijos mayores.
- **Cómo cambiarlo:** 🟢 número de intentos y minutos de bloqueo (`M5`,
  función `verify_adult_pin`). 🟡 quitar el PIN o cambiar la longitud
  (`FamilySelector.tsx`, `PinPad.tsx`). 🔴 cuentas separadas.

### P8 · Secciones quitadas

- **Qué hace ahora:** se han quitado «Mi zona», la clasificación de la liga, la
  galería, las estadísticas y los «eventos» (los avisos van al tablón de
  anuncios).
- **Por qué:** mostraban datos de ejemplo, no había de dónde sacar los datos
  reales, o repetían otra sección.
- **Cómo recuperarlas:** 🟡 la clasificación, si la federación ofrece los datos
  (fichero o web). 🟡 la galería (con un espacio de fotos y permisos de imagen
  de los menores). El código anterior está en el historial de git.

### P9 · Importar partidos desde el Excel de la federación

- **Qué hace ahora:** los partidos se crean a mano o se **importan desde un
  CSV** en «Calendarios» (antes «Partidos»; desde el 2026-12-21). Si se reimporta
  un partido con el mismo nº de acta, se actualiza y el cambio de horario queda
  apuntado y avisado a las familias. El Excel de la federación aún no se lee
  directamente: hay que guardarlo como CSV.
- **Por qué:** hace falta un fichero real de ejemplo para saber qué columnas
  trae. Programarlo «a ciegas» daría errores.
- **Siguiente paso:** enviar un Excel de ejemplo. 🟡

### P10 · ¿Registro abierto a cualquiera?

- **Qué hace ahora:** cualquiera puede crearse una cuenta, pero solo entra como
  «familia», sin equipo ni roles hasta que el club lo confirma.
- **Pendiente de configurar en Supabase:** que sea obligatorio **confirmar el
  correo** (paso 5.9 del plan técnico).
- **Alternativa:** registro solo por invitación (el club crea todas las
  cuentas desde «Cuentas de acceso»). 🟡

### D3 · Qué documentos se piden

- **Qué hace ahora:**
  - **Adultos:** foto, documento de identidad por las dos caras y firma. La ficha
    federativa solo cuenta si la han subido (la necesitan los senior).
  - **Menores:** la ficha federativa firmada. Desde diciembre de 2026 la familia
    también aporta su **foto** y su **documento por las dos caras** (en el registro
    o en «Documentación») y el club los valida. Cuentan para el semáforo **en
    cuanto se suben**, porque muchos menores no tienen DNI; si el club quiere
    exigirlos siempre, se cambia en `requiredDocs`.
- **El semáforo** de cada registro: 🔴 si algo está rechazado, 🟢 si todo lo
  exigido está aprobado, 🟡 en cualquier otro caso.
- **Cómo cambiarlo:** 🟢 la función `requiredDocs` de `src/lib/docStatus.ts`
  (por ejemplo, exigir también la foto del menor).

### Otras decisiones de funcionamiento

| Tema | Qué hace ahora | Cómo cambiarlo |
|---|---|---|
| **Temporada** | Va de julio a junio («2026-2027»). | 🟢 `seasonFor` en `src/lib/dates.ts`. |
| **Fecha de «hoy»** | La del dispositivo (hora de Canarias), no la universal. Evita que de 00:00 a 01:00 marque el día anterior. | — |
| **Contraseñas temporales** | Caducan a los 14 días; luego hay que restablecer la contraseña. | 🟢 `M5` (`expires_at`, «14 days»). |
| **Hermanos sin familia** | Al crear cuentas, se agrupan si se marca «son hermanos». Los que ya comparten familia se agrupan siempre. | — |
| **Administradores** | No se puede quitar uno mismo el rol ni dejar al club sin ninguno (lo impide la base de datos, no solo la pantalla). | 🟡 `M4` (`user_roles_protect_admin`). |
| **Justificante de pago** | Se puede volver a subir mientras el pago no esté «pagado»; vuelve a «en revisión». | — |
| **Exportar a Excel** | Ficheros CSV con «;» y acentos correctos para Excel en español. | 🟢 `src/lib/csvExport.ts`. |

---

## 4. Decisiones técnicas (también explicadas)

### Los cambios de base de datos, en una carpeta aparte

- **Qué se ha hecho:** los seis paquetes de cambios (M1–M6) están en
  `supabase/pendientes/`, **no** en `supabase/migrations/`.
- **Por qué:** lo que está en `migrations` puede aplicarse solo (Lovable o la
  herramienta de Supabase lo hacen al sincronizar). Así nadie los aplica por
  accidente antes de hacer la copia de seguridad y las comprobaciones.
- **Al aplicarlos:** se copian a `supabase/migrations/` con fecha, como explica
  el README de esa carpeta.

### Documentos privados

- **Qué se ha hecho:** se guarda la «ruta» del fichero, no una dirección web
  pública. Para verlo, la app pide un enlace que caduca.
- **Por qué:** son DNI y fotos de menores. Con dirección pública, cualquiera
  que la obtuviera podría verlos para siempre.
- **Alternativa:** ninguna recomendable.

### Mensajes de error

- **Qué se ha hecho:** la pantalla muestra mensajes en español y genéricos
  («No se pudo guardar»). El detalle técnico va a la consola del navegador
  (para quien programe). Solo se muestran tal cual los mensajes que la propia
  base de datos escribe a propósito en español («Ha vencido el plazo…»).
- **Por qué:** los mensajes técnicos asustan, están en inglés y pueden dar
  pistas a un atacante.

### Cabeceras de seguridad y política de contenido (CSP)

- **Qué se ha hecho:** todas las páginas llevan cabeceras que impiden que la web
  se incruste en otra, que el navegador «adivine» tipos de fichero, etc. La
  política de contenido (qué sitios puede cargar la web) está en modo **«solo
  informe»**: avisa en la consola pero no bloquea nada.
- **Por qué en modo informe:** si la política fuera estricta y faltara algún
  sitio (por ejemplo, el de inicio de sesión con Google), la app dejaría de
  funcionar. Primero se observa una semana.
- **Cómo activarla del todo:** 🟢 en `src/server.ts`, cambiar
  `content-security-policy-report-only` por `content-security-policy`, después
  de comprobar que no aparecen avisos en la consola.
- **Por qué en `src/server.ts` y no en `vercel.json`:** así funcionan igual
  en Vercel o en cualquier otro alojamiento.

### Pruebas automáticas y comprobación en GitHub

- **Qué se ha hecho:** 22 pruebas de las funciones de cálculo y validación, y
  un proceso en GitHub que, con cada cambio, comprueba tipos, estilo, pruebas
  y que la app se construye bien. Si algo falla, sale en rojo.
- **Pendiente:** pruebas «de extremo a extremo» (simular a una familia
  registrándose). Necesitan un proyecto de Supabase **de pruebas** aparte.
- **No incluido:** el detector de contraseñas filtradas (gitleaks), porque el
  fichero `.env` del repositorio contiene la clave **pública** de Supabase y
  daría falsas alarmas. Se puede añadir con una lista de
  excepciones. 🟢

### Limpieza

- **Qué se ha hecho:** se han quitado los datos de demostración, 33 componentes
  de interfaz y 29 librerías que no se usaban.
- **Si hace falta alguno:** se vuelve a añadir con `bunx shadcn add <componente>`.

### Salida de Lovable (21-12-2026)

- **Qué se ha hecho:** se ha quitado todo lo que dependía de Lovable: la
  configuración de compilación (ahora es la estándar de Vite), las librerías y
  ficheros suyos, el aviso de errores a su plataforma y las descargas desde su
  repositorio privado de paquetes (todo viene ahora del registro público npm).
- **Login con Google:** antes pasaba por un servicio de Lovable. Ahora va
  directamente por Supabase. **Hay que activarlo en Supabase** (Authentication →
  Sign In / Providers → Google) con unas credenciales de Google Cloud; hasta
  entonces el botón da error y el resto de accesos funciona igual.
- **Alternativa:** quitar el botón de Google y dejar solo email y contraseña. 🟢

### Fichero `.env`

- Está en el repositorio (heredado de Lovable). Solo contiene valores
  **públicos** (dirección del proyecto y clave pública). **Nunca** debe tener la
  clave `service_role`. Hay un ejemplo en `.env.example`.
- ✅ El identificador de proyecto de `supabase/config.toml` ya coincide con el de
  `.env`: el proyecto real es `kiifznmcpyvalupdtnrq` (corregido el 21-12-2026).

---

## 5. Lo que NO se ha hecho todavía y por qué

| Tarea | Por qué no | Qué hace falta |
|---|---|---|
| Aplicar M1–M6 en la base de datos | Se pidió no tocarla ahora. | Seguir `supabase/pendientes/README.md`. |
| Importador del Excel de partidos (P9) | Falta un fichero de ejemplo. | Un Excel real de la federación. |
| Descuento por hermanos (P6) | El club no ha definido la regla. | La regla del club. |
| Direcciones propias para cada sección (que funcione «atrás» en el navegador) | Es una reorganización grande. Conviene hacerla con la base de datos ya actualizada, para probarlo todo a la vez. | Plan técnico 2.5. |
| Caché compartida de datos (menos cargas repetidas) | Igual que la anterior. | Plan técnico 2.6. |
| Pruebas de extremo a extremo | Necesitan un Supabase de pruebas. | Crear ese proyecto. |
| Asociar cada etiqueta con su campo en todos los formularios antiguos (accesibilidad) | Hecho en los formularios nuevos (incluido el de partidos de «Calendarios»); quedan algunos antiguos (Importación). | Plan técnico 1.18. |

---

## 6. Lista de tareas para terminar

En este orden:

1. ✅ Confirmar el proyecto de Supabase correcto: `kiifznmcpyvalupdtnrq`.
2. ✅ Copia de seguridad: no necesaria (solo había datos de prueba).
3. ✅ Aplicar M1 a M5 (ver `supabase/pendientes/README.md`). ☐ Pruebas de
   permisos del plan técnico (5.12).
4. ☐ Configurar Supabase: correo obligatorio, longitud de contraseña, URLs y
   primer administrador (plan técnico 5.9).
5. ✅ Desplegar la función de alta de familias y fijar `ALLOWED_ORIGIN`
   (plan técnico 5.11).
6. ✅ Comprobar los tipos contra la base real (plan técnico 5.10).
7. ✅ Pasar la rama a `main` (PR #29) y aplicar M6.
8. ✅ Vercel: no hay que configurar nada; detecta el formato solo (plan técnico 2.2).
9. ☐ Configurar en la app los datos de pago del club y el logo.
10. ☐ Revisar la consola durante una semana y activar la CSP estricta.
11. ☐ Activar el login con Google en Supabase (ver «Salida de Lovable»).
12. ☐ **Configurar un servidor SMTP propio en Supabase** (Authentication → Emails
    → SMTP Settings). Sin él, el registro con email y «¿Olvidaste tu
    contraseña?» fallan: el correo incluido solo envía unos 2 mensajes por hora
    y solo a miembros del equipo del proyecto.
13. ☐ Publicar la función `admin-create-user` en Supabase (README, «Despliegue»):
    hasta entonces «Crear un usuario» no funciona.

---

## 7. Pequeño glosario

- **Base de datos / Supabase:** donde se guarda toda la información. Supabase es
  el servicio que la aloja.
- **Migración (M1…M6):** un paquete de cambios para la base de datos.
- **RLS (permisos):** reglas de la base de datos que deciden quién puede ver o
  cambiar cada dato. Es la seguridad de verdad; la pantalla solo «oculta».
- **Rama:** una copia de trabajo del programa. `main` es la que se publica.
- **Vercel:** el servicio que publica la web.
- **Lovable:** el editor con el que se creó la app. Desde diciembre de 2026 ya no se usa ni queda nada suyo en el código.
- **Edge Function:** un pequeño programa que se ejecuta en Supabase con permisos
  especiales (la usamos para crear cuentas de familias).
- **CSV:** fichero de tabla que abre Excel.
- **CSP:** lista de sitios desde los que la web puede cargar cosas.
