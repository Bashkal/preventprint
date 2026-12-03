// Server-only: syntax colouring for code files in the Application and code section.
import hljs from "highlight.js/lib/core";
import cpp from "highlight.js/lib/languages/cpp";
import json from "highlight.js/lib/languages/json";
import plaintext from "highlight.js/lib/languages/plaintext";
import python from "highlight.js/lib/languages/python";

hljs.registerLanguage("cpp", cpp);
hljs.registerLanguage("json", json);
hljs.registerLanguage("python", python);
hljs.registerLanguage("plaintext", plaintext);

/** One HTML string per line (spans closed at each line end), already escaped by highlight.js. */
export function highlightLines(code: string, language = "plaintext"): string[] {
  const lang = hljs.getLanguage(language) ? language : "plaintext";
  const html = hljs.highlight(code.replace(/\r\n?/g, "\n").replace(/\n$/, ""), { language: lang, ignoreIllegals: true }).value;
  // Re-open spans that cross a line break so every line is valid HTML on its own
  const lines: string[] = [];
  let open: string[] = [];
  for (const raw of html.split("\n")) {
    const line = open.join("") + raw;
    const stack = [...open];
    for (const m of raw.matchAll(/<span[^>]*>|<\/span>/g)) {
      if (m[0] === "</span>") stack.pop();
      else stack.push(m[0]);
    }
    lines.push(line + "</span>".repeat(stack.length));
    open = stack;
  }
  return lines;
}
