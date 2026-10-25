
"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  setStudyAssignment,
} from "@/lib/research/client-version";

// ============================================================
// 1. KIỂU DỮ LIỆU PHIÊN NGHIÊN CỨU
// ============================================================

export type StudyContextValue = {
  linkId: string;
  group: "A" | "B";
  stage: 1 | 2;
  uiVersion: "V1" | "V2";
  orderGroup: "V1_FIRST" | "V2_FIRST";
  taskSet: "A" | "B";
  consented: boolean;
  finished: boolean;
};

// [MỚI] Context cung cấp thêm hàm refreshSession.
// Không thay đổi các trường dữ liệu cũ.
export type StudyProviderContextValue = StudyContextValue & {
  refreshSession: () => Promise<StudyContextValue | null>;
};

type StudyProviderProps = {
  value: StudyContextValue;
  children: ReactNode;
};

// [SỬA] Context sử dụng kiểu mở rộng.
const Context = createContext<StudyProviderContextValue | null>(
  null
);

// ============================================================
// 2. KIỂM TRA DỮ LIỆU SERVER
// ============================================================

// [MỚI] Kiểm tra dữ liệu trước khi cập nhật context.
// Tránh ghi đè phiên nghiên cứu bằng dữ liệu không hợp lệ.
function isStudyContextValue(
  value: unknown
): value is StudyContextValue {
  if (!value || typeof value !== "object") {
    return false;
  }

  const session = value as Partial<StudyContextValue>;

  return (
    typeof session.linkId === "string" &&
    session.linkId.length > 0 &&
    (session.group === "A" || session.group === "B") &&
    (session.stage === 1 || session.stage === 2) &&
    (session.uiVersion === "V1" ||
      session.uiVersion === "V2") &&
    (session.orderGroup === "V1_FIRST" ||
      session.orderGroup === "V2_FIRST") &&
    (session.taskSet === "A" || session.taskSet === "B") &&
    typeof session.consented === "boolean" &&
    typeof session.finished === "boolean"
  );
}

// ============================================================
// 3. PROVIDER
// ============================================================

export function StudyProvider({
  value,
  children,
}: StudyProviderProps) {
  // [SỬA] State được khởi tạo từ server.
  // Không còn useEffect gọi setSession(value) trực tiếp.
  const [session, setSession] =
    useState<StudyContextValue>(value);

  // ----------------------------------------------------------
  // 3.1. LÀM MỚI PHIÊN NGHIÊN CỨU
  // ----------------------------------------------------------

  // [MỚI] Hàm có thể được AuthForm gọi sau khi POST consent.
  // Trả về dữ liệu mới trực tiếp để tránh phụ thuộc vào
  // thời điểm React cập nhật state.
  const refreshSession =
    useCallback(async (): Promise<StudyContextValue | null> => {
      try {
        const response = await fetch("/api/study/current", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        if (!response.ok) {
          console.error(
            "[StudyProvider] Cannot refresh session:",
            response.status
          );

          return null;
        }

        const result: unknown = await response.json();

        const next =
          result &&
            typeof result === "object" &&
            "session" in result
            ? result.session
            : result;

        if (!isStudyContextValue(next)) {
          console.error(
            "[StudyProvider] Invalid study session."
          );

          return null;
        }

        // [BẢO VỆ] Không cho phép đổi phiên nghiên cứu
        // hoặc phân công V1/V2 trong cùng một Provider.
        if (
          next.linkId !== value.linkId ||
          next.group !== value.group ||
          next.stage !== value.stage ||
          next.uiVersion !== value.uiVersion ||
          next.orderGroup !== value.orderGroup ||
          next.taskSet !== value.taskSet
        ) {
          console.error(
            "[StudyProvider] Study assignment mismatch."
          );

          return null;
        }

        // [SỬA] Cập nhật context bằng dữ liệu đã xác thực.
        setSession(next);

        // [MỚI] Trả ngay dữ liệu server cho component gọi.
        return next;
      } catch (error) {
        console.error(
          "[StudyProvider] Cannot sync study session:",
          error
        );

        return null;
      }
    }, [
      value.linkId,
      value.group,
      value.stage,
      value.uiVersion,
      value.orderGroup,
      value.taskSet,
    ]);

  // ----------------------------------------------------------
  // 3.2. ĐỒNG BỘ PHIÊN BẢN GIAO DIỆN V1/V2
  // ----------------------------------------------------------

  useEffect(() => {
    setStudyAssignment({
      uiVersion: session.uiVersion,
      orderGroup: session.orderGroup,
      taskSet: session.taskSet,
    });
  }, [
    session.uiVersion,
    session.orderGroup,
    session.taskSet,
  ]);

  // ----------------------------------------------------------
  // 3.4. CUNG CẤP CONTEXT
  // ----------------------------------------------------------
  
  return (
    <Context.Provider
      value={{
        ...session,
        refreshSession,
      }}
    >
      {children}
    </Context.Provider>
  );
}

// ============================================================
// 4. HOOK SỬ DỤNG CONTEXT
// ============================================================

// [GIỮ NGUYÊN] Các component cũ vẫn có thể đọc:
// linkId, uiVersion, orderGroup, taskSet, consented, finished.
//
// [MỚI] Component có thể gọi refreshSession().
export function useStudySessionContext() {
  return useContext(Context);
}
