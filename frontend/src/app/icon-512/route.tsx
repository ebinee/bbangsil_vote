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
          fontSize: 300,
          fontWeight: 700,
        }}
      >
        투
      </div>
    ),
    { width: 512, height: 512 },
  );
}
