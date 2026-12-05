import { notFound } from "next/navigation";
import { getProject, listProjects, listTags, listTasks } from "@/lib/data";
import { ProjectView } from "@/components/ProjectView";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [project, tasks, projects, tags] = await Promise.all([
    getProject(id),
    listTasks({ projectId: id }),
    listProjects(),
    listTags(),
  ]);
  if (!project) notFound();

  return (
    <ProjectView
      key={project.id}
      project={project}
      tasks={tasks}
      projects={projects.map((p) => ({ id: p.id, name: p.name, color: p.color }))}
      allTags={tags}
    />
  );
}
