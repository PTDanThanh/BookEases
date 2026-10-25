"use client";
import StandardBooks from "@/components/v1/standard-books";
import { useStudyVersion } from "@/lib/research/client-version";
import OriginalWarehouse from "@/components/v1/original-warehouse";
export default function WarehousePage() { const version = useStudyVersion(); if (!version) return null; return version === "V1" ? <StandardBooks /> : <OriginalWarehouse />; }
