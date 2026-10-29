
"use client";

import { useEffect, useState } from "react";

// [GIỮ] Kiểu phiên bản giao diện.
export type StudyVersion = "V1" | "V2";

// [GIỮ] Các key và event hiện tại.
export const VERSION_KEY = "bookease-crp-ui-assignment";
export const VERSION_EVENT = "bookease-crp-version-change";

// [GIỮ] Cấu trúc assignment.
type Assignment = {
  uiVersion: StudyVersion;
  orderGroup: "V1_FIRST" | "V2_FIRST";
  taskSet: "A" | "B";
};

// [GIỮ] Chỉ lưu assignment đã xác thực trong bộ nhớ.
// Không sử dụng sessionStorage để lưu phiên nghiên cứu.
let currentAssignment: Assignment | null = null;

// [MỚI] Dùng chung request đang chạy để tránh gọi API trùng.
// Khi request kết thúc, có thể gọi lại để lấy session mới.
let pendingRefresh: Promise<StudyVersion | null> | null = null;

// [SỬA] Xác thực assignment theo đúng thiết kế crossover.
function isAssignment(value: unknown): value is Assignment {
  if (!value || typeof value !== "object") {
    return false;
  }

  const data = value as Partial<Assignment>;

  // [GIỮ] Kiểm tra phiên bản.
  if (data.uiVersion !== "V1" && data.uiVersion !== "V2") {
    return false;
  }

  // [GIỮ] Kiểm tra thứ tự trải nghiệm.
  if (
    data.orderGroup !== "V1_FIRST" &&
    data.orderGroup !== "V2_FIRST"
  ) {
    return false;
  }

  // [GIỮ] Kiểm tra Task Set.
  if (data.taskSet !== "A" && data.taskSet !== "B") {
    return false;
  }

  // [SỬA] Phiên bản phụ thuộc cả orderGroup và taskSet.
  const expectedVersion: StudyVersion =
    data.orderGroup === "V1_FIRST"
      ? data.taskSet === "A"
        ? "V1"
        : "V2"
      : data.taskSet === "A"
        ? "V2"
        : "V1";

  return data.uiVersion === expectedVersion;
}
/**
 * [GIỮ] Đọc phiên bản đã đồng bộ từ server.
 */
export function readStudyVersion(): StudyVersion | null {
  return currentAssignment?.uiVersion ?? null;
}

/**
 * [GIỮ] Đồng bộ assignment đã được server xác thực.
 */
export function setStudyAssignment(value: unknown) {
  const next = isAssignment(value) ? value : null;

  currentAssignment = next;

  // [GIỮ] Thông báo cho các component sử dụng phiên bản.
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(VERSION_EVENT));
  }
}

/**
 * [SỬA] Đọc phiên nghiên cứu từ API.
 *
 * Cookie HttpOnly được trình duyệt tự động gửi.
 * Không đọc cookie trực tiếp bằng JavaScript.
 */
export async function refreshStudyVersion(): Promise<StudyVersion | null> {
  // [MỚI] Nếu request đang chạy, sử dụng chung kết quả.
  if (pendingRefresh) {
    return pendingRefresh;
  }

  const request = (async (): Promise<StudyVersion | null> => {
    try {
      const response = await fetch("/api/study/current", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      // [GIỮ] Nếu session không hợp lệ,
      // xóa assignment đang lưu trong bộ nhớ.
      if (!response.ok) {
        setStudyAssignment(null);
        return null;
      }

      const result: unknown = await response.json();

      // [GIỮ] Hỗ trợ API trả về assignment trực tiếp
      // hoặc nằm trong trường session / assignment.
      const data = result as {
        session?: unknown;
        assignment?: unknown;
      } | null;

      const assignment =
        data?.session ??
        data?.assignment ??
        result;

      // [GIỮ] Xác thực trước khi đồng bộ.
      setStudyAssignment(assignment);

      return readStudyVersion();
    } catch (error) {
      // [SỬA] Ghi log để dễ tìm lỗi API hoặc kết nối.
      console.error(
        "[StudyVersion] Không thể tải phiên nghiên cứu:",
        error,
      );

      setStudyAssignment(null);
      return null;
    }
  })();

  pendingRefresh = request;

  try {
    return await request;
  } finally {
    // [MỚI] Cho phép refresh lại sau khi request kết thúc.
    if (pendingRefresh === request) {
      pendingRefresh = null;
    }
  }
}

/**
 * [GIỮ] Hook xác định phiên bản giao diện V1/V2.
 */
export function useStudyVersion(): StudyVersion | null {
  const [version, setVersion] =
    useState<StudyVersion | null>(() => readStudyVersion());

  useEffect(() => {
    let active = true;

    // [GIỮ] Đồng bộ khi assignment thay đổi.
    const update = () => {
      if (active) {
        setVersion(readStudyVersion());
      }
    };

    window.addEventListener(VERSION_EVENT, update);

    // [GIỮ] Đồng bộ giá trị hiện có.
    update();

    // [GIỮ] Lấy phiên bản từ API khi component mount.
    void refreshStudyVersion();

    return () => {
      active = false;
      window.removeEventListener(VERSION_EVENT, update);
    };
  }, []);

  return version;
}

/**
 * [GIỮ] Hook xác định phiên bản trước khi hiển thị giao diện.
 *
 * Trả về:
 * - version: V1 hoặc V2
 * - loading: trạng thái đang xác minh session
 */
export function useResolvedStudyVersion(): {
  version: StudyVersion;
  loading: boolean;
} {
  const [version, setVersion] =
    useState<StudyVersion | null>(() => readStudyVersion());

  // [GIỮ] Chờ API xác nhận phiên bản.
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    // [GIỮ] Lắng nghe thay đổi assignment.
    const update = () => {
      if (active) {
        setVersion(readStudyVersion());
      }
    };

    window.addEventListener(VERSION_EVENT, update);

    // [MỚI] Đồng bộ ngay giá trị hiện có.
    update();

    // [GIỮ] Xác minh session từ server.
    void refreshStudyVersion().finally(() => {
      if (active) {
        setVersion(readStudyVersion());
        setLoading(false);
      }
    });

    return () => {
      active = false;
      window.removeEventListener(VERSION_EVENT, update);
    };
  }, []);

  return {
    // [GIỮ] Fallback giao diện V2 khi không có assignment.
    // Không ghi đè assignment nghiên cứu.
    version: version ?? "V2",
    loading,
  };
}
