"use client";

/** Registration-only prompt. Subsequent instructions belong to the relevant page,
 * not to a carousel that advances without verifying real user actions. */
export function TaskInstructions({ taskSet }: { taskSet: "A" | "B" }) {
  return (
    <section aria-label="Nhiệm vụ hiện tại">

    </section>
  );
}
