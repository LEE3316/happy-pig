import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const MAP = {
  Acting: "배우",
  Directing: "연출",
  Camera: "촬영팀",
  Lighting: "조명팀",
  Production: "제작부",
  Art: "미술팀",
  Sound: "음향팀",
  Editing: "편집팀",
  Writing: "극본",
  Costume: "의상팀",
  Makeup: "분장팀",
  VisualEffects: "VFX",
  Crew: "스탭",
};

// 혹시 이미 한국어로 들어간 값이 있어도 안전 (매핑에 없으면 그대로 둠)
function toKo(dept) {
  const d = (dept ?? "").trim();
  return MAP[d] ?? d;
}

async function main() {
  // Role 모델에 department 필드가 있는 전제(네 프로젝트 로그상 그 형태)
  const roles = await prisma.role.findMany({
    select: { id: true, department: true },
  });

  let changed = 0;

  for (const r of roles) {
    const before = (r.department ?? "").trim();
    const after = toKo(before);

    if (before && after && before !== after) {
      await prisma.role.update({
        where: { id: r.id },
        data: { department: after },
      });
      changed++;
    }
  }

  console.log(`Done. roles total=${roles.length}, changed=${changed}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
