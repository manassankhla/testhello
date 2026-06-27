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

function widgetHtml(baseUrl: string) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Hello ChatGPT App</title>
    <script type="module" src="${baseUrl}/widget"></script>
  </head>
  <body>
    <div id="root"></div>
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
          text: widgetHtml(baseUrl),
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
