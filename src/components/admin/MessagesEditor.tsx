"use client";

import { useState, useEffect } from "react";
import { useAdmin } from "@/contexts/AdminContext";
import { Message } from "@/lib/admin-types";
import { FiTrash2, FiClock } from "react-icons/fi";

interface MessagesEditorProps {
  onMessage?: (type: "success" | "error", text: string) => void;
}

export default function MessagesEditor({ onMessage }: MessagesEditorProps) {
  const { getAuthHeaders } = useAdmin();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadMessages = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/messages", {
        headers: getAuthHeaders(),
      });

      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages || []);
      } else {
        throw new Error("Failed to load messages");
      }
    } catch (err) {
      console.error(err);
      onMessage?.("error", "Failed to load messages");
    } finally {
      setLoading(false);
    }
  };

  const deleteMessage = async (id: string) => {
    if (!confirm("Delete this message?")) return;

    try {
      setDeletingId(id);
      const res = await fetch(`/api/messages?id=${id}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });

      if (res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== id));
        onMessage?.("success", "Message deleted");
      } else {
        throw new Error("Failed to delete");
      }
    } catch (err) {
      console.error(err);
      onMessage?.("error", "Failed to delete message");
    } finally {
      setDeletingId(null);
    }
  };

  useEffect(() => {
    loadMessages();
  }, []);

  const safeMessages = messages || [];

  const today = new Date();
  const todayCount = safeMessages.filter((message) => {
    const created = new Date(message.createdAt);
    return created.toDateString() === today.toDateString();
  }).length;

  const withEmailCount = safeMessages.filter((message) => !!message.email?.trim()).length;
  const latestMessage = safeMessages[0];
  const latestTimestamp = latestMessage?.createdAt
    ? new Date(latestMessage.createdAt).toLocaleString()
    : "--";

  if (loading) {
    return (
      <div className="min-h-screen bg-black text-white font-sans selection:bg-white selection:text-black">
        <div className="h-[1px] w-full bg-white/20 fixed top-0 left-0 z-50" />
        <div className="min-h-screen flex items-center justify-center px-8">
          <div className="flex items-center gap-4 text-[10px] font-bold tracking-[0.4em] uppercase opacity-50">
            <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            Loading messages...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white font-sans selection:bg-white selection:text-black">
      <div className="h-[1px] w-full bg-white/20 fixed top-0 left-0 z-50" />

      <div className="max-w-[1600px] mx-auto px-8 py-16 lg:px-16">
        <header className="flex flex-col lg:flex-row justify-between items-end border-b border-white mb-24 pb-12 gap-8">
          <div>
            <h1 className="text-[18vw] lg:text-[180px] font-black leading-[0.75] tracking-tighter">
              MESSAGES
            </h1>
            <p className="text-[10px] font-bold tracking-[0.5em] uppercase mt-6 opacity-50">
              Inbox / Inquiries / Contact Form
            </p>
            <div className="flex items-center gap-4 mt-6 text-[10px] font-bold tracking-[0.3em] uppercase opacity-40">
              <FiClock className="text-sm" />
              <span>Live / {safeMessages.length} Records</span>
            </div>
          </div>

          <button
            onClick={loadMessages}
            disabled={loading}
            className="w-full lg:w-80 h-24 bg-white text-black hover:invert transition-all duration-500 flex items-center justify-center disabled:opacity-20"
          >
            <span className="text-xs font-black tracking-[0.4em] uppercase">
              Refresh Messages
            </span>
          </button>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-white/20 border border-white/20 mb-24">
          <div className="bg-black p-10 hover:bg-zinc-900 transition-colors">
            <div className="text-[10px] font-black tracking-[0.3em] uppercase mb-16 opacity-50">
              Total
            </div>
            <div className="text-7xl font-black tracking-tighter">
              {String(safeMessages.length).padStart(2, "0")}
            </div>
          </div>

          <div className="bg-black p-10 hover:bg-zinc-900 transition-colors">
            <div className="text-[10px] font-black tracking-[0.3em] uppercase mb-16 opacity-50">
              Today
            </div>
            <div className="text-7xl font-black tracking-tighter">
              {String(todayCount).padStart(2, "0")}
            </div>
          </div>

          <div className="bg-black p-10 hover:bg-zinc-900 transition-colors">
            <div className="text-[10px] font-black tracking-[0.3em] uppercase mb-16 opacity-50">
              With Email
            </div>
            <div className="text-7xl font-black tracking-tighter">
              {String(withEmailCount).padStart(2, "0")}
            </div>
          </div>

          <div className="bg-black p-10 hover:bg-zinc-900 transition-colors">
            <div className="text-[10px] font-black tracking-[0.3em] uppercase mb-16 opacity-50">
              Latest
            </div>
            <div className="text-2xl md:text-3xl font-black tracking-tighter break-words leading-tight">
              {latestTimestamp}
            </div>
          </div>
        </section>

        <div className="border border-white/20 bg-white/20">
          {safeMessages.length === 0 ? (
            <div className="bg-black p-12 md:p-16 min-h-[520px] flex flex-col justify-center">
              <label className="text-[10px] font-bold uppercase tracking-[0.4em] opacity-30 mb-6 block">
                State
              </label>
              <h3 className="text-5xl md:text-7xl font-black tracking-tighter mb-6">
                NO MESSAGES
              </h3>
              <p className="text-xl md:text-2xl font-medium leading-snug opacity-70 max-w-2xl">
                Contact form submissions will appear here when users send inquiries from the website.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/20">
              {safeMessages.map((message, index) => (
                <article
                  key={message.id}
                  className="bg-black hover:bg-zinc-950 transition-colors"
                >
                  <div className="p-8 md:p-12">
                    <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-8 mb-10">
                      <div className="min-w-0 flex-1">
                        <label className="text-[10px] font-bold uppercase tracking-[0.4em] opacity-30 mb-6 block">
                          Message_{String(index + 1).padStart(2, "0")}
                        </label>

                        <div className="flex flex-col gap-4">
                          <div className="text-3xl md:text-5xl font-black tracking-tighter break-words">
                            {message.name || "---"}
                          </div>

                          <a
                            href={`mailto:${message.email}`}
                            className="text-base md:text-xl font-medium break-all opacity-70 hover:opacity-100 transition-opacity"
                          >
                            {message.email || "---"}
                          </a>

                          <div className="text-[11px] md:text-xs font-bold tracking-[0.3em] uppercase opacity-40">
                            {new Date(message.createdAt).toLocaleString()}
                          </div>
                        </div>
                      </div>

                      <div className="xl:w-auto xl:flex-shrink-0">
                        <button
                          onClick={() => deleteMessage(message.id)}
                          disabled={deletingId === message.id}
                          className="w-full xl:w-64 h-16 bg-white text-black hover:invert transition-all duration-500 flex items-center justify-center disabled:opacity-20"
                        >
                          <span className="text-xs font-black tracking-[0.4em] uppercase flex items-center gap-3">
                            {deletingId === message.id ? (
                              <>
                                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                                Deleting...
                              </>
                            ) : (
                              <>
                                <FiTrash2 size={16} />
                                Delete Message
                              </>
                            )}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="border-t border-white/10 pt-10">
                      <div className="text-[10px] font-bold uppercase tracking-[0.3em] opacity-30 mb-6">
                        Message Body
                      </div>
                      <div className="text-lg md:text-[22px] font-medium leading-[1.95] whitespace-pre-wrap break-words text-white/90 max-w-none">
                        {message.message || "---"}
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <footer className="mt-32 pt-12 border-t border-white/20 flex flex-col md:flex-row justify-between items-center gap-8 opacity-40 pb-20">
          <div className="flex gap-12 text-[10px] font-black tracking-[0.2em]">
            <span>STATUS / ACTIVE</span>
            <span>VER / 2026.03</span>
          </div>
          <p className="text-[10px] font-black tracking-[0.8em] uppercase text-center md:text-right">
            MASTER_ADMIN_CORE
          </p>
        </footer>
      </div>
    </div>
  );
}