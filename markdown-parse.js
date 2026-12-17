// @ts-check
// Parse a small, safe subset of Markdown into JSON tokens the page renders with DOM nodes.

/**
 * @typedef {{ type: "text", text: string }
 *   | { type: "code", text: string }
 *   | { type: "strong", children: Inline[] }
 *   | { type: "em", children: Inline[] }
 *   | { type: "link", url: string, children: Inline[] }} Inline
 * @typedef {{ type: "heading", level: number, children: Inline[] }
 *   | { type: "paragraph", children: Inline[] }
 *   | { type: "list", ordered: boolean, items: { checked: boolean | null, children: Inline[] }[] }
 *   | { type: "code", lang: string, text: string }
 *   | { type: "blockquote", children: Block[] }
 *   | { type: "hr" }} Block
 */

/** @param {string} source @returns {Inline[]} */
export function parseInline(source) {
  const text = String(source ?? "");
  /** @type {Inline[]} */
  const out = [];
  let buffer = "";
  const flush = () => {
    if (buffer) { out.push({ type: "text", text: buffer }); buffer = ""; }
  };
  for (let index = 0; index < text.length;) {
    const rest = text.slice(index);
    if (rest.startsWith("`")) {
      const end = text.indexOf("`", index + 1);
      if (end > index + 1) {
        flush();
        out.push({ type: "code", text: text.slice(index + 1, end) });
        index = end + 1;
        continue;
      }
    }
    if (rest.startsWith("**") || rest.startsWith("__")) {
      const marker = rest.slice(0, 2);
      const end = text.indexOf(marker, index + 2);
      if (end > index + 2) {
        flush();
        out.push({ type: "strong", children: parseInline(text.slice(index + 2, end)) });
        index = end + 2;
        continue;
      }
    }
    if (rest.startsWith("*") || rest.startsWith("_")) {
      const marker = rest[0];
      const end = text.indexOf(marker, index + 1);
      if (end > index + 1 && !/\s/.test(text[index + 1] ?? "")) {
        flush();
        out.push({ type: "em", children: parseInline(text.slice(index + 1, end)) });
        index = end + 1;
        continue;
      }
    }
    if (rest.startsWith("[")) {
      const close = rest.indexOf("](");
      if (close > 0) {
        const end = rest.indexOf(")", close + 2);
        if (end > close + 2) {
          flush();
          const label = rest.slice(1, close);
          const url = rest.slice(close + 2, end);
          out.push({ type: "link", url, children: parseInline(label) });
          index += end + 1;
          continue;
        }
      }
    }
    if (rest.startsWith("\\") && index + 1 < text.length) {
      buffer += text[index + 1];
      index += 2;
      continue;
    }
    buffer += text[index];
    index += 1;
  }
  flush();
  return out;
}

const BULLET = /^\s*[-*+]\s+(.*)$/;
const ORDERED = /^\s*(\d+)[.)]\s+(.*)$/;
const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const FENCE = /^\s*```(.*)$/;
const HR = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const TASK = /^\[([ xX])\]\s+(.*)$/;

/** @param {string} source @returns {Block[]} */
export function parseMarkdown(source) {
  const lines = String(source ?? "").replace(/\r\n?/g, "\n").split("\n");
  /** @type {Block[]} */
  const blocks = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index += 1; continue; }
    const fence = FENCE.exec(line);
    if (fence) {
      const lang = fence[1].trim();
      const body = [];
      index += 1;
      while (index < lines.length && !/^\s*```/.test(lines[index])) { body.push(lines[index]); index += 1; }
      if (index < lines.length) index += 1;
      blocks.push({ type: "code", lang, text: body.join("\n") });
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({ type: "heading", level: heading[1].length, children: parseInline(heading[2]) });
      index += 1;
      continue;
    }
    if (HR.test(line)) { blocks.push({ type: "hr" }); index += 1; continue; }
    if (/^\s*>/.test(line)) {
      const body = [];
      while (index < lines.length && /^\s*>/.test(lines[index])) { body.push(lines[index].replace(/^\s*>\s?/, "")); index += 1; }
      blocks.push({ type: "blockquote", children: parseMarkdown(body.join("\n")) });
      continue;
    }
    const bullet = BULLET.exec(line);
    const ordered = ORDERED.exec(line);
    if (bullet || ordered) {
      const isOrdered = Boolean(ordered && !bullet);
      const pattern = isOrdered ? ORDERED : BULLET;
      /** @type {{checked: boolean | null, children: Inline[]}[]} */
      const items = [];
      while (index < lines.length) {
        const found = pattern.exec(lines[index]);
        if (!found) break;
        const body = isOrdered ? found[2] : found[1];
        const task = TASK.exec(body);
        if (task) items.push({ checked: task[1] !== " ", children: parseInline(task[2]) });
        else items.push({ checked: null, children: parseInline(body) });
        index += 1;
      }
      blocks.push({ type: "list", ordered: isOrdered, items });
      continue;
    }
    const paragraph = [];
    while (index < lines.length && lines[index].trim()
      && !HEADING.test(lines[index]) && !FENCE.test(lines[index]) && !HR.test(lines[index])
      && !BULLET.test(lines[index]) && !ORDERED.test(lines[index]) && !/^\s*>/.test(lines[index])) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    if (paragraph.length) blocks.push({ type: "paragraph", children: parseInline(paragraph.join("\n")) });
    else index += 1;
  }
  return blocks;
}
