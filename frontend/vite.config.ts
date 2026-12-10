/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type ProxyOptions } from "vite";

/**
 * Where `/api` is forwarded. Kept identical for `server` and `preview` so the browser never sees a
 * different origin depending on how the app was started.
 */
function buildProxy(env: Record<string, string>): Record<string, ProxyOptions> {
  return {
    "/api": {
      target: env.MESHSTUDIO_PROXY_TARGET ?? "http://127.0.0.1:8080",
      changeOrigin: true,
      // A missing service should surface as a 502 the app can render, not as a hung request.
      configure: (proxyServer) => {
        proxyServer.on("error", (_error, _req, res) => {
          if (res && "writeHead" in res) {
            res.writeHead(502, { "content-type": "application/json" });
            res.end(
              JSON.stringify({
                type: "https://meshstudio.local/errors/service-unreachable",
                title: "Model service unreachable",
                status: 502,
                detail:
                  "The Vite proxy could not reach the model service. Start it, or unset VITE_API_BASE_URL to use bundled sample data.",
                code: "service_unreachable",
              }),
            );
          }
        });
      },
    },
  };
}

// https://vite.dev/config/
// A function config so `.env` files in this directory also reach the proxy target: Vite only exposes
// VITE_* to the app itself, and loadEnv with an empty prefix reads every var from the files while
// real process.env keeps top priority.
export default defineConfig(({ mode }) => {
  const proxy = buildProxy(loadEnv(mode, process.cwd(), ""));

  return {
    // Same-origin API for both `vite dev` and `vite preview`: the frontend requests /api/v1/... and
    // the bundler forwards to the Go service. Chosen over CORS so there are no preflights, the URL is
    // identical in dev and production, and MESHSTUDIO_CORS_ORIGIN can stay unset.
    // Override the target with MESHSTUDIO_PROXY_TARGET when the service listens elsewhere.
    server: { host: true, allowedHosts: true, proxy },
    preview: { host: true, allowedHosts: true, proxy },
    plugins: [
      // Must precede react() or route generation and code splitting fail silently.
      tanstackRouter({
        target: "react",
        routesDirectory: "./src/pages",
        generatedRouteTree: "./src/routeTree.gen.ts",
        autoCodeSplitting: true,
      }),
      react(),
      tailwindcss(),
    ],
    test: {
      // Tests must not pick up the developer's frontend/.env (e.g. VITE_API_BASE_URL=/ would flip
      // the repository to the HTTP implementation). Suites that care stub the env explicitly.
      envDir: false,
      projects: [
        {
          test: {
            name: "unit",
            environment: "jsdom",
            setupFiles: ["./src/test/setup.ts"],
            include: ["src/**/*.unit.test.{ts,tsx}"],
            clearMocks: true,
            restoreMocks: true,
          },
        },
        {
          // Rendered-data-path tests: same jsdom harness, but named and run separately so a failure
          // here reads as an integration break rather than a broken unit.
          test: {
            name: "integration",
            environment: "jsdom",
            setupFiles: ["./src/test/setup.ts"],
            include: ["src/**/*.integration.test.{ts,tsx}"],
            clearMocks: true,
            restoreMocks: true,
          },
        },
      ],
      coverage: {
        provider: "v8",
        reporter: ["text", "html"],
        // Unit-testable core. Feature screens and 3D viewports are verified by the rendered parity
        // walkthrough instead: they need WebGL, which jsdom does not provide.
        include: ["src/lib/**", "src/data/**", "src/components/**"],
        exclude: [
          "src/**/*.unit.test.{ts,tsx}",
          "src/test/**",
          "src/routeTree.gen.ts",
          "src/main.tsx",
        ],
        thresholds: { lines: 85, functions: 85, branches: 85, statements: 85 },
      },
    },
  };
});
