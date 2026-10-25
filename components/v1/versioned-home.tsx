"use client";
import Home from "@/app/(main)/home/home";
import StandardBooks from "./standard-books";
import { useStudyVersion } from "@/lib/research/client-version";
export default function VersionedHome() { const version = useStudyVersion(); if (!version) return <main className="p-6">Đang tải...</main>; return version === "V1" ? <StandardBooks /> : <Home />; }
