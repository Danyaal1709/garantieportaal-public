import { describe, it, expect } from "vitest";
import { normalizePlate, normalizeInvoice, isValidEmail } from "@/lib/normalize";

describe("normalizePlate", () => {
  it("uppercases and strips separators", () => {
    expect(normalizePlate("12-ab-34")).toBe("12AB34");
    expect(normalizePlate(" gn-123-l ")).toBe("GN123L");
    expect(normalizePlate("ab.cd 12")).toBe("ABCD12");
  });

  it("handles null and empty input", () => {
    expect(normalizePlate(null)).toBe("");
    expect(normalizePlate(undefined)).toBe("");
    expect(normalizePlate("")).toBe("");
  });

  it("strips non-alphanumeric unicode", () => {
    expect(normalizePlate("12-ab-34!@#$")).toBe("12AB34");
  });
});

describe("normalizeInvoice", () => {
  it("trims and uppercases", () => {
    expect(normalizeInvoice("  inv-2024-001  ")).toBe("INV-2024-001");
    expect(normalizeInvoice("voorbeeld/0001")).toBe("VOORBEELD/0001");
  });

  it("preserves separators (unlike plate)", () => {
    expect(normalizeInvoice("a-b/c")).toBe("A-B/C");
  });

  it("handles null", () => {
    expect(normalizeInvoice(null)).toBe("");
    expect(normalizeInvoice(undefined)).toBe("");
  });
});

describe("isValidEmail", () => {
  it("accepts valid addresses", () => {
    expect(isValidEmail("a@b.co")).toBe(true);
    expect(isValidEmail("first.last+tag@sub.example.com")).toBe(true);
  });

  it("rejects invalid addresses", () => {
    expect(isValidEmail("not-an-email")).toBe(false);
    expect(isValidEmail("a@b")).toBe(false);
    expect(isValidEmail("@b.co")).toBe(false);
    expect(isValidEmail("a@.co")).toBe(false);
    expect(isValidEmail(" ")).toBe(false);
    expect(isValidEmail(null)).toBe(false);
  });
});
