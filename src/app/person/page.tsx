"use client";

import { useEffect, useState } from "react";

type TmdbPerson = {
  tmdbPersonId: number | null;
  name: string;
  knownForDepartment: string | null;
  popularity: number | null;
  profilePath: string | null;
};

type PersonSearchRes = {
  ok: boolean;
  q: string;
  results: TmdbPerson[];
  count: number;
  error?: string;
};

type TvWork = {
  kind: "cast" | "crew";
  department: string;
  job: string;
  tmdbTvId: number | null;
  titleKo: string;
  titleEn: string | null;
  firstAirDate: string | null;
  year: number;
  popularity: number | null;
  episodeCount: number | null;
  note: string | null;
  sortOrder: number;
};

type TvCreditsRes = {
  ok: boolean;
  tmdbPersonId: number;
  fetched: { cast: number; crew: number };
  works: TvWork[];
  error?: string;
};

export default function PersonSearchTmdbPage() {
  const [q, setQ] = useState("");
  const [loadingPeople, setLoadingPeople] = useState(false);
  const [people, setPeople] = useState<TmdbPerson[]>([]);
  const [peopleError, setPeopleError] = useState<string | null>(null);

  const [selected, setSelected] = useState<TmdbPerson | null>(null);

  const [loadingWorks, setLoadingWorks] = useState(false);
  const [works, setWorks] = useState<TvWork[]>([]);
  const [worksError, setWorksError] = useState<string | null>(null);

  useEffect(() => {
    const keyword = q.trim();
    if (!keyword) {
      setPeople([]);
      setSelected(null);
      setWorks([]);
      setPeopleError(null);
      setWorksError(null);
      return;
    }

    const controller = new AbortController();

    const run = async () => {
      try {
        setLoadingPeople(true);
        setPeopleError(null);

        const res = await fetch(`/api/tmdb/person/search?q=${encodeURIComponent(keyword)}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const data = (await res.json()) as PersonSearchRes;

        if (!res.ok || !data.ok) {
          throw new Error(data.error || `TMDB 검색 실패: ${res.status} ${res.statusText}`);
        }

        setPeople(Array.isArray(data.results) ? data.results : []);
        setSelected(null);
        setWorks([]);
        setWorksError(null);
      } catch (e: any) {
        if (e?.name === "AbortError") return;
        setPeople([]);
        setSelected(null);
        setWorks([]);
        setPeopleError(e?.message ?? "알 수 없는 에러");
      } finally {
        setLoadingPeople(false);
      }
    };

    const t = setTimeout(run, 300);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [q]);

  const loadWorks = async (p: TmdbPerson) => {
    if (!p.tmdbPersonId) return;
    try {
      setSelected(p);
      setLoadingWorks(true);
      setWorks([]);
      setWorksError(null);

      const res = await fetch(`/api/tmdb/person/${p.tmdbPersonId}/tv_credits`, { cache: "no-store" });
      const data = (await res.json()) as TvCreditsRes;

      if (!res.ok || !data.ok) {
        throw new Error(data.error || `tv_credits 실패: ${res.status} ${res.statusText}`);
      }

      setWorks(Array.isArray(data.works) ? data.works : []);
    } catch (e: any) {
      setWorks([]);
      setWorksError(e?.message ?? "알 수 없는 에러");
    } finally {
      setLoadingWorks(false);
    }
  };

  return (
    <div style={{ maxWidth: 1020, margin: "0 auto", padding: 16 }}>
      <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 12 }}>
        드라마 스탭 검색
      </h1>

      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="예) 조명 / 촬영 / 연출 스탭 이름"
        style={{
          width: "100%",
          padding: 12,
          border: "1px solid #ccc",
          borderRadius: 10,
          marginBottom: 12,
        }}
      />

      <div style={{ display: "grid", gridTemplateColumns: "360px 1fr", gap: 16 }}>
        <div style={{ border: "1px solid #eee", borderRadius: 12, padding: 12 }}>
          <div style={{ fontWeight: 800, marginBottom: 8 }}>검색결과</div>

          {loadingPeople && <div style={{ fontSize: 14 }}>검색 중...</div>}
          {peopleError && (
            <div style={{ padding: 10, border: "1px solid #f99", borderRadius: 10, fontSize: 13 }}>
              에러: {peopleError}
            </div>
          )}

          {!loadingPeople && !peopleError && q.trim() && people.length === 0 && (
            <div style={{ fontSize: 14, opacity: 0.8 }}>검색 결과가 없습니다</div>
          )}

          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {people.map((p, idx) => {
              const isSelected = selected?.tmdbPersonId === p.tmdbPersonId;
              return (
                <li key={`${p.tmdbPersonId}-${idx}`} style={{ marginBottom: 8 }}>
                  <button
                    onClick={() => loadWorks(p)}
                    disabled={!p.tmdbPersonId}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      padding: 10,
                      borderRadius: 10,
                      border: isSelected ? "2px solid #111" : "1px solid #ddd",
                      background: "white",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ fontWeight: 800 }}>{p.name}</div>
                    <div style={{ fontSize: 12, opacity: 0.8, marginTop: 2 }}>
                      tmdbPersonId: {p.tmdbPersonId ?? "-"} / dept: {p.knownForDepartment ?? "-"} / pop:{" "}
                      {p.popularity ?? "-"}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div style={{ border: "1px solid #eee", borderRadius: 12, padding: 12 }}>
          <div style={{ fontWeight: 800, marginBottom: 8 }}> 필모그래피 </div>

          {!selected && <div style={{ fontSize: 14, opacity: 0.8 }}>검색결과에서 선택해주세요</div>}

          {selected && (
            <div style={{ fontSize: 14, marginBottom: 10 }}>
              선택됨: <b>{selected.name}</b> (tmdbPersonId: {selected.tmdbPersonId})
            </div>
          )}

          {loadingWorks && <div style={{ fontSize: 14 }}>가져오는 중...</div>}
          {worksError && (
            <div style={{ padding: 10, border: "1px solid #f99", borderRadius: 10, fontSize: 13 }}>
              에러: {worksError}
            </div>
          )}

          {!loadingWorks && selected && !worksError && works.length === 0 && (
            <div style={{ fontSize: 14, opacity: 0.8 }}>등록된 작품이 없습니다</div>
          )}

          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {works.map((w, idx) => (
              <li
                key={`${w.kind}-${w.tmdbTvId}-${idx}`}
                style={{
                  padding: 12,
                  border: "1px solid #eee",
                  borderRadius: 12,
                  marginBottom: 10,
                }}
              >
                <div style={{ fontWeight: 900 }}>
                  {w.titleKo} {w.year ? `(${w.year})` : ""}
                </div>

                <div style={{ fontSize: 13, opacity: 0.9, marginTop: 4 }}>
                  <b>{w.department}</b> / {w.job} {w.kind === "cast" ? "(출연)" : "(스탭)"}
                  {w.episodeCount != null ? ` / ep: ${w.episodeCount}` : ""}
                  {w.note ? ` / note: ${w.note}` : ""}
                </div>

                <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>
                  tmdbTvId: {w.tmdbTvId ?? "-"}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
