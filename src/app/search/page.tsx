// src/app/search/page.tsx
type SearchParams = { q?: string };

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { q } = await searchParams;
  const query = (q ?? "").trim();

  let data: any = null;
  let error: string | null = null;

  if (query) {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000"}/api/tmdb/search-tv?q=${encodeURIComponent(
        query
      )}`,
      { cache: "no-store" }
    );
    data = await res.json();
    if (!res.ok) error = data?.error ?? "검색 실패";
  }

  return (
    <main style={{ padding: 24, fontFamily: "system-ui" }}>
      <a href="/" style={{ color: "#0070f3" }}>
        ← 돌아가기
      </a>

      <h1 style={{ fontSize: 20, fontWeight: 700, marginTop: 12 }}>
        검색 결과
      </h1>

      <div style={{ marginTop: 12 }}>
        <b>검색어:</b> {query || "(없음)"}
      </div>

      {!query && (
        <p style={{ marginTop: 12, color: "#666" }}>
          검색어가 없어요. 뒤로 가서 입력해줘.
        </p>
      )}

      {error && (
        <p style={{ marginTop: 12, color: "crimson" }}>
          에러: {error}
        </p>
      )}

      {data?.results?.length ? (
        <ul style={{ marginTop: 16, paddingLeft: 18 }}>
          {data.results.map((item: any) => (
            <li key={item.id} style={{ marginBottom: 10 }}>
              <div style={{ fontWeight: 600 }}>
                {item.name}{" "}
                <span style={{ color: "#666", fontWeight: 400 }}>
                  (id: {item.id})
                </span>
              </div>
              <div style={{ color: "#666", fontSize: 14 }}>
                first_air_date: {item.first_air_date || "-"}
              </div>
              <a
                href={`/tv/${item.id}`}
                style={{ color: "#0070f3", fontSize: 14 }}
              >
                상세 보기 →
              </a>
            </li>
          ))}
        </ul>
      ) : query && !error ? (
        <p style={{ marginTop: 16, color: "#666" }}>결과가 없어요.</p>
      ) : null}
    </main>
  );
}
