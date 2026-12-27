"use client";
import { celebrate } from "@/components/scrapbook/celebrate";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  CheckCircle2,
  CheckSquare,
  Columns3,
  Edit3,
  List,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  PriorityLevel,
  RelationshipProfile,
  SupportedLocale,
  TaskRecord,
  TaskStatus,
} from "@/types/database";
import {
  deleteTaskAction,
  saveTaskAction,
  updateTaskStatusAction,
} from "./actions";
import { formatLocalizedDate } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AuthorBadge,
  PageHeader,
  PaperNoteCard,
  ProfileAttributionSelect,
  ScrapbookEmptyState,
} from "@/components/scrapbook/primitives";

const STATUS_COLUMNS: Array<{ id: TaskStatus; vi: string; en: string }> = [
  { id: "pending", vi: "Đang chờ", en: "Pending" },
  { id: "in_progress", vi: "Đang thực hiện", en: "In Progress" },
  { id: "completed", vi: "Đã hoàn thành", en: "Completed" },
  { id: "cancelled", vi: "Đã hủy", en: "Cancelled" },
];

export function TasksView({
  profiles,
  activeProfileId,
  tasks,
}: {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  tasks: TaskRecord[];
}) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [viewMode, setViewMode] = useState<"list" | "board">("list");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<TaskRecord | null>(null);

  const [authorId, setAuthorId] = useState(defaultAuthor);
  const [assignedId, setAssignedId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("pending");
  const [priority, setPriority] = useState<PriorityLevel>("medium");
  const [category, setCategory] = useState("date_prep");
  const [dueDate, setDueDate] = useState("");

  const openModal = (item?: TaskRecord) => {
    if (item) {
      setEditing(item);
      setAuthorId(item.author_profile_id || defaultAuthor);
      setAssignedId(item.assigned_profile_id ?? "");
      setTitle(item.title);
      setDescription(item.description ?? "");
      setStatus(item.status);
      setPriority(item.priority);
      setCategory(item.category);
      setDueDate(item.due_date ?? "");
    } else {
      setEditing(null);
      setAuthorId(defaultAuthor);
      setAssignedId("");
      setTitle("");
      setDescription("");
      setStatus("pending");
      setPriority("medium");
      setCategory("date_prep");
      setDueDate("");
    }
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveTaskAction({
        id: editing?.id,
        authorProfileId: authorId,
        assignedProfileId: assignedId || null,
        title,
        description,
        status,
        priority,
        category,
        dueDate,
        tags: [],
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu công việc!" : "Task saved!");
      setOpen(false);
      router.refresh();
    });
  };

  const renderTaskCard = (task: TaskRecord) => {
    const assignee = profiles.find((p) => p.id === task.assigned_profile_id);
    return (
      <PaperNoteCard
        key={task.id}
        paperStyle={task.status === "completed" ? "sticky_cream" : "plain"}
        className="flex flex-col gap-2.5 p-4"
      >
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              startTransition(async () => {
                const result=await updateTaskStatusAction(
                  task.id,
                  task.status === "completed" ? "pending" : "completed"
                );
                if (!result.ok) return void toast.error(result.error);
                if(task.status!=="completed") celebrate("★",6);
                router.refresh();
              });
            }}
            className="flex items-center gap-2 text-left cursor-pointer"
          >
            <CheckCircle2
              className={`size-4 shrink-0 ${
                task.status === "completed"
                  ? "fill-primary text-primary-foreground"
                  : "text-muted-foreground"
              }`}
            />
            <span
              className={`font-medium text-sm ${
                task.status === "completed"
                  ? "line-through text-muted-foreground"
                  : "text-foreground"
              }`}
            >
              {task.title}
            </span>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              onClick={() => openModal(task)}
            >
              <Edit3 className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-7 text-muted-foreground hover:text-destructive"
              onClick={() => {
                startTransition(async () => {
                  await deleteTaskAction(task.id);
                  router.refresh();
                });
              }}
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        </div>

        {task.description && (
          <p className="text-xs text-muted-foreground">{task.description}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary">{task.priority}</Badge>
            {task.due_date && (
              <span className="text-muted-foreground">
                {formatLocalizedDate(task.due_date, locale)}
              </span>
            )}
            {assignee && (
              <Badge variant="cream">
                → {assignee.nickname || assignee.display_name}
              </Badge>
            )}
          </div>
          <AuthorBadge
            profileId={task.author_profile_id}
            profiles={profiles}
          />
        </div>
      </PaperNoteCard>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Việc Cần Làm" : "Shared Tasks"}
        title={
          locale === "vi"
            ? "Việc hai đứa cùng làm"
            : "Couple To-Do List"
        }
        subtitle={
          locale === "vi"
            ? "Phân công chuẩn bị buổi hẹn, chuyến đi hoặc công việc hằng ngày dưới dạng danh sách hoặc bảng Kanban."
            : "Coordinate errands, date prep, and trip checklists in List or Board view."
        }
        actions={
          <>
            <div className="flex rounded-xl border border-border bg-card p-1">
              <Button
                size="sm"
                variant={viewMode === "list" ? "secondary" : "ghost"}
                onClick={() => setViewMode("list")}
              >
                <List />
                <span>List</span>
              </Button>
              <Button
                size="sm"
                variant={viewMode === "board" ? "secondary" : "ghost"}
                onClick={() => setViewMode("board")}
              >
                <Columns3 />
                <span>Board</span>
              </Button>
            </div>
            <Button onClick={() => openModal()}>
              <Plus />
              <span>{locale === "vi" ? "Thêm việc" : "New Task"}</span>
            </Button>
          </>
        }
      />

      {tasks.length === 0 ? (
        <ScrapbookEmptyState
          icon={CheckSquare}
          title={
            locale === "vi" ? "Chưa có công việc nào" : "No tasks created yet"
          }
          description={
            locale === "vi"
              ? "Tạo danh sách chuẩn bị cho chuyến du lịch hoặc buổi kỷ niệm sắp tới."
              : "Add tasks, assign them to either partner, and track progress."
          }
          action={
            <Button onClick={() => openModal()}>
              <Plus />
              <span>{locale === "vi" ? "Tạo việc đầu tiên" : "Create Task"}</span>
            </Button>
          }
        />
      ) : viewMode === "list" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {tasks.map((t) => renderTaskCard(t))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {STATUS_COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                className="rounded-2xl border border-border bg-secondary/35 p-3.5 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="font-serif font-semibold text-sm">
                    {locale === "vi" ? col.vi : col.en}
                  </span>
                  <Badge variant="outline">{colTasks.length}</Badge>
                </div>
                <div className="flex flex-col gap-2.5">
                  {colTasks.map((t) => renderTaskCard(t))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing
                ? locale === "vi"
                  ? "Chỉnh sửa công việc"
                  : "Edit Task"
                : locale === "vi"
                  ? "Thêm công việc mới"
                  : "New Task"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Chọn người tạo và người phụ trách công việc này."
                : "Select author attribution and optional assignee."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={authorId}
              onChange={setAuthorId}
              label={locale === "vi" ? "Người tạo" : "Created by"}
            />

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Tiêu đề *" : "Task Title *"}</Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Trạng thái" : "Status"}</Label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-2.5 text-xs"
                >
                  {STATUS_COLUMNS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {locale === "vi" ? s.vi : s.en}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Độ ưu tiên" : "Priority"}</Label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-2.5 text-xs"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Người phụ trách" : "Assignee"}</Label>
                <select
                  value={assignedId}
                  onChange={(e) => setAssignedId(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-2.5 text-xs"
                >
                  <option value="">
                    {locale === "vi" ? "Cả hai" : "Both"}
                  </option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.display_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Hạn hoàn thành" : "Due Date"}</Label>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Chi tiết" : "Description"}</Label>
              <Textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu công việc" : "Save Task"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
