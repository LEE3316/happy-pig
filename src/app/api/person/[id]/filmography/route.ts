import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function isAllDigits(s: string) {
  return /^[0-9]+$/.test(s);
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;

    // id가 숫자면 tmdbPersonId로도 조회 가능하게(편의)
    const where = isAllDigits(id)
      ? { tmdbPersonId: Number(id) }
      : { id };

    const person = await prisma.person.findUnique({
      where,
      select: {
        id: true,
        tmdbPersonId: true,
        nameKo: true,
        nameEn: true,
        popularity: true,
        createdAt: true,
        updatedAt: true,
        credits: {
          select: {
            id: true,
            sortOrder: true,
            episodeCount: true,
            note: true,
            createdAt: true,
            work: {
              select: {
                id: true,
                tmdbTvId: true,
                titleKo: true,
                titleEn: true,
                year: true,
                type: true,
                firstAirDate: true,
                popularity: true,
              },
            },
            role: {
              select: {
                id: true,
                slug: true,
                job: true,
                department: true,
              },
            },
          },
          orderBy: [
            // 배우면 sortOrder가 의미 있음(0,1,2..), 스태프는 보통 0
            { sortOrder: "asc" },
            { createdAt: "asc" },
          ],
        },
      },
    });

    if (!person) {
      return NextResponse.json({ ok: false, error: "Person not found" }, { status: 404 });
    }

    // Work 기준으로 묶어서 "필모그래피" 형태로 변환
    const byWork = new Map<
      string,
      {
        work: (typeof person)["credits"][number]["work"];
        credits: Array<{
          creditId: string;
          department: string;
          job: string;
          roleSlug: string;
          sortOrder: number;
          episodeCount: number | null;
          note: string | null;
        }>;
      }
    >();

    for (const c of person.credits) {
      const w = c.work;
      const r = c.role;

      const key = w.id;
      if (!byWork.has(key)) {
        byWork.set(key, { work: w, credits: [] });
      }

      byWork.get(key)!.credits.push({
        creditId: c.id,
        department: r.department,
        job: r.job,
        roleSlug: r.slug,
        sortOrder: c.sortOrder,
        episodeCount: c.episodeCount ?? null,
        note: c.note ?? null,
      });
    }

    // work.year DESC, titleKo ASC로 정렬
    const filmography = Array.from(byWork.values())
      .sort((a, b) => {
        const ay = a.work.year ?? 0;
        const by = b.work.year ?? 0;
        if (ay !== by) return by - ay;
        const at = a.work.titleKo ?? "";
        const bt = b.work.titleKo ?? "";
        return at.localeCompare(bt, "ko");
      })
      .map((item) => ({
        ...item.work,
        credits: item.credits,
      }));

    return NextResponse.json({
      ok: true,
      person: {
        id: person.id,
        tmdbPersonId: person.tmdbPersonId,
        nameKo: person.nameKo,
        nameEn: person.nameEn,
        popularity: person.popularity,
      },
      filmography,
      counts: {
        works: filmography.length,
        credits: person.credits.length,
      },
    });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message ?? "Unknown error" },
      { status: 500 }
    );
  }
}
