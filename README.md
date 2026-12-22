# SBT Maspalomas - App de Gestión del Club

Aplicación web para la gestión del club de baloncesto SBT Maspalomas: registro
federativo y documentación, equipos, partidos, convocatorias, asistencia, cuotas,
chats y cartelera. Conectada a **Supabase** (autenticación, base de datos y
almacenamiento) y publicada en **Vercel**. Se creó con Lovable, pero ya no
depende de él.

> **Estado (2026-12-21):** base de datos final aplicada (migraciones M1–M6 de
> [`supabase/pendientes/`](./supabase/pendientes/README.md)) y código publicado en
> `main`. Pendiente: activar el login con Google en Supabase.

## Documentación

| Documento | Para quién | Contenido |
|---|---|---|
| [`INFORME_AUDITORIA_REMEDIACION.md`](./INFORME_AUDITORIA_REMEDIACION.md) ([Word](./INFORME_AUDITORIA_REMEDIACION.docx)) | Dirección del club y desarrollo | Informe con resumen ejecutivo: qué estaba mal, decisiones, qué se ha hecho, qué falta y siguientes pasos. |
| [`GUIA_DECISIONES.md`](./GUIA_DECISIONES.md) | Todo el mundo | Qué se ha cambiado, decisiones tomadas y alternativas, tareas pendientes. |
| [`MANUAL_USUARIO.md`](./MANUAL_USUARIO.md) | Usuarios del club | Cómo usar la app, por rol. |
| [`PRODUCT_SPEC.md`](./PRODUCT_SPEC.md) | Desarrollo | Especificación de todo lo implementado. |
| [`PLAN_TECNICO.md`](./PLAN_TECNICO.md) | Desarrollo | Plan de remediación e instrucciones de base de datos. |
| [`AUDITORIA.md`](./AUDITORIA.md) | Desarrollo | Auditoría de código y seguridad. |
| [`ROADMAP.md`](./ROADMAP.md) | Club y desarrollo | Lo que falta respecto al plan inicial. |
| [`AGENTS.md`](./AGENTS.md) | Desarrollo | Normas obligatorias para modificar el proyecto. |

## Stack

- **TanStack Start + TanStack Router** sobre **React 19** y **Vite 8**
- **Tailwind CSS 4** + shadcn/ui (Radix UI)
- **Supabase**: PostgreSQL con RLS, Auth, Storage, Realtime y Edge Functions
- **Vitest** para pruebas · **GitHub Actions** para CI
- Gestor de paquetes: **bun** (`bun.lock` es el lockfile oficial)

## Desarrollo

```bash
bun install
bun run dev          # servidor de desarrollo
bun run typecheck    # tipos
bun run lint         # ESLint
bun run test         # pruebas unitarias
bun run build        # build de producción
```

## Variables de entorno

Ver [`.env.example`](./.env.example):

```
VITE_SUPABASE_URL=https://<proyecto>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<clave publishable/anon>
```

`.env` está en el repositorio (heredado de Lovable) y **solo puede contener
valores públicos**. Nunca pongas ahí la clave `service_role`. Las variables
`VITE_*` se incrustan en el build, así que el render en servidor no necesita
variables adicionales en Vercel.

## Despliegue

Vercel despliega automáticamente desde GitHub. No hay que configurar el preset:
Nitro detecta Vercel y genera su formato (ver PLAN_TECNICO 2.2). Las cabeceras de
seguridad se añaden en `src/server.ts`.

Las Edge Functions de `supabase/functions/` se despliegan con la CLI de Supabase:

- `admin-create-user` — alta individual de usuarios desde «Cuentas de acceso»:
  `supabase functions deploy admin-create-user`. Mismo secreto opcional.
- `admin-provision-parents` — usa el secreto opcional `ALLOWED_ORIGIN` (PLAN_TECNICO 5.11).
- `push-notifications` — notificaciones al móvil de cambios de horario. Necesita
  un par de claves VAPID, que se generan **una sola vez**:

  ```bash
  npx web-push generate-vapid-keys
  supabase secrets set VAPID_PUBLIC_KEY=<publica> VAPID_PRIVATE_KEY=<privada> VAPID_SUBJECT=mailto:<correo-del-club>
  supabase functions deploy push-notifications
  ```

  La clave privada solo va en los secretos de Supabase (nunca en `.env` ni en
  Vercel). Si se cambian las claves, cada móvil tiene que volver a activar los
  avisos. Sin claves, la app funciona igual pero no ofrece los avisos.

Si se modifica `supabase/functions/_shared/`, hay que volver a desplegar las
funciones que lo usan.

## Estructura

```
src/
├── components/club/  # Pantallas y componentes de la app
├── components/ui/    # Primitivas de shadcn/ui en uso
├── routes/           # Rutas (routeTree.gen.ts es autogenerado)
├── hooks/            # Hooks (partidos, logo, datos de pago)
├── lib/              # Lógica común (roles, fechas, validaciones, errores…)
│   └── __tests__/    # Pruebas unitarias
├── integrations/     # Cliente y tipos de Supabase
└── server.ts         # Entrada de servidor + cabeceras de seguridad
supabase/
├── migrations/       # Migraciones aplicadas
├── pendientes/       # Migraciones M1–M6 (aplicadas el 2026-12-21 desde el editor SQL)
└── functions/        # Edge Functions
```

## Licencia

Privado - SBT Maspalomas.
