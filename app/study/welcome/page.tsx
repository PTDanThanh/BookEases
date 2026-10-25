import { redirect } from "next/navigation";
import { getStudySession } from "@/lib/study-session";
import StudyWelcome from "@/components/research/study-welcome";
export default async function StudyWelcomePage() {
  const session = await getStudySession();
  if (!session) redirect("/");
  return <StudyWelcome />;
}
