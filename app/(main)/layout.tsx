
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
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const version = useStudyVersion();
  if (version === null) return <div className="min-h-screen bg-white" />;
  if (version === "V1") return <div className="min-h-screen bg-slate-50 text-slate-900"><StandardNav />{children}</div>;

  return (
    <div className="flex min-h-screen flex-col bg-[#eeece5]">
      <Header setIsOpenSidebar={setIsSidebarOpen} />
      <Sidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} />

      <div className="flex-1">{children}</div>

      <Footer />
    </div>
  );
}