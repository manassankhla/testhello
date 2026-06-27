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
      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        min-height: 100vh;
        background: #f7f7f2;
        color: #121926;
        font-family:
          Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont,
          "Segoe UI", sans-serif;
      }

      .widget-shell {
        display: grid;
        gap: 16px;
        padding: 20px;
      }

      .status-panel {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 14px;
        align-items: start;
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
    </style>
  </head>
  <body>
    <main class="widget-shell">
      <section class="status-panel">
        <div class="status-dot" aria-hidden="true"></div>
        <div>
          <p class="eyebrow">MCP UI connected</p>
          <h1 id="message">Hello from your ChatGPT app UI</h1>
        </div>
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

      window.addEventListener(
        "message",
        (event) => {
          if (event.source !== window.parent) return;
          const message = event.data;
          if (!message || message.jsonrpc !== "2.0") return;
          if (message.method !== "ui/notifications/tool-result") return;
          renderToolResult(message.params);
        },
        { passive: true },
      );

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
