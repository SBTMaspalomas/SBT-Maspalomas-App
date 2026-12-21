// Configuración de Vite de la app (TanStack Start + React + Tailwind + Nitro).
//
// Sustituye a `@lovable.dev/vite-tanstack-config`, que montaba estos mismos
// plugins. Se mantienen sus opciones relevantes (alias `@`, deduplicación de
// React/TanStack Query, Lightning CSS, protección de imports de servidor y
// puerto 8080) y se quitan las piezas propias del editor de Lovable.
//
// Nitro solo actúa al compilar. Sin preset explícito, en Vercel detecta el
// proveedor y genera su formato (`.vercel/output`); en local genera un servidor
// Node en `.output/` (`node .output/server/index.mjs`).
import { fileURLToPath, URL } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ command }) => ({
  css: { transformer: "lightningcss" },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    dedupe: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "@tanstack/react-query",
      "@tanstack/query-core",
    ],
  },
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-dom/client",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
    ],
  },
  server: { host: true, port: 8080 },
  plugins: [
    tailwindcss(),
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({
      // Código de servidor que nunca debe acabar en el navegador.
      importProtection: {
        behavior: "error",
        client: { files: ["**/server/**"], specifiers: ["server-only"] },
      },
      // Entrada de servidor propia: src/server.ts (cabeceras de seguridad y errores SSR).
      server: { entry: "server" },
    }),
    command === "build" && nitro(),
    viteReact(),
  ],
}));
