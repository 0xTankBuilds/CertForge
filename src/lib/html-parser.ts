import { DOMParser } from "@xmldom/xmldom";

interface MicrosoftLearnArticle {
  content: {
    blocks: Array<{
      type: "TextBlock" | "Markdown" | "Callout" | "Image" | "CodeBlock";
      data: string;
      attributes?: {
        theme?: "light" | "dark" | "default";
        language?: string;
      };
    }>;
  };
}

// Helper: collect elements by tag name from a parent node
function collectElements(parent: Document | Element, tag: string): Element[] {
  const nodes = parent.getElementsByTagName(tag);
  const out: Element[] = [];
  for (let i = 0; i < nodes.length; i++) out.push(nodes[i]);
  return out;
}

// Helper: find closest ancestor with given tag name
function closestParent(el: Element, tagName: string): Element | null {
  let parent = el.parentNode;
  while (parent) {
    if ((parent as Element).tagName?.toLowerCase() === tagName.toLowerCase()) return parent as Element;
    parent = parent.parentNode;
  }
  return null;
}

/**
 * Parse Microsoft Learn HTML content into structured sections
 */
export function parseMicrosoftLearnContent(
  htmlOrArticle: string | MicrosoftLearnArticle
): {
  title: string;
  sections: Array<{
    heading: string;
    content: string;
    level: 1 | 2 | 3 | 4 | 5 | 6;
  }>;
  codeBlocks: Array<{ language?: string; code: string }>;
  images: Array<{ src: string; alt: string }>;
  callouts: Array<{ type: string; content: string }>;
} {
  // If it's an article object, extract the HTML content
  let html: string;
  if (typeof htmlOrArticle === "object" && htmlOrArticle.content?.blocks) {
    html = htmlOrArticle.content.blocks.map((block) => block.data).join("\n");
  } else if (typeof htmlOrArticle === "string") {
    html = htmlOrArticle;
  } else {
    html = "";
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");

  // Collect all heading tags
  const allHeadings = [
    ...collectElements(doc, "h1"),
    ...collectElements(doc, "h2"),
    ...collectElements(doc, "h3"),
    ...collectElements(doc, "h4"),
    ...collectElements(doc, "h5"),
    ...collectElements(doc, "h6"),
  ];

  // Extract title from first heading with text
  const titleEl = allHeadings.find((h) => h.textContent && h.textContent.trim().length > 0);
  const title = titleEl?.textContent?.trim() || "Untitled";

  // Extract all sections by heading level
  const sections: Array<{
    heading: string;
    content: string;
    level: 1 | 2 | 3 | 4 | 5 | 6;
  }> = [];
  const codeBlocks: Array<{ language?: string; code: string }> = [];
  const images: Array<{ src: string; alt: string }> = [];
  const callouts: Array<{ type: string; content: string }> = [];

  // Find all headings - use filter to only get valid text content
  const headings = allHeadings
    .filter((h): h is Element & { textContent: string } => !!h.textContent?.trim())
    .map((h) => ({
      text: h.textContent.trim(),
      level: parseInt(h.tagName.toLowerCase().replace("h", ""), 10) as 1 | 2 | 3 | 4 | 5 | 6,
    }));

  let currentSection: { heading: string; level: 1 | 2 | 3 | 4 | 5 | 6; content: string } = { heading: "", level: 1, content: "" };

  for (const h of headings) {
    if ((currentSection.content && currentSection.content.trim()) || currentSection.heading) {
      sections.push({
        heading: currentSection.heading,
        content: currentSection.content,
        level: currentSection.level,
      });
      currentSection = { heading: "", level: 1, content: "" };
    }
    currentSection.heading = h.text;
    currentSection.level = h.level;
  }

  // Save the last section
  if ((currentSection.content && currentSection.content.trim()) || currentSection.heading) {
    sections.push({
      heading: currentSection.heading,
      content: currentSection.content,
      level: currentSection.level,
    });
  }

  // Extract code blocks
  const preEls = collectElements(doc, "pre");
  const codeEls = collectElements(doc, "code");

  // Process <pre> elements (block code)
  for (const pre of preEls) {
    const innerCode = collectElements(pre, "code")[0];
    const blockCode = innerCode?.textContent || pre.textContent || "";
    const blockLanguage =
      pre.getAttribute("data-language") ||
      pre.getAttribute("class")?.match(/language-(\w+)/)?.[1] ||
      pre.getAttribute("data-lang") ||
      "";

    if (blockCode.trim()) {
      codeBlocks.push({ language: blockLanguage, code: blockCode });
    }
  }

  // Process standalone <code> elements (inline code with language)
  for (const code of codeEls) {
    // Skip if it's inside a <pre> (already handled)
    if (closestParent(code, "pre")) continue;

    const codeText = code.textContent || "";
    const cls = code.getAttribute("class") || "";
    const language = code.getAttribute("data-language") || cls.match(/language-(\w+)/)?.[1];
    if (language && codeText.trim()) {
      codeBlocks.push({ language, code: codeText });
    }
  }

  // Extract images
  for (const img of collectElements(doc, "img")) {
    const src = img.getAttribute("src") || img.getAttribute("data-src");
    const alt = img.getAttribute("alt") || "";
    if (src) images.push({ src, alt });
  }

  // Extract callouts (yellow boxes, tips, warnings)
  for (const div of collectElements(doc, "div")) {
    const cls = div.getAttribute("class") || "";
    if (!cls.includes("callout") && !cls.includes("alert") && !div.getAttribute("data-callout-type")) continue;

    const calloutType =
      div.getAttribute("data-callout-type") ||
      div.getAttribute("data-alert-type") ||
      (() => {
        const titleDivs = collectElements(div, "div").filter((d) => (d.getAttribute("class") || "").includes("callout-title"));
        return titleDivs[0]?.textContent?.toLowerCase().trim() || "info";
      })();

    const content = div.textContent?.replace(/^\s*|\s*\s*$/g, "") || "";
    if (content) callouts.push({ type: calloutType, content });
  }

  // Clean up content sections
  const cleanedSections = sections.map(({ heading, content, level }) => ({
    heading,
    content: cleanContent(content),
    level,
  }));

  return {
    title,
    sections: cleanedSections,
    codeBlocks,
    images,
    callouts,
  };
}

/**
 * Extract text content between consecutive headings
 */
function extractContentBetweenHeadings(html: string): string {
  // Find all headings
  const headings = Array.from(html.matchAll(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi))
    .map(m => m[1].trim())
    .filter(t => t);

  if (headings.length <= 1) {
    return html.replace(/<[^>]+>/g, " ");
  }

  // Split content by headings and extract text
  const segments: string[] = [];
  let currentContent = "";

  headings.forEach((heading, index) => {
    if (index > 0) {
      currentContent = currentContent.trim();
      if (currentContent) {
        segments.push(currentContent);
      }
    }
  });

  const lastContent = html.slice(headings[headings.length - 1].length);
  const lastText = lastContent.trim().replace(/<[^>]+>/g, " ").trim();
  if (lastText) {
    segments.push(lastText);
  }

  return segments.join(" ");
}

/**
 * Clean up raw HTML content
 */
function cleanContent(html: string): string {
  // First extract content between headings, then clean it
  let text = extractContentBetweenHeadings(html);

  // Remove unwanted elements
  const unwantedTags = ["noscript", "iframe", "script", "style", "template", "svg", "math"];
  unwantedTags.forEach((tag) => {
    text = text.replace(new RegExp(`<${tag}[\\s\\S]*?<\\/${tag}>`, "gi"), "");
  });

  // Remove links to /en-us/ paths
  text = text.replace(/<a[^>]*href="[^"]*\/en-us\/[^"]*"[^>]*>[\s\S]*?<\/a>/gi, "");

  // Handle unordered lists
  text = text.replace(/<ul[^>]*>([\s\S]*?)<\/ul>/gi, (_match, listContent: string) => {
    const items: string[] = [];
    const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
    let liMatch;
    while ((liMatch = liRegex.exec(listContent)) !== null) {
      const itemText = liMatch[1].replace(/<[^>]+>/g, "").trim();
      if (itemText) items.push(`- ${itemText}`);
    }
    return items.join("\n");
  });

  // Handle ordered lists
  text = text.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/gi, (_match, listContent: string) => {
    const items: string[] = [];
    const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
    let liMatch;
    let index = 1;
    while ((liMatch = liRegex.exec(listContent)) !== null) {
      const itemText = liMatch[1].replace(/<[^>]+>/g, "").trim();
      if (itemText) items.push(`${index++}. ${itemText}`);
    }
    return items.join("\n");
  });

  // Strip remaining HTML tags
  text = text.replace(/<[^>]+>/g, " ");
  // Collapse whitespace
  text = text.replace(/\s+/g, " ").trim();

  return text;
}

/**
 * Convert parsed content to Markdown for display
 */
export function contentToMarkdown(parsed: ReturnType<typeof parseMicrosoftLearnContent>): string {
  let markdown = `# ${parsed.title}\n\n`;

  // Add sections
  for (const section of parsed.sections) {
    markdown += `## ${section.heading}\n\n`;
    markdown += section.content.trim().replace(/\n\s*\n/g, "\n\n");
    markdown += "\n\n";
  }

  // Add callouts
  for (const callout of parsed.callouts) {
    const typeMap: Record<string, string> = {
      warning: "⚠️",
      info: "ℹ️",
      tip: "💡",
      note: "📝",
      important: "🔴",
      caution: "🔥",
    };
    const icon = typeMap[callout.type] || "ℹ️";
    markdown += `${icon} **${callout.type.charAt(0).toUpperCase() + callout.type.slice(1)}:** ${callout.content}\n\n`;
  }

  return markdown;
}

/**
 * Alias for backwards compatibility
 */
export function parseArticleHtml(html: string): ReturnType<typeof parseMicrosoftLearnContent> {
  return parseMicrosoftLearnContent(html);
}
