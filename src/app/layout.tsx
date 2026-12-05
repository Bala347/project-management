import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/Sidebar";
import { listProjects, type ProjectWithCounts } from "@/lib/data";

export const metadata: Metadata = {
  title: "Projects",
  description: "Personal project & task manager",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let projects: ProjectWithCounts[] = [];
  let error: string | null = null;
  try {
    projects = await listProjects();
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  return (
    <html lang="en">
      <body className="flex h-screen overflow-hidden font-sans text-[14px]">
        <Sidebar projects={projects} />
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {error ? <SetupNotice message={error} /> : children}
        </main>
      </body>
    </html>
  );
}

function SetupNotice({ message }: { message: string }) {
  return (
    <div className="m-8 max-w-xl rounded-lg border border-line p-6">
      <h1 className="mb-2 text-xl font-medium">Can&apos;t reach the database</h1>
      <p className="mb-4 text-ink-muted">{message}</p>
      <ol className="list-decimal space-y-1 pl-5 text-ink-muted">
        <li>
          Put your Neon connection string in <code>.env</code> as <code>DATABASE_URL</code>.
        </li>
        <li>
          Run <code>npm run db:push</code> to create the tables.
        </li>
        <li>Restart <code>npm run dev</code>.</li>
      </ol>
    </div>
  );
}
