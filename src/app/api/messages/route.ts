import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import {
  checkRateLimit,
  sanitizeObject,
  validateInput,
  getSecurityHeaders,
  containsSqlInjectionPatterns,
  containsPathTraversal,
  isValidEmail,
} from "@/lib/security";

const MESSAGES_FILE = path.join(process.cwd(), "data", "messages.json");

interface Message {
  id: string;
  name: string;
  email: string;
  message: string;
  createdAt: string;
  read?: boolean;
}

// Safely get client IP from request headers
function getClientIP(request: NextRequest): string {
  const forwardedFor = request.headers.get("x-forwarded-for");

  if (forwardedFor) {
    const firstIP = forwardedFor.split(",")[0]?.trim();
    if (firstIP) return firstIP;
  }

  const realIP = request.headers.get("x-real-ip");
  if (realIP?.trim()) {
    return realIP.trim();
  }

  return "unknown";
}

// Read messages from file
function readMessages(): Message[] {
  try {
    if (fs.existsSync(MESSAGES_FILE)) {
      const data = fs.readFileSync(MESSAGES_FILE, "utf-8");
      return JSON.parse(data);
    }
  } catch (error) {
    console.error("Error reading messages file:", error);
  }
  return [];
}

// Write messages to file
function writeMessages(messages: Message[]): void {
  try {
    fs.writeFileSync(MESSAGES_FILE, JSON.stringify(messages, null, 2));
  } catch (error) {
    console.error("Error writing messages file:", error);
  }
}

// Validate admin token (reuse from blogs)
function isValidAdminToken(token: string): boolean {
  const tokensFilePath = path.join(process.cwd(), "data", "tokens.json");
  try {
    if (fs.existsSync(tokensFilePath)) {
      const data = fs.readFileSync(tokensFilePath, "utf-8");
      const tokens = JSON.parse(data);
      const tokenData = tokens[token];
      if (tokenData && Date.now() <= tokenData.expiresAt) {
        return true;
      }
    }
  } catch (error) {
    console.error("Error validating admin token:", error);
  }

  // Dev tokens
  if (token === "admin-session-token" || token === "dev-admin-token-12345") {
    return true;
  }

  return false;
}

// POST - Save new contact message (public)
export async function POST(request: NextRequest) {
  const clientIP = getClientIP(request);
  const rateLimit = checkRateLimit(`contact-${clientIP}`, 5, 60000); // 5/min per IP

  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429, headers: getSecurityHeaders() }
    );
  }

  try {
    const body = await request.json();
    const { name, email, message } = sanitizeObject(body);

    // Validation
    const validation = validateInput(
      { name, email, message },
      {
        allowedFields: ["name", "email", "message"],
        maxLength: 1000,
      }
    );

    if (!validation.valid) {
      return NextResponse.json(
        { error: "Invalid input: " + validation.errors[0] },
        { status: 400, headers: getSecurityHeaders() }
      );
    }

    if (!name?.trim() || !email?.trim() || !message?.trim()) {
      return NextResponse.json(
        { error: "Name, email, and message are required" },
        { status: 400, headers: getSecurityHeaders() }
      );
    }

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: "Invalid email format" },
        { status: 400, headers: getSecurityHeaders() }
      );
    }

    if (message.length > 2000 || name.length > 100 || email.length > 100) {
      return NextResponse.json(
        { error: "Content too long" },
        { status: 400, headers: getSecurityHeaders() }
      );
    }

    const messages = readMessages();
    const newMessage: Message = {
      id: uuidv4(),
      name: name.trim(),
      email: email.trim(),
      message: message.trim(),
      createdAt: new Date().toISOString(),
      read: false,
    };

    messages.unshift(newMessage); // Newest first
    writeMessages(messages);

    return NextResponse.json(
      {
        success: true,
        message: "Message received! I'll respond within 24 hours.",
      },
      { headers: getSecurityHeaders() }
    );
  } catch (error) {
    console.error("Contact form error:", error);
    return NextResponse.json(
      { error: "Failed to save message" },
      { status: 500, headers: getSecurityHeaders() }
    );
  }
}

// GET - List all messages (admin only)
export async function GET(request: NextRequest) {
  const clientIP = getClientIP(request);
  const rateLimit = checkRateLimit(`messages-get-${clientIP}`, 30, 60000);

  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: getSecurityHeaders() }
    );
  }

  try {
    const authHeader = request.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: getSecurityHeaders() }
      );
    }

    const token = authHeader.replace("Bearer ", "");
    if (!isValidAdminToken(token)) {
      return NextResponse.json(
        { error: "Invalid token" },
        { status: 401, headers: getSecurityHeaders() }
      );
    }

    const messages = readMessages().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return NextResponse.json({ messages }, { headers: getSecurityHeaders() });
  } catch (error) {
    console.error("Messages GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch messages" },
      { status: 500, headers: getSecurityHeaders() }
    );
  }
}

// DELETE - Delete message (admin only)
export async function DELETE(request: NextRequest) {
  const clientIP = getClientIP(request);
  const rateLimit = checkRateLimit(`messages-delete-${clientIP}`, 10, 60000);

  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: getSecurityHeaders() }
    );
  }

  try {
    const authHeader = request.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: getSecurityHeaders() }
      );
    }

    const token = authHeader.replace("Bearer ", "");
    if (!isValidAdminToken(token)) {
      return NextResponse.json(
        { error: "Invalid token" },
        { status: 401, headers: getSecurityHeaders() }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "Message ID required" },
        { status: 400, headers: getSecurityHeaders() }
      );
    }

    let messages = readMessages();
    const initialCount = messages.length;
    messages = messages.filter((msg) => msg.id !== id);

    if (messages.length === initialCount) {
      return NextResponse.json(
        { error: "Message not found" },
        { status: 404, headers: getSecurityHeaders() }
      );
    }

    writeMessages(messages);

    return NextResponse.json(
      { success: true, message: "Message deleted" },
      { headers: getSecurityHeaders() }
    );
  } catch (error) {
    console.error("Messages DELETE error:", error);
    return NextResponse.json(
      { error: "Failed to delete message" },
      { status: 500, headers: getSecurityHeaders() }
    );
  }
}