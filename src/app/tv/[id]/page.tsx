// src/app/tv/[id]/page.tsx
import SaveCreditsButton from "./SaveCreditsButton";
type CreditsLike = {
  cast?: any[];
  crew?: any[];
  // 혹시 감싸져 있을 경우 대비
  data?: { cast?: any[]; crew?: any[] };
  results?: { cast?: any[]; crew?: any[] };
};

export default async function TvDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const base = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";
  const res = await fetch(`${base}/api/tmdb/tv/${id}/credits`, {
    cache: "no-store",
  });

  const raw = (await res.json()) as CreditsLike;

  if (!res.ok) {
    return (
      <main style={{ padding: 24, fontFamily: "system-ui" }}>
        <a href="/" style={{ color: "#0070f3" }}>
          ← 홈으로
        </a>
        <h1 style={{ marginTop: 12 }}>TV Credits</h1>
        <p style={{ color: "crimson" }}>
          API 에러: {(raw as any)?.error ?? "Unknown error"}
        </p>
      </main>
    );
  }

  // ✅ 어떤 형태로 오든 cast/crew를 안전하게 추출
  const cast = (raw.cast ?? raw.data?.cast ?? raw.results?.cast ?? []) as any[];
  const crew = (raw.crew ?? raw.data?.crew ?? raw.results?.crew ?? []) as any[];

  return (
    <main style={{ padding: 24, fontFamily: "system-ui" }}>
      <a href="/" style={{ color: "#0070f3" }}>
        ← 홈으로
      </a>

      <h1 style={{ fontSize: 20, fontWeight: 700, marginTop: 12 }}>
        TV Credits (TMDB id: {id})
      </h1>
      <SaveCreditsButton tvId={id} />


      {/* ✅ 디버그용: 지금 JSON이 어떤 모양인지 화면에 찍기 */}
      <details style={{ marginTop: 12 }}>
        <summary style={{ cursor: "pointer" }}>디버그: API 응답 형태 보기</summary>
        <pre
          style={{
            marginTop: 8,
            padding: 12,
            background: "#f6f6f6",
            borderRadius: 8,
            overflow: "auto",
          }}
        >
          {JSON.stringify(raw, null, 2)}
        </pre>
      </details>

      <div style={{ marginTop: 16, display: "flex", gap: 24, flexWrap: "wrap" }}>
        <section style={{ minWidth: 320 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700 }}>
            Cast (상위 20명) — {cast.length}명
          </h2>
          <ul style={{ paddingLeft: 18 }}>
            {cast.slice(0, 20).map((c) => (
              <li key={c.credit_id ?? `${c.id}-${c.name}`}>
                {c.name} — {c.character ?? "-"}
              </li>
            ))}
          </ul>
        </section>

        <section style={{ minWidth: 320 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700 }}>
            Crew (상위 20명) — {crew.length}명
          </h2>
          <ul style={{ paddingLeft: 18 }}>
            {crew.slice(0, 20).map((c) => (
              <li key={c.credit_id ?? `${c.id}-${c.name}`}>
                {c.name} — {c.job ?? "-"}{" "}
                <span style={{ color: "#666" }}>({c.department ?? "-"})</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}


