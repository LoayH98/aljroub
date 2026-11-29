import { describe, expect, it } from "vitest";
import { normalizeHashtag } from "./buildEpisode";
import { pickMistakeCharacter, pickTopic, rotate } from "./pickTopic";
import { initialState, stateSchema, type HistoryEntry } from "./state";
import type { Topic } from "./topics";

const t = (id: string, approved: boolean, lastUsedEpisode: number | null): Topic => ({
  id,
  topic: id,
  ref: "49:6",
  situations: [],
  approved,
  lastUsedEpisode,
});

describe("pickTopic", () => {
  it("never picks unapproved topics", () => {
    expect(pickTopic([t("a", false, null), t("b", true, 5)]).id).toBe("b");
    expect(() => pickTopic([t("a", false, null)])).toThrow(/No approved topics/);
  });

  it("prefers never-used, then least recently used, keeping file order on ties", () => {
    expect(pickTopic([t("a", true, 3), t("b", true, null), t("c", true, null)]).id).toBe("b");
    expect(pickTopic([t("a", true, 7), t("b", true, 2), t("c", true, 4)]).id).toBe("b");
  });

  it("honours a forced topic but still requires approval", () => {
    const topics = [t("a", true, null), t("b", false, null)];
    expect(pickTopic(topics, { forcedId: "a" }).id).toBe("a");
    expect(() => pickTopic(topics, { forcedId: "b" })).toThrow(/not approved/);
    expect(pickTopic(topics, { forcedId: "b", allowUnapproved: true }).id).toBe("b");
    expect(() => pickTopic(topics, { forcedId: "zzz" })).toThrow(/Unknown/);
  });
});

describe("pickMistakeCharacter", () => {
  const chars = ["abu_alabd", "um_sami", "karam"].map((id) => ({ id, name: id, role: "", personality: "", speechStyle: "", color: "#000" }));
  const h = (mistakeCharacter: string): HistoryEntry => ({
    id: "x", number: 1, topicId: "t", ref: "1:1", title: "", summary: "", mistakeCharacter,
    themeId: "zaytoun", status: "approved", createdAt: "", telegramFileId: null, topicPrevLastUsed: null,
  });

  it("starts with the first character when there is no history", () => {
    expect(pickMistakeCharacter(chars, [])).toBe("abu_alabd");
  });
  it("picks whoever hasn't erred for the longest", () => {
    expect(pickMistakeCharacter(chars, [h("abu_alabd")])).toBe("um_sami");
    expect(pickMistakeCharacter(chars, [h("karam"), h("abu_alabd"), h("um_sami")])).toBe("karam");
  });
});

describe("rotate", () => {
  it("cycles by episode number starting at 1", () => {
    expect([1, 2, 3, 4].map((n) => rotate(["a", "b", "c"], n))).toEqual(["a", "b", "c", "a"]);
  });
});

describe("state", () => {
  it("initial state is valid", () => {
    expect(stateSchema.parse(initialState())).toEqual(initialState());
  });
});

describe("normalizeHashtag", () => {
  it("adds # and joins words", () => {
    expect(normalizeHashtag("بر_الوالدين")).toBe("#بر_الوالدين");
    expect(normalizeHashtag("#جروب العيلة")).toBe("#جروب_العيلة");
    expect(normalizeHashtag("##x")).toBe("#x");
    expect(normalizeHashtag("  ")).toBe("");
  });
});
