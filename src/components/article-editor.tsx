"use client";

import { useState, useTransition } from "react";
import { Loader2, Plus, Pencil, Trash2, X, ExternalLink } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  createArticle,
  updateArticle,
  deleteArticle,
} from "@/app/actions";
import { relativeTime } from "@/lib/utils";

export interface ArticleItem {
  id: string;
  title: string;
  body: string;
  url: string | null;
  tags: string[];
  updatedAt: Date | string;
}

const inputCls =
  "w-full rounded-[var(--radius)] border border-border bg-bg px-3 py-2 text-sm text-fg outline-none placeholder:text-muted focus:border-brand/50 focus:ring-2 focus:ring-brand/30 disabled:opacity-60";

export function ArticleEditor({ articles }: { articles: ArticleItem[] }) {
  return (
    <div className="space-y-6">
      <AddArticleForm />
      {articles.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted">
            No articles yet. Add one above to give the agent something to cite.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {articles.map((a) => (
            <ArticleRow key={a.id} article={a} />
          ))}
        </div>
      )}
    </div>
  );
}

function AddArticleForm() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [body, setBody] = useState("");
  const [pending, startTransition] = useTransition();

  function reset() {
    setTitle("");
    setUrl("");
    setBody("");
    setOpen(false);
  }

  function handleCreate() {
    startTransition(async () => {
      await createArticle({ title, body, url: url || undefined });
      reset();
    });
  }

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        Add article
      </Button>
    );
  }

  return (
    <Card>
      <CardHeader className="flex items-center justify-between">
        <CardTitle>New article</CardTitle>
        <Button variant="ghost" size="icon" onClick={reset}>
          <X className="h-4 w-4" />
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        <input
          className={inputCls}
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={pending}
        />
        <input
          className={inputCls}
          placeholder="Source URL (optional)"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={pending}
        />
        <textarea
          className={inputCls}
          placeholder="Article body…"
          rows={6}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          disabled={pending}
        />
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={reset} disabled={pending}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleCreate}
            disabled={pending || !title.trim() || !body.trim()}
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Create
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ArticleRow({ article }: { article: ArticleItem }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(article.title);
  const [url, setUrl] = useState(article.url ?? "");
  const [body, setBody] = useState(article.body);
  const [pending, startTransition] = useTransition();

  function handleSave() {
    startTransition(async () => {
      await updateArticle(article.id, { title, body, url: url || undefined });
      setEditing(false);
    });
  }

  function handleDelete() {
    startTransition(async () => {
      await deleteArticle(article.id);
    });
  }

  if (editing) {
    return (
      <Card>
        <CardContent className="space-y-3 pt-5">
          <input
            className={inputCls}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={pending}
          />
          <input
            className={inputCls}
            placeholder="Source URL (optional)"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={pending}
          />
          <textarea
            className={inputCls}
            rows={6}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            disabled={pending}
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditing(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={pending || !title.trim() || !body.trim()}
            >
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Save
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-fg">{article.title}</h3>
              {article.url ? (
                <a
                  href={article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted hover:text-brand"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : null}
            </div>
            <p className="mt-1.5 line-clamp-2 text-sm text-muted">
              {article.body}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {article.tags.map((tag) => (
                <Badge key={tag} tone="default">
                  {tag}
                </Badge>
              ))}
              <span className="text-xs text-muted">
                updated {relativeTime(article.updatedAt)}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setEditing(true)}
              disabled={pending}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleDelete}
              disabled={pending}
            >
              {pending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4 text-danger" />
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
