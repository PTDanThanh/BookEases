import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
test("V1 uses catalog API, not V2 personalized recommendations", () => {
  const s = read("components/v1/standard-books.tsx");
  assert.match(s, /fetch\("\/api\/books"/);
  assert.doesNotMatch(s, /recommended/);
  assert.match(s, /FavoriteBookButton/);
});
test("V1 allows free choice of books and optional category filter", () => {
  const s = read("components/v1/standard-books.tsx");
  assert.match(s, /Thể loại \(không bắt buộc\)/);
  assert.match(s, /Tất cả thể loại/);
  assert.match(s, /type="search"/);
});
test("mobile layout has one column, larger screens have more", () => {
  const s = read("components/v1/standard-books.tsx");
  assert.match(s, /grid-cols-1/);
  assert.match(s, /sm:grid-cols-2/);
  assert.match(s, /lg:grid-cols-3/);
  assert.match(s, /min-h-12/);
});
test("V1 preferences use original secured endpoint", () => {
  const s = read("components/v1/standard-preferences.tsx");
  assert.match(s, /\/api\/user\/preferences/);
  assert.match(s, /x-bookease-request/);
  assert.match(s, /selected\.length < 3/);
});
test("assignment maps both groups and both stages", () => {
  const s = read("lib/research/client-version.ts");
  assert.match(s, /V1_FIRST/);
  assert.match(s, /V2_FIRST/);
  assert.match(s, /data\.taskSet === "A"/);
  assert.match(s, /VERSION_KEY/);
});
test("V1 layout uses simple nav while V2 retains original layout", () => {
  const s = read("app/(main)/layout.tsx");
  assert.match(s, /version === "V1"/);
  assert.match(s, /StandardNav/);
  assert.match(s, /<Header/);
});
