import { describe, expect, it } from "vitest";
import { dedupeTafsir } from "./fetchAyah";
import { parseRef, rangeAyat } from "./ref";

describe("parseRef", () => {
  it("parses a single ayah", () => {
    expect(parseRef("49:6")).toEqual({ surah: 49, from: 6, to: 6 });
  });
  it("parses a range", () => {
    expect(parseRef("94:5-6")).toEqual({ surah: 94, from: 5, to: 6 });
    expect(rangeAyat(parseRef("83:1-3"))).toEqual([1, 2, 3]);
  });
  it("rejects malformed or impossible refs", () => {
    for (const bad of ["", "49", "49:", "0:1", "115:1", "49:0", "17:24-23", "a:b", "49:6-"]) {
      expect(() => parseRef(bad), bad).toThrow();
    }
  });
});

describe("dedupeTafsir", () => {
  it("keeps a single tafsir as is", () => {
    expect(dedupeTafsir(["نص"])).toBe("نص");
  });
  it("drops consecutive identical texts (grouped muyassar)", () => {
    expect(dedupeTafsir(["أ", "أ", "أ"])).toBe("أ");
    expect(dedupeTafsir(["أ ", " أ"])).toBe("أ");
  });
  it("joins distinct texts in order", () => {
    expect(dedupeTafsir(["أ", "ب"])).toBe("أ ب");
    expect(dedupeTafsir(["أ", "أ", "ب"])).toBe("أ ب");
  });
});
