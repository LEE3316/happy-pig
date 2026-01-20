import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { tmdbFetch } from "@/lib/tmdb";

type RoleTypeStr = "CAST" | "CREW";

type TmdbCredits = {
  id: number;
  cast: Array<{
    id: number;
    name: string;
    credit_id: string;
    character?: string;
    order?: number;
  }>;
  crew: Array<{
    id: number;
    name: string;
    credit_id: string;
    job?: string;
    department?: string;
  }>;
};

type TmdbTvDetail = {
  id: number;
  name?: string;
  original_name?: string;
  first_air_date?: string | null;
};

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function makeRoleSlug(type: RoleTypeStr, job: string, department: string) {
  const base = `${type}-${department}-${job}`;
  const s = slugify(base);
  return s.length ? s : `role-${type.toLowerCase()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function POST(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;
    const tvId = Number(id);
    if (!Number.isFinite(tvId)) {
      return NextResponse.json({ ok: false, error: "Invalid id" }, { status: 400 });
    }

    // 1) TMDB fetch
    const [tv, credits] = await Promise.all([
      tmdbFetch<TmdbTvDetail>(`/tv/${tvId}?language=ko-KR`),
      tmdbFetch<TmdbCredits>(`/tv/${tvId}/credits?language=ko-KR`),
    ]);

    const workTitle = tv.name ?? tv.original_name ?? null;
    const firstAirDate = tv.first_air_date ?? null;
    const year =
      firstAirDate && /^\d{4}/.test(firstAirDate)
        ? Number(firstAirDate.slice(0, 4))
        : 0;

    // 2) Collect
    const peopleMap = new Map<number, { tmdbPersonId: number; nameKo: string }>();
    // Role: slug/job/department 필수 (type 컬럼 없음)
    const rolesMap = new Map<string, { slug: string; job: string; department: string }>();

    const creditInputs: Array<{
      personTmdbId: number;
      roleSlug: string;
      sortOrder: number; // Credit 모델: sortOrder 필수 (default 0 있지만 우리가 넣어줌)
    }> = [];

    // CAST (department 필수라 Acting 고정)
    for (const c of credits.cast ?? []) {
      peopleMap.set(c.id, { tmdbPersonId: c.id, nameKo: c.name });

      const job = (c.character && c.character.trim()) ? c.character.trim() : "Unknown";
      const dept = "Acting";
      const roleSlug = makeRoleSlug("CAST", job, dept);

      if (!rolesMap.has(roleSlug)) {
        rolesMap.set(roleSlug, { slug: roleSlug, job, department: dept });
      }

      creditInputs.push({
        personTmdbId: c.id,
        roleSlug,
        sortOrder: typeof c.order === "number" ? c.order : 0,
      });
    }

    // CREW (department 없으면 Crew로)
    for (const c of credits.crew ?? []) {
      peopleMap.set(c.id, { tmdbPersonId: c.id, nameKo: c.name });

      const job = (c.job && c.job.trim()) ? c.job.trim() : "Unknown";
      const deptRaw = (c.department && c.department.trim()) ? c.department.trim() : "";
      const dept = deptRaw.length ? deptRaw : "Crew";
      const roleSlug = makeRoleSlug("CREW", job, dept);

      if (!rolesMap.has(roleSlug)) {
        rolesMap.set(roleSlug, { slug: roleSlug, job, department: dept });
      }

      creditInputs.push({
        personTmdbId: c.id,
        roleSlug,
        sortOrder: 0,
      });
    }

    const peopleArr = [...peopleMap.values()];
    const rolesArr = [...rolesMap.values()];

    // 3) Transaction: Work/Person/Role + mapping
    const txResult = await prisma.$transaction(async (tx) => {
      const work = await tx.work.upsert({
        where: { tmdbTvId: tvId },
        update: {
          titleKo: workTitle ?? `TMDB:${tvId}`,

          type: "TV",
          year,
        },
        create: {
          tmdbTvId: tvId,
          titleKo: workTitle ?? `TMDB:${tvId}`,
          type: "TV",
          year,
        },
        select: { id: true },
      });

      // Person
      const existingPeople = await tx.person.findMany({
        where: { tmdbPersonId: { in: peopleArr.map((p) => p.tmdbPersonId) } },
        select: { tmdbPersonId: true },
      });
      const existingSet = new Set(
        existingPeople.map((p) => p.tmdbPersonId).filter((v) => v != null)
      );
      const peopleToCreate = peopleArr.filter((p) => !existingSet.has(p.tmdbPersonId));

      if (peopleToCreate.length) {
        await tx.person.createMany({
          data: peopleToCreate.map((p) => ({
            tmdbPersonId: p.tmdbPersonId,
            nameKo: p.nameKo,
          })),
          skipDuplicates: true,
        });
      }

      // Role
      if (rolesArr.length) {
        await tx.role.createMany({
          data: rolesArr.map((r) => ({
            slug: r.slug,
            job: r.job,
            department: r.department,
          })),
          skipDuplicates: true,
        });
      }

      // Mapping
      const people = await tx.person.findMany({
        where: { tmdbPersonId: { in: peopleArr.map((p) => p.tmdbPersonId) } },
        select: { id: true, tmdbPersonId: true },
      });
      const personIdByTmdbId = new Map<number, string>(
        people
          .filter((p) => p.tmdbPersonId != null)
          .map((p) => [p.tmdbPersonId as number, p.id])
      );

      const roles = await tx.role.findMany({
        where: { slug: { in: rolesArr.map((r) => r.slug) } },
        select: { id: true, slug: true },
      });
      const roleIdBySlug = new Map<string, string>(roles.map((r) => [r.slug, r.id]));

      return {
        tvId,
        workId: work.id,
        insertedPeople: peopleToCreate.length,
        rolesCount: rolesArr.length,
        personIdByTmdbId: Array.from(personIdByTmdbId.entries()),
        roleIdBySlug: Array.from(roleIdBySlug.entries()),
      };
    });

    // 4) Credit bulk insert (createMany + skipDuplicates)
    const personIdByTmdbId = new Map<number, string>(txResult.personIdByTmdbId);
    const roleIdBySlug = new Map<string, string>(txResult.roleIdBySlug);

    const creditsToCreate = creditInputs
      .map((c) => {
        const personId = personIdByTmdbId.get(c.personTmdbId);
        const roleId = roleIdBySlug.get(c.roleSlug);
        if (!personId || !roleId) return null;

        return {
          personId,
          workId: txResult.workId,
          roleId,
          sortOrder: c.sortOrder,
        };
      })
      .filter(Boolean) as Array<{ personId: string; workId: string; roleId: string; sortOrder: number }>;

    // 너무 커질 수 있으니 안전하게 chunk
    const CHUNK = 500;
    let createdCredits = 0;

    for (let i = 0; i < creditsToCreate.length; i += CHUNK) {
      const chunk = creditsToCreate.slice(i, i + CHUNK);
      const r = await prisma.credit.createMany({
        data: chunk,
        skipDuplicates: true, // @@unique([personId, workId, roleId]) 기반으로 중복 방지
      });
      createdCredits += r.count;
    }

    return NextResponse.json({
      ok: true,
      tvId: txResult.tvId,
      workId: txResult.workId,
      insertedPeople: txResult.insertedPeople,
      rolesCount: txResult.rolesCount,
      createdCredits,
      totalCreditsInput: creditsToCreate.length,
      note: "Credit은 @@unique(personId, workId, roleId)로 중복 방지됩니다. CAST는 sortOrder=order로 저장됩니다.",
    });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message ?? "Unknown error" },
      { status: 500 }
    );
  }
}
