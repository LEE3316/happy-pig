import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    // 일부러 실패시켜서 Prisma가 "어떤 필드가 가능한지" 에러 메시지에 뿌리게 함
    // (createMany 보다 create가 더 자세히 보여주는 경우가 많음)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await prisma.credit.create({ data: {} as any });

    return NextResponse.json({ ok: true }); // 여긴 도달 안 함
  } catch (e: any) {
    return NextResponse.json({
      ok: false,
      error: e?.message ?? String(e),
    });
  }
}
