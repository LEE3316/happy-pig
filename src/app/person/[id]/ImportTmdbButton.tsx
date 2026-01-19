"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type ImportResponse = {
  ok: boolean;
  error?: string;
  createdWorks?: number;
  createdCredits?: number;
  skippedCredits?: number;
  fetched?: { cast: number; crew: number };
};

export default function ImportTmdbButton({ personId }: { personId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<string>("");

  const onClick = async () => {
    try {
      setMsg("");
      const res = await fetch(`/api/person/${encodeURIComponent(personId)}/tmdb/import`, {
        method: "POST",
      });

      const data = (await res.json().catch(() => ({}))) as ImportResponse;

      if (!res.ok || !data.ok) {
        throw new Error(data.error || `import 실패: ${res.status} ${res.statusText}`);
      }

      setMsg(
        `완료! works +${data.createdWorks ?? 0}, credits +${data.createdCredits ?? 0} (skip ${
          data.skippedCredits ?? 0
        })`
      );

      // ✅ 서버 컴포넌트 데이터 다시 불러오기
      startTransition(() => {
        router.refresh();
      });
    } catch (e: any) {
      setMsg(`에러: ${e?.message ?? "알 수 없는 에러"}`);
    }
  };

  return (
    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
      <button
        onClick={onClick}
        disabled={isPending}
        style={{
          padding: "10px 12px",
          borderRadius: 10,
          border: "1px solid #ddd",
          cursor: isPending ? "not-allowed" : "pointer",
          fontWeight: 700,
        }}
      >
        {isPending ? "가져오는 중..." : "TMDB에서 추가 작품 가져오기"}
      </button>

      {msg && <span style={{ fontSize: 13, opacity: 0.85 }}>{msg}</span>}
    </div>
  );
}
