import type { ReactNode } from "react";
export function PolicyPage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <main className="policy-page">
      <a className="brand" href="/">
        defilter
      </a>
      <h1>{title}</h1>
      {children}
      <footer>
        <a href="/">Back to Defilter</a>
        <a href="/privacy">Privacy</a>
        <a href="/community-guidelines">Community guidelines</a>
        <a href="/data-deletion">Delete your data</a>
      </footer>
    </main>
  );
}
