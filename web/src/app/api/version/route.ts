import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    version: "1.0.0",
    minCliVersion: "1.0.0",
    updateUrl: "https://www.npmjs.com/package/peerreview-cli",
  });
}
