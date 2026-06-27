# Build a ChatGPT MCP App UI in Next.js from scratch

This guide shows how to create the same kind of app as this project, from a clean Next.js app to a working MCP endpoint that can render a UI inside ChatGPT.

Project edited here:

- Folder: `D:\openAiMCPTesting\test-hello\hello`
- Package name: `hello`
- Next.js version in this project: `16.2.9`

## Why the UI was not rendering

The UI will not render in ChatGPT if the MCP server only exposes a normal tool. The tool must point to a UI resource, and the server must be able to return that resource.

The required pieces are:

1. A Next route handler for MCP, for example `app/mcp/route.ts`.
2. An MCP tool registered with UI metadata.
3. A matching app resource such as `ui://hello/widget.html`.
4. The resource must return HTML with MIME type `text/html;profile=mcp-app`.
5. The widget page must load and connect to the host with the MCP Apps bridge.

In this project, the broken state was simple: `app/mcp/route.ts`, `app/widget/page.tsx`, and related widget files were empty, so ChatGPT had no UI resource to render.

One more important detail: the HTML returned by the `ui://...` resource must be renderable by itself. Do not use `<script type="module" src="/widget"></script>` if `/widget` is a Next page, because that URL returns HTML, not JavaScript. That creates a blank iframe.

## 1. Create a Next app

```powershell
npx create-next-app@latest hello
cd hello
```

Use TypeScript and the App Router.

Important for this repo: Next.js 16 has changed behavior compared with older versions. Before changing route handlers, check the local docs installed with the project:

```powershell
Get-Content -Raw node_modules\next\dist\docs\01-app\01-getting-started\15-route-handlers.md
```

Next route handlers must live under the `app` directory and export HTTP methods like `GET` and `POST`.

## 2. Install MCP packages

```powershell
npm install @modelcontextprotocol/sdk @modelcontextprotocol/ext-apps
```

These packages provide:

- `@modelcontextprotocol/sdk`: the MCP server and streamable HTTP transport.
- `@modelcontextprotocol/ext-apps`: helpers for registering UI tools/resources and React hooks for the widget.

If npm fails with a cache permission error on Windows, run the command again from a normal terminal with permission to write to the npm cache.

## 3. Create the MCP route

Create this file:

`app/mcp/route.ts`

```ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";

const WIDGET_URI = "ui://hello/widget.html";

function getBaseUrl(request: Request) {
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

function widgetHtml() {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Hello ChatGPT App</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        background: #f7f7f2;
        color: #121926;
        font-family: ui-sans-serif, system-ui, sans-serif;
      }

      .widget-shell {
        display: grid;
        gap: 16px;
        padding: 20px;
      }

      .status-panel,
      .details div {
        border: 1px solid #d8ddd2;
        border-radius: 8px;
        background: #ffffff;
      }

      .status-panel {
        display: grid;
        gap: 6px;
        padding: 18px;
      }

      .eyebrow {
        margin: 0;
        color: #5f6f52;
        font-size: 12px;
        font-weight: 700;
        text-transform: uppercase;
      }

      h1 {
        margin: 0;
        font-size: 24px;
        line-height: 1.2;
      }

      .details {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
        margin: 0;
      }

      .details div {
        min-width: 0;
        padding: 12px;
      }

      dt {
        margin-bottom: 4px;
        color: #667085;
        font-size: 12px;
        font-weight: 700;
      }

      dd {
        margin: 0;
        overflow-wrap: anywhere;
      }
    </style>
  </head>
  <body>
    <main class="widget-shell">
      <section class="status-panel">
        <p class="eyebrow">MCP UI connected</p>
        <h1 id="message">Hello from your ChatGPT app UI</h1>
      </section>

      <dl class="details">
        <div>
          <dt>Template</dt>
          <dd>ui://hello/widget.html</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd id="status">Waiting for tool result</dd>
        </div>
        <div>
          <dt>Tool data</dt>
          <dd id="generated-at"></dd>
        </div>
      </dl>
    </main>

    <script>
      const messageEl = document.getElementById("message");
      const statusEl = document.getElementById("status");
      const generatedAtEl = document.getElementById("generated-at");

      function renderToolResult(toolResult) {
        const data = toolResult?.structuredContent ?? {};
        messageEl.textContent = data.message ?? "Hello from your ChatGPT app UI";
        statusEl.textContent = "Rendered in ChatGPT";
        generatedAtEl.textContent = data.generatedAt
          ? new Date(data.generatedAt).toLocaleString()
          : new Date().toLocaleString();
      }

      window.addEventListener("message", (event) => {
        if (event.source !== window.parent) return;
        const message = event.data;
        if (!message || message.jsonrpc !== "2.0") return;
        if (message.method !== "ui/notifications/tool-result") return;
        renderToolResult(message.params);
      });

      renderToolResult({});
    </script>
  </body>
</html>`;
}

function createServer(baseUrl: string) {
  const server = new McpServer({
    name: "hello-chatgpt-app",
    version: "0.1.0",
  });

  registerAppTool(
    server,
    "show_hello_widget",
    {
      title: "Show hello widget",
      description: "Render a simple interactive hello widget in ChatGPT.",
      _meta: {
        ui: {
          resourceUri: WIDGET_URI,
        },
      },
    },
    async () => ({
      content: [
        {
          type: "text",
          text: "Opening the hello widget.",
        },
      ],
      structuredContent: {
        message: "Hello from your MCP app",
        generatedAt: new Date().toISOString(),
      },
    }),
  );

  registerAppResource(
    server,
    "Hello widget",
    WIDGET_URI,
    {
      description: "The web component rendered after show_hello_widget runs.",
      _meta: {
        ui: {
          csp: {
            resourceDomains: [baseUrl],
            connectDomains: [baseUrl],
          },
        },
      },
    },
    async () => ({
      contents: [
        {
          uri: WIDGET_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: widgetHtml(),
          _meta: {
            ui: {
              csp: {
                resourceDomains: [baseUrl],
                connectDomains: [baseUrl],
              },
            },
          },
        },
      ],
    }),
  );

  return server;
}

async function handleMcpRequest(request: Request) {
  const transport = new WebStandardStreamableHTTPServerTransport({
    enableJsonResponse: true,
  });
  const server = createServer(getBaseUrl(request));

  try {
    await server.connect(transport);
    return await transport.handleRequest(request);
  } finally {
    await server.close();
  }
}

export async function GET(request: Request) {
  return handleMcpRequest(request);
}

export async function POST(request: Request) {
  return handleMcpRequest(request);
}

export async function DELETE(request: Request) {
  return handleMcpRequest(request);
}
```

The most important line for rendering is:

```ts
_meta: {
  ui: {
    resourceUri: WIDGET_URI,
  },
},
```

That tells ChatGPT which UI resource to fetch after the tool runs.

## 4. Create the widget layout

Create this file:

`app/widget/layout.tsx`

```tsx
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hello ChatGPT Widget",
};

export default function WidgetLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
```

The widget route has its own layout so it can be loaded cleanly inside ChatGPT's iframe.

## 5. Create the widget page

Create this file:

`app/widget/page.tsx`

```tsx
"use client";

import { useEffect, useState } from "react";
import { useApp } from "@modelcontextprotocol/ext-apps/react";

type WidgetData = {
  message?: string;
  generatedAt?: string;
};

export default function WidgetPage() {
  const [toolData, setToolData] = useState<WidgetData>({});
  const { isConnected, error } = useApp({
    appInfo: { name: "hello-widget", version: "0.1.0" },
    capabilities: {},
    onAppCreated: (app) => {
      app.ontoolresult = (result) => {
        setToolData((result.structuredContent as WidgetData | undefined) ?? {});
      };
    },
  });
  const [loadedAt, setLoadedAt] = useState("");

  useEffect(() => {
    setLoadedAt(new Date().toLocaleString());
  }, []);

  const message = toolData.message ?? "Hello from your ChatGPT app UI";
  const generatedAt = toolData.generatedAt;

  return (
    <main className="widget-shell">
      <section className="status-panel">
        <div className="status-dot" aria-hidden="true" />
        <div>
          <p className="eyebrow">MCP UI connected</p>
          <h1>{message}</h1>
          {error ? <p className="error">{error.message}</p> : null}
        </div>
      </section>

      <dl className="details">
        <div>
          <dt>Widget route</dt>
          <dd>/widget</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{isConnected ? "Connected to host" : "Waiting for host"}</dd>
        </div>
        <div>
          <dt>Tool data</dt>
          <dd>
            {generatedAt ? new Date(generatedAt).toLocaleString() : loadedAt}
          </dd>
        </div>
      </dl>
    </main>
  );
}
```

The widget must be a client component because it uses React state and the MCP Apps host bridge.

## 6. Add widget CSS

Create this file:

`app/widget/globals.css`

```css
* {
  box-sizing: border-box;
}

html,
body {
  margin: 0;
  min-height: 100%;
  background: #f7f7f2;
  color: #1f2933;
  font-family:
    Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI",
    sans-serif;
}

body {
  min-height: 100vh;
}

.widget-shell {
  display: grid;
  gap: 16px;
  padding: 20px;
}

.status-panel {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: start;
  gap: 14px;
  padding: 18px;
  border: 1px solid #d8ddd2;
  border-radius: 8px;
  background: #ffffff;
  box-shadow: 0 10px 30px rgb(31 41 51 / 8%);
}

.status-dot {
  width: 12px;
  height: 12px;
  margin-top: 8px;
  border-radius: 999px;
  background: #14b86a;
  box-shadow: 0 0 0 6px rgb(20 184 106 / 14%);
}

.eyebrow {
  margin: 0 0 6px;
  color: #5f6f52;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  color: #121926;
  font-size: 24px;
  line-height: 1.2;
}

.error {
  margin: 10px 0 0;
  color: #b42318;
  font-size: 13px;
}

.details {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin: 0;
}

.details div {
  min-width: 0;
  padding: 12px;
  border: 1px solid #dfe5d9;
  border-radius: 8px;
  background: #ffffff;
}

dt {
  margin-bottom: 4px;
  color: #667085;
  font-size: 12px;
  font-weight: 700;
}

dd {
  margin: 0;
  color: #121926;
  font-size: 14px;
  overflow-wrap: anywhere;
}

@media (max-width: 560px) {
  .widget-shell {
    padding: 14px;
  }

  .details {
    grid-template-columns: 1fr;
  }
}
```

## 7. Build and verify locally

Run:

```powershell
npm run build
```

Expected result:

```text
Route (app)
+-- static /
+-- static /_not-found
+-- dynamic /mcp
+-- static /widget
```

`/mcp` should be dynamic because it handles MCP requests. `/widget` can be static.

Then run:

```powershell
npm run dev -- --port 3025
```

Open:

```text
http://localhost:3025/widget
```

In a normal browser it may show `Waiting for host`. That is okay. Inside ChatGPT, the host bridge should connect and pass the tool result.

## 8. Connect it to ChatGPT

For ChatGPT to call your MCP server, your `/mcp` endpoint must be reachable by ChatGPT. Localhost only works for local tools that can reach your machine. For ChatGPT-hosted testing, use a public HTTPS URL.

Typical development flow:

```powershell
npm run dev -- --port 3025
```

Expose it with a tunnel such as ngrok or another HTTPS tunnel:

```powershell
ngrok http 3025
```

Use this MCP server URL in ChatGPT:

```text
https://YOUR-TUNNEL-DOMAIN/mcp
```

Then ask ChatGPT to use the tool:

```text
Show the hello widget.
```

## 9. Common errors and fixes

### UI does not render

Check these first:

- `app/mcp/route.ts` is not empty.
- The tool uses `_meta.ui.resourceUri`.
- The `resourceUri` exactly matches the resource URI.
- The resource returns `mimeType: RESOURCE_MIME_TYPE`.
- The resource HTML loads the widget route.
- The widget route works in the browser.

### Tool appears but no iframe appears

Usually the tool is missing UI metadata or the resource cannot be read.

Bad:

```ts
server.registerTool("show_hello_widget", {}, async () => ({
  content: [{ type: "text", text: "Hello" }],
}));
```

Good:

```ts
registerAppTool(server, "show_hello_widget", {
  _meta: {
    ui: {
      resourceUri: "ui://hello/widget.html",
    },
  },
}, async () => ({
  content: [{ type: "text", text: "Opening widget." }],
}));
```

### Widget shows `Waiting for host`

This is normal if you open `/widget` directly in a browser. The MCP Apps bridge only connects when the page is loaded by a compatible host such as ChatGPT.

### Build fails with `.next\trace` permission error

On Windows, this can happen when a previous Next process or editor has a lock on `.next`.

Fix:

1. Stop any running `next dev` process.
2. Close terminals that are running the app.
3. Run `npm run build` again from a normal terminal.

### npm install fails with npm cache permission error

Run the install again from a terminal that can write to your user npm cache:

```powershell
npm install @modelcontextprotocol/sdk @modelcontextprotocol/ext-apps
```

## 10. Final checklist

Before testing in ChatGPT:

- `npm run build` passes.
- `app/mcp/route.ts` exports `GET`, `POST`, and `DELETE`.
- `show_hello_widget` exists as a registered MCP tool.
- Tool metadata includes `_meta.ui.resourceUri`.
- `registerAppResource` uses the same `ui://...` URI.
- Resource content uses `RESOURCE_MIME_TYPE`.
- `/widget` loads in a browser.
- `/mcp` is reachable through a public HTTPS URL when testing from ChatGPT.

If all of those are true, the UI rendering problem should be solved.
