import type { Metadata } from "next";
import "@fontsource-variable/noto-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "HIMS · Hospital workspace", template: "%s · HIMS" },
  description:
    "Hospital information management system for fictional demo records.",
  robots: { index: false, follow: false },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
