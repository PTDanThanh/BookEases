import { Suspense } from "react";

import RegisterForm from "@/components/auth/register-form";
import { StudyProvider } from "@/components/research/study-provider";
import { getStudySession } from "@/lib/study-session";

export default async function RegisterPage() {
  // [MỚI] Đọc phiên nghiên cứu từ cookie HttpOnly trên server.
  const session = await getStudySession();

  return (
    <Suspense fallback={null}>
      {session ? (
        <StudyProvider
          key={session.sessionId}
          value={{
            linkId: session.linkId,
            group: session.group,
            stage: session.stage,
            uiVersion: session.uiVersion,
            orderGroup: session.orderGroup,
            taskSet: session.taskSet,
            consented: session.consented,
            finished: session.finished,
          }}
        >
          <RegisterForm />
        </StudyProvider>
      ) : (
        <RegisterForm />
      )}
    </Suspense>
  );
}