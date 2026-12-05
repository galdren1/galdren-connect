import { normalize, publicPage, titleVariants } from "./catalog.js";
import type { Source } from "../sources.js";
import type { Request } from "../protocol.js";

const origin = "https://www.mosfilm.ru";

function filmField(html: string, label: string) {
  return html.match(new RegExp(">" + label + ":</span>\\s*<span[^>]*>([^<]+)<\\/span>", "i"))?.[1]?.trim();
}

export function readMosfilmFilm(html: string, input: Request) {
  const title = html.match(/<h1[^>]*class="lead-movie__title[^"]*"[^>]*>([^<]+)/i)?.[1]?.trim()
    .replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&nbsp;/g, " ");
  const year = Number(filmField(html, "Дата выхода"));
  const minutes = Number(filmField(html, "Длительность")?.match(/^\d+/)?.[0]);
  const watch = /<button[^>]+data-btn-modal="modal-movie-\d+"[^>]*>[^]*?<\/button>/gi;
  if (!title || !year || ![...html.matchAll(watch)].some(([button]) => /Смотреть фильм/i.test(button))) return null;
  if (!titleVariants(input).some(name => normalize(name) === normalize(title))) return null;
  if (input.year && year !== input.year) return null;
  if (input.minutes && minutes && Math.abs(input.minutes - minutes) > 15) return null;
  const director = html.match(/>Режиссёры?:<\/span>\s*<span[^>]*>\s*<span>([^<]+)/i)?.[1];
  if (input.director && director && /^[а-яё .-]+$/i.test(input.director)) {
    const credits = new Set(normalize(director).split(" "));
    if (!normalize(input.director).split(" ").some(name => name.length >= 4 && credits.has(name))) return null;
  }
  return { title, year, minutes: minutes || undefined };
}

export const mosfilm: Source = {
  id: "mosfilm",
  async *search(input, signal) {
    // The catalog's full-film link does not identify individual episodes.
    if (input.key?.startsWith("tv:")) return;
    const queries = [...new Set(titleVariants(input))].sort((a,b) => Number(/[а-яё]/i.test(b)) - Number(/[а-яё]/i.test(a)));
    const seen = new Set<string>();
    let failed = false;
    for (const query of queries.slice(0,2)) {
      const url = new URL("/search/", origin);
      url.searchParams.set("search", query);
      const html = await publicPage(url, signal);
      const candidates = [...new Set([...html.matchAll(/href="(\/cinema\/films\/[a-z\d-]+\/)"/g)].map(match => match[1]!))];
      let found = false;
      for (const path of candidates.filter(path => !seen.has(path)).slice(0,4)) {
        seen.add(path);
        const detail = new URL(path, origin);
        try {
          const film = readMosfilmFilm(await publicPage(detail, signal), input);
          if (film) {
            found = true;
            yield { source: "mosfilm", name: "Мосфильм", url: detail.href, access: "free", country: "RU", ...film };
          }
        } catch {
          signal.throwIfAborted();
          failed = true;
        }
      }
      if (found) return;
    }
    if (failed) throw new Error("Часть страниц Мосфильма недоступна");
  },
};
