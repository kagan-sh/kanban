// @ts-check
// Render Markdown tokens as DOM nodes, using textContent for every piece of page text.
import { parseMarkdown } from "../markdown-parse.js";

/** @param {any[]} tokens @param {(url: string) => void} [onLink] */
function inlineNodes(tokens, onLink) {
  const nodes = [];
  for (const token of tokens) {
    if (token.type === "text") nodes.push(document.createTextNode(token.text));
    else if (token.type === "code") {
      const code = document.createElement("code");
      code.textContent = token.text;
      nodes.push(code);
    } else if (token.type === "strong" || token.type === "em") {
      const node = document.createElement(token.type === "strong" ? "strong" : "em");
      for (const child of inlineNodes(token.children, onLink)) node.append(child);
      nodes.push(node);
    } else if (token.type === "link") {
      const link = document.createElement("a");
      link.href = "#";
      link.className = "md-link";
      if (/^https?:\/\//i.test(token.url)) {
        link.dataset.mdUrl = token.url;
        link.title = token.url;
        link.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          if (onLink) onLink(token.url);
        });
      }
      for (const child of inlineNodes(token.children, onLink)) link.append(child);
      nodes.push(link);
    }
  }
  return nodes;
}

/** @param {any[]} blocks @param {(url: string) => void} [onLink] */
function blockNodes(blocks, onLink) {
  const nodes = [];
  for (const block of blocks) {
    if (block.type === "heading") {
      const level = Math.min(6, Math.max(1, block.level));
      const heading = document.createElement(`h${level}`);
      for (const child of inlineNodes(block.children, onLink)) heading.append(child);
      nodes.push(heading);
    } else if (block.type === "paragraph") {
      const paragraph = document.createElement("p");
      for (const child of inlineNodes(block.children, onLink)) paragraph.append(child);
      nodes.push(paragraph);
    } else if (block.type === "list") {
      const list = document.createElement(block.ordered ? "ol" : "ul");
      for (const item of block.items) {
        const row = document.createElement("li");
        if (item.checked !== null) {
          row.className = "md-task";
          const box = document.createElement("input");
          box.type = "checkbox";
          box.disabled = true;
          box.checked = item.checked;
          box.setAttribute("aria-label", item.checked ? "Done" : "Not done");
          row.append(box);
        }
        for (const child of inlineNodes(item.children, onLink)) row.append(child);
        list.append(row);
      }
      nodes.push(list);
    } else if (block.type === "code") {
      const pre = document.createElement("pre");
      const code = document.createElement("code");
      code.textContent = block.text;
      if (block.lang) code.dataset.lang = block.lang;
      pre.append(code);
      nodes.push(pre);
    } else if (block.type === "blockquote") {
      const quote = document.createElement("blockquote");
      for (const child of blockNodes(block.children, onLink)) quote.append(child);
      nodes.push(quote);
    } else if (block.type === "hr") {
      nodes.push(document.createElement("hr"));
    }
  }
  return nodes;
}

/** @param {string} text @param {(url: string) => void} [onLink] */
export function markdownView(text, onLink) {
  const article = document.createElement("div");
  article.className = "kagan-markdown";
  const source = String(text ?? "");
  if (!source.trim()) return article;
  for (const node of blockNodes(parseMarkdown(source), onLink)) article.append(node);
  return article;
}
