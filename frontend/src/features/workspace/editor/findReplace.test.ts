import { describe, expect, it } from "vitest";
import { countInHtml, replaceInHtml } from "./findReplace";

describe("find and replace in a block's html", () => {
  it("counts and replaces across inline tags", () => {
    const html = "ខ្ញុំទៅ<b>សាលា</b>រៀន និងសាលារៀន";
    expect(countInHtml(html, "សាលារៀន", true)).toBe(2);
    expect(replaceInHtml(html, "សាលារៀន", "សាលា", true)).toBe("ខ្ញុំទៅ<b>សាលា</b> និងសាលា");
  });

  it("keeps the text either side of a match that spans two nodes", () => {
    expect(replaceInHtml("<i>a</i>bc<i>d</i>", "abcd", "X", true)).toBe("<i>X</i>");
    expect(replaceInHtml("<i>ab</i>cd<i>ef</i>", "bcd", "X", true)).toBe("<i>aX</i><i>ef</i>");
  });

  it("never matches across a line break", () => {
    const html = "first<br>second";
    expect(countInHtml(html, "firstsecond", true)).toBe(0);
    expect(replaceInHtml(html, "firstsecond", "X", true)).toBeNull();
    expect(replaceInHtml(html, "second", "2nd", true)).toBe("first<br>2nd");
  });

  it("replaces adjacent matches without losing one", () => {
    expect(replaceInHtml("abab", "ab", "Y", true)).toBe("YY");
    expect(replaceInHtml("aXbXc", "X", "-", true)).toBe("a-b-c");
  });

  it("ignores case unless asked, and escapes the needle", () => {
    expect(countInHtml("Hello hello", "hello", false)).toBe(2);
    expect(countInHtml("Hello hello", "hello", true)).toBe(1);
    expect(countInHtml("a.b axb", "a.b", true)).toBe(1);
    expect(replaceInHtml("a+b", "a+b", "c", true)).toBe("c");
  });

  it("escapes the replacement instead of injecting markup", () => {
    expect(replaceInHtml("x", "x", "<b>y</b>", true)).toBe("&lt;b&gt;y&lt;/b&gt;");
  });

  it("says so when nothing matches", () => {
    expect(replaceInHtml("text", "absent", "x", true)).toBeNull();
    expect(replaceInHtml("text", "", "x", true)).toBeNull();
    expect(countInHtml("text", "", true)).toBe(0);
  });
});
