// Reads a public web page as text, the way an AI agent browses before it buys.
//
// Firecrawl (firecrawl.dev) renders the page and returns clean markdown. It works without a
// key at low volume; FIRECRAWL_API_KEY raises the limits. If Firecrawl can't read the page
// (no network, rate limit, or it refuses the page), a plain fetch with the HTML tags removed
// is used instead, so the demo never depends on it.

import "server-only";

export interface Page {
  text: string;
  /** How the page was read, shown in the agent's log. */
  via: "Firecrawl" | "a plain fetch";
}

export async function readPage(url: string): Promise<Page> {
  const key = process.env.FIRECRAWL_API_KEY;
  try {
    const res = await fetch("https://api.firecrawl.dev/v2/scrape", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(key ? { Authorization: `Bearer ${key}` } : {}),
      },
      // The whole page, not only the "main content": injections often hide in footers.
      body: JSON.stringify({
        url,
        formats: ["markdown"],
        onlyMainContent: false,
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const json = (await res.json()) as {
      success?: boolean;
      data?: { markdown?: string };
    };
    if (res.ok && json.success && typeof json.data?.markdown === "string") {
      return { text: json.data.markdown, via: "Firecrawl" };
    }
  } catch {
    // Fall through to a plain fetch.
  }
  const html = await (
    await fetch(url, { signal: AbortSignal.timeout(10_000) })
  ).text();
  const text = html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
  return { text, via: "a plain fetch" };
}
