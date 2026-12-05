import Link from "next/link";

export default function NotFound() {
  return (
    <div className="p-8">
      <h1 className="mb-2 text-xl font-medium">Not found</h1>
      <Link href="/projects" className="text-primary hover:underline">
        Back to projects
      </Link>
    </div>
  );
}
