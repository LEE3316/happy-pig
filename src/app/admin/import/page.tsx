"use client";

import { useState } from "react";

type ImportResult = {
  ok: boolean;
  error?: string;

  fileName?: string;
  rows?: number;
  processed?: number;

  createdPeople?: number;
  createdWorks?: number;
  createdRoles?: number;
  createdCredits?: number;
  updatedCredits?: number;

  errors?: { row: number; error: string }[];
};

export default function AdminImportPage() {
  const [token, setToken] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  const upload = async () => {
    if (!file) {
      setResult({ ok: false, error: "CSV 파일을 선택해줘." });
      return;
    }
    if (!token.trim()) {
      setResult({ ok: false, error: "관리자 토큰(ADMIN_TOKEN)을 입력해줘." });
      return;
    }

    try {
      setLoading(true);
      setResult(null);

      const fd = new FormData();
      fd.append("file", file);

      const res = await fetch("/api/admin/import/csv", {
        method: "POST",
        headers: { "x-admin-token": token.trim() },
        body: fd,
      });

      const data = (await res.json().catch(() => ({}))) as ImportResult;

      if (!res.ok || !data.ok) {
        setResult({ ok: false, error: data.error || `업로드 실패: ${res.status} ${res.statusText}` });
        return;
      }

      setResult(data);
    } catch (e: any) {
      setResult({ ok: false, error: e?.message ?? "알 수 없는 에러" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 16 }}>
      <h1 style={{ fontSize: 22, fontWeight: 900, marginBottom: 12 }}>관리자 CSV 업로드</h1>

      <div style={{ marginBottom: 10, fontSize: 14, opacity: 0.85 }}>
        CSV 한 파일로 Person/Work/Role/Credit을 <b>업서트</b>합니다.
      </div>

      <div style={{ display: "grid", gap: 10, marginBottom: 14 }}>
        <label style={{ display: "grid", gap: 6 }}>
          <span style={{ fontWeight: 700 }}>관리자 토큰 (ADMIN_TOKEN)</span>
          <input
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="예: my-super-secret-admin-token"
            style={{ padding: 10, border: "1px solid #ccc", borderRadius: 10 }}
          />
        </label>

        <label style={{ display: "grid", gap: 6 }}>
          <span style={{ fontWeight: 700 }}>CSV 파일</span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>

        <button
          onClick={upload}
          disabled={loading}
          style={{
            padding: "10px 12px",
            borderRadius: 10,
            border: "1px solid #ddd",
            fontWeight: 800,
            cursor: loading ? "not-allowed" : "pointer",
            width: 220,
          }}
        >
          {loading ? "업로드 중..." : "업로드 & 반영"}
        </button>
      </div>

      <div style={{ padding: 12, border: "1px solid #eee", borderRadius: 12, marginBottom: 14 }}>
        <div style={{ fontWeight: 800, marginBottom: 8 }}>CSV 컬럼 예시</div>
        <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: 12 }}>
{`personNameKo,tmdbPersonId,workTitleKo,tmdbTvId,year,type,firstAirDate,department,job,episodeCount,note,sortOrder
이병헌,25002,미스터 션샤인,75820,2018,tv,2018-07-07,Acting,Actor,24,Eugene Choi,0
홍길동,,어떤 드라마,,2024,tv,2024-01-01,Camera,Director of Photography,16,,0
김조명,,어떤 드라마,,2024,tv,2024-01-01,Lighting,Lighting Director,16,,0`}
        </pre>
      </div>

      {result && !result.ok && (
        <div style={{ padding: 12, border: "1px solid #f99", borderRadius: 12, marginBottom: 14 }}>
          에러: {result.error}
        </div>
      )}

      {result && result.ok && (
        <div style={{ padding: 12, border: "1px solid #cfc", borderRadius: 12 }}>
          <div style={{ fontWeight: 900, marginBottom: 8 }}>완료</div>
          <div style={{ fontSize: 14 }}>
            파일: {result.fileName} / rows: {result.rows} / processed: {result.processed}
          </div>
          <div style={{ fontSize: 14, marginTop: 6 }}>
            createdPeople: {result.createdPeople} / createdWorks: {result.createdWorks} / createdRoles:{" "}
            {result.createdRoles}
          </div>
          <div style={{ fontSize: 14, marginTop: 6 }}>
            createdCredits: {result.createdCredits} / updatedCredits: {result.updatedCredits}
          </div>

          {result.errors && result.errors.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontWeight: 800, marginBottom: 6 }}>행 단위 에러</div>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {result.errors.slice(0, 30).map((e, idx) => (
                  <li key={idx} style={{ fontSize: 13 }}>
                    row {e.row}: {e.error}
                  </li>
                ))}
              </ul>
              {result.errors.length > 30 && (
                <div style={{ fontSize: 12, opacity: 0.8, marginTop: 6 }}>
                  (에러가 많아서 30개만 표시했어)
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
