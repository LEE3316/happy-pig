"use client";

import { useState } from "react";

export default function SaveCreditsButton({ tvId }: { tvId: string }) {
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function onSave() {
    setLoading(true);
    setMsg(null);

    try {
      const res = await fetch(`/api/tmdb/tv/${tvId}/credits/save`, {
        method: "POST",
      });

      const text = await res.text();
      let data: any = null;
      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text };
      }

      if (!res.ok) {
        setMsg(`❌ 저장 실패: ${data?.error ?? data?.raw ?? "Unknown error"}`);
        return;
      }

      setMsg(
        `✅ 저장 완료! insertedPeople=${data.insertedPeople}, attemptedCredits=${data.attemptedCredits}`
      );
    } catch (e: any) {
      setMsg(`❌ 저장 실패: ${e?.message ?? "Unknown error"}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ marginTop: 12 }}>
      <button
        onClick={onSave}
        disabled={loading}
        style={{
          padding: "10px 14px",
          borderRadius: 8,
          border: "1px solid #ccc",
          cursor: loading ? "not-allowed" : "pointer",
        }}
      >
        {loading ? "저장 중..." : "DB에 credits 저장"}
      </button>

      {msg && <div style={{ marginTop: 10 }}>{msg}</div>}
    </div>
  );
}
