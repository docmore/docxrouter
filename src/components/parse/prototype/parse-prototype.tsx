"use client";

/* eslint-disable react-hooks/set-state-in-effect -- 原型需要在挂载后读取 localStorage 并补齐示例结果 */

import {
  ArrowLeft,
  Braces,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  GripVertical,
  ImageIcon,
  Loader2,
  Maximize2,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  RotateCcw,
  Settings2,
  Sparkles,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { DocumentStage, type StageSource } from "@/components/doc/document-stage";
import { DocSpecRenderer } from "@/components/doc/doc-spec-renderer";
import { highlightJson } from "@/components/json-highlight";
import { MarkdownView } from "@/components/markdown-view";
import { ParseModelPicker } from "@/components/parse/prototype/parse-model-picker";
import { ParseParamsSheet } from "@/components/parse/prototype/parse-params-sheet";
import { ParseResultBlock } from "@/components/parse/prototype/parse-result-block";
import {
  DEFAULT_PROTOTYPE_PARAMS,
  buildExamplePrototypeResult,
  changedParamCount,
  exampleDocument,
  paramsSignature,
  type CachedResult,
  type PrototypeDocument,
  type PrototypeParams,
  type RunState,
} from "@/components/parse/prototype/prototype-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EXAMPLES, type ExampleDoc } from "@/lib/examples";
import { formatBytes, isAcceptedImageType, MAX_UPLOAD_BYTES } from "@/lib/parse/limits";
import type { BBox, ParseElement, UnifiedParseResult } from "@/lib/parse/types";
import { MODELS, MODEL_MAP, type ModelId } from "@/lib/models";
import { PARSE_API } from "@/lib/paths";
import { cn } from "@/lib/utils";

type MobileTab = "documents" | "preview" | "result";
type DocumentFilter = "all" | "mine" | "samples";
type ResultView = "blocks" | "markdown" | "json";

interface ParsePrototypeProps {
  initialModel: ModelId;
  initialExample?: ExampleDoc;
  liveIds: ModelId[];
}

const SPLIT_STORAGE_KEY = "docxrouter.parse.splitRatio";
const SIDEBAR_STORAGE_KEY = "docxrouter.parse.sidebarCollapsed";
const PARAMS_STORAGE_KEY = "docxrouter.parse.params.v1";

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function makeParamsRecord(): Record<ModelId, PrototypeParams> {
  return Object.fromEntries(
    MODELS.map((model) => [model.id, { ...DEFAULT_PROTOTYPE_PARAMS }]),
  ) as Record<ModelId, PrototypeParams>;
}

function scrollNodeIntoContainer(container: HTMLElement, node: HTMLElement) {
  const containerRect = container.getBoundingClientRect();
  const nodeRect = node.getBoundingClientRect();
  const targetTop =
    nodeRect.top -
    containerRect.top +
    container.scrollTop -
    Math.max(24, (container.clientHeight - nodeRect.height) / 2);
  container.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
}

function findBlockNode(container: HTMLElement | null, id: string) {
  if (!container) return null;
  return Array.from(container.querySelectorAll<HTMLElement>("[data-block-id]")).find(
    (node) => node.dataset.blockId === id,
  ) ?? null;
}

export function ParsePrototype({ initialModel, initialExample, liveIds }: ParsePrototypeProps) {
  const [docs, setDocs] = useState<PrototypeDocument[]>(() => EXAMPLES.map(exampleDocument));
  const [activeDocId, setActiveDocId] = useState(() =>
    initialExample ? `example:${initialExample.slug}` : `example:${EXAMPLES[0].slug}`,
  );
  const [modelId, setModelId] = useState<ModelId>(initialModel);
  const [paramsByModel, setParamsByModel] = useState<Record<ModelId, PrototypeParams>>(makeParamsRecord);
  const [results, setResults] = useState<Record<string, CachedResult>>({});
  const [runs, setRuns] = useState<Record<string, RunState>>({});
  const [boxesByDoc, setBoxesByDoc] = useState<Record<string, Record<string, BBox>>>({});
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [hoveredBlockId, setHoveredBlockId] = useState<string | null>(null);
  const [resultView, setResultView] = useState<ResultView>("blocks");
  const [zoom, setZoom] = useState(1);
  const [showBoxes, setShowBoxes] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>("preview");
  const [filter, setFilter] = useState<DocumentFilter>("all");
  const [paramsOpen, setParamsOpen] = useState(false);
  const [draftParams, setDraftParams] = useState<PrototypeParams>(DEFAULT_PROTOTYPE_PARAMS);
  const [splitRatio, setSplitRatio] = useState(0.5);
  const [draggingSplit, setDraggingSplit] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [storageReady, setStorageReady] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlsRef = useRef<string[]>([]);
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const resultScrollRef = useRef<HTMLDivElement>(null);
  const splitRef = useRef<HTMLDivElement>(null);
  const suppressUntilRef = useRef(0);
  const previewRafRef = useRef(0);
  const resultRafRef = useRef(0);

  const activeDoc = docs.find((doc) => doc.id === activeDocId) ?? docs[0];
  const params = paramsByModel[modelId] ?? DEFAULT_PROTOTYPE_PARAMS;
  const signature = paramsSignature(params);
  const cacheKey = activeDoc ? `${activeDoc.id}:${modelId}` : "";
  const cached = cacheKey ? results[cacheKey] : undefined;
  const run = cacheKey ? runs[cacheKey] : undefined;
  const result = cached?.result;
  const stale = Boolean(cached && cached.paramsSignature !== signature);
  const isParsing = run?.status === "loading";
  const changedCount = changedParamCount(params);

  const mergedElements = useMemo(() => {
    if (!result) return [];
    const measured = activeDoc ? boxesByDoc[activeDoc.id] : undefined;
    return result.elements.map((element) =>
      element.bbox || !measured?.[element.id] ? element : { ...element, bbox: measured[element.id] },
    );
  }, [activeDoc, boxesByDoc, result]);

  const blocks = useMemo<ParseElement[]>(() => {
    if (!result) return [];
    if (mergedElements.length) return [...mergedElements].sort((a, b) => a.order - b.order);
    return [
      {
        id: "full-markdown",
        type: "text",
        order: 1,
        text: result.markdown,
      },
    ];
  }, [mergedElements, result]);

  const filteredDocs = useMemo(
    () =>
      docs.filter((doc) => {
        if (filter === "mine") return doc.source.kind === "upload";
        if (filter === "samples") return doc.source.kind === "example";
        return true;
      }),
    [docs, filter],
  );

  const stageSource: StageSource | null = activeDoc
    ? activeDoc.source.kind === "upload"
      ? { kind: "upload", url: activeDoc.source.url, alt: activeDoc.title }
      : { kind: "example", example: activeDoc.source.example }
    : null;

  const docStatus = useCallback(
    (doc: PrototypeDocument) => {
      const key = `${doc.id}:${modelId}`;
      if (runs[key]?.status === "loading") return "解析中";
      if (results[key]) return "已解析";
      if (doc.source.kind === "example") return "示例";
      return doc.status === "error" ? "失败" : "未解析";
    },
    [modelId, results, runs],
  );

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(
    () => () => {
      for (const url of objectUrlsRef.current) URL.revokeObjectURL(url);
    },
    [],
  );

  useEffect(() => {
    try {
      const rawParams = window.localStorage.getItem(PARAMS_STORAGE_KEY);
      if (rawParams) {
        const parsed = JSON.parse(rawParams) as Partial<Record<ModelId, Partial<PrototypeParams>>>;
        setParamsByModel((prev) => {
          const next = { ...prev };
          for (const model of MODELS) {
            next[model.id] = {
              ...DEFAULT_PROTOTYPE_PARAMS,
              ...prev[model.id],
              ...(parsed[model.id] ?? {}),
            };
          }
          return next;
        });
      }

      const rawSplit = Number(window.localStorage.getItem(SPLIT_STORAGE_KEY));
      if (Number.isFinite(rawSplit) && rawSplit >= 0.3 && rawSplit <= 0.7) {
        setSplitRatio(rawSplit);
      }

      setSidebarCollapsed(window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true");
    } catch {
      // localStorage may be unavailable; keep defaults.
    }
    setStorageReady(true);
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    try {
      window.localStorage.setItem(PARAMS_STORAGE_KEY, JSON.stringify(paramsByModel));
      window.localStorage.setItem(SPLIT_STORAGE_KEY, String(splitRatio));
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarCollapsed));
    } catch {
      // Ignore persistence failures in the prototype.
    }
  }, [paramsByModel, sidebarCollapsed, splitRatio, storageReady]);

  useEffect(() => {
    setActiveBlockId(null);
    setHoveredBlockId(null);
  }, [activeDocId, modelId]);

  useEffect(() => {
    if (!activeDoc || activeDoc.source.kind !== "example") return;
    const key = `${activeDoc.id}:${modelId}`;
    if (results[key]) return;

    const nextResult = buildExamplePrototypeResult(activeDoc.source.example, modelId, params);
    setResults((prev) =>
      prev[key]
        ? prev
        : {
            ...prev,
            [key]: { result: nextResult, paramsSignature: signature },
          },
    );
    setRuns((prev) =>
      prev[key]?.status === "loading"
        ? prev
        : {
            ...prev,
            [key]: { status: "done" },
          },
    );
  }, [activeDoc, modelId, params, results, signature]);

  useEffect(() => {
    if (!draggingSplit) return;

    const onMove = (event: PointerEvent) => {
      const rect = splitRef.current?.getBoundingClientRect();
      if (!rect) return;
      setSplitRatio(clamp((event.clientX - rect.left) / rect.width, 0.3, 0.7));
    };
    const onUp = () => setDraggingSplit(false);

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [draggingSplit]);

  useEffect(
    () => () => {
      if (previewRafRef.current) window.cancelAnimationFrame(previewRafRef.current);
      if (resultRafRef.current) window.cancelAnimationFrame(resultRafRef.current);
    },
    [],
  );

  const acceptFiles = useCallback((files: File[]) => {
    const accepted: PrototypeDocument[] = [];
    for (const file of files) {
      if (!isAcceptedImageType(file.type)) {
        toast.error(`${file.name}：仅支持 PNG、JPEG、WebP、GIF`);
        continue;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        toast.error(`${file.name}：图片大小不能超过 4 MB`);
        continue;
      }

      const url = URL.createObjectURL(file);
      objectUrlsRef.current.push(url);
      accepted.push({
        id: `upload:${crypto.randomUUID()}`,
        title: file.name,
        source: { kind: "upload", file, url },
        pageCount: 1,
        sizeBytes: file.size,
        status: "idle",
        createdAt: Date.now(),
      });
    }

    if (!accepted.length) return;
    setDocs((prev) => [...accepted, ...prev]);
    setActiveDocId(accepted[0].id);
    setMobileTab("preview");
    toast.success(`已添加 ${accepted.length} 份文档`);
  }, []);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.files ?? []);
      if (files.length) acceptFiles(files);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [acceptFiles]);

  const handleBoxesChange = useCallback((docId: string, next: Record<string, BBox>) => {
    setBoxesByDoc((prev) =>
      JSON.stringify(prev[docId] ?? {}) === JSON.stringify(next) ? prev : { ...prev, [docId]: next },
    );
  }, []);

  const runParse = useCallback(async () => {
    if (!activeDoc) return;
    const key = `${activeDoc.id}:${modelId}`;
    const snapshotParams = params;
    const snapshotSignature = signature;

    setRuns((prev) => ({ ...prev, [key]: { status: "loading" } }));
    setDocs((prev) =>
      prev.map((doc) => (doc.id === activeDoc.id ? { ...doc, status: "parsing" } : doc)),
    );
    setActiveBlockId(null);
    setHoveredBlockId(null);

    try {
      let nextResult: UnifiedParseResult;
      if (activeDoc.source.kind === "example") {
        await wait(420);
        nextResult = buildExamplePrototypeResult(activeDoc.source.example, modelId, snapshotParams);
      } else {
        const form = new FormData();
        form.append("model", modelId);
        form.append("file", activeDoc.source.file);
        form.append(
          "options",
          JSON.stringify({
            elements: snapshotParams.elements,
            formulas: snapshotParams.formulas,
            tables: snapshotParams.tables,
          }),
        );
        form.append("params", JSON.stringify(snapshotParams));

        const response = await fetch(PARSE_API, { method: "POST", body: form });
        const payload = (await response.json().catch(() => null)) as
          | UnifiedParseResult
          | { error?: { message?: string } }
          | null;
        if (!response.ok) {
          throw new Error(payload && "error" in payload ? payload.error?.message ?? `HTTP ${response.status}` : `HTTP ${response.status}`);
        }
        nextResult = payload as UnifiedParseResult;
      }

      setResults((prev) => ({
        ...prev,
        [key]: { result: nextResult, paramsSignature: snapshotSignature },
      }));
      setRuns((prev) => ({ ...prev, [key]: { status: "done" } }));
      setDocs((prev) =>
        prev.map((doc) => (doc.id === activeDoc.id ? { ...doc, status: "ready" } : doc)),
      );
      toast.success(`${MODEL_MAP[modelId].name} 解析完成`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "解析失败";
      setRuns((prev) => ({ ...prev, [key]: { status: "error", error: message } }));
      setDocs((prev) =>
        prev.map((doc) => (doc.id === activeDoc.id ? { ...doc, status: "error" } : doc)),
      );
      toast.error(message);
    }
  }, [activeDoc, modelId, params, signature]);

  const removeDocument = useCallback(
    (doc: PrototypeDocument) => {
      if (doc.source.kind !== "upload") return;
      const uploadUrl = doc.source.url;
      URL.revokeObjectURL(uploadUrl);
      objectUrlsRef.current = objectUrlsRef.current.filter((url) => url !== uploadUrl);
      const remaining = docs.filter((item) => item.id !== doc.id);
      setDocs(remaining);
      if (activeDocId === doc.id) {
        setActiveDocId(remaining[0]?.id ?? `example:${EXAMPLES[0].slug}`);
      }
    },
    [activeDocId, docs],
  );

  const updatePreviewActive = useCallback(() => {
    if (Date.now() < suppressUntilRef.current) return;
    const container = previewScrollRef.current;
    if (!container) return;

    const containerRect = container.getBoundingClientRect();
    const center = containerRect.top + containerRect.height / 2;
    let bestId: string | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    container.querySelectorAll<HTMLElement>("[data-block-id]").forEach((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.bottom < containerRect.top || rect.top > containerRect.bottom) return;
      const distance = Math.abs((rect.top + rect.bottom) / 2 - center);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestId = node.dataset.blockId ?? null;
      }
    });

    if (bestId) setActiveBlockId(bestId);
  }, []);

  const updateResultActive = useCallback(() => {
    if (Date.now() < suppressUntilRef.current) return;
    const container = resultScrollRef.current;
    if (!container) return;

    const containerRect = container.getBoundingClientRect();
    const anchor = containerRect.top + Math.min(120, containerRect.height / 3);
    let bestId: string | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    container.querySelectorAll<HTMLElement>("[data-block-id]").forEach((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.bottom < containerRect.top || rect.top > containerRect.bottom) return;
      const distance = Math.abs(rect.top - anchor);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestId = node.dataset.blockId ?? null;
      }
    });

    if (bestId) setActiveBlockId(bestId);
  }, []);

  const handlePreviewScroll = useCallback(() => {
    if (previewRafRef.current) return;
    previewRafRef.current = window.requestAnimationFrame(() => {
      previewRafRef.current = 0;
      updatePreviewActive();
    });
  }, [updatePreviewActive]);

  const handleResultScroll = useCallback(() => {
    if (resultRafRef.current) return;
    resultRafRef.current = window.requestAnimationFrame(() => {
      resultRafRef.current = 0;
      updateResultActive();
    });
  }, [updateResultActive]);

  const activateFromPreview = useCallback((id: string) => {
    setActiveBlockId(id);
    suppressUntilRef.current = Date.now() + 900;
    const container = resultScrollRef.current;
    const node = findBlockNode(container, id);
    if (container && node) scrollNodeIntoContainer(container, node);
  }, []);

  const activateFromResult = useCallback(
    (id: string) => {
      setActiveBlockId(id);
      const element = mergedElements.find((item) => item.id === id);
      if (!element?.bbox) {
        toast("该区块没有可用坐标，无法定位到预览。");
        return;
      }
      suppressUntilRef.current = Date.now() + 900;
      const container = previewScrollRef.current;
      const node = findBlockNode(container, id);
      if (container && node) scrollNodeIntoContainer(container, node);
    },
    [mergedElements],
  );

  const openParams = () => {
    setDraftParams(params);
    setParamsOpen(true);
  };

  const applyParams = (next: PrototypeParams) => {
    setParamsByModel((prev) => ({ ...prev, [modelId]: next }));
    toast.success("参数已应用；重新解析后生效。");
  };

  const getDocStatusTone = (doc: PrototypeDocument) => {
    const status = docStatus(doc);
    if (status === "解析中") return "bg-ochre";
    if (status === "已解析") return "bg-oxide";
    if (status === "失败") return "bg-blueprint";
    if (status === "示例") return "bg-seal/60";
    return "bg-ink-3/50";
  };

  const renderDocumentItem = (doc: PrototypeDocument) => {
    const active = doc.id === activeDoc?.id;
    const upload = doc.source.kind === "upload";
    return (
      <div key={doc.id} className="group/doc relative">
        <button
          type="button"
          onClick={() => {
            setActiveDocId(doc.id);
            setMobileTab("preview");
          }}
          title={doc.title}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-lg border p-2 text-left transition-colors",
            sidebarCollapsed ? "justify-center" : "",
            active
              ? "border-seal/45 bg-seal-soft/60"
              : "border-transparent hover:border-rule hover:bg-paper-lo/60",
          )}
        >
          <span className="block h-14 w-11 shrink-0 overflow-hidden rounded border border-rule bg-paper-lo">
            {doc.source.kind === "upload" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={doc.source.url}
                alt={doc.title}
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <span className="pointer-events-none block h-full w-full overflow-hidden">
                <DocSpecRenderer blocks={doc.source.example.spec} theme={doc.source.example.theme} />
              </span>
            )}
          </span>
          {!sidebarCollapsed ? (
            <span className="min-w-0 flex-1 pr-5">
              <span className="line-clamp-1 block text-[12px] font-medium text-ink">{doc.title}</span>
              <span className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] text-ink-3">
                <span className={cn("size-1.5 rounded-full", getDocStatusTone(doc))} />
                {docStatus(doc)}
                <span>·</span>
                {doc.pageCount} 页
                {doc.sizeBytes ? (
                  <>
                    <span>·</span>
                    {formatBytes(doc.sizeBytes)}
                  </>
                ) : null}
              </span>
            </span>
          ) : null}
        </button>
        {upload && !sidebarCollapsed ? (
          <button
            type="button"
            aria-label={`删除 ${doc.title}`}
            onClick={(event) => {
              event.stopPropagation();
              removeDocument(doc);
            }}
            className="absolute top-1.5 right-1.5 rounded p-1 text-ink-3 opacity-0 transition-opacity hover:bg-seal-soft hover:text-seal-hi group-hover/doc:opacity-100 focus-visible:opacity-100"
          >
            <Trash2 className="size-3" />
          </button>
        ) : null}
        {upload && sidebarCollapsed ? (
          <button
            type="button"
            aria-label={`删除 ${doc.title}`}
            onClick={() => removeDocument(doc)}
            className="absolute -top-1 -right-1 hidden size-4 place-items-center rounded-full bg-seal text-white group-hover/doc:grid"
          >
            <Trash2 className="size-2.5" />
          </button>
        ) : null}
      </div>
    );
  };

  const renderDocumentList = (mobile = false) => (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col border-r-0 bg-paper-hi",
        mobile ? "bg-paper" : "lg:border-r lg:border-rule",
      )}
    >
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-rule px-3">
        <div className="flex items-center gap-2">
          <FolderOpen className="size-4 text-ink-3" />
          {!sidebarCollapsed || mobile ? (
            <span className="text-sm font-semibold">文档列表</span>
          ) : null}
          {!sidebarCollapsed || mobile ? (
            <Badge variant="outline" className="h-4 rounded-[3px] px-1.5 font-mono text-[9px] text-ink-3">
              {docs.length}
            </Badge>
          ) : null}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="上传文档"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="size-3.5" />
          </Button>
          {!mobile ? (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={sidebarCollapsed ? "展开文档列表" : "折叠文档列表"}
              onClick={() => setSidebarCollapsed((prev) => !prev)}
            >
              {sidebarCollapsed ? <PanelLeftOpen className="size-3.5" /> : <PanelLeftClose className="size-3.5" />}
            </Button>
          ) : null}
        </div>
      </div>

      {!sidebarCollapsed || mobile ? (
        <div className="flex shrink-0 items-center gap-1 border-b border-rule px-2 py-1.5">
          {(
            [
              ["all", "全部"],
              ["mine", "我的"],
              ["samples", "示例"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={cn(
                "rounded-md px-2 py-1 font-mono text-[10px] transition-colors",
                filter === value ? "bg-seal text-white" : "text-ink-3 hover:bg-paper-lo hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}

      <div className={cn("parse-scroll min-h-0 flex-1 overflow-y-auto p-2", sidebarCollapsed && !mobile ? "space-y-2" : "space-y-0.5")}>
        {filteredDocs.length ? (
          filteredDocs.map(renderDocumentItem)
        ) : (
          <div className="grid place-items-center rounded-lg border border-dashed border-rule-strong bg-paper-lo/40 px-3 py-8 text-center">
            <Upload className="size-5 text-ink-3" />
            <p className="mt-2 text-xs text-ink-3">还没有上传文档</p>
          </div>
        )}
      </div>

      {!sidebarCollapsed || mobile ? (
        <div className="shrink-0 border-t border-rule p-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-rule-strong bg-paper-lo/40 px-2 py-2 text-xs text-ink-2 transition-colors hover:border-seal/50 hover:bg-seal-soft/50 hover:text-seal-hi"
          >
            <Upload className="size-3.5" />
            上传文档
            <span className="font-mono text-[9px] text-ink-3">≤ 4 MB</span>
          </button>
        </div>
      ) : null}
    </div>
  );

  const renderPreview = () => (
    <section className="flex h-full min-h-0 min-w-0 flex-col border-r-0 border-rule bg-paper lg:border-r">
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-rule px-3">
        <div className="flex min-w-0 items-center gap-2">
          <FileText className="size-4 shrink-0 text-ink-3" />
          <span className="truncate text-sm font-semibold">文档预览</span>
          <Badge variant="outline" className="h-4 rounded-[3px] px-1.5 font-mono text-[9px] text-ink-3">
            {activeDoc?.pageCount ?? 0} 页
          </Badge>
          {result ? (
            <Badge
              variant="outline"
              className={cn(
                "hidden h-4 rounded-[3px] px-1.5 font-mono text-[9px] sm:inline-flex",
                result.mode === "live" ? "border-oxide/40 bg-oxide/10 text-oxide" : "text-ink-3",
              )}
            >
              {result.mode === "live" ? "LIVE" : "DEMO"}
            </Badge>
          ) : null}
        </div>
        <div className="flex items-center gap-0.5">
          <Button variant="ghost" size="icon-sm" disabled aria-label="上一页">
            <ChevronLeft className="size-3.5" />
          </Button>
          <span className="min-w-9 text-center font-mono text-[10px] text-ink-3">1 / 1</span>
          <Button variant="ghost" size="icon-sm" disabled aria-label="下一页">
            <ChevronRight className="size-3.5" />
          </Button>
          <span className="mx-1 h-4 w-px bg-rule" />
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="缩小"
            onClick={() => setZoom((prev) => clamp(Number((prev - 0.1).toFixed(2)), 0.3, 3))}
          >
            <ZoomOut className="size-3.5" />
          </Button>
          <span className="w-9 text-center font-mono text-[10px] text-ink-3">{Math.round(zoom * 100)}%</span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="放大"
            onClick={() => setZoom((prev) => clamp(Number((prev + 0.1).toFixed(2)), 0.3, 3))}
          >
            <ZoomIn className="size-3.5" />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="重置缩放" onClick={() => setZoom(1)}>
            <RotateCcw className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="全屏查看"
            onClick={() => {
              if (activeDoc?.source.kind === "upload") {
                window.open(activeDoc.source.url, "_blank", "noopener");
              } else {
                toast("示例文档暂不支持全屏原图。");
              }
            }}
          >
            <Maximize2 className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={showBoxes ? "隐藏元素框" : "显示元素框"}
            onClick={() => setShowBoxes((prev) => !prev)}
          >
            {showBoxes ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
          </Button>
        </div>
      </div>

      <div
        ref={previewScrollRef}
        onScroll={handlePreviewScroll}
        className="parse-scroll min-h-0 flex-1 overflow-auto bg-[linear-gradient(45deg,rgba(11,18,32,.025)_25%,transparent_25%,transparent_75%,rgba(11,18,32,.025)_75%),linear-gradient(45deg,rgba(11,18,32,.025)_25%,transparent_25%,transparent_75%,rgba(11,18,32,.025)_75%)] bg-[length:18px_18px] bg-[position:0_0,9px_9px] p-4"
      >
        {activeDoc && stageSource ? (
          <div className="mx-auto transition-[width] duration-150" style={{ width: `${zoom * 100}%` }}>
            <div className="border border-rule bg-white p-1.5 shadow-[0_18px_40px_-24px_rgba(11,18,32,.45)]">
              <DocumentStage
                key={activeDoc.id}
                source={stageSource}
                elements={mergedElements}
                activeId={activeBlockId}
                hoveredId={hoveredBlockId}
                overlay={showBoxes}
                onElementHover={setHoveredBlockId}
                onElementActivate={activateFromPreview}
                onBoxesChange={(next) =>
                  activeDoc.source.kind === "example" ? handleBoxesChange(activeDoc.id, next) : undefined
                }
              />
            </div>
            <p className="mt-2 text-center font-mono text-[10px] text-ink-3">
              {activeDoc.title} · 第 1 页
            </p>
          </div>
        ) : (
          <div className="grid h-full place-items-center text-center">
            <div>
              <ImageIcon className="mx-auto size-7 text-ink-3" />
              <p className="mt-2 text-sm font-medium">选择或上传一份文档</p>
              <p className="mt-1 text-xs text-ink-3">左侧文档列表支持拖拽和粘贴上传。</p>
            </div>
          </div>
        )}
        {isParsing ? (
          <div className="pointer-events-none fixed inset-x-0 bottom-6 z-30 mx-auto w-fit rounded-full border border-rule bg-paper-hi/95 px-3 py-1.5 shadow-lg backdrop-blur">
            <span className="flex items-center gap-2 font-mono text-[11px] text-ink-2">
              <Loader2 className="size-3.5 animate-spin text-seal" />
              正在解析当前文档…
            </span>
          </div>
        ) : null}
      </div>
    </section>
  );

  const renderResult = () => (
    <section className="flex h-full min-h-0 min-w-0 flex-col bg-paper">
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-rule px-3">
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles className="size-4 shrink-0 text-seal" />
          <span className="truncate text-sm font-semibold">解析结果</span>
          <Badge
            variant="outline"
            aria-live="polite"
            className={cn(
              "h-4 rounded-[3px] px-1.5 font-mono text-[9px]",
              isParsing
                ? "border-ochre/30 bg-ochre/10 text-ochre"
                : result
                  ? "border-oxide/30 bg-oxide/10 text-oxide"
                  : run?.status === "error"
                    ? "border-blueprint/30 bg-blueprint/10 text-blueprint"
                    : "text-ink-3",
            )}
          >
            {isParsing ? "解析中" : result ? "成功" : run?.status === "error" ? "失败" : "未解析"}
          </Badge>
          {result ? (
            <span className="hidden font-mono text-[10px] text-ink-3 sm:inline">
              {result.durationMs} ms
              {result.usage?.totalTokens ? ` · ${result.usage.totalTokens} tokens` : ""}
            </span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-0.5 rounded-md border border-rule bg-paper-lo p-0.5">
          {(
            [
              ["blocks", "区块"],
              ["markdown", "Markdown"],
              ["json", "JSON"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setResultView(value)}
              className={cn(
                "rounded px-1.5 py-1 font-mono text-[9px] transition-colors",
                resultView === value ? "bg-paper-hi text-ink shadow-sm" : "text-ink-3 hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div ref={resultScrollRef} onScroll={handleResultScroll} className="parse-scroll min-h-0 flex-1 overflow-y-auto p-3">
        {stale ? (
          <div
            role="status"
            className="mb-2 flex items-center gap-2 rounded-lg border border-ochre/30 bg-ochre/10 px-3 py-2 text-[11px] text-ochre"
          >
            <Settings2 className="size-3.5 shrink-0" />
            参数已修改，当前结果可能过期。重新解析后应用新参数。
          </div>
        ) : null}

        {isParsing ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="rounded-lg border border-rule bg-paper-hi p-3">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-3 w-20" />
                </div>
                <Skeleton className="mt-3 h-3 w-full" />
                <Skeleton className="mt-2 h-3 w-4/5" />
                {index % 2 === 0 ? <Skeleton className="mt-2 h-12 w-full" /> : null}
              </div>
            ))}
          </div>
        ) : run?.status === "error" ? (
          <div className="grid min-h-48 place-items-center rounded-lg border border-blueprint/30 bg-blueprint/5 p-6 text-center">
            <div>
              <Braces className="mx-auto size-6 text-blueprint" />
              <p className="mt-2 text-sm font-medium text-blueprint">解析失败</p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-ink-3">
                {run.error ?? "请检查上游配置或稍后重试。"}
              </p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => void runParse()}>
                重新解析
              </Button>
            </div>
          </div>
        ) : result ? (
          resultView === "markdown" ? (
            <div className="rounded-lg border border-rule bg-paper-hi p-4">
              <MarkdownView>{result.markdown}</MarkdownView>
            </div>
          ) : resultView === "json" ? (
            <pre className="parse-scroll overflow-x-auto rounded-lg border border-rule bg-paper-hi p-3 font-mono text-[10.5px] leading-[1.7] text-ink">
              <code>{highlightJson(JSON.stringify(result, null, 2))}</code>
            </pre>
          ) : (
            <div className="space-y-2">
              {blocks.map((element, index) => (
                <ParseResultBlock
                  key={element.id}
                  element={element}
                  index={index + 1}
                  page={result.document.page ?? 1}
                  active={activeBlockId === element.id}
                  hovered={hoveredBlockId === element.id}
                  uploadUrl={activeDoc?.source.kind === "upload" ? activeDoc.source.url : undefined}
                  onActivate={() => activateFromResult(element.id)}
                  onHover={() => setHoveredBlockId(element.id)}
                  onLeave={() => setHoveredBlockId(null)}
                />
              ))}
            </div>
          )
        ) : (
          <div className="grid min-h-64 place-items-center text-center">
            <div>
              <div className="mx-auto grid size-10 place-items-center rounded-full border border-rule bg-paper-lo">
                <Sparkles className="size-5 text-ink-3" />
              </div>
              <p className="mt-3 text-sm font-medium">尚无解析结果</p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-ink-3">
                当前文档尚未使用 {MODEL_MAP[modelId].name} 解析。点击右上角「开始解析」。
              </p>
              <Button size="sm" className="mt-4" onClick={() => void runParse()} disabled={!activeDoc}>
                <Play className="size-3.5" />
                开始解析
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-paper text-ink"
      onDragEnter={(event) => {
        event.preventDefault();
        setDragActive(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget === event.target) setDragActive(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragActive(false);
        acceptFiles(Array.from(event.dataTransfer.files));
      }}
    >
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-rule bg-paper px-3 shadow-[0_4px_14px_-14px_rgba(11,18,32,.45)]">
        <Link
          href="/models"
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-xs text-ink-3 transition-colors hover:bg-paper-lo hover:text-ink"
        >
          <ArrowLeft className="size-3.5" />
          <span className="hidden sm:inline">模型广场</span>
        </Link>
        <span className="h-5 w-px shrink-0 bg-rule" />
        <div className="hidden min-w-0 shrink-0 md:block">
          <p className="text-sm font-semibold leading-tight">文档解析</p>
          <p className="font-mono text-[9px] leading-tight text-ink-3">PARSE WORKBENCH</p>
        </div>
        <div className="ml-1 min-w-0">
          <ParseModelPicker
            modelId={modelId}
            liveIds={liveIds}
            onChange={(next) => {
              setModelId(next);
              setMobileTab("preview");
            }}
          />
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <Badge variant="outline" className="hidden h-5 rounded-[3px] font-mono text-[9px] text-ink-3 lg:inline-flex">
            原型
          </Badge>
          <Button variant="outline" size="sm" onClick={openParams}>
            <Settings2 className="size-3.5" />
            <span className="hidden sm:inline">参数</span>
            {changedCount ? (
              <span className="grid size-4 place-items-center rounded-full bg-seal text-[9px] text-white">
                {changedCount}
              </span>
            ) : null}
          </Button>
          <Button size="sm" onClick={() => void runParse()} disabled={!activeDoc || isParsing}>
            {isParsing ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
            <span className="hidden sm:inline">
              {isParsing ? "解析中…" : result ? "重新解析" : "开始解析"}
            </span>
          </Button>
          <Link
            href="/parse?classic=1"
            className="hidden rounded-md px-1.5 py-1 font-mono text-[10px] text-ink-3 transition-colors hover:bg-paper-lo hover:text-ink lg:inline"
          >
            经典视图
          </Link>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-9 shrink-0 items-center gap-1 border-b border-rule bg-paper px-2 lg:hidden">
          {(
            [
              ["documents", "文档"],
              ["preview", "预览"],
              ["result", "结果"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setMobileTab(value)}
              className={cn(
                "flex-1 rounded-md px-2 py-1 text-xs transition-colors",
                mobileTab === value ? "bg-seal text-white" : "text-ink-2 hover:bg-paper-lo",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex min-h-0 flex-1">
          <aside
            className={cn(
              "min-h-0 shrink-0 transition-[width] duration-150",
              mobileTab === "documents" ? "flex w-full flex-1" : "hidden",
              "lg:flex lg:flex-none",
              sidebarCollapsed ? "lg:w-[76px]" : "lg:w-[280px]",
            )}
          >
            {renderDocumentList()}
          </aside>

          <div
            className={cn(
              "min-w-0 flex-1 flex-col",
              mobileTab === "documents" ? "hidden lg:flex" : "flex",
            )}
          >
          <div
            ref={splitRef}
            className={cn("flex min-h-0 flex-1 flex-col lg:grid", draggingSplit && "select-none")}
            style={{
              gridTemplateColumns: `minmax(0, ${splitRatio}fr) 9px minmax(0, ${1 - splitRatio}fr)`,
            }}
          >
            <div
              className={cn(
                "flex min-h-0 min-w-0 flex-col",
                mobileTab === "preview" ? "flex-1" : "hidden",
                "lg:flex lg:flex-1",
              )}
            >
              {renderPreview()}
            </div>
            <div
              role="separator"
              aria-label="调整文档预览与解析结果的宽度"
              aria-orientation="vertical"
              tabIndex={0}
              onDoubleClick={() => setSplitRatio(0.5)}
              onPointerDown={(event) => {
                event.preventDefault();
                setDraggingSplit(true);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowLeft") setSplitRatio((prev) => clamp(prev - 0.03, 0.3, 0.7));
                if (event.key === "ArrowRight") setSplitRatio((prev) => clamp(prev + 0.03, 0.3, 0.7));
                if (event.key === "Home") setSplitRatio(0.5);
              }}
              className={cn(
                "group/split relative hidden cursor-col-resize touch-none items-center justify-center border-x border-rule bg-paper-lo/70 focus-visible:bg-seal-soft focus-visible:outline-none lg:flex",
                draggingSplit && "bg-seal-soft",
              )}
            >
              <span className="absolute inset-y-0 -inset-x-1" />
              <GripVertical className="size-3.5 text-ink-3 transition-colors group-hover/split:text-seal" />
            </div>
            <div
              className={cn(
                "flex min-h-0 min-w-0 flex-col",
                mobileTab === "result" ? "flex-1" : "hidden",
                "lg:flex lg:flex-1",
              )}
            >
              {renderResult()}
            </div>
          </div>
        </div>
        </div>
      </div>

      <ParseParamsSheet
        open={paramsOpen}
        onOpenChange={setParamsOpen}
        modelName={MODEL_MAP[modelId].name}
        value={draftParams}
        onChange={setDraftParams}
        onApply={applyParams}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        className="sr-only"
        onChange={(event) => {
          acceptFiles(Array.from(event.target.files ?? []));
          event.currentTarget.value = "";
        }}
      />

      {dragActive ? (
        <div className="pointer-events-none absolute inset-0 z-[80] grid place-items-center bg-seal/10 backdrop-blur-[2px]">
          <div className="rounded-2xl border-2 border-dashed border-seal bg-paper-hi/95 px-8 py-6 text-center shadow-2xl">
            <Upload className="mx-auto size-7 text-seal" />
            <p className="mt-2 text-sm font-semibold text-ink">松开以上传文档</p>
            <p className="mt-1 font-mono text-[10px] text-ink-3">PNG · JPEG · WebP · GIF · ≤ 4 MB</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
