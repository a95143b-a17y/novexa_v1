import { describe, expect, it } from "vitest";
import { FRANCE_OFFICIAL_SOURCES } from "../../src/data/curricula/france";

describe("France curriculum source registry", () => {
  it("uses unique stable identifiers", () => {
    const ids = FRANCE_OFFICIAL_SOURCES.map((source) => source.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("contains only secure official-source URLs", () => {
    for (const source of FRANCE_OFFICIAL_SOURCES) {
      expect(source.url.startsWith("https://")).toBe(true);
      expect(source.authority.length).toBeGreaterThan(0);
    }
  });

  it("requires document-level verification before curriculum publication", () => {
    expect(FRANCE_OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(15);
    for (const source of FRANCE_OFFICIAL_SOURCES) {
      expect(source.requiresDocumentLevelVerification).toBe(true);
    }
  });

  it("does not mistake discovery indexes for imported curriculum content", () => {
    expect(FRANCE_OFFICIAL_SOURCES.every((source) =>
      source.kind === "national_curriculum_index" ||
      source.kind === "normative_publication" ||
      source.kind === "implementation_guidance" ||
      source.kind === "higher_education_index"
    )).toBe(true);
  });
});
