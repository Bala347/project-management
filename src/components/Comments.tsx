"use client";

import { useEffect, useState, useTransition } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { addCommentAction, deleteCommentAction, listCommentsAction, updateCommentAction } from "@/app/actions";
import type { Comment } from "@/db/schema";
import { formatRelative } from "@/lib/format";

function showError(e: unknown) {
  alert(e instanceof Error ? e.message : "Something went wrong");
}

/** A task's Comments, oldest first, with a box to add one. */
export function Comments({ taskId }: { taskId: string }) {
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [draft, setDraft] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let live = true;
    listCommentsAction(taskId)
      .then((c) => live && setComments(c))
      .catch(showError);
    return () => {
      live = false;
    };
  }, [taskId]);

  function add() {
    const body = draft.trim();
    if (!body) return;
    startTransition(async () => {
      try {
        const c = await addCommentAction(taskId, body);
        setComments((cs) => [...(cs ?? []), c]);
        setDraft("");
      } catch (e) {
        showError(e);
      }
    });
  }

  function save(id: string, body: string) {
    startTransition(async () => {
      try {
        const c = await updateCommentAction(id, body);
        setComments((cs) => (cs ?? []).map((x) => (x.id === id ? c : x)));
      } catch (e) {
        showError(e);
      }
    });
  }

  function remove(id: string) {
    if (!confirm("Delete this comment? This can't be undone.")) return;
    startTransition(async () => {
      try {
        await deleteCommentAction(id);
        setComments((cs) => (cs ?? []).filter((x) => x.id !== id));
      } catch (e) {
        showError(e);
      }
    });
  }

  return (
    <section className="mt-8">
      <h3 className="mb-3 text-[16px] font-medium">
        Comments
        {comments && comments.length > 0 && (
          <span className="ml-2 text-[14px] font-normal text-ink-faint">{comments.length}</span>
        )}
      </h3>

      {comments === null ? (
        <p className="text-[14px] text-ink-faint">Loading…</p>
      ) : (
        <ul className="space-y-3">
          {comments.map((c) => (
            <CommentItem key={c.id} comment={c} onSave={(body) => save(c.id, body)} onDelete={() => remove(c.id)} />
          ))}
        </ul>
      )}

      <div className="mt-4">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) add();
          }}
          placeholder="Add a comment"
          aria-label="New comment"
          className="min-h-[80px] w-full resize-y rounded-lg border border-line-strong px-4 py-3 text-[15px] leading-relaxed outline-none placeholder:text-ink-muted hover:border-ink-faint focus:border-primary"
        />
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={add}
            disabled={pending || !draft.trim()}
            className="h-8 rounded-md bg-primary px-3 text-[14px] text-white hover:bg-primary-hover disabled:opacity-50"
          >
            Comment
          </button>
        </div>
      </div>
    </section>
  );
}

function CommentItem({
  comment,
  onSave,
  onDelete,
}: {
  comment: Comment;
  onSave: (body: string) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(comment.body);

  function save() {
    const b = body.trim();
    if (!b) return;
    if (b !== comment.body) onSave(b);
    setEditing(false);
  }

  return (
    <li className="group rounded-lg border border-line px-4 py-3">
      <div className="mb-1 flex items-center gap-2 text-[13px] text-ink-faint">
        <span title={new Date(comment.createdAt).toLocaleString()}>{formatRelative(comment.createdAt)}</span>
        {comment.editedAt && (
          <span title={`Edited ${new Date(comment.editedAt).toLocaleString()}`}>· edited</span>
        )}
        {!editing && (
          <span className="ml-auto flex gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100">
            <button
              type="button"
              aria-label="Edit comment"
              onClick={() => {
                setBody(comment.body);
                setEditing(true);
              }}
              className="rounded p-1 hover:bg-hover hover:text-ink"
            >
              <Pencil size={13} />
            </button>
            <button
              type="button"
              aria-label="Delete comment"
              onClick={onDelete}
              className="rounded p-1 hover:bg-hover hover:text-danger"
            >
              <Trash2 size={13} />
            </button>
          </span>
        )}
      </div>
      {editing ? (
        <div>
          <textarea
            autoFocus
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save();
              if (e.key === "Escape") setEditing(false);
            }}
            aria-label="Edit comment"
            className="min-h-[70px] w-full resize-y rounded-md border border-primary px-3 py-2 text-[15px] outline-none"
          />
          <div className="mt-1 flex justify-end gap-2 text-[13px]">
            <button type="button" onClick={() => setEditing(false)} className="rounded px-2 py-1 hover:bg-hover">
              Cancel
            </button>
            <button
              type="button"
              onClick={save}
              disabled={!body.trim()}
              className="rounded bg-primary px-2 py-1 text-white disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </div>
      ) : (
        <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{comment.body}</p>
      )}
    </li>
  );
}
