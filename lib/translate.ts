// Server-only machine translation (Azure AI Translator, Text API v3.0).
// Only this file knows about the provider; switching to another service means changing this file.
//
// Env: TRANSLATOR_KEY, TRANSLATOR_REGION (e.g. germanywestcentral), optional TRANSLATOR_ENDPOINT. Server only.
// Free tier F0: 2 million characters per month; requests over the quota are refused, nothing is billed.

const ENDPOINT = `${process.env.TRANSLATOR_ENDPOINT ?? "https://api.cognitive.microsofttranslator.com"}/translate?api-version=3.0`;
const MAX_ELEMENTS = 1000; // per request (service limit)
const MAX_CHARS = 45000; // per request; the service limit is 50,000

export type Lang = "en" | "tr";

export function translationConfigured() {
  return Boolean(process.env.TRANSLATOR_KEY && process.env.TRANSLATOR_REGION);
}

/**
 * Translates a list of plain-text strings. Line breaks are kept: every non-empty line is sent as its
 * own element and the text is rebuilt with the original line structure.
 * Throws when the service is not configured or refuses the request.
 */
export async function translateTexts(texts: string[], to: Lang, from?: string): Promise<string[]> {
  const key = process.env.TRANSLATOR_KEY;
  const region = process.env.TRANSLATOR_REGION;
  if (!key || !region) throw new Error("Machine translation is not set up (TRANSLATOR_KEY / TRANSLATOR_REGION).");

  // Flatten every text into lines, remembering where each one goes
  const lines: string[] = [];
  const layout = texts.map((text) =>
    text.split("\n").map((line) => {
      if (!line.trim()) return -1;
      lines.push(line);
      return lines.length - 1;
    }),
  );

  const translated = new Array<string>(lines.length);
  let start = 0;
  while (start < lines.length) {
    // Fill a batch up to the service limits
    let end = start;
    let chars = 0;
    while (end < lines.length && end - start < MAX_ELEMENTS && chars + lines[end].length <= MAX_CHARS) {
      chars += lines[end].length;
      end++;
    }
    if (end === start) throw new Error("A single paragraph is longer than 45,000 characters.");

    const url = `${ENDPOINT}&to=${to}${from && from !== "other" ? `&from=${from}` : ""}`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Ocp-Apim-Subscription-Region": region,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify(lines.slice(start, end).map((Text) => ({ Text }))),
      cache: "no-store",
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(
        res.status === 403 || res.status === 429
          ? "The monthly translation quota is used up or the service is busy. Try again later."
          : res.status === 401
            ? "The translation key or region is wrong."
            : `Translation failed (${res.status}). ${detail.slice(0, 200)}`,
      );
    }
    const data = (await res.json()) as { translations: { text: string }[] }[];
    data.forEach((item, i) => {
      translated[start + i] = item.translations?.[0]?.text ?? lines[start + i];
    });
    start = end;
  }

  return layout.map((positions, t) =>
    positions.map((p, i) => (p === -1 ? texts[t].split("\n")[i] : translated[p])).join("\n"),
  );
}

/** The other site language. */
export function otherLang(lang: string): Lang {
  return lang === "tr" ? "en" : "tr";
}
