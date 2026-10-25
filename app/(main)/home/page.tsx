import type { Metadata } from "next";
import VersionedHome from "@/components/v1/versioned-home";


const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001";

export const metadata: Metadata = {
  title: "BookEase - Đọc sách dễ dàng hơn",

  description:
    "BookEase mang đến không gian đọc sách đơn giản, thân thiện và dễ sử dụng.",

  alternates: {
    canonical: `${siteUrl}/home`,
  },

  openGraph: {
    title: "BookEase - Đọc sách dễ dàng hơn",

    description:
      "Khám phá sách và tận hưởng trải nghiệm đọc thân thiện trên BookEase.",

    url: `${siteUrl}/home`,

    siteName: "BookEase",

    type: "website",

    images: [
      {
        url: `${siteUrl}/images/hero-bg.jpg`,
        width: 1200,
        height: 630,
        alt: "BookEase",
      },
    ],
  },
};

export default function HomePage() {
  return <VersionedHome />;
}