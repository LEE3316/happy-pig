// src/lib/role-mapping.ts
export function normalize(s: string) {
  return (s ?? "").trim();
}

export function mapDepartmentToKo(dept: string | null | undefined) {
  const d = (dept ?? "").trim().toLowerCase();

  // 이미 한국어면 그대로
  if (!d) return null;
  if (/[가-힣]/.test(d)) return dept!.trim();

  const map: Record<string, string> = {
    directing: "연출",
    camera: "촬영팀",
    lighting: "조명팀",
    sound: "음향팀",
    editing: "편집팀",
    art: "미술팀",
    "costume & make-up": "의상/분장팀",
    costume: "의상팀",
    makeup: "분장팀",
    production: "제작부",
    writing: "각본",
    "visual effects": "vfx",
    crew: "기타 스태프",
  };

  return map[d] ?? null;
}
