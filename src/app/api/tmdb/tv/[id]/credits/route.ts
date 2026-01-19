// src/app/api/tmdb/tv/[id]/credits/route.ts
import { NextResponse } from "next/server";
import { tmdbFetch } from "@/lib/tmdb";


type TmdbCredits = {
  id: number;
  cast: Array<{
    id: number;
    name: string;
    original_name: string;
    character?: string;
    popularity?: number;
    known_for_department?: string;
    credit_id: string;
  }>;
  crew: Array<{
    id: number;
    name: string;
    original_name: string;
    department?: string;
    job?: string;
    popularity?: number;
    known_for_department?: string;
    credit_id: string;
  }>;
};

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;
    const tvId = Number(id);
    if (!Number.isFinite(tvId)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const credits = await tmdbFetch<TmdbCredits>(
      `/tv/${tvId}/credits?language=ko-KR`
    );

    // ✅ 우리가 앞으로 쓸 표준 응답
    return NextResponse.json({
      tvId,
      castCount: credits.cast?.length ?? 0,
      crewCount: credits.crew?.length ?? 0,
      cast: credits.cast ?? [],
      crew: credits.crew ?? [],
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message ?? "Unknown error" },
      { status: 500 }
    );
  }
}
