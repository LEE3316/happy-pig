import { NextResponse } from "next/server";

function mapDepartmentToKo(dept: string | null | undefined) {
  const d = (dept || "").trim();
  const map: Record<string, string> = {
    Acting: "배우",
    Directing: "연출",
    Camera: "촬영팀",
    Lighting: "조명팀",
    Production: "제작부",
    Art: "미술팀",
    Sound: "음향팀",
    Editing: "편집팀",
    Writing: "극본",
    Costume: "의상팀",
    Makeup: "분장팀",
    VisualEffects: "VFX",
    Crew: "스탭",
  };
  return map[d] ?? (d || "스탭");
}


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

export async function GET(_req: Request, ctx: { params: { id: string } | Promise<{ id: string }> }) {
  const { id } = await ctx.params;

  const tmdbPersonId = Number(id);
  if (!Number.isFinite(tmdbPersonId)) {
    return NextResponse.json({ ok: false, error: "id는 숫자(tmdbPersonId)여야 해." }, { status: 400 });
  }

  const r = await tmdbFetch(`/person/${tmdbPersonId}/tv_credits`);
  if (!r.ok) {
    return NextResponse.json(
      { ok: false, error: `TMDB tv_credits 실패: ${r.status} ${r.text}` },
      { status: 500 }
    );
  }

  const cast = Array.isArray(r.json?.cast) ? r.json.cast : [];
  const crew = Array.isArray(r.json?.crew) ? r.json.crew : [];

  // cast(배우) 항목
  const castWorks = cast.map((c: any) => ({
    kind: "cast" as const,
    department: "배우",
    job: "Actor",
    tmdbTvId: typeof c?.id === "number" ? c.id : null,
    titleKo: c?.name || c?.original_name || "(제목없음)",
    titleEn: c?.original_name || null,
    firstAirDate: typeof c?.first_air_date === "string" ? c.first_air_date : null,
    year:
      typeof c?.first_air_date === "string" && c.first_air_date.length >= 4
        ? Number(c.first_air_date.slice(0, 4))
        : 0,
    popularity: typeof c?.popularity === "number" ? c.popularity : null,
    episodeCount: typeof c?.episode_count === "number" ? c.episode_count : null,
    note: typeof c?.character === "string" ? c.character : null,
    sortOrder: typeof c?.order === "number" ? c.order : 0,
  }));

  // crew(스탭) 항목: department / job 그대로 사용
  const crewWorks = crew.map((c: any) => ({
    kind: "crew" as const,
    department: mapDepartmentToKo(c?.department),
    job: typeof c?.job === "string" ? c.job : "Crew",
    tmdbTvId: typeof c?.id === "number" ? c.id : null,
    titleKo: c?.name || c?.original_name || "(제목없음)",
    titleEn: c?.original_name || null,
    firstAirDate: typeof c?.first_air_date === "string" ? c.first_air_date : null,
    year:
      typeof c?.first_air_date === "string" && c.first_air_date.length >= 4
        ? Number(c.first_air_date.slice(0, 4))
        : 0,
    popularity: typeof c?.popularity === "number" ? c.popularity : null,
    episodeCount: typeof c?.episode_count === "number" ? c.episode_count : null,
    note: null as string | null,
    sortOrder: 0,
  }));

  // 합치고 정렬: 최신순 → 인기도 → cast 우선
  const works = [...castWorks, ...crewWorks].sort((a: any, b: any) => {
    if (b.year !== a.year) return b.year - a.year;
    const bp = b.popularity ?? -1;
    const ap = a.popularity ?? -1;
    if (bp !== ap) return bp - ap;
    // cast 먼저
    if (a.kind !== b.kind) return a.kind === "cast" ? -1 : 1;
    return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
  });

  return NextResponse.json({
    ok: true,
    tmdbPersonId,
    fetched: { cast: cast.length, crew: crew.length },
    works,
  });
}
