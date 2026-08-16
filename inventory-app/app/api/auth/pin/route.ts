import { NextResponse } from "next/server";
import { authenticateByPin, setSessionCookie } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const { pin } = await request.json();

    if (!pin || typeof pin !== "string") {
      return NextResponse.json({ error: "PIN is required" }, { status: 400 });
    }

    const result = await authenticateByPin(pin);

    if (!result) {
      return NextResponse.json({ error: "Invalid PIN" }, { status: 401 });
    }

    const { user, token } = result;

    await setSessionCookie(token);

    return NextResponse.json({
      user: { id: user.id, name: user.name, role: user.role },
    });
  } catch (error: any) {
    console.error("Auth error:", error);
    return NextResponse.json({ error: "Authentication failed" }, { status: 500 });
  }
}
