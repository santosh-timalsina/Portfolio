"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Project } from "@/lib/admin-types";
import { getAuthHeaders } from "@/lib/admin-utils";
import {
  FiEdit2,
  FiTrash2,
  FiPlus,
  FiX,
  FiLink,
  FiStar,
  FiImage,
  FiCode,
} from "react-icons/fi";

interface ProjectEditorProps {
  onMessage: (type: "success" | "error", text: string) => void;
  onSave: () => void;
  saving: boolean;
  projects?: Project[];
}

export default function ProjectEditor({
  onMessage,
  onSave,
  saving: parentSaving,
  projects: initialProjects,
}: ProjectEditorProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [localSaving, setLocalSaving] = useState(false);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [tech, setTech] = useState("");
  const [link, setLink] = useState("");
  const [featured, setFeatured] = useState(false);
  const [image, setImage] = useState("");

  useEffect(() => {
    loadProjects();
  }, []);

  const handleAuthError = (message?: string) => {
    const text = message || "Your session has expired. Please login again.";
    onMessage("error", text);

    if (typeof window !== "undefined") {
      localStorage.removeItem("admin_token");

      setTimeout(() => {
        window.location.href = "/admin/login";
      }, 1200);
    }
  };

  const loadProjects = async () => {
    setLoading(true);

    try {
      const res = await fetch("/api/content", {
        headers: getAuthHeaders(),
      });

      let data: any = null;
      const contentType = res.headers.get("content-type");

      if (contentType && contentType.includes("application/json")) {
        data = await res.json();
      }

      if (res.status === 401 || res.status === 403) {
        handleAuthError(data?.error);
        return;
      }

      if (!res.ok) {
        throw new Error(data?.error || `Failed to load projects (${res.status})`);
      }

      if (data?.projects && Array.isArray(data.projects)) {
        setProjects(data.projects);
      } else if (initialProjects) {
        setProjects(initialProjects);
      } else {
        setProjects([]);
      }
    } catch (err) {
      console.error("Failed to load projects:", err);

      if (initialProjects) {
        setProjects(initialProjects);
      }
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setTitle("");
    setCategory("");
    setDescription("");
    setTech("");
    setLink("");
    setFeatured(false);
    setImage("");
    setSelectedProject(null);
    setIsCreating(false);
    setIsEditing(false);
  };

  const handleCreateNew = () => {
    resetForm();
    setIsCreating(true);
  };

  const handleEdit = (project: Project) => {
    setSelectedProject(project);
    setTitle(project.title);
    setCategory(project.category);
    setDescription(project.description);
    setTech(project.tech.join(", "));
    setLink(project.link);
    setFeatured(project.featured);
    setImage(project.image);
    setIsEditing(true);
    setIsCreating(false);
  };

  const handleSave = async () => {
    if (!title.trim()) {
      onMessage("error", "Project title is required");
      return;
    }
    // Description is now optional as requested

    setLocalSaving(true);

    const minSaveTime = new Promise((resolve) => setTimeout(resolve, 800));

    const projectData = {
      title: title.trim(),
      category: category.trim(),
      description: description.trim(),
      tech: tech
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      link: link.trim(),
      featured,
      image: image.trim(),
      ...(isEditing && selectedProject ? { id: selectedProject.id } : {}),
    };

    try {
      let updatedProjects: Project[];

      if (isEditing && selectedProject) {
        updatedProjects = projects.map((p) =>
          p.id === selectedProject.id
            ? ({ ...p, ...projectData } as Project)
            : p
        );
      } else {
        const newProject: Project = {
          ...(projectData as Omit<Project, "id">),
          id: `proj_${Date.now()}`,
        };

        updatedProjects = [...projects, newProject];
      }

      const res = await fetch("/api/content", {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          section: "projects",
          data: updatedProjects,
        }),
      });

      let data: any = null;
      const contentType = res.headers.get("content-type");

      if (contentType && contentType.includes("application/json")) {
        data = await res.json();
      } else {
        data = {
          error: `Server error: ${res.status} ${res.statusText}`,
        };
      }

      if (res.status === 401 || res.status === 403) {
        handleAuthError(data?.error);
        return;
      }

      console.log("SAVE RESPONSE:", { status: res.status, ok: res.ok, data });
      if (!res.ok) {
        throw new Error(data?.error || `Failed to save project (HTTP ${res.status}: ${res.statusText})`);
      }

      await minSaveTime;

      onMessage("success", isEditing ? "Project updated successfully!" : "Project created successfully!");
      setProjects(updatedProjects);
      resetForm();
      onSave();
      // Reload to confirm server state
      loadProjects();
    } catch (err) {
      console.error("Save error:", err);
      onMessage(
        "error",
        err instanceof Error ? err.message : "Failed to save project"
      );
    } finally {
      setLocalSaving(false);
    }
  };

  const handleDelete = async (projectId: string) => {
    if (
      !confirm(
        "Are you sure you want to delete this project? This action cannot be undone."
      )
    ) {
      return;
    }

    setDeletingId(projectId);

    try {
      const updatedProjects = projects.filter((p) => p.id !== projectId);

      const res = await fetch("/api/content", {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          section: "projects",
          data: updatedProjects,
        }),
      });

      let data: any = null;
      const contentType = res.headers.get("content-type");

      if (contentType && contentType.includes("application/json")) {
        data = await res.json();
      } else {
        data = {
          error: `Server error: ${res.status} ${res.statusText}`,
        };
      }

      if (res.status === 401 || res.status === 403) {
        handleAuthError(data?.error);
        return;
      }

      console.log("DELETE RESPONSE:", { status: res.status, ok: res.ok, data });
      if (!res.ok) {
        const errorMessage = data?.error || "Failed to delete project";
        const details =
          Array.isArray(data?.details) && data.details.length > 0
            ? ` (${data.details.join(", ")})`
            : "";

        throw new Error(errorMessage + details);
      }

      onMessage("success", "Project deleted!");
      setProjects(updatedProjects);

      if (selectedProject?.id === projectId) {
        resetForm();
      }

      onSave();
    } catch (err) {
      console.error("Delete error:", err);
      onMessage(
        "error",
        err instanceof Error ? err.message : "Failed to delete project"
      );
    } finally {
      setDeletingId(null);
    }
  };

  if (!isCreating && !isEditing) {
    return (
      <div className="min-h-screen bg-black text-white font-sans selection:bg-white selection:text-black">
        <div className="h-[1px] w-full bg-white/20 fixed top-0 left-0 z-50" />

        <div className="max-w-[1600px] mx-auto px-8 py-16 lg:px-16">
          <header className="flex flex-col lg:flex-row justify-between items-end border-b border-white mb-24 pb-12 gap-8">
            <div>
              <h1 className="text-[14vw] lg:text-[140px] font-black leading-[0.75] tracking-tighter">
                PROJECTS
              </h1>
              <p className="text-[10px] font-bold tracking-[0.5em] uppercase mt-6 opacity-50">
                Portfolio / System / Management
              </p>
            </div>

            <button
              onClick={handleCreateNew}
              className="w-full lg:w-80 h-24 bg-white text-black hover:invert transition-all duration-500 flex items-center justify-center"
            >
              <span className="flex items-center gap-3 text-xs font-black tracking-[0.4em] uppercase">
                <FiPlus size={16} />
                New Project
              </span>
            </button>
          </header>

          {loading ? (
            <div className="flex items-center justify-center py-32 border border-white/20 bg-black">
              <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-white"></div>
            </div>
          ) : projects.length === 0 ? (
            <section className="border border-white/20 bg-black">
              <div className="flex flex-col items-center justify-center py-32 px-8 text-center">
                <div className="mb-8 flex h-24 w-24 items-center justify-center border border-white/20 bg-black">
                  <FiCode size={36} />
                </div>

                <p className="text-[10px] font-bold tracking-[0.4em] uppercase opacity-40 mb-10">
                  No Projects Available
                </p>

                <button
                  onClick={handleCreateNew}
                  className="h-16 px-10 bg-white text-black hover:invert transition-all duration-500 flex items-center justify-center"
                >
                  <span className="text-xs font-black tracking-[0.4em] uppercase">
                    Add First Project
                  </span>
                </button>
              </div>
            </section>
          ) : (
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-white/20 border border-white/20">
              {projects.map((project, idx) => (
                <motion.div
                  key={project.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="bg-black p-10 hover:bg-zinc-950 transition-colors"
                >
                  <div className="flex items-start justify-between gap-6 border-b border-white/20 pb-8 mb-8">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-3 mb-6">
                        {project.featured && (
                          <span className="text-[10px] font-bold tracking-[0.3em] uppercase opacity-70">
                            Featured
                          </span>
                        )}

                        {project.category && (
                          <span className="text-[10px] font-bold tracking-[0.3em] uppercase opacity-40">
                            {project.category}
                          </span>
                        )}
                      </div>

                      <h3 className="text-3xl md:text-4xl font-black tracking-tighter break-words">
                        {project.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() => handleEdit(project)}
                        className="h-12 w-12 border border-white/20 hover:bg-white hover:text-black transition-all duration-300 flex items-center justify-center"
                      >
                        <FiEdit2 size={16} />
                      </button>

                      <button
                        onClick={() => handleDelete(project.id)}
                        disabled={deletingId === project.id}
                        className="h-12 w-12 border border-white/20 hover:bg-white hover:text-black transition-all duration-300 flex items-center justify-center disabled:opacity-30"
                      >
                        <FiTrash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-8">
                    <div>
                      <p className="text-[10px] font-bold tracking-[0.4em] uppercase opacity-30 mb-4">
                        Brief
                      </p>
                      <p className="text-lg leading-relaxed opacity-80">
                        {project.description || "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] font-bold tracking-[0.4em] uppercase opacity-30 mb-4">
                        Stack
                      </p>
                      <div className="flex flex-wrap gap-3">
                        {project.tech.length > 0 ? (
                          project.tech.map((t, i) => (
                            <span
                              key={i}
                              className="text-[10px] font-bold tracking-[0.3em] uppercase opacity-70"
                            >
                              {t}
                            </span>
                          ))
                        ) : (
                          <span className="text-[10px] font-bold tracking-[0.3em] uppercase opacity-20">
                            None
                          </span>
                        )}
                      </div>
                    </div>

                    {(project.link || project.image) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-white/20 border border-white/20">
                        <div className="bg-black p-6">
                          <p className="text-[10px] font-bold tracking-[0.4em] uppercase opacity-30 mb-3">
                            Link
                          </p>
                          <p className="text-sm break-all opacity-80">
                            {project.link || "—"}
                          </p>
                        </div>
                        <div className="bg-black p-6">
                          <p className="text-[10px] font-bold tracking-[0.4em] uppercase opacity-30 mb-3">
                            Image
                          </p>
                          <p className="text-sm break-all opacity-80">
                            {project.image || "—"}
                          </p>
                        </div>
                      </div>
                    )}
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
              PROJECT_ADMIN_CORE
            </p>
          </footer>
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
            <h1 className="text-[12vw] lg:text-[140px] font-black leading-[0.75] tracking-tighter">
              {isCreating ? "CREATE" : "EDIT"}
            </h1>
            <p className="text-[10px] font-bold tracking-[0.5em] uppercase mt-6 opacity-50">
              {isCreating
                ? "Project / Creation / Interface"
                : `Project / Editing / ${selectedProject?.title || "Record"}`}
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
                  ? "UPDATE PROJECT"
                  : "CREATE PROJECT"}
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
                onChange={(e) => setTitle(e.target.value)}
                className="bg-transparent text-5xl md:text-7xl font-black tracking-tighter outline-none w-full hover:pl-4 transition-all placeholder:opacity-20"
                placeholder="PROJECT_TITLE"
              />
            </div>

            <div className="p-12 group">
              <label className="text-[10px] font-bold uppercase tracking-[0.4em] opacity-30 mb-6 block">
                Category
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="bg-transparent text-3xl md:text-5xl font-black tracking-tighter outline-none w-full hover:pl-4 transition-all placeholder:opacity-20 uppercase"
                placeholder="PROJECT_CATEGORY"
              />
            </div>

            <div className="p-12 group">
              <label className="mb-6 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.4em] opacity-30">
                <FiCode size={14} />
                Tech Stack
              </label>
              <input
                type="text"
                value={tech}
                onChange={(e) => setTech(e.target.value)}
                className="bg-transparent text-2xl md:text-4xl font-black tracking-tighter outline-none w-full hover:pl-4 transition-all placeholder:opacity-20"
                placeholder="NEXT.JS, TYPESCRIPT, POSTGRESQL"
              />
            </div>

            <div className="p-12 group">
              <label className="text-[10px] font-bold uppercase tracking-[0.4em] opacity-30 mb-6 block">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={6}
                className="bg-transparent text-xl md:text-2xl font-medium leading-snug outline-none w-full resize-none placeholder:opacity-20"
                placeholder="PROJECT_BRIEF"
              />
            </div>
          </div>

          <div className="lg:col-span-4 bg-black flex flex-col divide-y divide-white/20 border-l border-white/20">
            <div className="p-12">
              <label className="mb-6 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.4em] opacity-30">
                <FiLink size={14} />
                Project Link
              </label>
              <input
                type="url"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                className="bg-transparent text-2xl font-black outline-none w-full break-all placeholder:opacity-20"
                placeholder="HTTPS://..."
              />
            </div>

            <div className="p-12">
              <label className="mb-6 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.4em] opacity-30">
                <FiImage size={14} />
                Image URL
              </label>
              <input
                type="url"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                className="bg-transparent text-2xl font-black outline-none w-full break-all placeholder:opacity-20"
                placeholder="/PROJECT-IMAGE.JPG"
              />
            </div>

            <div className="p-12 flex-grow bg-zinc-950">
              <label className="text-[10px] font-bold uppercase tracking-[0.4em] opacity-30 mb-6 block">
                Featured Flag
              </label>

              <div className="flex flex-col gap-8">
                <button
                  type="button"
                  onClick={() => setFeatured(!featured)}
                  className="relative h-20 w-full border border-white/20 bg-black hover:bg-white hover:text-black transition-all duration-500 flex items-center justify-between px-6"
                >
                  <span className="text-[10px] font-black tracking-[0.4em] uppercase">
                    {featured ? "Enabled" : "Disabled"}
                  </span>
                  <span className="flex items-center gap-2 text-[10px] font-black tracking-[0.3em] uppercase">
                    <FiStar size={14} />
                    Featured
                  </span>
                </button>

                <p className="text-sm leading-relaxed opacity-60">
                  Toggle whether this project appears as a featured portfolio item.
                </p>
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
            PROJECT_ADMIN_CORE
          </p>
        </footer>
      </div>
    </div>
  );
}