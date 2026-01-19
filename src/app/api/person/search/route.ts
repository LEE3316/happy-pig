import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") ?? "").trim();

    if (!q) {
      return NextResponse.json({ ok: false, error: "Missing q" }, { status: 400 });
    }

    const people = await prisma.person.findMany({
      where: {
        OR: [
          { nameKo: { contains: q, mode: "insensitive" } },
          { nameEn: { contains: q, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        tmdbPersonId: true,
        nameKo: true,
        nameEn: true,
        popularity: true,
      },
      take: 20,
      orderBy: [{ popularity: "desc" }, { nameKo: "asc" }],
    });

    return NextResponse.json({ ok: true, q, people, count: people.length });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message ?? "Unknown error" },
      { status: 500 }
    );
  }
}
