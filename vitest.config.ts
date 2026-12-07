// Configuración de las pruebas automáticas (Vitest). Es independiente de
// vite.config.ts para no cargar los plugins de la app al probar funciones puras.
import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
