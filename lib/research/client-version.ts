//API đọc qua cookie HTTPOnly
"use client";

import { useEffect, useState } from "react";

export type StudyVersion = "V1" | "V2";

export const VERSION_KEY = "bookease-crp-ui-assignment";
export const VERSION_EVENT = "bookease-crp-version-change";

type Assignment = {
  uiVersion: StudyVersion;
  orderGroup: "V1_FIRST" | "V2_FIRST";
  taskSet: "A" | "B";
};

let currentAssignment: Assignment | null = null;

function isAssignment(value: unknown): value is Assignment {
  if (!value || typeof value !== "object") return false;

  const data = value as Partial<Assignment>;

  if (
    data.orderGroup !== "V1_FIRST" &&
    data.orderGroup !== "V2_FIRST"
  ) {
    return false;
  }

  if (data.taskSet !== "A" && data.taskSet !== "B") {
    return false;
  }

  const expected =
    data.taskSet === "A"
      ? data.orderGroup === "V1_FIRST"
        ? "V1"
        : "V2"
      : data.orderGroup === "V1_FIRST"
        ? "V2"
        : "V1";

  return data.uiVersion === expected;
}

/**
 * Chỉ đọc phiên bản đã được đồng bộ từ server.
 * Không sử dụng sessionStorage.
 */
export function readStudyVersion(): StudyVersion | null {
  return currentAssignment?.uiVersion ?? null;
}

/**
 * Đồng bộ assignment đã được server xác thực.
 */
export function setStudyAssignment(value: unknown) {
  const next = isAssignment(value) ? value : null;

  currentAssignment = next;

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(VERSION_EVENT));
  }
}

/**
 * Đọc phiên nghiên cứu từ API.
 * Cookie HttpOnly được gửi tự động.
 */
export async function refreshStudyVersion() {
  try {
    const response = await fetch("/api/study/current", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });

    if (!response.ok) {
      setStudyAssignment(null);
      return null;
    }

    const result = await response.json();

    // Hỗ trợ API trả assignment trực tiếp
    // hoặc đặt trong trường session.
    const assignment = result?.session ?? result?.assignment ?? result;

    setStudyAssignment(assignment);

    return readStudyVersion();
  } catch {
    setStudyAssignment(null);
    return null;
  }
}

/**
 * Hook sử dụng trong các component V1/V2.
 */

// Hook xác định phiên bản giao diện V1/V2
export function useStudyVersion() {
  const [version, setVersion] =
    useState<StudyVersion | null>(() => readStudyVersion());

  useEffect(() => {
    // Đồng bộ state khi assignment thay đổi
    const update = () => {
      setVersion(readStudyVersion());
    };

    // Lắng nghe sự kiện thay đổi phiên bản
    window.addEventListener(VERSION_EVENT, update);

    // Đồng bộ giá trị hiện có
    update();

    // Đọc assignment từ API khi component được mount
    void refreshStudyVersion();

    // Dọn dẹp listener khi component unmount
    return () => {
      window.removeEventListener(VERSION_EVENT, update);
    };
  }, []);

  return version;
}
// [MỚI] Hook xác định phiên bản trước khi hiển thị giao diện
export function useResolvedStudyVersion() {
  const [version, setVersion] =
    useState<StudyVersion | null>(() => readStudyVersion());

  // [MỚI] Chờ xác nhận phiên bản từ server
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    // [GIỮ] Đồng bộ khi assignment thay đổi
    const update = () => {
      if (active) {
        setVersion(readStudyVersion());
      }
    };

    window.addEventListener(VERSION_EVENT, update);

    // [MỚI] Đọc phiên nghiên cứu từ cookie HttpOnly qua API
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
    version: version ?? "V2",
    loading,
  };
}