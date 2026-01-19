import { NextResponse } from "next/server";

async function tmdbFetch(path: string) {
  const token = process.env.TMDB_READ_TOKEN || process.env.TMDB_ACCESS_TOKEN;
  const apiKey = process.env.TMDB_API_KEY;

  const base = `https://api.themoviedb.org/3${path}`;
  const url = apiKey
    ? `${base}${base.includes("?") ? "&" : "?"}api_key=${apiKey}&language=ko-KR`
    : `${base}${base.includes("?") ? "&" : "?"}language=ko-KR`;

  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return { ok: false as const, status: res.status, text };
  }
  const json = await res.json();
  return { ok: true as const, json };
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();

  if (!q) {
    return NextResponse.json({ ok: true, q, results: [], count: 0 });
  }

  const r = await tmdbFetch(`/search/person?query=${encodeURIComponent(q)}&page=1&include_adult=false`);
  if (!r.ok) {
    return NextResponse.json(
      { ok: false, error: `TMDB person search 실패: ${r.status} ${r.text}` },
      { status: 500 }
    );
  }

  const results = Array.isArray(r.json?.results) ? r.json.results : [];
  const simplified = results.slice(0, 10).map((p: any) => ({
    tmdbPersonId: typeof p?.id === "number" ? p.id : null,
    name: typeof p?.name === "string" ? p.name : "",
    knownForDepartment: typeof p?.known_for_department === "string" ? p.known_for_department : null,
    popularity: typeof p?.popularity === "number" ? p.popularity : null,
    profilePath: typeof p?.profile_path === "string" ? p.profile_path : null,
  }));

  return NextResponse.json({ ok: true, q, results: simplified, count: simplified.length });
}
