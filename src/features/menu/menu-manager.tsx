"use client";

/* eslint-disable @next/next/no-img-element -- Supabase public URLs, already optimized WebP */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition, type ReactNode } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Copy,
  EyeOff,
  GripVertical,
  ImageOff,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  UtensilsCrossed,
  WandSparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, PageHeader } from "@/components/ui/display";
import { ConfirmDialog, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger, Switch } from "@/components/ui/primitives";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { fmt } from "@/i18n/format";
import { cn, pick } from "@/lib/utils";
import { formatPrice } from "@/lib/money";
import {
  bulkProductAction,
  deleteProductsAction,
  duplicateProductAction,
  reorderCategoriesAction,
  reorderProductsAction,
  saveCategoryAction,
  setProductAvailabilityAction,
} from "@/server/actions/menu";
import type { OwnerCategory, OwnerMenu, OwnerProduct } from "@/server/menu/owner";
import { CategoryEditor, DeleteCategoryDialog } from "./category-dialogs";
import { ProductEditor } from "./product-editor";
import { CsvTools } from "./csv-tools";

type Filter = "all" | "available" | "unavailable" | "featured" | "no_photo" | "missing_translation";
const UNCAT = "__uncategorized";

export function MenuManager({
  menu,
  currency,
  slug,
  locales,
  aiConfigured,
}: {
  menu: OwnerMenu;
  currency: string;
  slug: string;
  locales: ("ar" | "en")[];
  aiConfigured: boolean;
}) {
  const { locale, messages: m } = useI18n();
  const mm = m.menu;
  const router = useRouter();
  const refresh = () => router.refresh();

  const [categories, setCategories] = useState(menu.categories);
  const [products, setProducts] = useState(menu.products);
  const [synced, setSynced] = useState(menu);
  if (synced !== menu) {
    setSynced(menu);
    setCategories(menu.categories);
    setProducts(menu.products);
  }

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editor, setEditor] = useState<{ product: OwnerProduct | null; categoryId: string | null } | null>(null);
  const [catEditor, setCatEditor] = useState<{ category: OwnerCategory | null } | null>(null);
  const [catDelete, setCatDelete] = useState<OwnerCategory | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [pending, start] = useTransition();
  // Stable ids so dnd-kit's accessibility attributes match between server and client.
  const dndId = useId();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const bilingual = locales.length > 1;
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (q && ![p.name_ar, p.name_en, p.description_ar, p.description_en, ...p.tags].some((v) => v?.toLowerCase().includes(q))) return false;
      switch (filter) {
        case "available":
          return p.is_available;
        case "unavailable":
          return !p.is_available;
        case "featured":
          return p.is_featured;
        case "no_photo":
          return !p.image_url;
        case "missing_translation":
          return bilingual && (!p.name_ar || !p.name_en);
        default:
          return true;
      }
    });
  }, [products, query, filter, bilingual]);
  const filtering = Boolean(query.trim()) || filter !== "all";

  const groups = useMemo(() => {
    const list: { id: string; category: OwnerCategory | null; items: OwnerProduct[] }[] = categories.map((c) => ({
      id: c.id,
      category: c,
      items: visible.filter((p) => p.category_id === c.id),
    }));
    const loose = visible.filter((p) => !p.category_id || !categories.some((c) => c.id === p.category_id));
    if (loose.length) list.push({ id: UNCAT, category: null, items: loose });
    return filtering ? list.filter((g) => g.items.length) : list;
  }, [categories, visible, filtering]);

  function toggle(id: string, on: boolean) {
    setSelected((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  }

  function onCategoryDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const from = categories.findIndex((c) => c.id === e.active.id);
    const to = categories.findIndex((c) => c.id === e.over!.id);
    if (from < 0 || to < 0) return;
    const next = arrayMove(categories, from, to);
    setCategories(next);
    start(async () => {
      const r = await reorderCategoriesAction(next.map((c) => c.id));
      if (!r.ok) {
        toast.error(errorText(m, r.error));
        setCategories(menu.categories);
      }
    });
  }

  function onProductDragEnd(groupId: string, e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const group = groups.find((g) => g.id === groupId);
    if (!group) return;
    const ids = group.items.map((p) => p.id);
    const next = arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id)));
    setProducts((ps) => {
      const order = new Map(next.map((id, i) => [id, i]));
      return [...ps].sort((a, b) => (order.get(a.id) ?? a.position) - (order.get(b.id) ?? b.position));
    });
    start(async () => {
      const r = await reorderProductsAction({ ids: next, category_id: groupId === UNCAT ? null : groupId });
      if (!r.ok) toast.error(errorText(m, r.error));
      refresh();
    });
  }

  function bulk(action: Parameters<typeof bulkProductAction>[0]["action"], categoryId?: string | null) {
    const ids = Array.from(selected);
    start(async () => {
      const r = await bulkProductAction({ ids, action, category_id: categoryId });
      if (!r.ok) return void toast.error(errorText(m, r.error));
      toast.success(m.common.done);
      setSelected(new Set());
      refresh();
    });
  }

  const empty = categories.length === 0 && products.length === 0;

  return (
    <div>
      <PageHeader
        title={mm.title}
        description={mm.subtitle}
        actions={
          <>
            <CsvTools products={products} categories={categories} currency={currency} slug={slug} onImported={refresh} />
            <Button variant="secondary" onClick={() => setCatEditor({ category: null })}>
              <Plus className="size-4" aria-hidden />
              {mm.addCategory}
            </Button>
            <Button onClick={() => setEditor({ product: null, categoryId: categories[0]?.id ?? null })}>
              <Plus className="size-4" aria-hidden />
              {mm.addProduct}
            </Button>
          </>
        }
      />

      {empty ? (
        <div className="rounded-xl border border-line bg-surface">
          <EmptyState
            icon={<UtensilsCrossed className="size-5" />}
            title={mm.emptyTitle}
            body={mm.emptyBody}
            action={
              <>
                <Button onClick={() => setCatEditor({ category: null })}>{mm.addCategory}</Button>
                <Button asChild variant="secondary">
                  <Link href={`/${locale}/dashboard/import`}>
                    <WandSparkles className="size-4" aria-hidden />
                    {m.nav.import}
                  </Link>
                </Button>
              </>
            }
          />
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="relative flex-1">
              <span className="sr-only">{mm.searchPlaceholder}</span>
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={mm.searchPlaceholder}
                className="h-10 w-full rounded-md border border-line-strong bg-surface ps-9 pe-3 text-sm shadow-xs focus:border-brand focus:ring-3 focus:ring-brand/15 focus:outline-none"
              />
            </label>
            <div className="flex gap-1 overflow-x-auto" role="group" aria-label="Filter">
              {(
                [
                  ["all", mm.filterAll],
                  ["available", mm.filterAvailable],
                  ["unavailable", mm.filterUnavailable],
                  ["featured", mm.filterFeatured],
                  ["no_photo", mm.filterMissingPhoto],
                  ...(bilingual ? [["missing_translation", mm.filterMissingTranslation]] : []),
                ] as [Filter, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={filter === id}
                  onClick={() => setFilter(id)}
                  className={cn(
                    "h-8 shrink-0 rounded-full border px-3 text-xs font-medium whitespace-nowrap",
                    filter === id ? "border-ink bg-ink text-white" : "border-line bg-surface text-ink-soft hover:border-line-strong",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {selected.size ? (
            <div className="sticky top-14 z-30 mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-ink bg-ink px-3 py-2 text-sm text-white shadow-md lg:top-2">
              <span className="me-2 font-medium">{fmt(m.common.selected, { count: selected.size })}</span>
              <BulkButton onClick={() => bulk("available")} disabled={pending}>
                {mm.bulk.makeAvailable}
              </BulkButton>
              <BulkButton onClick={() => bulk("unavailable")} disabled={pending}>
                {mm.bulk.makeUnavailable}
              </BulkButton>
              <BulkButton onClick={() => bulk("feature")} disabled={pending}>
                {mm.bulk.feature}
              </BulkButton>
              <Menu>
                <MenuTrigger asChild>
                  <button type="button" className="h-8 rounded-md px-2.5 font-medium hover:bg-white/10" disabled={pending}>
                    {mm.bulk.move}
                  </button>
                </MenuTrigger>
                <MenuContent align="start">
                  {categories.map((c) => (
                    <MenuItem key={c.id} onSelect={() => bulk("move", c.id)}>
                      {pick(locale, c.name_ar, c.name_en)}
                    </MenuItem>
                  ))}
                  <MenuSeparator />
                  <MenuItem onSelect={() => bulk("move", null)}>{m.common.uncategorized}</MenuItem>
                </MenuContent>
              </Menu>
              <BulkButton onClick={() => setConfirmBulkDelete(true)} disabled={pending} danger>
                {mm.bulk.delete}
              </BulkButton>
              <button type="button" className="ms-auto h-8 rounded-md px-2.5 hover:bg-white/10" onClick={() => setSelected(new Set())}>
                {m.common.cancel}
              </button>
            </div>
          ) : null}

          {groups.length === 0 ? (
            <div className="rounded-xl border border-line bg-surface">
              <EmptyState icon={<Search className="size-5" />} title={m.common.noResults} />
            </div>
          ) : (
            <DndContext id={`${dndId}-categories`} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onCategoryDragEnd}>
              <SortableContext items={groups.filter((g) => g.category).map((g) => g.id)} strategy={verticalListSortingStrategy}>
                <div className="flex flex-col gap-4">
                  {groups.map((g) => (
                    <CategorySection
                      key={g.id}
                      id={g.id}
                      sortable={Boolean(g.category) && !filtering}
                      header={
                        <CategoryHeader
                          category={g.category}
                          count={g.items.length}
                          selectedAll={g.items.length > 0 && g.items.every((p) => selected.has(p.id))}
                          onSelectAll={(on) => g.items.forEach((p) => toggle(p.id, on))}
                          onEdit={() => g.category && setCatEditor({ category: g.category })}
                          onDelete={() => g.category && setCatDelete(g.category)}
                          onToggleActive={(v) =>
                            g.category &&
                            start(async () => {
                              const c = g.category!;
                              setCategories((cs) => cs.map((x) => (x.id === c.id ? { ...x, is_active: v } : x)));
                              const r = await saveCategoryAction({ ...c, is_active: v });
                              if (!r.ok) toast.error(errorText(m, r.error));
                              refresh();
                            })
                          }
                          onAdd={() => setEditor({ product: null, categoryId: g.category?.id ?? null })}
                        />
                      }
                    >
                      {g.items.length === 0 ? (
                        <p className="px-4 py-6 text-center text-sm text-muted">{mm.emptyCategory}</p>
                      ) : (
                        <DndContext id={`${dndId}-${g.id}`} sensors={sensors} collisionDetection={closestCenter} onDragEnd={(e) => onProductDragEnd(g.id, e)}>
                          <SortableContext items={g.items.map((p) => p.id)} strategy={verticalListSortingStrategy}>
                            <ul className="divide-y divide-line">
                              {g.items.map((p) => (
                                <ProductRow
                                  key={p.id}
                                  product={p}
                                  currency={currency}
                                  sortable={!filtering}
                                  selected={selected.has(p.id)}
                                  onSelect={(on) => toggle(p.id, on)}
                                  onEdit={() => setEditor({ product: p, categoryId: p.category_id })}
                                  onDuplicate={() =>
                                    start(async () => {
                                      const r = await duplicateProductAction({ id: p.id, copySuffix: m.product.copySuffix });
                                      if (!r.ok) return void toast.error(errorText(m, r.error));
                                      toast.success(m.product.duplicated);
                                      refresh();
                                    })
                                  }
                                  onDelete={() =>
                                    start(async () => {
                                      const r = await deleteProductsAction([p.id]);
                                      if (!r.ok) return void toast.error(errorText(m, r.error));
                                      toast.success(m.product.deleted);
                                      refresh();
                                    })
                                  }
                                  onAvailability={(v) => {
                                    setProducts((ps) => ps.map((x) => (x.id === p.id ? { ...x, is_available: v } : x)));
                                    start(async () => {
                                      const r = await setProductAvailabilityAction({ id: p.id, available: v });
                                      if (!r.ok) {
                                        toast.error(errorText(m, r.error));
                                        refresh();
                                      }
                                    });
                                  }}
                                />
                              ))}
                            </ul>
                          </SortableContext>
                        </DndContext>
                      )}
                    </CategorySection>
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </>
      )}

      <ProductEditor
        open={Boolean(editor)}
        onOpenChange={(o) => !o && setEditor(null)}
        product={editor?.product ?? null}
        defaultCategoryId={editor?.categoryId ?? null}
        categories={categories}
        currency={currency}
        aiConfigured={aiConfigured}
        onSaved={refresh}
      />
      <CategoryEditor open={Boolean(catEditor)} onOpenChange={(o) => !o && setCatEditor(null)} category={catEditor?.category ?? null} onSaved={refresh} />
      <DeleteCategoryDialog
        key={catDelete?.id ?? "none"}
        category={catDelete}
        productCount={catDelete ? products.filter((p) => p.category_id === catDelete.id).length : 0}
        onOpenChange={(o) => !o && setCatDelete(null)}
        onDeleted={refresh}
      />
      <ConfirmDialog
        open={confirmBulkDelete}
        onOpenChange={setConfirmBulkDelete}
        title={mm.bulk.delete}
        description={fmt(mm.bulk.deleteConfirm, { count: selected.size })}
        confirmLabel={m.common.delete}
        cancelLabel={m.common.cancel}
        loading={pending}
        onConfirm={() => {
          bulk("delete");
          setConfirmBulkDelete(false);
        }}
      />
    </div>
  );
}

function BulkButton({ children, onClick, disabled, danger }: { children: ReactNode; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn("h-8 rounded-md px-2.5 font-medium hover:bg-white/10 disabled:opacity-50", danger && "text-[#ffb4a8]")}
    >
      {children}
    </button>
  );
}

function CategorySection({ id, sortable, header, children }: { id: string; sortable: boolean; header: ReactNode; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: !sortable });
  const { messages: m } = useI18n();
  return (
    <section
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("overflow-hidden rounded-xl border border-line bg-surface shadow-xs", isDragging && "relative z-10 shadow-lg")}
    >
      <div className="flex items-center gap-1 border-b border-line bg-canvas/60 ps-1">
        {sortable ? (
          <button
            ref={setActivatorNodeRef}
            type="button"
            className="inline-flex size-8 shrink-0 cursor-grab items-center justify-center rounded text-muted hover:bg-sunken active:cursor-grabbing"
            aria-label={m.menu.dragHandle}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="size-4" />
          </button>
        ) : (
          <span className="w-2" />
        )}
        <div className="min-w-0 flex-1">{header}</div>
      </div>
      {children}
    </section>
  );
}

function CategoryHeader({
  category,
  count,
  selectedAll,
  onSelectAll,
  onEdit,
  onDelete,
  onToggleActive,
  onAdd,
}: {
  category: OwnerCategory | null;
  count: number;
  selectedAll: boolean;
  onSelectAll: (on: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
  onToggleActive: (v: boolean) => void;
  onAdd: () => void;
}) {
  const { locale, messages: m } = useI18n();
  const name = category ? pick(locale, category.name_ar, category.name_en) : m.common.uncategorized;
  return (
    <div className="flex items-center gap-3 py-2 pe-2">
      <input
        type="checkbox"
        checked={selectedAll}
        onChange={(e) => onSelectAll(e.target.checked)}
        disabled={!count}
        className="size-4 accent-[var(--color-brand)]"
        aria-label={`${m.common.selectAll}: ${name}`}
      />
      <h2 className="min-w-0 truncate font-semibold">{name}</h2>
      <span className="text-xs text-muted tabular">{fmt(m.menu.productsCount, { count })}</span>
      {category && !category.is_active ? (
        <Badge tone="warning">
          <EyeOff className="size-3" aria-hidden />
          {m.menu.hidden}
        </Badge>
      ) : null}
      <div className="ms-auto flex items-center gap-1">
        <Button variant="ghost" size="sm" onClick={onAdd}>
          <Plus className="size-3.5" aria-hidden />
          <span className="max-sm:sr-only">{m.menu.addProduct}</span>
        </Button>
        {category ? (
          <Menu>
            <MenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={`${m.common.actions}: ${name}`}>
                <MoreHorizontal className="size-4" />
              </Button>
            </MenuTrigger>
            <MenuContent>
              <MenuItem onSelect={onEdit}>
                <Pencil className="size-4" aria-hidden />
                {m.common.edit}
              </MenuItem>
              <MenuItem onSelect={() => onToggleActive(!category.is_active)}>
                <EyeOff className="size-4" aria-hidden />
                {m.menu.category.active}: {category.is_active ? m.common.yes : m.common.no}
              </MenuItem>
              <MenuSeparator />
              <MenuItem onSelect={onDelete} destructive>
                <Trash2 className="size-4" aria-hidden />
                {m.common.delete}
              </MenuItem>
            </MenuContent>
          </Menu>
        ) : null}
      </div>
    </div>
  );
}

function ProductRow({
  product: p,
  currency,
  sortable,
  selected,
  onSelect,
  onEdit,
  onDuplicate,
  onDelete,
  onAvailability,
}: {
  product: OwnerProduct;
  currency: string;
  sortable: boolean;
  selected: boolean;
  onSelect: (on: boolean) => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onAvailability: (v: boolean) => void;
}) {
  const { locale, messages: m } = useI18n();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: p.id, disabled: !sortable });
  const [confirm, setConfirm] = useState(false);
  const name = pick(locale, p.name_ar, p.name_en);
  const secondary = locale === "ar" ? p.name_en : p.name_ar;
  const variants = p.options.filter((o) => o.kind === "variant");
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("flex items-center gap-2 bg-surface py-2 ps-1 pe-3 sm:gap-3", isDragging && "relative z-10 shadow-md", selected && "bg-brand-soft/40")}
    >
      {sortable ? (
        <button
          ref={setActivatorNodeRef}
          type="button"
          className="inline-flex size-8 shrink-0 cursor-grab items-center justify-center rounded text-muted hover:bg-sunken active:cursor-grabbing"
          aria-label={`${m.menu.dragHandle}: ${name}`}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4" />
        </button>
      ) : (
        <span className="w-2" />
      )}
      <input type="checkbox" checked={selected} onChange={(e) => onSelect(e.target.checked)} className="size-4 shrink-0 accent-[var(--color-brand)]" aria-label={name} />
      <button type="button" onClick={onEdit} className="flex min-w-0 flex-1 items-center gap-3 text-start">
        {p.image_url ? (
          <img src={p.image_url} alt="" className="size-11 shrink-0 rounded-md object-cover" loading="lazy" />
        ) : (
          <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-sunken text-muted">
            <ImageOff className="size-4" aria-hidden />
          </span>
        )}
        <span className="min-w-0">
          <span className="flex items-center gap-1.5">
            <span className={cn("truncate font-medium", !p.is_available && "text-muted line-through")}>{name}</span>
            {p.is_featured ? <Star className="size-3.5 shrink-0 fill-warning text-warning" aria-label={m.menu.featured} /> : null}
          </span>
          <span className="block truncate text-xs text-muted">
            {secondary || (variants.length ? variants.map((v) => pick(locale, v.name_ar, v.name_en)).join(" · ") : "—")}
          </span>
        </span>
      </button>
      <span className="hidden shrink-0 text-sm font-medium tabular sm:block">{formatPrice(p.price, p.currency ?? currency, locale)}</span>
      <Switch checked={p.is_available} onCheckedChange={onAvailability} label={`${m.product.available}: ${name}`} />
      <Menu>
        <MenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`${m.common.actions}: ${name}`}>
            <MoreHorizontal className="size-4" />
          </Button>
        </MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={onEdit}>
            <Pencil className="size-4" aria-hidden />
            {m.common.edit}
          </MenuItem>
          <MenuItem onSelect={onDuplicate}>
            <Copy className="size-4" aria-hidden />
            {m.common.duplicate}
          </MenuItem>
          <MenuSeparator />
          <MenuItem onSelect={() => setConfirm(true)} destructive>
            <Trash2 className="size-4" aria-hidden />
            {m.common.delete}
          </MenuItem>
        </MenuContent>
      </Menu>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={m.product.deleteTitle}
        description={fmt(m.product.deleteBody, { name })}
        confirmLabel={m.common.delete}
        cancelLabel={m.common.cancel}
        onConfirm={() => {
          setConfirm(false);
          onDelete();
        }}
      />
    </li>
  );
}
