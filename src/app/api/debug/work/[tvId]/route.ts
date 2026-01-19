import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ tvId: string }> }
) {
  const { tvId } = await ctx.params;
  const id = Number(tvId);
  if (!Number.isFinite(id)) {
    return NextResponse.json({ ok: false, error: "Invalid tvId" }, { status: 400 });
  }

  const work = await prisma.work.findFirst({
    where: { tmdbTvId: id },
    select: { id: true, tmdbTvId: true, titleKo: true, year: true, type: true },
  });

  return NextResponse.json({ ok: true, work });
}
