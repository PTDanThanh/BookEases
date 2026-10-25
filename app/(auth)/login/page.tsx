import { Suspense } from "react";

import LoginForm from "@/components/auth/login-form";
import { StudyProvider } from "@/components/research/study-provider";
import { getStudySession } from "@/lib/study-session";

// [SỬA] Đọc phiên nghiên cứu trên server giống RegisterPage
export default async function LoginPage() {
  const session = await getStudySession();

  return (
    <Suspense fallback={null}>
      {session ? (
        // [MỚI] Cung cấp thông tin nghiên cứu cho LoginForm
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
          <LoginForm />
        </StudyProvider>
      ) : (
        // [GIỮ] Đăng nhập bình thường khi không có phiên nghiên cứu
        <LoginForm />
      )}
    </Suspense>
  );
}