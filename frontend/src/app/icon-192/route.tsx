import { ImageResponse } from "next/og";

export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#4338ca",
          color: "white",
          fontSize: 110,
          fontWeight: 700,
        }}
      >
        투
      </div>
    ),
    { width: 192, height: 192 },
  );
}
