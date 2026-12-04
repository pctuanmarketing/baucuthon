import { describe, expect, it } from "vitest";
import { normalizeGroupName } from "./excel-households";

describe("normalizeGroupName", () => {
  it("normalizes varied group formats into standard Tổ N labels", () => {
    expect(normalizeGroupName("tổ 01")).toBe("Tổ 1");
    expect(normalizeGroupName("Tổ  2")).toBe("Tổ 2");
    expect(normalizeGroupName("Tổ dân cư số 04")).toBe("Tổ 4");
    expect(normalizeGroupName("", "Tổ 6, Thôn An Trạch")).toBe("Tổ 6");
  });

  it("assigns missing group and residence to Chưa phân tổ instead of Tổ 1", () => {
    expect(normalizeGroupName("", "")).toBe("Chưa phân tổ");
    expect(normalizeGroupName("", "Thôn An Trạch, Hòa Tiến")).toBe(
      "Chưa phân tổ"
    );
  });
});
