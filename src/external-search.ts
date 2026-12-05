const providers = [
  { name: "VK Видео", origin: "https://vkvideo.ru", path: "/search", field: "q" },
  { name: "RUTUBE", origin: "https://rutube.ru", path: "/search/", field: "query" },
  { name: "YouTube", origin: "https://www.youtube.com", path: "/results", field: "search_query" },
] as const;

export function externalSearch(title: string, year?: number) {
  const query = [title.trim(), year].filter(Boolean).join(" ");
  return providers.map(({ name, origin, path, field }) => {
    const url = new URL(path, origin);
    url.searchParams.set(field, query);
    return { name, url: url.href };
  });
}
