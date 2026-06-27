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
