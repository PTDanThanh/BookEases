
"use client";

import { useState, type ReactNode } from "react";

import Header from "@/components/layout/header";
import Footer from "@/components/layout/footer";
import Sidebar from "@/components/layout/sidebar";
import StandardNav from "@/components/v1/standard-nav";
import { useStudyVersion } from "@/lib/research/client-version";

export default function MainLayout({
  children,
}: {
  children: ReactNode;
}) {
  // [GIỮ] Quản lý trạng thái đóng/mở Sidebar
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // [GIỮ] Lấy phiên bản giao diện từ nghiên cứu
  const version = useStudyVersion();

  // [MỚI] Nếu chưa có phân nhóm, sử dụng V1 làm giao diện mặc định.
  // Không thay đổi assignment hay ghi dữ liệu nghiên cứu.
  const effectiveVersion = version ?? "V1";

  // [SỬA] Không trả về màn hình trắng khi version === null.
  // Người dùng bình thường vẫn truy cập được BookEase.
  if (effectiveVersion === "V1") {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <StandardNav />
        {children}
      </div>
    );
  }

  // [GIỮ] Giao diện V2
  return (
    <div className="flex min-h-screen flex-col bg-[#eeece5]">
      <Header setIsOpenSidebar={setIsSidebarOpen} />

      <Sidebar
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
      />

      <div className="flex-1">{children}</div>

      <Footer />
    </div>
  );
}
