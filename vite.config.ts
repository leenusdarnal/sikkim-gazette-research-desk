import adapter from "@sveltejs/adapter-vercel";
import tailwindcss from "@tailwindcss/vite";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";
import { csp } from "./src/lib/csp-config.js";

export default defineConfig({
  plugins: [
    tailwindcss(),
    sveltekit({
      adapter: adapter(),
      csp: csp as NonNullable<Parameters<typeof sveltekit>[0]>["csp"],
    }),
  ],
});
