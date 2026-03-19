"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { BlogPost } from "@/lib/admin-types";
import { useAdmin } from "@/contexts/AdminContext";
import {
  FiEdit2,
  FiTrash2,
  FiPlus,
  FiX,
  FiCalendar,
  FiUser,
  FiTag,
  FiFileText,
  FiChevronRight,
  FiClock,
} from "react-icons/fi";

interface BlogEditorProps {
  onMessage: (type: "success" | "error", text: string) => void;
  onSave: () => void;
  saving: boolean;
}

interface BlogMetadata {
  slug: string;
  title: string;
  category: string;
  date: string;
  author: string;
  description: string;
}

export default function BlogEditor({
  onMessage,
  onSave,
  saving: parentSaving,
}: BlogEditorProps) {
  const { getAuthHeaders } = useAdmin();
  const [posts, setPosts] = useState<BlogMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPost, setSelectedPost] = useState<BlogMetadata | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);
  const [localSaving, setLocalSaving] = useState(false);

  // Form state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState("");
  const [author, setAuthor] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [slug, setSlug] = useState("");

  useEffect(() => {
    loadPosts();
  }, []);

  const loadPosts = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/blogs");
      const data = await res.json();
      if (data.posts) {
        setPosts(data.posts);
      }
    } catch (err) {
      console.error("Failed to load posts:", err);
      onMessage("error", "Failed to load blog posts");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setTitle("");
    setCategory("");
    setDate(new Date().toISOString().split("T")[0]);
    setAuthor("Santosh Timalsina");
    setDescription("");
    setContent("");
    setSlug("");
    setSelectedPost(null);
    setIsCreating(false);
    setIsEditing(false);
  };

  const handleCreateNew = () => {
    resetForm();
    setIsCreating(true);
    setDate(new Date().toISOString().split("T")[0]);
  };

  const handleEdit = async (post: BlogMetadata) => {
    setSelectedPost(post);
    setTitle(post.title);
    setCategory(post.category);
    setDate(post.date);
    setAuthor(post.author);
    setDescription(post.description || "");
    setSlug(post.slug);
    setIsEditing(true);
    setIsCreating(false);

    // Load the full content for this post
    try {
      const res = await fetch(`/api/blogs?slug=${post.slug}`);
      const data = await res.json();
      if (data.post && data.post.content) {
        setContent(data.post.content);
      }
    } catch (err) {
      console.error("Failed to load post content:", err);
      onMessage("error", "Failed to load post content");
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      onMessage("error", "Title is required");
      return;
    }
    // Content optional now - title only required

    // Set saving state first
    setLocalSaving(true);

    // Add a minimum delay to make the feedback more noticeable (1.5 seconds)
    const minSaveTime = new Promise((resolve) => setTimeout(resolve, 1500));

    const payload = {
      title,
      category,
      date,
      author,
      description,
      content,
      ...(isEditing && { slug }),
    };

    try {
      console.log("BLOG SAVE REQUEST:", { isEditing, payload });
      const res = await fetch("/api/blogs", {
        method: isEditing ? "PUT" : "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      console.log("BLOG SAVE RESPONSE:", { status: res.status, ok: res.ok, data });

      if (!res.ok) {
        throw new Error(data.error || `Failed to save blog post (HTTP ${res.status})`);
      }

      // Wait for minimum save time
      await minSaveTime;

      onMessage(
        "success",
        isEditing ? "Blog post updated successfully!" : "Blog post created successfully!"
      );
      resetForm();
      loadPosts();
      onSave();
    } catch (err) {
      console.error("Save error:", err);
      onMessage("error", err instanceof Error ? err.message : "Failed to save blog post");
    } finally {
      setLocalSaving(false);
    }
  };

  const handleDelete = async (postSlug: string) => {
    if (!confirm("Are you sure you want to delete this blog post? This action cannot be undone.")) {
      return;
    }

    setDeletingSlug(postSlug);
    try {
      console.log("BLOG DELETE REQUEST:", postSlug);
      const res = await fetch(`/api/blogs?slug=${postSlug}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });

      const data = await res.json();
      console.log("BLOG DELETE RESPONSE:", { status: res.status, ok: res.ok, data });

      if (!res.ok) {
        throw new Error(data.error || `Failed to delete blog post (HTTP ${res.status})`);
      }

      onMessage("success", "Blog post deleted!");
      loadPosts();
      if (selectedPost?.slug === postSlug) {
        resetForm();
      }
    } catch (err) {
      console.error("Delete error:", err);
      onMessage("error", err instanceof Error ? err.message : "Failed to delete blog post");
    } finally {
      setDeletingSlug(null);
    }
  };

  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
  };

  // Render list view
  if (!isCreating && !isEditing) {
    return (
      <div className="min-h-screen bg-black text-white font-sans selection:bg-white selection:text-black">
        <div className="h-[1px] w-full bg-white/20 fixed top-0 left-0 z-50" />

        <div className="max-w-[1600px] mx-auto px-8 py-16 lg:px-16">
          <header className="flex flex-col lg:flex-row justify-between items-end border-b border-white mb-24 pb-12 gap-8">
            <div>
              <h1 className="text-[14vw] lg:text-[140px] font-black leading-[0.75] tracking-tighter">
                BLOGS
              </h1>
              <p className="text-[10px] font-bold tracking-[0.5em] uppercase mt-6 opacity-50">
                Content / Publishing / Management
              </p>
            </div>

            <button
              onClick={handleCreateNew}
              className="w-full lg:w-80 h-24 bg-white text-black hover:invert transition-all duration-500 flex items-center justify-center"
            >
              <span className="flex items-center gap-3 text-xs font-black tracking-[0.4em] uppercase">
                <FiPlus size={16} />
                New Post
              </span>
            </button>
          </header>

          {loading ? (
            <div className="flex items-center justify-center py-32 border border-white/20 bg-black">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
            </div>
          ) : posts.length === 0 ? (
            <section className="border border-white/20 bg-black">
              <div className="flex flex-col items-center justify-center py-32 px-8 text-center">
                <div className="mb-8 flex h-24 w-24 items-center justify-center border border-white/20 bg-black">
                  <FiFileText size={36} />
                </div>

                <p className="text-[10px] font-bold tracking-[0.4em] uppercase opacity-40 mb-10">
                  No Blog Posts Available
                </p>

                <button
                  onClick={handleCreateNew}
                  className="h-16 px-10 bg-white text-black hover:invert transition-all duration-500 flex items-center justify-center"
                >
                  <span className="text-xs font-black tracking-[0.4em] uppercase">
                    Create First Post
                  </span>
                </button>
              </div>
            </section>
          ) : (
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-white/20 border border-white/20">
              {posts.map((post, idx) => (
                <motion.div
                  key={post.slug}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="bg-black p-10 hover:bg-zinc-950 transition-colors"
                >
                  <div className="flex items-start justify-between gap-6 border-b border-white/20 pb-8 mb-8">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-4 mb-6">
                        <span className="text-[10px] font-bold tracking-[0.3em] uppercase opacity-70">
                          {post.category || "Uncategorized"}
                        </span>
                        <span className="flex items-center gap-2 text-[10px] font-bold tracking-[0.3em] uppercase opacity-40">
                          <FiClock size={12} />
                          {post.date}
                        </span>
                      </div>

                      <h3 className="text-3xl md:text-4xl font-black tracking-tighter break-words">
                        {post.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() => handleEdit(post)}
                        className="h-12 w-12 border border-white/20 hover:bg-white hover:text-black transition-all duration-300 flex items-center justify-center"
                      >
                        <FiEdit2 size={16} />
                      </button>

                      <button
                        onClick={() => handleDelete(post.slug)}
                        disabled={deletingSlug === post.slug}
                        className="h-12 w-12 border border-white/20 hover:bg-white hover:text-black transition-all duration-300 flex items-center justify-center disabled:opacity-30"
                      >
                        <FiTrash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-8">
                    {post.description && (
                      <div>
                        <p className="text-[10px] font-bold tracking-[0.4em] uppercase opacity-30 mb-4">
                          Brief
                        </p>
                        <p className="text-lg leading-relaxed opacity-80">
                          {post.description}
                        </p>
                      </div>
                    )}

                    <div>
                      <p className="text-[10px] font-bold tracking-[0.4em] uppercase opacity-30 mb-4">
                        Author
                      </p>
                      <div className="flex items-center gap-3 text-sm opacity-70">
                        <FiUser size={14} />
                        <span>{post.author}</span>
                      </div>
                    </div>

                    <div>
                      <p className="text-[10px] font-bold tracking-[0.4em] uppercase opacity-30 mb-4">
                        Slug
                      </p>
                      <p className="text-sm break-all opacity-70">{post.slug}</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </section>
          )}

          <footer className="mt-32 pt-12 border-t border-white/20 flex flex-col md:flex-row justify-between items-center gap-8 opacity-40 pb-20">
            <div className="flex gap-12 text-[10px] font-black tracking-[0.2em]">
              <span>STATUS / ACTIVE</span>
              <span>VER / 2026.03</span>
            </div>
            <p className="text-[10px] font-black tracking-[0.8em] uppercase text-center md:text-right">
              BLOG_ADMIN_CORE
            </p>
          </footer>
        </div>
      </div>
    );
  }

  // Render editor
  return (
    <div className="min-h-screen bg-black text-white font-sans selection:bg-white selection:text-black">
      <div className="h-[1px] w-full bg-white/20 fixed top-0 left-0 z-50" />

      <div className="max-w-[1600px] mx-auto px-8 py-16 lg:px-16">
        <header className="flex flex-col lg:flex-row justify-between items-end border-b border-white mb-24 pb-12 gap-8">
          <div>
            <h1 className="text-[12vw] lg:text-[140px] font-black leading-[0.75] tracking-tighter">
              {isCreating ? "CREATE" : "EDIT"}
            </h1>
            <p className="text-[10px] font-bold tracking-[0.5em] uppercase mt-6 opacity-50">
              {isCreating
                ? "Blog / Creation / Interface"
                : `Blog / Editing / ${selectedPost?.title || "Record"}`}
            </p>
          </div>

          <div className="w-full lg:w-auto flex flex-col sm:flex-row gap-px bg-white/20 border border-white/20">
            <button
              onClick={resetForm}
              className="w-full sm:w-56 h-24 bg-black text-white hover:bg-zinc-950 transition-all duration-500 flex items-center justify-center"
            >
              <span className="flex items-center gap-3 text-xs font-black tracking-[0.4em] uppercase">
                <FiX size={16} />
                Cancel
              </span>
            </button>

            <button
              onClick={handleSave}
              disabled={localSaving || parentSaving}
              className="w-full sm:w-80 h-24 bg-white text-black hover:invert transition-all duration-500 flex items-center justify-center disabled:opacity-20"
            >
              <span className="text-xs font-black tracking-[0.4em] uppercase">
                {localSaving || parentSaving
                  ? "EXECUTING..."
                  : isEditing
                  ? "UPDATE POST"
                  : "CREATE POST"}
              </span>
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-px bg-white/20 border border-white/20">
          <div className="lg:col-span-8 bg-black divide-y divide-white/20">
            <div className="p-12 group">
              <label className="text-[10px] font-bold uppercase tracking-[0.4em] opacity-30 mb-6 block">
                Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (isCreating) {
                    setSlug(generateSlug(e.target.value));
                  }
                }}
                className="bg-transparent text-5xl md:text-7xl font-black tracking-tighter outline-none w-full hover:pl-4 transition-all placeholder:opacity-20"
                placeholder="POST_TITLE"
              />
            </div>

            {isEditing && (
              <div className="p-12 group">
                <label className="text-[10px] font-bold uppercase tracking-[0.4em] opacity-30 mb-6 block">
                  Slug
                </label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="bg-transparent text-2xl md:text-4xl font-black tracking-tighter outline-none w-full hover:pl-4 transition-all placeholder:opacity-20"
                  placeholder="post-url-slug"
                />
              </div>
            )}

            <div className="p-12 group">
              <label className="mb-6 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.4em] opacity-30">
                <FiFileText size={14} />
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                className="bg-transparent text-xl md:text-2xl font-medium leading-snug outline-none w-full resize-none placeholder:opacity-20"
                placeholder="POST_EXCERPT"
              />
            </div>

            <div className="p-12 group">
              <label className="mb-6 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.4em] opacity-30">
                <FiFileText size={14} />
                Content
              </label>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={16}
                className="bg-transparent text-base md:text-lg font-mono leading-relaxed outline-none w-full resize-y placeholder:opacity-20"
                placeholder={`Write your content here... You can use MDX format.

Example format:
---
title: "Your Title"
category: "Your Category"
date: "2026-01-01"
author: "Your Name"
---

<div className="content-section">
  <h3 className="section-label">01 / SECTION TITLE</h3>
  <p className="hero-para">Your hero paragraph here.</p>
  <p>Your regular paragraph here.</p>
</div>`}
              />
            </div>
          </div>

          <div className="lg:col-span-4 bg-black flex flex-col divide-y divide-white/20 border-l border-white/20">
            <div className="p-12">
              <label className="mb-6 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.4em] opacity-30">
                <FiTag size={14} />
                Category
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="bg-transparent text-2xl font-black outline-none w-full uppercase placeholder:opacity-20"
                placeholder="AI & AGENTS"
              />
            </div>

            <div className="p-12">
              <label className="mb-6 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.4em] opacity-30">
                <FiCalendar size={14} />
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="bg-transparent text-2xl font-black outline-none w-full"
              />
            </div>

            <div className="p-12">
              <label className="mb-6 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.4em] opacity-30">
                <FiUser size={14} />
                Author
              </label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="bg-transparent text-2xl font-black outline-none w-full uppercase placeholder:opacity-20"
                placeholder="AUTHOR_NAME"
              />
            </div>

            <div className="p-12 flex-grow bg-zinc-950">
              <label className="text-[10px] font-bold uppercase tracking-[0.4em] opacity-30 mb-6 block">
                Entry State
              </label>

              <div className="space-y-6">
                <div className="border border-white/20 bg-black p-6">
                  <p className="text-[10px] font-black tracking-[0.3em] uppercase opacity-50 mb-4">
                    Mode
                  </p>
                  <p className="text-2xl font-black tracking-tighter">
                    {isEditing ? "EDITING" : "CREATING"}
                  </p>
                </div>

                <div className="border border-white/20 bg-black p-6">
                  <p className="text-[10px] font-black tracking-[0.3em] uppercase opacity-50 mb-4">
                    Generated Slug
                  </p>
                  <p className="text-sm break-all opacity-70">
                    {slug || "—"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <footer className="mt-32 pt-12 border-t border-white/20 flex flex-col md:flex-row justify-between items-center gap-8 opacity-40 pb-20">
          <div className="flex gap-12 text-[10px] font-black tracking-[0.2em]">
            <span>STATUS / ACTIVE</span>
            <span>VER / 2026.03</span>
          </div>
          <p className="text-[10px] font-black tracking-[0.8em] uppercase text-center md:text-right">
            BLOG_ADMIN_CORE
          </p>
        </footer>
      </div>
    </div>
  );
}