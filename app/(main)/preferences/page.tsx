"use client";
import { useStudyVersion } from "@/lib/research/client-version";
import StandardPreferences from "@/components/v1/standard-preferences";
import OriginalPreferences from "@/components/v1/original-preferences";
export default function PreferencesPage() { const version = useStudyVersion(); if (!version) return null; return version === "V1" ? <StandardPreferences /> : <OriginalPreferences />; }
