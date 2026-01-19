import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const result = await prisma.$queryRaw`select 1 as ok`;
  return NextResponse.json({ status: "ok", result });
}
