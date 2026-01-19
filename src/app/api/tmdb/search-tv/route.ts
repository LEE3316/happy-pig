import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const token = process.env.TMDB_READ_TOKEN;
  if (!token) {
    return NextResponse.json(
      { error: "TMDB_READ_TOKEN is missing in .env" },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim();
  if (!q) {
    return NextResponse.json({ error: "Missing query param: q" }, { status: 400 });
  }

  const url = new URL("https://api.themoviedb.org/3/search/tv");
  url.searchParams.set("query", q);
  url.searchParams.set("language", "ko-KR");
  url.searchParams.set("include_adult", "false");

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    return NextResponse.json(
      { error: "TMDB request failed", status: res.status, details: text.slice(0, 500) },
      { status: 502 }
    );
  }

  const data = await res.json();
  const results = (data.results ?? []).map((item: any) => ({
    id: item.id,
    name: item.name,
    original_name: item.original_name,
    first_air_date: item.first_air_date,
    popularity: item.popularity,
    overview: item.overview,
  }));

  return NextResponse.json({ query: q, results });
}
