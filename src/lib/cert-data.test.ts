import { describe, it, expect } from "vitest";
import { getArticles, getDomains, getDomainChapters, getDomainArticles } from "@/lib/cert-data";

describe("getArticles", () => {
  it("returns 26 articles for az-104", () => {
    const articles = getArticles("az-104");
    expect(articles).toHaveLength(26);
    expect(articles[0]).toHaveProperty("id");
    expect(articles[0]).toHaveProperty("title");
    expect(articles[0]).toHaveProperty("url");
    expect(articles[0]).toHaveProperty("domainId");
  });

  it("returns empty array for unknown cert", () => {
    expect(getArticles("unknown")).toEqual([]);
  });

  it("returns empty array for empty string", () => {
    expect(getArticles("")).toEqual([]);
  });
});

describe("getDomains", () => {
  it("returns 6 domains for az-104", () => {
    const domains = getDomains("az-104");
    expect(domains).toHaveLength(6);
    expect(domains[0]).toHaveProperty("id");
    expect(domains[0]).toHaveProperty("name");
    expect(domains[0]).toHaveProperty("weight");
  });

  it("returns empty array for unknown cert", () => {
    expect(getDomains("unknown")).toEqual([]);
  });
});

describe("getDomainChapters", () => {
  it("returns 6 chapter entries for az-104", () => {
    const chapters = getDomainChapters("az-104");
    expect(chapters).toHaveLength(6);
    expect(chapters[0]).toHaveProperty("id");
    expect(chapters[0]).toHaveProperty("title");
    expect(chapters[0]).toHaveProperty("progress");
    expect(chapters[0]).toHaveProperty("total");
  });

  it("returns empty array for unknown cert", () => {
    expect(getDomainChapters("unknown")).toEqual([]);
  });
});

describe("getDomainArticles", () => {
  it("returns articles grouped by domain for az-104", () => {
    const map = getDomainArticles("az-104");
    const keys = Object.keys(map);
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) {
      expect(Array.isArray(map[key])).toBe(true);
      for (const article of map[key]) {
        expect(article.domainId).toBe(key);
      }
    }
  });

  it("returns empty object for unknown cert", () => {
    expect(getDomainArticles("unknown")).toEqual({});
  });
});
