import type { Request } from "../protocol.js";

export const normalize = (text: string) => text.normalize("NFKC").toLocaleLowerCase("ru")
  .replace(/ё/g,"е").replace(/[^\p{L}\p{N}]+/gu," ").trim();

export function titleVariants(input: Request) {
  return [input.title, input.original ?? "", ...input.aliases ?? []].map(name => name.trim()).filter(Boolean);
}

export async function publicPage(url: URL, signal: AbortSignal) {
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
    credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
  });
  if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) {
    throw new Error("Страница каталога недоступна");
  }
  return response.text();
}
