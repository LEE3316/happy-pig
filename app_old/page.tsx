export default function Home() {
  return (
    <main style={{ padding: 24, maxWidth: 720, margin: "0 auto" }}>
      <h1 style={{ fontSize: 28, fontWeight: 700 }}>K-Drama Staff Finder</h1>
      <p style={{ marginTop: 8, color: "#555" }}>
        드라마 스탭 검색 MVP
      </p>

      <div style={{ marginTop: 20 }}>
        <input
          placeholder="인물 이름 또는 작품명을 검색해보세요"
          style={{
            width: "100%",
            padding: "12px 14px",
            fontSize: 16,
            border: "1px solid #ddd",
            borderRadius: 10,
          }}
        />
      </div>

      <div style={{ marginTop: 14, color: "#777", fontSize: 14 }}>
        예: 김은숙, 더 글로리, 미스터 선샤인
      </div>
    </main>
  );
}