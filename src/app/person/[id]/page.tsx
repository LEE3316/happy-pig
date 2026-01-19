import Link from "next/link";
import ImportTmdbButton from "./ImportTmdbButton";

type Credit = {
  creditId: string;
  department: string;
  job: string;
  roleSlug: string;
  sortOrder: number;
  episodeCount: number | null;
  note: string | null;
};

type WorkWithCredits = {
  id: string;
  tmdbTvId: number | null;
  titleKo: string;
  titleEn: string | null;
  year: number;
  type: string;
  firstAirDate: string | null;
  popularity: number | null;
  credits: Credit[];
};

type FilmographyResponse = {
  ok: boolean;
  person?: {
    id: string;
    tmdbPersonId: number | null;
    nameKo: string;
    nameEn: string | null;
    popularity: number | null;
  };
  filmography?: WorkWithCredits[];
  counts?: { works: number; credits: number };
  error?: string;
};

function getBaseUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;

  const vercel = process.env.VERCEL_URL;
  if (vercel) return vercel.startsWith("http") ? vercel : `https://${vercel}`;

  return "http://localhost:3000";
}

async function fetchFilmography(id: string): Promise<FilmographyResponse> {
  const base = getBaseUrl();
  const url = `${base}/api/person/${encodeURIComponent(id)}/filmography`;

  const res = await fetch(url, { cache: "no-store" });
  const data = (await res.json().catch(() => ({}))) as FilmographyResponse;

  if (!res.ok || !data.ok) {
    return {
      ok: false,
      error: data.error || `필모 API 실패: ${res.status} ${res.statusText}`,
    };
  }
  return data;
}

// ✅ Next 최신 버전에서 params가 Promise로 올 수 있어서 Promise까지 허용
export default async function PersonDetailPage({
  params,
}: {
  params: { id: string } | Promise<{ id: string }>;
}) {
  const resolvedParams = await params; // ✅ 핵심
  const id = resolvedParams.id;

  const data = await fetchFilmography(id);

  if (!data.ok || !data.person) {
    return (
      <div style={{ maxWidth: 860, margin: "0 auto", padding: 16 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 12 }}>인물 상세</h1>
        <div style={{ padding: 12, border: "1px solid #f99", borderRadius: 8 }}>
          에러: {data.error || "알 수 없는 에러"}
        </div>

        <div style={{ marginTop: 12 }}>
          <Link href="/person">← 검색으로</Link>
        </div>
      </div>
    );
  }

  const person = data.person;
  const list = Array.isArray(data.filmography) ? data.filmography : [];
  const worksCount = data.counts?.works ?? list.length;
  const creditsCount =
    data.counts?.credits ??
    list.reduce((acc, w) => acc + (Array.isArray(w.credits) ? w.credits.length : 0), 0);

  const sorted = [...list].sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year;
    const bp = b.popularity ?? -1;
    const ap = a.popularity ?? -1;
    return bp - ap;
  });

  return (
    <div style={{ maxWidth: 860, margin: "0 auto", padding: 16 }}>
      <div style={{ marginBottom: 12 }}>
        <Link href="/person">← 검색으로</Link>
      </div>

      <h1 style={{ fontSize: 26, fontWeight: 900, marginBottom: 6 }}>{person.nameKo}</h1>
      <div style={{ fontSize: 14, opacity: 0.85, marginBottom: 16 }}>
        UUID: {person.id} / TMDB: {person.tmdbPersonId ?? "-"} / Works: {worksCount} / Credits:{" "}
        {creditsCount}
      </div>
      
      <div style={{ marginBottom: 16 }}>
        <ImportTmdbButton personId={person.id} />
      </div>

      {sorted.length === 0 ? (
        <div style={{ padding: 12, border: "1px solid #ddd", borderRadius: 8 }}>
          저장된 필모그래피가 없어요. (import를 먼저 실행해야 할 수 있어)
        </div>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {sorted.map((w) => (
            <li
              key={w.id}
              style={{
                padding: 12,
                border: "1px solid #eee",
                borderRadius: 10,
                marginBottom: 12,
              }}
            >
              <div style={{ fontWeight: 800, fontSize: 16 }}>
                {w.titleKo}{" "}
                <span style={{ fontWeight: 500, opacity: 0.8 }}>
                  {w.year ? `(${w.year})` : ""}
                </span>
              </div>

              <div style={{ fontSize: 13, opacity: 0.85, marginTop: 4 }}>
                type: {w.type} / tmdbTvId: {w.tmdbTvId ?? "-"}
                {w.firstAirDate ? ` / firstAirDate: ${w.firstAirDate.slice(0, 10)}` : ""}
                {typeof w.popularity === "number" ? ` / popularity: ${w.popularity}` : ""}
              </div>

              <div style={{ marginTop: 10 }}>
                {(w.credits ?? []).length === 0 ? (
                  <div style={{ fontSize: 13, opacity: 0.75 }}>크레딧 없음</div>
                ) : (
                  <ul style={{ margin: 0, paddingLeft: 16 }}>
                    {w.credits.map((c) => (
                      <li key={c.creditId} style={{ fontSize: 14, marginBottom: 2 }}>
                        <b>{c.department}</b> / {c.job}
                        {c.episodeCount != null ? ` / ep: ${c.episodeCount}` : ""}
                        {c.note ? ` / note: ${c.note}` : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
