import { normalize, publicPage, titleVariants } from "./catalog.js";
import type { Source } from "../sources.js";

const url = new URL("https://www.culture.ru/live/movies/459/bronenosec-potemkin");

export const culture: Source = {
  id: "culture",
  async *search(input, signal) {
    if ((input.key && input.key !== "movie:643") || (input.year && input.year !== 1925)) return;
    if (!titleVariants(input).map(normalize).some(name => ["броненосец потемкин","battleship potemkin","bronenosets potyomkin"].includes(name))) return;
    const html = await publicPage(url, signal);
    if (/Пот[её]мкин/i.test(html) && html.includes("/459/bronenosec-potemkin")) {
      yield { source: "culture", name: "Культура.РФ", title: "Броненосец Потёмкин", url: url.href,
        access: "free", country: "RU", year: 1925 };
    }
  },
};
