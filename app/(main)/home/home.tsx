import Books from "./books";
import Hero from "./hero";
import Infor from "./infor";
import Intro from "./intro";
import { Suspense } from "react";
import RecommendationModal from "@/components/ui/recommendation";

export default function Home() {
  return (
    <>
      <Hero />
      <Intro />
      <Books />
      <Infor />
      <Suspense fallback={null}>
        <RecommendationModal />
      </Suspense>
    </>
  );
}