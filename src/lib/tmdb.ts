// src/lib/tmdb.ts

const TMDB_BASE_URL = "https://api.themoviedb.org/3";

export async function tmdbFetch<T>(
  path: string,
  init?: RequestInit
): Promise<T> {
  const bearer = process.env.TMDB_BEARER_TOKEN;
  const apiKey = process.env.TMDB_API_KEY;

  const url = new URL(TMDB_BASE_URL + path);

  // Bearer 토큰이 없으면 api_key 방식 사용
  if (!bearer && apiKey) {
    url.searchParams.set("api_key", apiKey);
  }

  const res = await fetch(url.toString(), {
    ...init,
    headers: {
      ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `TMDB API Error ${res.status}: ${res.statusText} ${text}`
    );
  }

  return res.json() as Promise<T>;
}
