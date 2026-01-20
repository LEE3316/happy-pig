import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { mapDepartmentToKo, normalize } from "@/lib/role-mapping";


export const runtime = "nodejs";

type Row = Record<string, string>;

function requireAdmin(req: Request) {
  const expected = process.env.ADMIN_TOKEN;
  if (!expected) return { ok: false, error: "ADMIN_TOKEN이 .env에 없어." };

  const got = req.headers.get("x-admin-token") || "";
  if (got !== expected) return { ok: false, error: "관리자 토큰이 올바르지 않아." };

  return { ok: true };
}

/**
 * 아주 단순하지만 쓸만한 CSV 파서 (콤마/따옴표 지원)
 * - 첫 줄은 헤더
 * - 줄바꿈은 \n 기준
 */
function parseCsv(text: string): Row[] {
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) return [];

  const header = parseCsvLine(lines[0]).map((h) => h.trim());
  const rows: Row[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const row: Row = {};
    for (let j = 0; j < header.length; j++) {
      row[header[j]] = (cols[j] ?? "").trim();
    }
    rows.push(row);
  }

  return rows;
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];

    if (inQuotes) {
      if (ch === '"') {
        // "" -> "
        if (i + 1 < line.length && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else {
      if (ch === ",") {
        out.push(cur);
        cur = "";
      } else if (ch === '"') {
        inQuotes = true;
      } else {
        cur += ch;
      }
    }
  }
  out.push(cur);
  return out;
}

function toInt(v: string): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function slugifyRole(department: string, job: string) {
  const d = normalize(department).toLowerCase();
  const j = normalize(job).toLowerCase();
  // 공백/슬래시/특수문자 조금 정리
  const clean = (x: string) =>
    x
      .replace(/\s+/g, "-")
      .replace(/[^\p{L}\p{N}\-:_]+/gu, "")
      .slice(0, 80);

  return `${clean(d)}:${clean(j)}`;
}

async function upsertPerson(row: Row) {
  const personNameKo = normalize(row.personNameKo || row.nameKo || row.person || "");
  const tmdbPersonId = toInt(row.tmdbPersonId || "");

  if (!personNameKo && !tmdbPersonId) {
    throw new Error("Person 정보가 없어. personNameKo 또는 tmdbPersonId가 필요해.");
  }

  if (tmdbPersonId != null) {
    return prisma.person.upsert({
      where: { tmdbPersonId },
      create: {
        nameKo: personNameKo || `TMDB:${tmdbPersonId}`,
        tmdbPersonId,
      },
      update: {
        // nameKo가 비어있지 않으면 업데이트
        ...(personNameKo ? { nameKo: personNameKo } : {}),
      },
      select: { id: true, nameKo: true, tmdbPersonId: true },
    });
  }

  // tmdbPersonId 없으면 nameKo로 찾기(동명이인 주의: 운영적으로는 추가 키 필요할 수 있음)
  const found = await prisma.person.findFirst({
    where: { nameKo: personNameKo },
    select: { id: true, nameKo: true, tmdbPersonId: true },
  });

  if (found) return found;

  return prisma.person.create({
    data: {
      nameKo: personNameKo,
    },
    select: { id: true, nameKo: true, tmdbPersonId: true },
  });
}

async function upsertWork(row: Row) {
  const type = normalize(row.type || "tv") || "tv";
  const titleKo = normalize(row.workTitleKo || row.titleKo || row.work || "");
  const titleEn = normalize(row.titleEn || "");
  const tmdbTvId = toInt(row.tmdbTvId || "");
  const year = toInt(row.year || "") ?? 0;
  const firstAirDateStr = normalize(row.firstAirDate || "");

  if (!titleKo && tmdbTvId == null) {
    throw new Error("Work 정보가 없어. workTitleKo 또는 tmdbTvId가 필요해.");
  }

  const firstAirDate = firstAirDateStr ? new Date(firstAirDateStr) : null;

  if (tmdbTvId != null) {
    // Work 모델에 tmdbTvId @unique가 있으니 upsert 가능
    return prisma.work.upsert({
      where: { tmdbTvId },
      create: {
        type,
        titleKo: titleKo || `TMDB:${tmdbTvId}`,
        titleEn: titleEn || null,
        year: year || 0,
        ...(firstAirDate ? { firstAirDate } : {}),
        tmdbTvId,
      },
      update: {
        ...(titleKo ? { titleKo } : {}),
        ...(titleEn ? { titleEn } : {}),
        ...(year ? { year } : {}),
        ...(firstAirDate ? { firstAirDate } : {}),
        type,
      },
      select: { id: true, titleKo: true, tmdbTvId: true, year: true, type: true },
    });
  }

  // tmdbTvId 없으면 titleKo+year+type로 찾기
  const found = await prisma.work.findFirst({
    where: { titleKo, year, type },
    select: { id: true, titleKo: true, tmdbTvId: true, year: true, type: true },
  });

  if (found) return found;

  return prisma.work.create({
    data: {
      type,
      titleKo,
      titleEn: titleEn || null,
      year,
      ...(firstAirDate ? { firstAirDate } : {}),
    },
    select: { id: true, titleKo: true, tmdbTvId: true, year: true, type: true },
  });
}

async function upsertRole(row: Row) {
  const department = mapDepartmentToKo(normalize(row.department || ""));
  const job = normalize(row.job || "");

  if (!department || !job) {
    throw new Error("Role 정보가 없어. department, job이 필요해.");
  }

  const slug = normalize(row.roleSlug || "") || slugifyRole(department, job);

  // 너 프로젝트 Role 모델이 slug/department/job이 있는 형태였던 걸 기준으로 함
  // (이전에 nameEn 없다고 터졌던 로그 기준)
  return prisma.role.upsert({
    where: { slug },
    create: { slug, department, job },
    update: { department, job },
    select: { id: true, slug: true, department: true, job: true },
  });
}

async function upsertCredit(row: Row, ids: { personId: string; workId: string; roleId: string }) {
  const sortOrder = toInt(row.sortOrder || "") ?? 0;
  const episodeCount = toInt(row.episodeCount || "");
  const note = normalize(row.note || "") || null;

  // @@unique([personId, workId, roleId]) 기준: Prisma에서 보통 personId_workId_roleId 이름으로 생성됨
  const key = { personId: ids.personId, workId: ids.workId, roleId: ids.roleId } as any;

  const existing = await prisma.credit.findUnique({
    where: { personId_workId_roleId: key },
    select: { id: true },
  });

  if (!existing) {
    await prisma.credit.create({
      data: {
        personId: ids.personId,
        workId: ids.workId,
        roleId: ids.roleId,
        sortOrder,
        episodeCount,
        note,
      },
    });
    return { created: true };
  }

  await prisma.credit.update({
    where: { id: existing.id },
    data: {
      sortOrder,
      episodeCount,
      note,
    },
  });

  return { created: false, updated: true };
}

export async function POST(req: Request) {
  const auth = requireAdmin(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: 401 });
  }

  try {
    const form = await req.formData();
    const file = form.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ ok: false, error: "file이 없어. (multipart/form-data로 업로드해야 해)" }, { status: 400 });
    }

    const text = await file.text();
    const rows = parseCsv(text);

    if (rows.length === 0) {
      return NextResponse.json({ ok: false, error: "CSV에 데이터가 없어. (헤더+데이터 행 필요)" }, { status: 400 });
    }

    let processed = 0;
    let createdPeople = 0;
    let createdWorks = 0;
    let createdRoles = 0;
    let createdCredits = 0;
    let updatedCredits = 0;
    const errors: { row: number; error: string }[] = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNo = i + 2; // 헤더가 1행이니 데이터 시작은 2행

      try {
        // 1) Person
        const personBefore = await prisma.person.findFirst({
          where: {
            OR: [
              ...(toInt(row.tmdbPersonId || "") != null ? [{ tmdbPersonId: Number(row.tmdbPersonId) }] : []),
              ...(row.personNameKo ? [{ nameKo: row.personNameKo.trim() }] : []),
            ],
          },
          select: { id: true },
        });

        const person = await upsertPerson(row);
        if (!personBefore) createdPeople++;

        // 2) Work
        const tmdbTvId = toInt(row.tmdbTvId || "");
        const workBefore = tmdbTvId != null
          ? await prisma.work.findUnique({ where: { tmdbTvId }, select: { id: true } })
          : await prisma.work.findFirst({
              where: {
                titleKo: normalize(row.workTitleKo || row.titleKo || ""),
                year: toInt(row.year || "") ?? 0,
                type: normalize(row.type || "tv") || "tv",
              },
              select: { id: true },
            });

        const work = await upsertWork(row);
        if (!workBefore) createdWorks++;

        // 3) Role
        const dept = normalize(row.department || "");
        const job = normalize(row.job || "");
        const slug = normalize(row.roleSlug || "") || (dept && job ? slugifyRole(dept, job) : "");

        const roleBefore = slug
          ? await prisma.role.findUnique({ where: { slug }, select: { id: true } })
          : null;

        const role = await upsertRole(row);
        if (!roleBefore) createdRoles++;

        // 4) Credit
        const c = await upsertCredit(row, { personId: person.id, workId: work.id, roleId: role.id });
        if (c.created) createdCredits++;
        if ((c as any).updated) updatedCredits++;

        processed++;
      } catch (e: any) {
        errors.push({ row: rowNo, error: e?.message ?? String(e) });
      }
    }

    return NextResponse.json({
      ok: true,
      fileName: file.name,
      rows: rows.length,
      processed,
      createdPeople,
      createdWorks,
      createdRoles,
      createdCredits,
      updatedCredits,
      errors,
    });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message ?? String(e) }, { status: 500 });
  }
}
