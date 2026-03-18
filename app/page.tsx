import Link from "next/link";

export default function HomePage() {
  return (
    <main className="container" style={{ padding: "3rem 0" }}>
      <h1 style={{ fontSize: "2rem", marginBottom: "1rem" }}>DrapeNet MVP</h1>
      <p style={{ color: "var(--muted)", maxWidth: 700, lineHeight: 1.5 }}>
        This MVP simulates real-time virtual try-on by combining live camera
        input, pose landmarks, and in-stock inventory-based garment switching.
      </p>
      <div style={{ marginTop: "1.5rem" }}>
        <Link
          href="/tryon/live"
          style={{
            display: "inline-block",
            background: "var(--accent)",
            color: "#fff",
            padding: "0.75rem 1rem",
            borderRadius: 10,
            fontWeight: 600
          }}
        >
          Open Live Try-On
        </Link>
      </div>
    </main>
  );
}
