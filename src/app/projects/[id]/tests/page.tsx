import { notFound } from "next/navigation";
import { getProject, listTestCases, listTestCategories } from "@/lib/data";
import { TestCasesView } from "@/components/TestCasesView";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function TestsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [project, cases, categories] = await Promise.all([
    getProject(id),
    listTestCases({ projectId: id }),
    listTestCategories(id),
  ]);
  if (!project) notFound();

  return <TestCasesView key={project.id} project={project} cases={cases} categories={categories} />;
}
