import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// ---------- TMDB fetch ----------
async function tmdbFetch(path: string) {
  const accessToken = process.env.TMDB_ACCESS_TOKEN;
  const apiKey = process.env.TMDB_API_KEY;

  const url = apiKey
    ? `https://api.themoviedb.org/3${path}${path.includes("?") ? "&" : "?"}api_key=${apiKey}&language=ko-KR`
    : `https://api.themoviedb.org/3${path}${path.includes("?") ? "&" : "?"}language=ko-KR`;

  const res = await fetch(url, {
    headers: accessToken
      ? { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" }
      : { "Content-Type": "application/json" },
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`TMDB fetch failed: ${res.status} ${res.statusText} ${text}`);
  }

  return res.json();
}

// ---------- helpers ----------
function isUuidLike(id: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

// "25002", "25002/", "25002?x=y" 같은 것도 안전하게 숫자만 뽑음
function extractFirstNumber(s: string) {
  const m = String(s).match(/\d+/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

// ✅ params를 안 쓰고 req.url에서 직접 id를 뽑는다
function getIdFromReqUrl(req: Request) {
  const u = new URL(req.url);
  // 예: /api/person/25002/tmdb/import
  const parts = u.pathname.split("/").filter(Boolean);
  // ["api","person","25002","tmdb","import"]
  const idx = parts.indexOf("person");
  if (idx === -1) return null;
  return parts[idx + 1] ?? null;
}

// TMDB person 상세 -> DB Person 생성(없으면)
async function ensurePersonByTmdbId(tmdbPersonId: number) {
  const existing = await prisma.person.findUnique({
    where: { tmdbPersonId },
    select: { id: true, tmdbPersonId: true, nameKo: true },
  });
  if (existing) return existing;

  const p = await tmdbFetch(`/person/${tmdbPersonId}`);

  const nameKo =
    typeof p?.name === "string" && p.name.trim() ? p.name.trim() : `TMDB Person ${tmdbPersonId}`;
  const popularity = typeof p?.popularity === "number" ? p.popularity : null;

  return prisma.person.create({
    data: {
      tmdbPersonId,
      nameKo,
      nameEn: null,
      aliases: [],
      popularity,
    },
    select: { id: true, tmdbPersonId: true, nameKo: true },
  });
}

// ---------- Role upsert (department + job + slug) ----------
function makeRoleSlug(department: string, job: string) {
  return `${department}:${job}`.toLowerCase();
}

async function upsertRole(department: string, job: string) {
  const dep = (department?.trim() || "Unknown");
  const j = (job?.trim() || "Unknown");
  const slug = makeRoleSlug(dep, j);

  // ✅ Role에 slug 필드가 있고 (대부분) unique일 때 동작
  return prisma.role.upsert({
    where: { slug },
    create: { slug, department: dep, job: j },
    update: { department: dep, job: j },
    select: { id: true },
  });
}

// ---------- main ----------
export async function POST(req: Request) {
  try {
    const idParam = getIdFromReqUrl(req);

    if (!idParam) {
      return NextResponse.json(
        { ok: false, error: `URL에서 id를 못 찾았어. path=${new URL(req.url).pathname}` },
        { status: 400 }
      );
    }

    // 1) Person 확보
    let person: { id: string; tmdbPersonId: number | null; nameKo: string };

    if (isUuidLike(idParam)) {
      const found = await prisma.person.findUnique({
        where: { id: idParam },
        select: { id: true, tmdbPersonId: true, nameKo: true },
      });

      if (!found) {
        return NextResponse.json(
          { ok: false, error: "UUID로 조회했는데 Person이 DB에 없어. 숫자(tmdbPersonId)로 호출해." },
          { status: 404 }
        );
      }
      if (!found.tmdbPersonId) {
        return NextResponse.json(
          { ok: false, error: "이 Person에는 tmdbPersonId가 없어. TMDB import 불가." },
          { status: 400 }
        );
      }
      person = found;
    } else {
      const tmdbPersonId = extractFirstNumber(idParam);
      if (!tmdbPersonId) {
        return NextResponse.json(
          { ok: false, error: `id 파싱 실패: "${idParam}" (UUID 또는 숫자(tmdbPersonId)여야 해)` },
          { status: 400 }
        );
      }
      person = await ensurePersonByTmdbId(tmdbPersonId);
    }

    // 2) TMDB TV credits 가져오기
    const creditsData = await tmdbFetch(`/person/${person.tmdbPersonId}/tv_credits`);
    const cast: any[] = Array.isArray(creditsData?.cast) ? creditsData.cast : [];
    const crew: any[] = Array.isArray(creditsData?.crew) ? creditsData.crew : [];

    let createdWorks = 0;
    let createdCredits = 0;
    let skippedCredits = 0;

    // 3) Work upsert
    async function upsertWorkFromTv(tv: any) {
      const tmdbTvId: number | null = typeof tv?.id === "number" ? tv.id : null;
      if (!tmdbTvId) return null;

      const titleKo = tv?.name || tv?.original_name || "(제목없음)";
      const titleEn = tv?.original_name || null;

      const firstAirDateStr =
        typeof tv?.first_air_date === "string" && tv.first_air_date.length >= 4
          ? tv.first_air_date
          : null;

      const firstAirDate = firstAirDateStr ? new Date(firstAirDateStr) : null;

      // Work.year는 필수 Int라서, 날짜 없으면 0
      const year = firstAirDate ? firstAirDate.getFullYear() : 0;

      const popularity = typeof tv?.popularity === "number" ? tv.popularity : null;

      const existing = await prisma.work.findUnique({
        where: { tmdbTvId },
        select: { id: true },
      });

      const work = existing
        ? await prisma.work.update({
            where: { tmdbTvId },
            data: { titleKo, titleEn, firstAirDate, year, popularity },
            select: { id: true },
          })
        : await prisma.work.create({
            data: { tmdbTvId, type: "tv", titleKo, titleEn, year, firstAirDate, popularity },
            select: { id: true },
          });

      if (!existing) createdWorks += 1;
      return work;
    }

    // 4) Credit 생성(중복이면 skip)
    async function createCreditIfNotExists(opts: {
      personId: string;
      workId: string;
      roleId: string;
      sortOrder: number;
      episodeCount?: number | null;
      note?: string | null;
    }) {
      const found = await prisma.credit.findFirst({
        where: { personId: opts.personId, workId: opts.workId, roleId: opts.roleId },
        select: { id: true },
      });

      if (found) {
        skippedCredits += 1;
        return;
      }

      await prisma.credit.create({
        data: {
          personId: opts.personId,
          workId: opts.workId,
          roleId: opts.roleId,
          sortOrder: opts.sortOrder,
          episodeCount: opts.episodeCount ?? null,
          note: opts.note ?? null,
        },
      });

      createdCredits += 1;
    }

    // 5) cast(배우)
    for (const c of cast) {
      const work = await upsertWorkFromTv(c);
      if (!work) continue;

      // TMDB cast는 department가 "Acting"인 경우가 많지만, 안전하게 고정
      const role = await upsertRole("Acting", "Actor");

      await createCreditIfNotExists({
        personId: person.id,
        workId: work.id,
        roleId: role.id,
        sortOrder: typeof c?.order === "number" ? c.order : 0,
        episodeCount: typeof c?.episode_count === "number" ? c.episode_count : null,
        note: typeof c?.character === "string" ? c.character : null,
      });
    }

    // 6) crew(감독/작가 등)
    for (const c of crew) {
      const work = await upsertWorkFromTv(c);
      if (!work) continue;

      const dep =
        typeof c?.department === "string" && c.department.trim() ? c.department.trim() : "Crew";
      const job = typeof c?.job === "string" && c.job.trim() ? c.job.trim() : "Crew";

      const role = await upsertRole(dep, job);

      const noteParts: string[] = [];
      if (typeof c?.department === "string" && c.department) noteParts.push(`dept:${c.department}`);
      if (typeof c?.job === "string" && c.job) noteParts.push(`job:${c.job}`);

      await createCreditIfNotExists({
        personId: person.id,
        workId: work.id,
        roleId: role.id,
        sortOrder: 0,
        episodeCount: typeof c?.episode_count === "number" ? c.episode_count : null,
        note: noteParts.length ? noteParts.join(" / ") : null,
      });
    }

    return NextResponse.json({
      ok: true,
      idParamFromUrl: idParam,
      person,
      fetched: { cast: cast.length, crew: crew.length },
      createdWorks,
      createdCredits,
      skippedCredits,
    });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message ?? "Unknown error" }, { status: 500 });
  }
}
