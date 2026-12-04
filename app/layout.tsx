import type { ReactNode } from "react";
import "./pitch.css";

export const metadata = {
  title: "Fixture Frenzy",
  description: "The weekend prediction club",
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
