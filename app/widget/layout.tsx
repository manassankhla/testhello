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
