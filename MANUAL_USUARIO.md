# Manual de usuario — App SBT Maspalomas

**El Baloncesto en el Sur · Gran Canaria**

Este manual explica, paso a paso y sin tecnicismos, cómo funciona la aplicación del club y cómo hacer **todas** las tareas del día a día: dar de alta usuarios, crear equipos, añadir partidos, hacer convocatorias, cobrar cuotas, revisar documentos, comunicarte por los chats y mucho más.

> **Versión actualizada (7-12-2026)** para la nueva versión de la app (rama `claude/magical-tesla-ndktb8`), que se publicará cuando el club actualice la base de datos. Novedades principales: PIN de adultos propio (ya no existe el «1234»), **Mi documentación**, **Solicitudes** de equipo y de rol, **pago único**, **datos de pago del club** y cuentas para **hermanos**. Las razones de cada cambio están en [`GUIA_DECISIONES.md`](./GUIA_DECISIONES.md).
>
> **Actualización (21-12-2026)** con los «detalles a valorar» del club: pantalla **«Escoge tu avatar para entrar»** con el **plan de la semana** y los **avisos del club**, botón **«Añadir hijo/a»**, **justificantes de pago que no se pueden cambiar**, columna **dorsal** en el CSV de jugadores y arreglo de los **chats**.

Está pensado para que **cualquier persona** —aunque no tenga experiencia con aplicaciones— pueda gestionar el club con soltura. Si es la primera vez que la usas, lee primero los apartados **1**, **2** y **3**; luego ve directamente al apartado de tu rol.

---

## Índice

1. [¿Qué es esta app y para qué sirve?](#1-qué-es-esta-app-y-para-qué-sirve)
2. [Conceptos básicos que debes conocer](#2-conceptos-básicos-que-debes-conocer)
3. [Entrar en la aplicación](#3-entrar-en-la-aplicación)
4. [Guía del ADMINISTRADOR (gestión completa del club)](#4-guía-del-administrador-gestión-completa-del-club)
   - 4.1 [La pantalla de Inicio](#41-la-pantalla-de-inicio)
   - 4.2 [Crear y gestionar equipos](#42-crear-y-gestionar-equipos)
   - 4.3 [Dar de alta jugadores (a mano, por Excel/CSV y fotos)](#43-dar-de-alta-jugadores-fichas-jugadores)
   - 4.4 [Crear las cuentas de las familias](#44-crear-las-cuentas-de-las-familias)
   - 4.5 [Gestionar miembros y roles](#45-gestionar-miembros-y-roles)
   - 4.5-bis [Solicitudes (equipos y roles)](#45-bis-solicitudes-equipos-y-roles)
   - 4.6 [Asignar jugadores a equipos](#46-asignar-jugadores-a-equipos)
   - 4.7 [Poner dorsales](#47-poner-dorsales)
   - 4.8 [Subir la documentación de cada jugador](#48-subir-la-documentación-de-cada-jugador)
   - 4.9 [Validar los documentos de registro](#49-validar-los-documentos-de-registro)
   - 4.10 [Cuotas y pagos](#410-cuotas-y-pagos-administrador)
   - 4.11 [Calendarios: crear, editar e importar partidos](#411-calendarios-crear-editar-e-importar-partidos)
   - 4.11-bis [Próxima jornada y la imagen «Partidos de la semana»](#411-bis-próxima-jornada-y-la-imagen-partidos-de-la-semana)
   - 4.12 [Hacer convocatorias](#412-hacer-convocatorias)
   - 4.13 [La Cartelera (tablón de anuncios)](#413-la-cartelera-tablón-de-anuncios)
   - 4.14 [Los chats y su gestión](#414-los-chats-y-su-gestión)
   - 4.15 [Configuración: datos de pago y logo del club](#415-configuración-datos-de-pago-y-logo-del-club)
5. [Guía del ENTRENADOR](#5-guía-del-entrenador)
6. [Guía de la FAMILIA (padres y tutores)](#6-guía-de-la-familia-padres-y-tutores)
   - 6.1 [Completar el registro](#61-completar-el-registro)
   - 6.2 [Elegir perfil y el PIN de adultos](#62-elegir-perfil-y-el-pin-de-adultos)
   - 6.2-bis [Documentación](#62-bis-documentación)
   - 6.2-ter [Añadir otro hijo/a más tarde](#62-ter-añadir-otro-hijoa-más-tarde)
   - 6.3 [La Ficha Federativa](#63-la-ficha-federativa)
   - 6.4 [Las tallas de equipación](#64-las-tallas-de-equipación)
   - 6.5 [Pagar las cuotas y subir el justificante](#65-pagar-las-cuotas-y-subir-el-justificante)
   - 6.6 [Lo que ve el jugador (jornada, calendario, etc.)](#66-lo-que-ve-el-jugador)
   - 6.6-bis [Los partidos de tus hijos y los cambios de horario](#66-bis-los-partidos-de-tus-hijos-y-los-cambios-de-horario)
   - 6.6-ter [Recibir avisos en el móvil](#66-ter-recibir-avisos-en-el-móvil)
   - 6.7 [Responder a las convocatorias](#67-responder-a-las-convocatorias)
7. [Guía del JUGADOR SENIOR (mayor de edad)](#7-guía-del-jugador-senior-mayor-de-edad)
8. [Guía del STAFF](#8-guía-del-staff)
9. [Preguntas frecuentes y soluciones](#9-preguntas-frecuentes-y-soluciones)
10. [Glosario (palabras que aparecen en la app)](#10-glosario)

---

## 1. ¿Qué es esta app y para qué sirve?

La app SBT Maspalomas es una herramienta que reúne, en un solo sitio, **todo lo necesario para gestionar el club de baloncesto**. Funciona desde el móvil, la tablet o el ordenador, con solo entrar en la página web (no hace falta instalar nada).

Con ella se pueden hacer, entre otras cosas:

- **Registrar a las familias y jugadores**, con su documentación (foto, DNI, firma…).
- **Organizar los equipos** y repartir a los jugadores.
- **Programar partidos y entrenamientos** y avisar a quién tiene que venir (convocatorias).
- **Controlar la asistencia** a los entrenamientos.
- **Cobrar las cuotas** y llevar el seguimiento de quién ha pagado.
- **Comunicarse** por chats (de equipo, de familias, avisos del club, y un canal privado con administración).
- **Publicar avisos** en la Cartelera del club.

Cada persona ve **solo lo que le corresponde** según su papel en el club. A ese "papel" lo llamamos **rol**.

---

## 2. Conceptos básicos que debes conocer

Antes de empezar conviene entender cinco ideas. Con esto te moverás sin problemas por toda la app.

### 2.1 Los roles (papeles dentro del club)

Cada cuenta tiene un rol, que determina qué pantallas ve y qué puede hacer:

| Rol | Quién es | Qué puede hacer |
|-----|----------|-----------------|
| **Administrador** | La dirección/oficina del club | **Todo**: equipos, jugadores, cuentas, cuotas, validar documentos, partidos, convocatorias, chats, cartelera. |
| **Entrenador** | Los entrenadores | Gestiona sus equipos: convocatorias, asistencia, dorsales, partidos y chats de sus equipos, cartelera. |
| **Familia (Padre/Tutor)** | El adulto responsable de uno o varios menores | Registra a sus hijos, paga cuotas, ve convocatorias y partidos, chatea con el club. |
| **Jugador Senior** | Un jugador **mayor de edad** que se apunta él mismo | Ve su cuota, sus equipos y sus convocatorias; no gestiona menores. |
| **Staff** | Delegados, directiva, otras funciones | Ve la cartelera, los partidos, la difusión del club y su documentación. |

> **Importante:** cualquiera que se registre entra como **Familia**. Quien quiera ser **entrenador** o **staff** lo indica en el registro y el club se lo concede en **Solicitudes** (apartado 4.5-bis). Las familias y los jugadores Senior se registran ellos mismos (o el club les crea la cuenta; ver apartado 4.4).

### 2.2 Los perfiles de familia (estilo "Netflix")

Una cuenta de familia **no entra directamente** al panel. Primero muestra la pantalla **«Escoge tu avatar para entrar»**, parecida a las plataformas de películas, con:

- El avatar del **adulto responsable**, con **su nombre**, protegido con un **PIN de 4 dígitos**.
- Un botón por **cada hijo/a**, con su foto, equipo y edad.

Así, el niño puede entrar a "su" perfil para ver sus cosas, y los adultos entran al suyo (con PIN) para gestionar cuotas, documentos, etc.

Debajo de los avatares hay unos **destacados** para verlo todo de un vistazo:
- **Avisos del club**: los anuncios que el club ha **fijado** en la Cartelera.
- **Plan semanal**: los **partidos** y **entrenamientos** de tus hijos en la semana en curso (de lunes a domingo).

### 2.3 El PIN de adultos

Es un **código de 4 números** que protege el perfil de los adultos dentro de una cuenta de familia, para que los menores no accedan a la parte de gestión (pagos, datos personales…).

- **No hay PIN por defecto.** Al terminar el registro, la app te pide **entrar en tu avatar (con tu nombre) y crear** tu PIN (dos veces, para no equivocarte). Hasta que lo crees, los avatares de tus hijos no se pueden abrir.
- Puedes **cambiarlo** desde la pantalla de **Inicio** del perfil de adultos (tarjeta «Cambiar PIN»).
- Si te equivocas **5 veces**, se bloquea **5 minutos**.
- Si lo olvidas, pide al club que lo **restablezca**; la próxima vez crearás uno nuevo.
- Las cuentas **sin hijos** no tienen PIN.

### 2.4 El identificador (código) de cuenta

Cada familia tiene un **código único** que la identifica, con el formato **«Nombre.A-00»**. Se forma con el **nombre del primer hijo/a que inscribiste** (la inicial en mayúscula y el resto en minúsculas, sin acentos), un punto, la **inicial de su apellido en mayúscula**, un guion y las **dos últimas cifras de su año de nacimiento**: «Luis Pérez Rosales», nacido en 2010, da **`Luis.P-10`**. Si ya existe, se le añade un número (`Luis.P-10-2`). Aparece en la cabecera y sirve de referencia cuando hablas con el club. Se genera solo; no hay que inventarlo.

### 2.5 Categorías y equipos "que viajan"

- Los equipos tienen una **categoría** (por ejemplo U12, U14, Senior…). La categoría influye en la cuota y en algunos chats.
- Los equipos **U12** (los más pequeños) **no tienen chat de equipo**: su comunicación va por el **chat de familias**, con los adultos.
- Un equipo puede marcarse como **"equipo que viaja"**. Además de la talla general, sus jugadores pueden indicar aparte la talla de la **ropa de viaje** (chándal, polo, sudadera y mochila).

---

## 3. Entrar en la aplicación

Abre la dirección web del club en el navegador. Verás la pantalla de acceso con el logo del club.

### 3.1 Si ya tienes cuenta: **Entrar**

1. En la pestaña **"Entrar"**, escribe tu **email o tu nombre de usuario** en el primer campo.
   - Si el club te dio un **nombre de usuario** (por ejemplo `Lucia.P-12`), escríbelo tal cual, sin nada más. Da igual que uses mayúsculas o minúsculas.
   - Si te registraste con tu **correo**, escribe el correo.
2. Escribe tu **contraseña**. Puedes pulsar el icono del ojo 👁 para ver lo que escribes.
3. Pulsa **"Entrar"**.

### 3.2 Si eres una familia nueva: **Registrarse**

1. Pulsa la pestaña **"Registrarse"**.
2. Escribe tu **nombre completo**, tu **email** y una **contraseña** (mínimo 8 caracteres).
3. Pulsa **"Crear cuenta"**. Te llegará un **correo de confirmación**: abre su enlace para activar la cuenta (mira también en spam).

> Si aparece «Ahora mismo no podemos enviar el correo», prueba dentro de una hora o avisa al club: no es un problema de tus datos.

> El registro público siempre crea una cuenta de **Padre / Tutor**. Después, la app te pedirá completar el **registro federativo** (apartado 6.1) antes de dejarte usar el panel.

### 3.3 Continuar con Google

En lugar de escribir email y contraseña, puedes pulsar **"Continuar con Google"** y usar tu cuenta de Google.

### 3.4 Si olvidaste la contraseña

En la pantalla de "Entrar", pulsa **"¿Olvidaste tu contraseña?"**, escribe tu email y pulsa **"Enviar enlace"**. Recibirás un correo; **abre el enlace del correo** para poner la nueva contraseña (dos veces). Si entras en la página de cambio de contraseña sin ese enlace, verás «Enlace no válido».

### 3.5 Primer acceso de una cuenta creada por el club

Si el club te ha **entregado un usuario y una contraseña temporal**, la primera vez que entres la app te llevará a la pantalla **"Crea tu contraseña"**. Ahí eliges tu contraseña definitiva (dos veces, para confirmar) y pulsas **"Guardar y continuar"**. A partir de ahí entrarás con tu contraseña nueva.

### 3.6 Cerrar sesión y cambiar de perfil

Arriba a la derecha hay dos botones:

- 🔁 **Cambiar de perfil** (solo familias con hijos): vuelve a la pantalla «Escoge tu avatar para entrar».
- 🚪 **Cerrar sesión**: sale de tu cuenta.

---

## 4. Guía del ADMINISTRADOR (gestión completa del club)

El administrador tiene acceso a **todo**. En el menú de la izquierda verás estas secciones: Inicio, Cartelera, Calendarios, Próxima jornada, Registro federativo, Miembros, Cuentas de acceso, Fichas jugadores, Equipos, Convocatorias, Dorsales, Validación docs., Cuotas y pagos, Chats y Configuración.

> **Orden recomendado para arrancar un club desde cero:**
> 1. Crea los **equipos** (4.2).
> 2. Da de alta los **jugadores** (4.3).
> 3. **Asigna** cada jugador a su equipo si no lo hiciste al darlos de alta (4.6).
> 4. Crea las **cuentas de las familias** y repárteles las credenciales (4.4).
> 5. Configura las **cuotas** (4.10).
> 6. Ve creando **partidos** y **convocatorias** conforme avance la temporada (4.11 y 4.12).

### 4.1 La pantalla de Inicio

Al entrar verás un saludo y **tarjetas con datos reales** del club: jugadores, registros pendientes de revisar, pagos pendientes o en revisión y próximos partidos. Debajo hay **accesos rápidos** a "Calendarios", "Chats", "Validar documentos", etc. Son atajos; todo se puede hacer también desde el menú.

### 4.2 Crear y gestionar equipos

Menú **→ Equipos**.

**Para crear un equipo:**
1. Pulsa el botón de **crear equipo**.
2. Escribe el **nombre** (por ejemplo "Infantil Masculino A") y la **categoría** (por ejemplo U14).
3. Si es un equipo que se desplaza a jugar fuera y necesita el pack completo de ropa, marca la opción de **"equipo que viaja"**.
4. Guarda.

Cada equipo aparece como una tarjeta con el **número de jugadores** y un adelanto de algunos nombres.

**Para editar o borrar:** usa los botones de la tarjeta del equipo. Al editar puedes cambiar nombre, categoría y la marca de "equipo que viaja".

**Botones útiles en la cabecera de Equipos:**
- **Asignar jugadores**: abre la pantalla para repartir jugadores entre equipos (ver 4.6).
- **Gestionar chats**: abre la consola para activar/cerrar/archivar los chats (ver 4.14).

### 4.3 Dar de alta jugadores (Fichas jugadores)

Menú **→ Fichas jugadores**. Es la pantalla donde el club registra a los jugadores **sin esperar** a que las familias se registren. Arriba tienes tres pestañas: **Manual**, **CSV** y **Fotos (ZIP)**.

#### a) Alta manual (uno a uno)

1. Pulsa el botón de alta manual.
2. Rellena el **nombre completo** (obligatorio). Opcionalmente: fecha de nacimiento, tipo de documento (DNI, NIE, Pasaporte o DNI del tutor), número de documento y **equipo**.
3. Guarda. Si elegiste equipo, el jugador queda ya asignado a él.

#### b) Importar muchos de golpe con un archivo CSV (tipo Excel)

Un CSV es una lista en formato de tabla que puedes preparar en Excel o Google Sheets.

1. Ve a la pestaña **CSV**.
2. Pulsa **"Descargar plantilla CSV"**: te bajas un archivo de ejemplo ya con las columnas correctas.
3. Rellena la plantilla. Las columnas admitidas son:
   - **nombre** y **apellidos** — *(obligatorias)*, en dos columnas distintas.
   - **fecha_nacimiento** — *(obligatoria)*, en formato `AAAA-MM-DD` (ej. 2012-05-14) o `DD/MM/AAAA`.
   - **tipo_documento** — DNI, NIE, Pasaporte o "DNI tutor".
   - **numero_documento**.
   - **equipo** — el **nombre exacto** de un equipo que ya exista. La propia pantalla te **lista los equipos disponibles** para que sepas qué escribir.
   - **dorsal** — *(opcional)*, solo para los jugadores que **ya tienen número** (los nuevos lo dejan vacío). Necesita que la fila tenga **equipo**, y no puede repetirse dentro del mismo equipo: si ya lo tiene otro jugador, la fila sale **con errores**.
4. Sube el archivo. La app te muestra una **previsualización** que marca cada fila como **nuevo**, **duplicado** (ya existe ese documento o ese nombre; se omite) o **con errores**.
5. Confirma. Solo se añaden las filas correctas.

#### c) Subir muchas fotos de golpe (archivo ZIP)

1. Prepara una carpeta con las fotos y **nombra cada foto con el identificador del jugador**: lo más recomendable es usar su **número de documento** (por ejemplo `12345678A.jpg`). También vale el nombre completo.
2. Comprime la carpeta en un archivo **ZIP**.
3. En la pestaña **Fotos (ZIP)**, sube el ZIP.
4. La app empareja cada foto con su jugador y te muestra un resumen: **vinculada**, **sin coincidencia** o **con error**. (No distingue mayúsculas ni acentos.)

Cada foto debe ser JPG, PNG o WebP y pesar menos de 5 MB.

### 4.4 Crear cuentas de acceso

Menú **→ Cuentas de acceso**. Tiene dos formas de crear cuentas, y ninguna envía correos: tú entregas el acceso.

#### a) Crear un usuario suelto (entrenador, staff, familia…)

1. En **«Crear un usuario»**, escribe **nombre** y **apellidos** y elige el **rol**.
2. **Usuario o correo** *(opcional)*: escribe un usuario (por ejemplo `Laura.Coach`) o el correo de la persona. Si lo dejas vacío, se genera solo. Con su correo real podrá usar «¿Olvidaste tu contraseña?»; con un usuario del club, no.
3. **Contraseña temporal** *(opcional)*: mínimo 8 caracteres. Si la dejas vacía, se genera sola.
4. Pulsa **«Crear usuario»** y entrégale los datos con **«Copiar»**. Al entrar por primera vez tendrá que cambiar la contraseña.

Si es un **entrenador**, asígnale después sus equipos en **Miembros** (4.5).

#### b) Generar las cuentas de las familias por equipo

Sirve para **generar el usuario y la contraseña** de los padres/tutores, normalmente **después** de haber importado los jugadores (4.3). Así las familias pueden entrar sin tener que registrarse ellas.

1. Elige un **equipo** en el desplegable. Verás la lista de jugadores de ese equipo **que todavía no tienen una familia con acceso**.
2. Marca las casillas de los jugadores para los que quieras crear cuenta (o usa **"Seleccionar todos"**).
   - **Hermanos:** si varios jugadores ya están en la misma familia, se crea **una sola cuenta** para todos. Si son hermanos pero aún no tienen familia, marca **«Los seleccionados "Sin familia" son hermanos»** para que compartan cuenta.
3. Pulsa **"Generar N cuenta(s)"**.
4. La app crea, para cada uno, un **nombre de usuario** y una **contraseña temporal**, y te los muestra en pantalla. El usuario sigue el mismo formato que el código de familia, **«Nombre.A-00»**, a partir del hijo/a mayor (por ejemplo `Luis.P-10`; si ya existe, `Luis.P-10-2`).

**Cómo entregar las credenciales:**
- Abajo, en **"Credenciales pendientes de entrega"**, tienes la lista completa.
- Usa **"Copiar todo"** para copiarlas, o **"Exportar CSV"** para descargarlas en un archivo y, por ejemplo, imprimirlas o mandarlas.

> ⚠️ **Muy importante:** la contraseña temporal **desaparece automáticamente** en cuanto el padre entra y la cambia, y **caduca a los 14 días** si no se usa (la columna «Caduca» muestra la fecha). Entrégalas cuanto antes y no las guardes en otro sitio. Las usadas aparecen como **"Usada"** y las caducadas como **"Caducada"**; el botón **«Borrar caducadas»** elimina esas contraseñas. Si a una familia se le caduca, crea la cuenta de nuevo o restablécele la contraseña.

Cuando el padre entre por primera vez con esas credenciales, la app le obligará a poner **su propia contraseña** (apartado 3.5).

### 4.5 Gestionar miembros y roles

Menú **→ Miembros**. Es el listado de todas las personas registradas.

- **Buscar**: por nombre o email. También puedes **filtrar por rol**.
- **Cambiar el rol** de alguien: útil, por ejemplo, para convertir a una persona en entrenador o en administrador. Al cambiarlo, se le quita el rol anterior.
- **Asignar equipos a un entrenador**: cuando alguien es entrenador, aparecen unos interruptores para marcar **qué equipos** dirige.
- **Vincular hijos a una familia**: puedes enlazar o desenlazar jugadores con la cuenta de una familia. Al vincular, se crea automáticamente la ficha de familia y su código.
- **Chat privado con una familia**: hay un acceso directo para abrir la conversación privada con esa familia.
- **Restablecer PIN** de una familia que lo ha olvidado: la próxima vez que entre en «Adultos Responsables» creará uno nuevo.
- **Protección:** no puedes quitarte a ti mismo el rol de administrador, ni dejar al club sin ningún administrador.

### 4.5-bis Solicitudes (equipos y roles)

Menú **→ Solicitudes**. En el registro, las familias **piden** un equipo para cada hijo (y los Senior para sí mismos), y algunos adultos piden ser **entrenador** o **staff**. Nada de eso se aplica solo: lo confirmas aquí.

- **Equipos solicitados:** pulsa **Asignar** para meter al jugador en ese equipo, o **Descartar** si no corresponde (luego puedes asignarle otro desde Equipos → Asignar jugadores).
- **Roles solicitados:** pulsa **Conceder** para darle el rol, o **Descartar**. Si concedes el rol de entrenador, asígnale después sus equipos en **Miembros**.

### 4.6 Asignar jugadores a equipos

Menú **→ Equipos → botón "Asignar jugadores"** (está dentro del panel de Equipos).

- Verás **todos los jugadores** con su equipo actual.
- Arriba se destacan los jugadores **sin equipo asignado**, para que no se te olvide ninguno.
- Pulsa sobre un jugador para **asignarle o quitarle** el equipo.
- Si el jugador tiene **dorsal**, se muestra junto a su equipo (por ejemplo `#7`).

### 4.7 Poner dorsales

Menú **→ Dorsales**. (Los entrenadores también pueden, pero solo con sus equipos.)

1. Elige el **equipo**.
2. Escribe el **número de dorsal** de cada jugador y guarda.

> El dorsal es **único dentro de cada equipo**: si intentas repetir uno, la app avisa. Para quitar un dorsal, deja el campo vacío y guarda.

### 4.8 Subir la documentación de cada jugador

Menú **→ Fichas jugadores → botón "Gestionar"** de cada jugador. Aquí el club sube la documentación oficial de cada uno:

- **Ficha federativa (PDF)** ya cumplimentada. *(Es la que luego la familia podrá descargar.)*
- **Foto** del jugador (JPG, PNG o WebP).
- **Documento de identidad** (imagen o PDF).
- **Tipo de documento** (DNI, NIE, Pasaporte o DNI del tutor) y **número**.

Cada archivo puede pesar hasta 5 MB. La lista muestra indicadores de qué documentos ya están aportados y un buscador por nombre.

### 4.9 Validar los documentos de registro

Menú **→ Validación docs.** Aquí revisas la documentación que **suben las familias** al registrarse y decides si es correcta.

1. Arriba tienes **filtros**: todos / pendientes / aprobados / rechazados, con un contador de cada uno.
2. Cada registro muestra sus documentos. A un **adulto** se le piden **foto**, **documento por delante y por detrás** y **firma** (y la **Ficha Federativa** si la ha subido). De un **menor** ves la **foto** y el **documento por delante y por detrás** que haya subido la familia, y la **Ficha Federativa**. Se exige la Ficha Federativa; la foto y el documento del menor cuentan en cuanto la familia los sube (muchos menores no tienen DNI). Lo que el club guarda en «Fichas jugadores» es aparte.
3. Puedes **aprobar o rechazar cada documento por separado**. Si rechazas uno, puedes escribir el **motivo**.
4. El **estado global** se calcula solo: si algo está rechazado → *rechazado*; si todo está aprobado → *aprobado*; si no, *pendiente*.
5. Si está todo bien, pulsa **"Aprobar todos"** (aprueba lo que se pide y está subido).
6. Cuando rechazas algo, la familia lo ve en **«Documentación»** con el motivo y puede volver a subirlo; entonces vuelve a aparecer como pendiente.

> La Ficha Federativa solo cuenta para el estado global cuando ya se ha subido su PDF; mientras no exista, no bloquea la aprobación del resto. Las imágenes se ven en vista previa; la ficha federativa, al ser PDF, se abre con **"Abrir PDF"**.

### 4.10 Cuotas y pagos (administrador)

Menú **→ Cuotas y pagos**.

#### a) Configurar los importes de las cuotas

En la parte de configuración puedes **editar los importes y las fechas límite** de cada tipo de cuota: **Senior**, **Federado** y **Escuela**. No están fijados: tú decides. Hay dos formas de pago:

- **Tres plazos** (septiembre, noviembre y febrero): es lo que se emite por defecto.
- **Pago único**: la familia puede elegirlo ella misma **antes de que venza el primer plazo**, y sus tres plazos se sustituyen por uno.

La familia **elige y confirma** el tipo de cuota de cada hijo/a; una vez confirmado, ya no lo puede cambiar. **Tú sí puedes cambiarlo en cualquier momento** (apartado b).

Los valores iniciales de referencia (editables) son:

| | Senior | Federado | Escuela |
|---|---|---|---|
| Pago único | 170 € | 390 € | 245 € |
| 1er plazo | 100 € | 175 € | 100 € |
| 2º plazo | 50 € | 125 € | 90 € |
| 3er plazo | 50 € | 125 € | 90 € |
| **Total a plazos** | **200 €** | **425 €** | **280 €** |

#### a-bis) Emitir las cuotas de la temporada

Pulsa **«Emitir cuotas de temporada»**, elige la **temporada** (por ejemplo 2026-2027), revisa las **tres fechas** de vencimiento y los jugadores, y confirma. Se crean los tres plazos de cada jugador según su tipo de cuota. Si un jugador ya tenía cuotas de esa temporada, no se duplican.

#### b) Revisar y marcar los pagos

- Verás **estadísticas** (total / pendientes / pagados / rechazados) y el **dinero** total y ya cobrado.
- La lista muestra cada pago con su jugador y equipo.
- Puedes **filtrar** por temporada, estado (incluido **«Justificante en revisión»**: pagos con comprobante subido que esperan tu revisión), equipo o nombre, y **exportar a Excel** (CSV) lo que estés viendo.
- Al abrir una cuota de temporada ves su **tipo de cuota** (tres pagos o pago único) y si la familia ya lo ha confirmado. Con **«Cambiar a pago único»** o **«Cambiar a tres pagos»** lo cambias cuando quieras: se rehacen las cuotas pendientes y **se respeta lo ya pagado** (al pasar a pago único se descuenta). No se puede pasar a tres pagos si el pago único ya está pagado, ni cambiarlo mientras haya un justificante por revisar: primero valídalo o recházalo.
- Al abrir un pago, ves **todos los justificantes** que ha subido la familia (del primero al último; ninguno se puede borrar ni sustituir) y puedes marcar el pago como **pagado**, **pendiente** o **rechazado**. Si lo **rechazas**, la familia podrá subir un justificante nuevo.

### 4.11 Calendarios: crear, editar e importar partidos

Menú **→ Calendarios** (antes se llamaba «Partidos»).

**Ver los partidos que te interesan.** Arriba tienes los filtros; la app los recuerda para la próxima vez:
- **Equipos**: «Todos los equipos», o **Elegir equipos…** y marcar uno o varios.
- **Fechas**: Próximos (desde hoy), Esta semana, Este mes, Entre fechas (eliges desde y hasta) o Toda la temporada (incluye los ya jugados).
- **Competición**: Insular, Autonómica u Otra.
- **Condición**: casa y fuera, solo en casa o solo fuera.
- **Ordenar por**: **Fecha** (agrupados por día) o **Equipo** (agrupados por equipo).

Cada partido muestra el enfrentamiento en orden **Local – Visitante**, **CASA** o **FUERA**, la competición, la fecha y hora, y el **pabellón como enlace a Google Maps**. Si el horario aún no es definitivo verás **«Horario provisional»**; si es un partido jugado o suspendido, también se indica.

**Para añadir un partido:**
1. Pulsa **Nuevo partido**.
2. Rellena: **equipo** del club, **rival**, **en casa o fuera**, **competición**, **fecha**, **hora**, **pabellón** y su **dirección**, la **fase de liga**, el **número de acta** federativo y **notas** si quieres.
3. **Horario provisional**: márcalo si la federación aún puede cambiar el día o la hora. Al elegir competición **Insular** se marca solo (porque los insulares cambian a menudo); puedes desmarcarlo.
4. Guarda.

**Para cambiar un partido (nuevo horario, otro pabellón, suspendido…):** pulsa el **lápiz** del partido, cambia lo que haga falta y pulsa **Guardar cambios**. También puedes cambiar el **estado** (Programado, Jugado, Suspendido) y quitar «Horario provisional» cuando el horario sea definitivo.

> **Cuando cambias la fecha, la hora o el pabellón**, las **convocatorias** vinculadas a ese partido se cambian solas (si habías puesto una hora de quedada distinta, por ejemplo 45 minutos antes, se mantiene esa diferencia; si habías puesto otro punto de encuentro, se respeta), y las familias, jugadores y entrenadores del equipo que tengan los avisos activados reciben una **notificación en el móvil**. Además, la app lo apunta: durante **7 días** el partido muestra **«Horario cambiado · antes: …»** con el horario anterior, y las familias ven el aviso en su inicio. Con **«Ver cambios de horario»** se ve todo el historial del partido. Por eso, si solo cambia el horario, **edita** el partido en lugar de borrarlo y crearlo de nuevo.

**Para borrar un partido:** pulsa la **papelera** y confirma.

Los jugadores y familias verán estos partidos en «Calendarios», en su inicio y en la «Jornada» y el «Calendario» de cada hijo.

**Para importar muchos partidos de golpe (archivo CSV):**
1. Pulsa **Importar CSV**. Verás qué columnas debe tener el archivo, los nombres de equipo que puedes usar y un botón **Descargar plantilla CSV**.
2. Rellena la plantilla (con Excel se puede guardar como «CSV»). Obligatorias: **equipo**, **rival**, **condicion** (CASA o FUERA) y **fecha**. Opcionales: hora, pabellón, dirección, fase, **numero_acta** (el «Cod. Partido» de la federación), notas, **competicion** (INSULAR, AUTONOMICA u OTRA) y **provisional** (SI o NO; si lo dejas vacío, los partidos nuevos insulares quedan como provisionales y los que ya existían no cambian).
3. Pulsa **Seleccionar CSV**. Antes de guardar nada verás cada fila marcada como **Nuevo**, **Actualizar**, **Sin cambios**, **duplicado** (se omite) o con su **error**.
4. Pulsa **Importar** para guardar los nuevos y los cambios.

> Si la federación cambia un horario, corrige el archivo y vuelve a importarlo: los partidos con el mismo **numero_acta** se **actualizan**, no se duplican, y los cambios de horario quedan apuntados y avisados igual que al editar a mano. Si una columna opcional no está en el archivo, ese dato no se toca. Los entrenadores solo pueden importar partidos de sus equipos. El Excel de la federación todavía no se lee directamente: hay que pasarlo a CSV.

### 4.11-bis Próxima jornada y la imagen «Partidos de la semana»

Menú **→ Próxima jornada** (también desde el acceso rápido de Inicio).

La app prepara **sola** la jornada: muestra los partidos de **todos los equipos del club** de los **próximos 7 días** (empezando hoy), ordenados por día y hora, con la categoría, si es en casa o fuera, el enfrentamiento y el pabellón. No hay que hacer nada: sale de los partidos que hayas creado o importado en «Calendarios» (4.11). Con las flechas **‹ ›** puedes ver la semana siguiente.

**Sacar la imagen para redes o WhatsApp:**
1. Pulsa **Exportar imagen**.
2. Marca o desmarca los **equipos** que quieres que salgan. Los partidos suspendidos no salen, salvo que marques «Incluir partidos suspendidos».
3. Revisa la **vista previa**.
4. Pulsa **Descargar PNG** para guardarla o **Compartir** (en el móvil) para enviarla directamente.

**Cambiar el estilo de la imagen** (solo administrador): Menú **→ Configuración → «Cartel de la próxima jornada»**. Puedes cambiar el título, el nombre del club que aparece en los partidos, un pie de imagen, la tipografía, todos los colores, si la columna de equipo muestra la **categoría** (INFANTIL) o el **nombre del equipo** (INFANTIL A), si se muestran el logo, el pabellón y el resaltado de los partidos en casa, y si se marcan con **«CAMBIO HORARIO»** los partidos cuyo horario ha cambiado hace poco (activado por defecto). La vista previa cambia mientras editas; pulsa **Guardar estilo** para que lo usen también los entrenadores. «Valores por defecto» vuelve al diseño original.

### 4.12 Hacer convocatorias

Menú **→ Convocatorias**. Una convocatoria es la citación de los jugadores a un **entrenamiento** o **partido**.

**Para crear una convocatoria:**
1. Pulsa **"Crear Convocatoria"**.
2. Elige el tipo: **Entrenamiento** o **Partido**.
3. Selecciona el **equipo**. Si es un **partido**, puedes elegir el **partido del calendario** al que corresponde: se rellenan solos la fecha, la hora y el lugar, y las familias verán el rival.
4. Revisa la **fecha**, la **hora** y el **lugar** y añade **notas** si quieres.
5. Opcional: escribe el **"Mínimo de jugadores (acta)"**, es decir, cuántos hacen falta como mínimo para el acta federativa.
6. Guarda.

**Qué verás en cada convocatoria:**
- El **listado de convocados** (los jugadores del equipo).
- Un contador de **confirmados** frente al mínimo (por ejemplo `7 / 8`). Se pone en **rojo** si aún no se llega al mínimo federativo.
- Al abrir el detalle, ves jugador a jugador si ha **confirmado**, ha reportado un **problema** o sigue **pendiente**. Todo se **actualiza en vivo** conforme responden.

**"Doblar" jugadores:** si necesitas completar el equipo con jugadores de otra categoría autorizados, puedes **añadirlos** a la convocatoria desde el detalle. La lista muestra **todos los jugadores del club** con su equipo entre paréntesis. Aparecerán con la etiqueta **"Doblado"** y podrás quitarlos si hace falta.

### 4.13 La Cartelera (tablón de anuncios)

Menú **→ Cartelera**. Es el tablón general del club, visible para **todos**.

**Para publicar un anuncio (admin y entrenadores):**
1. En el bloque **"Publicar anuncio"**, escribe un **título** (por ejemplo "Entrenamiento suspendido") y, si quieres, un **cuerpo** con más detalle.
2. Pulsa **"Publicar"**.

**Gestionar anuncios:**
- 📌 **Fijar arriba**: destaca un anuncio importante para que quede el primero.
- 🗑 **Eliminar**: borra el anuncio.

Los anuncios se ven al instante para todos (se actualizan en tiempo real) y muestran quién y cuándo los publicó.

### 4.14 Los chats y su gestión

Menú **→ Chats**. La mensajería del club funciona en **tiempo real**. Hay varios tipos de canal:

- **Chat de equipo**: jugadores y cuerpo técnico de un equipo (los U12 no lo tienen).
- **Chat de familias**: adultos responsables de un equipo, con el club.
- **Difusión**: avisos del club a todos; **solo escriben admin y entrenadores**, las familias solo leen.
- **Privado**: conversación uno a uno entre administración y una familia concreta.
- **Canales por rol**: **Administradores**, **Entrenadores** y **Staff**.

**Gestionar el ciclo de vida de los chats** — Menú **→ Equipos → "Gestionar chats"**. Por cada canal puedes:
- **Activar / desactivar** el canal.
- Cambiar su **estado**: **abierto** (se escribe), **cerrado** (solo lectura) o **archivado** (oculto).
- **Eliminar** el canal, lo que **borra su historial de mensajes** (te pedirá confirmación porque no se puede deshacer).

---

### 4.15 Configuración: datos de pago y logo del club

Menú **→ Configuración** (icono de engranaje, visible solo para el administrador).

**Datos de pago:** escribe el **IBAN** del club (la app comprueba que sea un IBAN español válido), el número de **Bizum**, el **concepto** que deben poner las familias y el **titular** de la cuenta, y pulsa **Guardar**. Las familias los verán en «Cuotas y pagos», en la tarjeta **«Cómo pagar»**.

**Logo:** desde aquí puedes **cambiar el logo del club cuando quieras**, sin tocar ningún código. El logo aparece en la **pantalla de entrada** (la de iniciar sesión) y en la **cabecera** de la app, arriba a la izquierda.

**Cómo cambiarlo, paso a paso:**

1. Entra en **Configuración** y busca el recuadro **"Logo del club"**.
2. A la izquierda verás el **logo actual**.
3. Pulsa en el recuadro **"Pulsa para seleccionar una imagen"** y elige el archivo desde tu dispositivo.
4. Verás una **vista previa comparada**: a la izquierda el logo actual y a la derecha, el **nuevo**. Si te has equivocado, pulsa la **✕** sobre la vista previa para descartarla y elegir otra.
5. Cuando estés conforme, pulsa **"Guardar logo"**. En unos segundos aparecerá el mensaje *"Logo actualizado"* y el logo cambiará **al instante** en toda la app (no hace falta recargar la página).

**Requisitos del archivo:**

- **Formatos admitidos:** **PNG**, **JPG** o **GIF**.
- **Tamaño máximo:** **3 MB**. Si tu imagen pesa más, redúcela antes de subirla.
- **Recomendado:** una imagen **cuadrada** (por ejemplo 512×512 píxeles) para que se vea bien dentro del círculo del logo.

**Cosas a tener en cuenta:**

- El cambio afecta a **todos los usuarios**: el nuevo logo lo verá todo el mundo (familias, entrenadores, jugadores…), tanto al entrar como dentro de la app.
- Puedes cambiarlo **tantas veces como quieras**; cada vez sustituye al anterior.
- Si nunca has subido un logo, la app muestra el **logo de siempre** del club por defecto.

---

## 5. Guía del ENTRENADOR

El entrenador ve un menú más reducido, centrado en **sus equipos**. Si te has registrado tú mismo, marca «Entrenador (solicitud)» en el registro y espera a que el club te conceda el rol y te asigne tus equipos: Inicio, Cartelera, Calendarios, Próxima jornada, Convocatorias, Dorsales, Control de asistencia y Chats.

### 5.1 Ver tus partidos
Menú **→ Calendarios**: al entrar ves los partidos de **tus equipos** («Mis equipos»), con fecha, rival, casa/fuera y el enlace al pabellón en el mapa. Con los filtros puedes ver también los de otros equipos, por fechas o por competición (4.11). Como entrenador **puedes crear, editar, importar y borrar partidos de tus equipos** (mismo formulario que en 4.11); los de otros equipos solo los ves.

En **Próxima jornada** ves los partidos de todo el club de los próximos 7 días y puedes **exportar la imagen «Partidos de la semana»** (todo el club o solo los equipos que marques), igual que el administrador (4.11-bis). El estilo de la imagen lo decide el administrador.

### 5.2 Hacer convocatorias
Menú **→ Convocatorias**: igual que el administrador (apartado 4.12), pero solo para tus equipos. Recuerda que puedes ver en vivo quién confirma y **doblar** jugadores si te falta gente.

### 5.3 Control de asistencia
Menú **→ Control de asistencia**. Es tu herramienta para pasar lista.
1. Elige tu **equipo** y la **fecha** (no se permiten fechas futuras). Salen también los jugadores que están en varios equipos. (El administrador puede pasar lista de cualquier equipo.)
2. Por cada jugador, marca **Asiste**, **Retraso** o **Falta**. Si es falta, indica si es **justificada** o **injustificada**.
3. Abajo tienes un **resumen mensual** por jugador (retrasos, presencias y ausencias).

Todo queda **guardado automáticamente**.

### 5.4 Poner dorsales
Menú **→ Dorsales**: asigna el número a cada jugador de tus equipos (apartado 4.7).

### 5.5 Cartelera y chats
Puedes **publicar anuncios** en la Cartelera (4.13) y participar en el chat de tus equipos, el de entrenadores y la difusión (4.14).

---

## 6. Guía de la FAMILIA (padres y tutores)

Como familia gestionas a tus hijos/as: su registro, sus documentos, sus cuotas y su día a día.

### 6.1 Completar el registro

La **primera vez** que entres, la app te pedirá completar el registro. **No podrás usar el panel hasta terminarlo.** Si eres adulto responsable, tiene **2 pasos**:

**Paso 1 — Tus datos (el adulto que se registra):**
- Nombre, apellidos, tipo y número de documento (**DNI, NIE o Pasaporte**), fecha de nacimiento, teléfono y email. La app comprueba que la **letra del DNI/NIE** sea correcta y que seas **mayor de edad**.
- Un selector de **tipo de usuario**. Elige **"Adulto responsable de un menor"** si vienes a apuntar a tus hijos. (Las otras opciones son para jugadores Senior y para quien quiera **solicitar** ser entrenador o staff; para ellos el registro termina en este paso.)
- **Tu documentación**: **tu** documento por delante y por detrás y tu foto. ¡Ojo! Aquí van **tus** documentos, no los de tus hijos (esos se piden en el paso 2). Si ahora no los tienes, podrás subirlos después desde «Documentación».
- La **autorización obligatoria de cesión de datos** y tu **firma** con el dedo (o el ratón). Si te equivocas, puedes borrar y repetir.
- Pulsa **«Continuar»**.

**Paso 2 — Tus hijos/as:**
- Rellena los datos de tu hijo/a: nombre, apellidos, fecha de nacimiento (debe ser **menor de 18**), documento y el **equipo que solicitas**. El club confirmará el equipo; hasta entonces tu hijo no aparece en él. **El primer hijo que inscribas da nombre a vuestro espacio familiar** (código de cuenta, apartado 2.4).
- Si los tienes a mano, sube **sus documentos**: foto, documento por delante y por detrás. Si no, podrás subirlos después desde «Documentación».
- ¿Tienes otro hijo/a? Pulsa **«Guardar y añadir otro hijo/a»** y repite. Puedes quitar de la lista los que quieras.
- Si el club ya había dado de alta a tu hijo, aparece como **«Ya registrado»**; también puedes adjuntar sus documentos.
- Marca las **autorizaciones de los menores**: derechos de imagen, traslados en coches particulares y asistencia médica de urgencia.
- Pulsa **«Volver al espacio familiar»**. («Atrás» te lleva al paso 1 sin perder nada.)

Al enviar, todo se guarda **de una sola vez** (si algo falla, no queda nada a medias y puedes volver a intentarlo) y queda a la espera de que el club **valide** los documentos y **confirme** los equipos. Entrarás en vuestro **espacio familiar**, con el avatar de cada uno (el tuyo, con tu nombre, y el de cada hijo). **Antes de seguir, entra en tu avatar y crea tu PIN** (apartado 2.3).

### 6.2 Elegir perfil y el PIN de adultos

Cada vez que entres verás **«Escoge tu avatar para entrar»**:
- Pulsa **tu avatar** (con tu nombre) e introduce tu **PIN de 4 dígitos** para gestionar (cuotas, documentos…). La primera vez te pedirá **crearlo** (apartado 2.3).
- Pulsa el perfil de un **hijo/a** para ver directamente sus cosas (jornada, calendario, chat de su equipo…).

Puedes cambiar la **foto** de cada perfil de hijo pulsando sobre su avatar. Para volver a esta pantalla en cualquier momento, usa el botón 🔁 **"Cambiar de perfil"** de arriba a la derecha.

### 6.2-bis Documentación

Menú **→ Documentación** (dentro del perfil de adultos). Aquí están los documentos de **toda la familia**: una tarjeta para ti y otra para cada hijo/a, con el estado de cada documento: **Sin aportar**, **En revisión**, **Aprobado** o **Rechazado** (con el **motivo**).

- De cada uno puedes subir la **foto** y el **documento por delante y por detrás**. Si falta, pulsa **Subir**; si ya está subido y el club aún no lo ha aprobado (o lo ha rechazado), pulsa **Sustituir** (foto o PDF, máximo 10 MB). Así puedes corregir, por ejemplo, un documento que subiste por error en el sitio de otra persona.
- Lo que el club ya ha **aprobado** no se puede cambiar.
- Si hay que repetir la **firma**, pulsa **Volver a firmar**, firma en el recuadro y pulsa **Enviar firma**.
- Lo que subas vuelve a quedar **En revisión** hasta que el club lo mire.

### 6.2-ter Añadir otro hijo/a más tarde

Si ya te registraste y quieres **inscribir a otro hijo/a**, no tienes que repetir tus datos:

1. Entra en **Adultos Responsables** (con tu PIN).
2. En **Inicio**, pulsa **«Añadir hijo/a»**.
3. Rellena los datos del menor (puedes añadir varios a la lista), marca las autorizaciones y la **cesión de datos** (obligatoria) y pulsa **«Inscribir»**.

Tus datos, tu documentación y tu firma ya están guardados. El nuevo hijo aparece en tu pantalla de avatares y queda pendiente de que el club **valide** su inscripción y **confirme** su equipo.

En el **Inicio** de los adultos verás también un **aviso** si el club te ha escrito por el chat privado y no lo has leído; púlsalo para ir a la conversación. Los accesos a **Chats** y **Cuotas y pagos** están en el menú.

### 6.3 La Ficha Federativa

Está al final de **Documentación** (dentro del perfil de adultos).

- **Descargar la ficha de tu hijo/a**: cuando el club haya subido la ficha federativa cumplimentada, aquí podrás descargarla en PDF por cada jugador. Si aún no está, verás "Aún no disponible".
- **Subir la ficha firmada**: tras el reconocimiento médico, sube aquí el PDF firmado. Verás una etiqueta con su estado: **en revisión**, **aprobada** o **rechazada**.

### 6.4 Las tallas de equipación

Menú **→ Talla equipación**.

- Elige una **talla** general para cada hijo/a y pulsa **«Guardar talla»**.
- Si su equipo **viaja**, debajo verás la **ropa de viaje** (chándal, polo, sudadera y mochila). Solo hace falta cambiarla si alguna prenda es de otra talla; si la dejas en «Igual que la general», se usa la talla general.
- Puedes consultarla y cambiarla cuando quieras.

### 6.5 Pagar las cuotas y subir el justificante

Menú **→ Cuotas y pagos** (dentro del perfil de adultos).

- La tarjeta **«Cómo pagar»** muestra el **IBAN** (con botón para copiarlo), el **Bizum**, el **concepto** que debes poner y el titular.
- La tarjeta **"Cuota anual"** muestra los importes y fechas límite que corresponden a tus hijos (según su equipo).
- Los pagos aparecen **agrupados por hijo y temporada**.
- **Elige el tipo de cuota.** Para cada hijo/a y temporada, primero aparece **«Elige el tipo de cuota»** con dos opciones: **Tres pagos** o **Pago único** (este solo antes de que venza el primer plazo). Al elegir una, debajo ves el **Importe pendiente (provisional)**. Pulsa **«Confirmar cuota»** y acepta el aviso: a partir de ahí el importe es definitivo y **ya no lo puedes cambiar tú**; si lo necesitas, pídeselo al club.
- Hasta que no confirmes el tipo de cuota no aparecen las cuotas para pagar ni se puede subir el justificante.
- Verás un resumen con el **Importe pendiente** y el **Importe total** (con lo que ya has pagado).
- Por cada cuota pendiente, puedes **subir el justificante** del pago (una foto o PDF del abono bancario). Una vez subido, aparece como **«Justificante en revisión»** hasta que el club lo confirme.
- **Los justificantes no se pueden cambiar ni borrar**: cada uno queda guardado en la cuota («Justificante 1», «Justificante 2»…) y puedes verlos cuando quieras. Solo si el club **rechaza** un justificante podrás **subir uno nuevo**; el anterior seguirá visible, marcado como «sustituido».

### 6.6 Lo que ve el jugador

Cuando entras al perfil de un hijo/a (o si el propio niño entra a su perfil), la pantalla muestra su nombre, su equipo y varias pestañas:

- **Jornada**: el próximo partido, con el enfrentamiento, si es en casa o fuera y un enlace al pabellón en el mapa.
- **Calendario**: todos los partidos del equipo.
- **Tablón**: los anuncios del club.

En el menú, **Próxima jornada** muestra los partidos de **todo el club** en los próximos 7 días (útil si tienes hijos en varios equipos).

(La clasificación, los eventos, la galería y las estadísticas se han quitado por ahora; ver `GUIA_DECISIONES.md`, P8.)

### 6.6-bis Los partidos de tus hijos y los cambios de horario

En el **inicio del perfil de Adultos Responsables** verás:
- **Cambios de horario**: si en los últimos 7 días ha cambiado el día, la hora o el pabellón de algún partido de tus hijos, aparece un aviso con el horario nuevo y el anterior.
- **Próximos partidos de tus hijos**: los siguientes partidos de **todos los equipos de tus hijos**, indicando quién juega («Juega: Ana»). El botón **Ver todos en Calendarios** abre la lista completa.

En el menú **→ Calendarios** se abren ya filtrados con **«Mis hijos»**. Puedes:
- Pulsar el **nombre de un hijo** para ver solo sus partidos (si tienes varios).
- Elegir **Todos los equipos** o **Elegir equipos…** para ver otros.
- Cambiar las **fechas** (esta semana, este mes, entre dos fechas…) y **ordenar** por fecha o por equipo.

La app recuerda cómo lo dejaste. En **Próxima jornada**, los partidos que han cambiado hace poco llevan la etiqueta **HORARIO CAMBIADO**. Ten en cuenta que **los horarios insulares cambian a menudo**: los partidos marcados **«Horario provisional»** aún pueden cambiar, y los que han cambiado hace poco muestran **«Horario cambiado»** con el horario anterior.

### 6.6-ter Recibir avisos en el móvil

Para enterarte de los cambios de horario sin tener que entrar en la app, activa los avisos **en cada móvil** donde quieras recibirlos:

1. Entra en el perfil de **Adultos Responsables** (los jugadores senior y los entrenadores, en su Inicio).
2. En la tarjeta **«Avisos en este móvil»**, pulsa **Activar avisos** y acepta el permiso de notificaciones.

**En iPhone o iPad** primero hay que instalar la app: abre la web en **Safari**, pulsa **Compartir** → **«Añadir a pantalla de inicio»**, abre la app desde ese icono nuevo y activa los avisos desde ahí (hace falta iOS 16.4 o posterior). En Android funciona directamente desde Chrome, aunque también puedes instalarla desde el menú del navegador.

Cuando cambie el día, la hora o el pabellón de un partido de tus hijos, te llegará un aviso con el horario nuevo y el anterior; al tocarlo se abre la app. Si cierras sesión en ese móvil, deja de recibir los avisos de tu cuenta. Puedes desactivarlos con el botón **Desactivar** de la misma tarjeta.

### 6.7 Responder a las convocatorias

Cuando el entrenador cita al equipo, el jugador lo ve en **"Mis Convocatorias"** (desde su perfil).

- Verás solo las convocatorias que le corresponden.
- Por cada una puedes **Confirmar asistencia** o **Reportar un problema** (llegaré tarde / no puedo asistir / lesión / otro; hay que elegir el motivo), añadiendo una nota si hace falta.
- Si cambian tus planes, pulsa **«Cambiar respuesta»**.
- Si es un partido vinculado al calendario, verás el **rival**.
- Tu respuesta llega **al instante** al entrenador.

---

## 7. Guía del JUGADOR SENIOR (mayor de edad)

Un jugador **mayor de 18 años** que se apunta él mismo. En el registro (apartado 6.1, Paso 1) elige el tipo **"Jugador Senior (+18)"**. No gestiona menores: se registra como jugador de sí mismo.

Como Senior, tu menú incluye: Inicio, Cartelera, Partidos, Próxima jornada, Documentación (con la ficha federativa), Mis Convocatorias, Talla equipación, Cuotas y pagos y Chats. En el registro **solicitas tu equipo**, y el club lo confirma. En la práctica:

- **Mis Convocatorias**: confirmas o reportas problemas igual que en el apartado 6.7.
- **Cuotas y pagos**: ves **tu** cuota (tipo Senior) y subes tu comprobante.
- **Documentación** (con la ficha federativa) y **Tallas**: gestionas las tuyas.
- **Chats**: participas en los de tus equipos y en la difusión.

---

## 8. Guía del STAFF

El Staff (delegados, directiva u otras funciones) tiene un acceso sencillo, centrado en la información y la comunicación:

- **Registro:** el staff también completa el registro al entrar (marcando «Staff (solicitud)»); el club le concede el rol en Solicitudes.
- **Inicio** y **Cartelera**: consulta avisos y novedades del club.
- **Partidos**: consulta el calendario.
- **Próxima jornada**: los partidos de todo el club en los próximos 7 días.
- **Documentación**: el estado de tus documentos.
- **Chats**: la **Difusión** del club (solo lectura) y, si el club los tiene activos, los canales de staff.

El Staff no gestiona cuotas ni menores.

---

## 9. Preguntas frecuentes y soluciones

**No me deja entrar al panel; me pide "completar el registro federativo".**
Aún no has terminado el registro (obligatorio para familias, Senior y Staff). Complétalo (apartado 6.1). Si sale un error al comprobarlo, pulsa **Reintentar**.

**Soy familia y no recuerdo el PIN de adultos.**
Pide al club que lo **restablezca** (Miembros → Restablecer PIN). La próxima vez que entres en «Adultos Responsables» crearás uno nuevo. Si lo has bloqueado por fallar 5 veces, espera 5 minutos.

**Me registré como entrenador (o staff) pero sigo viendo el menú de familia.**
Tu petición está pendiente: el club tiene que concederte el rol en **Solicitudes**. Mientras tanto verás un aviso en Inicio.

**Mi hijo no aparece en su equipo.**
El equipo que pediste en el registro lo tiene que **confirmar el club** en Solicitudes.

**El club me dio un usuario y una contraseña, pero al entrar me obliga a cambiarla.**
Es lo normal en el primer acceso: elige tu propia contraseña en la pantalla "Crea tu contraseña" (apartado 3.5). Esa contraseña será la que uses de ahí en adelante.

**¿Entro con el usuario o con el correo?**
Con cualquiera de los dos. Si el club te dio un **nombre de usuario**, escríbelo en el campo "Email o usuario". Si te registraste tú con tu **correo**, usa el correo.

**Mi hijo no ve el chat de su equipo.**
Los equipos **U12** no tienen chat de equipo por decisión del club; la comunicación va por el **chat de familias** con los adultos.

**Subí el comprobante del pago pero sigue como pendiente.**
El comprobante queda a la espera de que el **club lo confirme**. En cuanto lo revise, verás el pago como "pagado".

**No aparece la ficha federativa de mi hijo para descargar.**
El club todavía no la ha subido. Verás "Aún no disponible" hasta que esté lista.

**(Admin) Generé cuentas de familias pero ya no veo la contraseña de una.**
La contraseña temporal **desaparece** en cuanto esa familia entra y la cambia (aparece como "Usada"), o cuando caduca a los 14 días ("Caducada"). Es lo esperado.

**(Admin) Al importar el CSV, algunas filas salen como "duplicado".**
Significa que ya existe un jugador con ese número de documento o ese nombre. Esas filas se omiten para no duplicar; el resto sí se importa.

**No me deja poner un dorsal.**
Ese número ya lo tiene otro jugador del mismo equipo. Los dorsales son únicos por equipo: elige otro.

---

## 10. Glosario

- **Rol**: el papel de cada persona en el club (administrador, entrenador, familia, jugador Senior, staff), que determina qué puede ver y hacer.
- **Perfil**: dentro de una cuenta de familia, cada "usuario" que puede entrar: el de adultos (con PIN) y uno por cada hijo/a.
- **PIN**: código de 4 números que protege el perfil de adultos de una familia.
- **Código de cuenta**: identificador único de cada familia, tipo `Luis.P-10` (apartado 2.4).
- **Registro federativo**: el alta oficial con datos, documentación y firma, obligatoria para las familias.
- **Validación**: la revisión que hace el club de los documentos subidos, aprobándolos o rechazándolos.
- **Convocatoria**: la citación de los jugadores a un entrenamiento o partido, a la que responden confirmando o reportando un problema.
- **"Doblar"**: incluir en una convocatoria a un jugador de otra categoría autorizado a jugar con ese equipo.
- **Dorsal**: el número que lleva cada jugador; único dentro de su equipo.
- **Cartelera**: el tablón de anuncios general del club.
- **Próxima jornada**: los partidos de todos los equipos del club en los próximos 7 días; admin y entrenadores pueden sacar de ahí la imagen «Partidos de la semana».
- **Difusión**: canal de avisos del club donde solo escriben admin y entrenadores.
- **Cuota**: el importe que paga cada jugador; puede ser de tipo Senior, Federado o Escuela, en pago único o en tres plazos.
- **Equipo que viaja**: equipo que se desplaza a jugar fuera y por eso necesita el pack completo de equipación.
- **Ficha federativa**: documento oficial del jugador para la federación; el club la sube cumplimentada y la familia la descarga y devuelve firmada.
- **Credencial temporal**: usuario y contraseña provisionales que el club entrega a una familia para su primer acceso; se cambian al entrar.

---

*Manual de usuario de la App SBT Maspalomas. Escrito para que cualquier persona del club pueda gestionar la aplicación sin conocimientos técnicos. Si echas en falta algún proceso o algo cambia en la app, avisa para mantener este manual al día.*
