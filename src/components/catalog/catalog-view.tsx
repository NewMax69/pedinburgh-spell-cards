"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  Layers,
  Plus,
  RotateCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { CardTile } from "@/components/catalog/card-tile";
import { SelectionBar } from "@/components/catalog/selection-bar";
import { SpellDialog } from "@/components/catalog/spell-dialog";
import { Button } from "@/components/ui/button";
import {
  applyDriveImages,
  normalizeKey,
  useCustomCards,
  useDriveImages,
  useSelection,
  useSpells,
} from "@/lib/client-store";
import { SCHOOLS, SCHOOL_META } from "@/lib/schools";
import { STANDARD_ART } from "@/lib/standard-art";
import { toFeet } from "@/lib/units";
import { cn } from "@/lib/cn";
import type { Spell } from "@/lib/types";

type SortKey = "level" | "name" | "school";

const LEVELS = Array.from({ length: 10 }, (_, value) => value);

function groupTitle(level: number) {
  return level === 0 ? "Заговоры" : `${level} круг`;
}

export default function CatalogView({ initialSpells = [] }: { initialSpells?: Spell[] }) {
  const router = useRouter();
  const { spells, loading, error, refresh, source } = useSpells(initialSpells);
  const { cards: customCards, upsert } = useCustomCards();
  const { map: driveMap, remove: removeDriveImage } = useDriveImages();
  const selection = useSelection();

  const [levels, setLevels] = useState<number[]>([]);
  const [schools, setSchools] = useState<string[]>([]);
  const [ritualOnly, setRitualOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("level");
  const [adaptedOnly, setAdaptedOnly] = useState(false);
  const [rawOnly, setRawOnly] = useState(false);
  const [units, setUnits] = useState<"m" | "ft">("m");
  const [customInCatalog, setCustomInCatalog] = useState(false);
  const [components, setComponents] = useState<string[]>([]);
  const [classFilter, setClassFilter] = useState<string[]>([]);
  const [casting, setCasting] = useState("");
  const [range, setRange] = useState("");
  const [duration, setDuration] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [detail, setDetail] = useState<Spell | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const bulkRef = useRef<HTMLDivElement>(null);

  const standardById = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const spell of spells) {
      const url = STANDARD_ART[normalizeKey(spell.name)];
      if (url) byKey.set(spell.id, url);
    }
    return Object.fromEntries(byKey);
  }, [spells]);

  const all = useMemo(() => {
    const base = applyDriveImages(spells, { ...standardById, ...driveMap });
    return customInCatalog ? [...base, ...customCards] : base;
  }, [spells, driveMap, standardById, customInCatalog, customCards]);
  const customs = customCards;

  useEffect(() => {
    setCustomInCatalog(localStorage.getItem("pedinburgh:customInCatalog") === "1");
  }, []);

  const counts = useMemo(() => {
    const byLevel = new Map<number, number>();
    for (const spell of all) byLevel.set(spell.level, (byLevel.get(spell.level) ?? 0) + 1);
    return { byLevel };
  }, [all]);

  const adapted = useMemo(
    () => all.filter((spell) => spell.custom || spell.status === "edited"),
    [all]
  );
  const rituals = useMemo(() => all.filter((spell) => spell.ritual), [all]);
  const bySchools = useMemo(
    () => (schools.length ? all.filter((spell) => schools.includes(spell.school)) : []),
    [all, schools]
  );
  const byLevels = useMemo(
    () => (levels.length ? all.filter((spell) => levels.includes(spell.level)) : []),
    [all, levels]
  );

  const options = useMemo(() => {
    const uniq = (values: string[]) =>
      [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, "ru"));
    return {
      casting: uniq(all.map((spell) => spell.casting)),
      range: uniq(all.map((spell) => spell.range)),
      duration: uniq(all.map((spell) => spell.duration)),
      classes: uniq(all.flatMap((spell) => spell.classes ?? [])),
    };
  }, [all]);

  const hasComponent = (text: string, letter: string) =>
    new RegExp(`(^|[^А-ЯЁ])${letter}([^А-ЯЁ]|$)`).test(text.toUpperCase());

  const matchesSpell = (spell: Spell) => {
    const needle = query.trim().toLowerCase();
    if (levels.length > 0 && !levels.includes(spell.level)) return false;
    if (schools.length > 0 && !schools.includes(spell.school)) return false;
    if (ritualOnly && !spell.ritual) return false;
    const isAdapted = Boolean(spell.custom) || spell.status === "edited";
    if (adaptedOnly && !isAdapted) return false;
    if (rawOnly && isAdapted) return false;
    if (components.length) {
      const base = spell.components.split("(")[0].toUpperCase();
      const set = new Set(base.match(/[ВСМ]/g) ?? []);
      if (set.size !== components.length || !components.every((letter) => set.has(letter))) return false;
    }
    if (classFilter.length && !classFilter.some((name) => (spell.classes ?? []).includes(name))) return false;
    if (casting && spell.casting !== casting) return false;
    if (range && spell.range !== range) return false;
    if (duration && spell.duration !== duration) return false;
    if (!needle) return true;
    return (
      spell.name.toLowerCase().includes(needle) ||
      (spell.altName ?? "").toLowerCase().includes(needle) ||
      spell.school.toLowerCase().includes(needle) ||
      spell.components.toLowerCase().includes(needle)
    );
  };

  const filterDeps = [
    levels,
    schools,
    ritualOnly,
    adaptedOnly,
    rawOnly,
    components,
    classFilter,
    casting,
    range,
    duration,
    query,
  ];

  const filtered = useMemo(() => {
    const list = all.filter(matchesSpell);
    return [...list].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name, "ru");
      if (sort === "school") return a.school.localeCompare(b.school, "ru") || a.name.localeCompare(b.name, "ru");
      return a.level - b.level || a.name.localeCompare(b.name, "ru");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, ...filterDeps, sort]);

  const visibleCustoms = useMemo(
    () => customs.filter(matchesSpell),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [customs, ...filterDeps]
  );

  const groups = useMemo(() => {
    const map = new Map<number, Spell[]>();
    for (const spell of filtered) {
      const list = map.get(spell.level);
      if (list) list.push(spell);
      else map.set(spell.level, [spell]);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [filtered]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName ?? "").toLowerCase();
      if (event.key === "/" && tag !== "input" && tag !== "textarea" && tag !== "select") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!bulkOpen) return;
    const onClick = (event: MouseEvent) => {
      if (!bulkRef.current?.contains(event.target as Node)) setBulkOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [bulkOpen]);

  const openEditor = (spell: Spell) => {
    if (spell.custom) {
      router.push(`/editor?id=${encodeURIComponent(spell.id)}`);
      return;
    }
    const copy: Spell = {
      ...spell,
      id: `custom-${Math.random().toString(36).slice(2, 10)}`,
      custom: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    upsert(copy);
    router.push(`/editor?id=${encodeURIComponent(copy.id)}`);
  };

  const toggleLevel = (value: number) =>
    setLevels((prev) => (prev.includes(value) ? prev.filter((level) => level !== value) : [...prev, value]));

  const toggleSchool = (name: string) =>
    setSchools((prev) => (prev.includes(name) ? prev.filter((school) => school !== name) : [...prev, name]));

  const hasFilters =
    levels.length > 0 ||
    schools.length > 0 ||
    ritualOnly ||
    adaptedOnly ||
    rawOnly ||
    components.length > 0 ||
    classFilter.length > 0 ||
    Boolean(casting || range || duration) ||
    query.trim().length > 0;

  const resetFilters = () => {
    setLevels([]);
    setSchools([]);
    setRitualOnly(false);
    setQuery("");
    setAdaptedOnly(false);
    setRawOnly(false);
    setComponents([]);
    setClassFilter([]);
    setCasting("");
    setRange("");
    setDuration("");
  };

  const bulkAdd = (list: Spell[], close = true) => {
    selection.addMany(list.map((spell) => spell.id));
    if (close) setBulkOpen(false);
  };

  return (
    <div className="min-h-dvh">
      <AppHeader />

      <section className="relative overflow-hidden border-b border-line/70">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              "radial-gradient(50% 90% at 15% 0%, rgba(185,243,183,0.5), transparent 70%), radial-gradient(40% 70% at 90% 10%, rgba(40,98,74,0.12), transparent 70%)",
          }}
        />
        <div className="relative mx-auto max-w-[1440px] px-4 pb-6 pt-8 sm:px-5">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-line-strong bg-white/70 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-accent-deep">
                <Sparkles className="h-3 w-3" /> База Пединбурга · 10 кругов · 8 школ
              </p>
              <h1 className="font-display text-[clamp(30px,4vw,46px)] font-bold leading-[0.95] tracking-[-0.02em]">
                Карты заклинаний
              </h1>
              <p className="mt-2 text-[12.5px] text-muted">
                {all.length} карточек
                <span className="mx-1.5 text-line-strong">·</span>
                {adapted.length} с авторским описанием
                <span className="mx-1.5 text-line-strong">·</span>
                печать A4 по 9 штук
              </p>
            </div>

            <div className="flex w-full max-w-[430px] flex-col gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Найти заклинание, школу, компонент…"
                  className="h-11 w-full rounded-xl border border-line-strong bg-white/85 pl-9 pr-16 text-[13.5px] outline-none transition-colors placeholder:text-muted/70 focus:border-accent focus:bg-white"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="absolute right-2.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-muted hover:bg-ink/5"
                    aria-label="Очистить поиск"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-line bg-paper px-1.5 py-0.5 font-mono text-[10px] text-muted">
                    /
                  </kbd>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="sticky top-16 z-30 border-b border-line/70 bg-paper/90 backdrop-blur-xl">
        <div className="mx-auto max-w-[1440px] px-4 py-2.5 sm:px-5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            <button
              type="button"
              onClick={() => setLevels([])}
              className={cn(
                "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-colors",
                levels.length === 0
                  ? "border-ink bg-ink text-paper"
                  : "border-line-strong bg-white/60 text-ink-soft hover:border-ink/30 hover:bg-white"
              )}
            >
              Все
              <span className={cn("text-[10.5px]", levels.length === 0 ? "text-paper/60" : "text-muted")}>
                {all.length}
              </span>
            </button>
            {LEVELS.map((value) => {
              const active = levels.includes(value);
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => toggleLevel(value)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-colors",
                    active
                      ? "border-accent bg-accent text-white"
                      : "border-line-strong bg-white/60 text-ink-soft hover:border-ink/30 hover:bg-white"
                  )}
                >
                  {value === 0 ? "Заговоры" : `${value} круг`}
                  <span className={cn("text-[10.5px]", active ? "text-white/70" : "text-muted")}>
                    {counts.byLevel.get(value) ?? 0}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {SCHOOLS.map((name) => {
              const active = schools.includes(name);
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => toggleSchool(name)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[11.5px] font-semibold transition-colors",
                    active
                      ? "border-accent bg-accent-soft text-accent-deep"
                      : "border-line bg-white/50 text-ink-soft hover:border-line-strong hover:bg-white"
                  )}
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: SCHOOL_META[name].color }} />
                  {name}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setRitualOnly((value) => !value)}
              aria-pressed={ritualOnly}
              className={cn(
                "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[11.5px] font-semibold transition-colors",
                ritualOnly
                  ? "border-[#24478f] bg-[#e6eefc] text-[#24478f]"
                  : "border-line bg-white/50 text-ink-soft hover:border-line-strong hover:bg-white"
              )}
            >
              <span className="grid h-3.5 w-3.5 place-items-center rounded-[3px] bg-[#24478f]/10 text-[9px] font-bold text-[#24478f]">
                Р
              </span>
              Ритуал
            </button>

          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-muted">Классы:</span>
            {options.classes.map((name) => {
              const active = classFilter.includes(name);
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() =>
                    setClassFilter((prev) =>
                      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
                    )
                  }
                  aria-pressed={active}
                  className={cn(
                    "inline-flex h-7 shrink-0 items-center rounded-full border px-2.5 text-[11.5px] font-semibold transition-colors",
                    active
                      ? "border-accent bg-accent-soft text-accent-deep"
                      : "border-line bg-white/50 text-ink-soft hover:border-line-strong hover:bg-white"
                  )}
                >
                  {name}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11.5px] font-semibold text-ink-soft">
              <input
                type="checkbox"
                checked={adaptedOnly}
                onChange={(event) => {
                  setAdaptedOnly(event.target.checked);
                  if (event.target.checked) setRawOnly(false);
                }}
                className="h-3.5 w-3.5 accent-[#28624A]"
              />
              адаптированные
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11.5px] font-semibold text-ink-soft">
              <input
                type="checkbox"
                checked={rawOnly}
                onChange={(event) => {
                  setRawOnly(event.target.checked);
                  if (event.target.checked) setAdaptedOnly(false);
                }}
                className="h-3.5 w-3.5 accent-[#28624A]"
              />
              не адаптированные
            </label>

            <button
              type="button"
              onClick={() => setAdvancedOpen((value) => !value)}
              aria-expanded={advancedOpen}
              className={cn(
                "inline-flex h-7 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11.5px] font-semibold transition-colors",
                advancedOpen
                  ? "border-accent bg-accent-soft text-accent-deep"
                  : "border-line bg-white/50 text-ink-soft hover:border-line-strong hover:bg-white"
              )}
            >
              <SlidersHorizontal className="h-3 w-3" /> Ещё фильтры
            </button>

            <div className="ml-auto flex items-center gap-2">
              <div className="relative" ref={bulkRef}>
                <button
                  type="button"
                  onClick={() => setBulkOpen((value) => !value)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-white px-2.5 text-[11.5px] font-semibold text-ink-soft transition-colors hover:border-ink/25 hover:text-ink"
                >
                  <Layers className="h-3.5 w-3.5" />
                  Наборы для печати
                  <ChevronDown className="h-3 w-3" />
                </button>
                {bulkOpen ? (
                  <div className="absolute right-0 top-9 z-40 w-[280px] overflow-hidden rounded-xl border border-line bg-white p-1 shadow-lift">
                    {[
                      ["Текущие фильтры", filtered],
                      ["Адаптированные", adapted],
                      ["Неадаптированные", all.filter((spell) => !adapted.includes(spell))],
                      ["Ритуалы", rituals],
                      ["Все карточки", all],
                    ].map(([label, list]) => (
                      <button
                        key={label as string}
                        type="button"
                        onClick={() => bulkAdd(list as Spell[])}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] font-semibold hover:bg-paper"
                      >
                        {label as string}
                        <span className="text-[11px] text-muted">{(list as Spell[]).length}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5 text-muted" />
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value as SortKey)}
                  className="h-8 rounded-lg border border-line bg-white/70 px-2 text-[11.5px] font-semibold outline-none"
                >
                  <option value="level">По кругу</option>
                  <option value="school">По школе</option>
                </select>
              </div>
            </div>
          </div>
          {advancedOpen ? (
            <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-line/60 pt-2">
              <span className="text-[11px] font-semibold text-muted">Компоненты:</span>
              {["В", "С", "М"].map((letter) => {
                const active = components.includes(letter);
                return (
                  <button
                    key={letter}
                    type="button"
                    onClick={() =>
                      setComponents((prev) =>
                        prev.includes(letter) ? prev.filter((item) => item !== letter) : [...prev, letter]
                      )
                    }
                    aria-pressed={active}
                    className={cn(
                      "inline-flex h-6 w-7 items-center justify-center rounded-full border text-[11.5px] font-bold",
                      active
                        ? "border-accent bg-accent-soft text-accent-deep"
                        : "border-line bg-white/50 text-ink-soft hover:border-line-strong hover:bg-white"
                    )}
                  >
                    {letter}
                  </button>
                );
              })}

              <select
                value={casting}
                onChange={(event) => setCasting(event.target.value)}
                aria-label="Накладывание"
                className="h-7 max-w-[220px] rounded-lg border border-line bg-white/70 px-2 text-[11.5px] font-semibold outline-none"
              >
                <option value="">Накладывание: любое</option>
                {options.casting.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>

              <select
                value={range}
                onChange={(event) => setRange(event.target.value)}
                aria-label="Дистанция"
                className="h-7 max-w-[220px] rounded-lg border border-line bg-white/70 px-2 text-[11.5px] font-semibold outline-none"
              >
                <option value="">Дистанция: любая</option>
                {options.range.map((value) => (
                  <option key={value} value={value}>
                    {units === "ft" ? toFeet(value) : value}
                  </option>
                ))}
              </select>

              <select
                value={duration}
                onChange={(event) => setDuration(event.target.value)}
                aria-label="Длительность"
                className="h-7 max-w-[220px] rounded-lg border border-line bg-white/70 px-2 text-[11.5px] font-semibold outline-none"
              >
                <option value="">Длительность: любая</option>
                {options.duration.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>

              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11.5px] font-semibold text-ink-soft">
                <input
                  type="checkbox"
                  checked={units === "ft"}
                  onChange={(event) => setUnits(event.target.checked ? "ft" : "m")}
                  className="h-3.5 w-3.5 accent-[#28624A]"
                />
                футы и мили
              </label>

              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11.5px] font-semibold text-ink-soft">
                <input
                  type="checkbox"
                  checked={customInCatalog}
                  onChange={(event) => {
                    setCustomInCatalog(event.target.checked);
                    localStorage.setItem("pedinburgh:customInCatalog", event.target.checked ? "1" : "0");
                  }}
                  className="h-3.5 w-3.5 accent-[#28624A]"
                />
                мои карточки в каталоге
              </label>
            </div>
          ) : null}
        </div>
      </div>

      <main className="mx-auto max-w-[1440px] px-4 pb-44 pt-5 sm:px-5">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-[12px] font-semibold text-muted">
            {loading && !spells.length ? "Загружаем заклинания…" : `${filtered.length} карточек в ${groups.length} ${groups.length === 1 ? "круге" : "кругах"}`}
            {hasFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="ml-2 inline-flex items-center gap-1 rounded-full bg-ink/5 px-2 py-0.5 text-[11px] font-semibold text-ink-soft hover:bg-ink/10"
              >
                <X className="h-3 w-3" /> сбросить
              </button>
            ) : null}
          </p>
        </div>

        {error && !spells.length ? (
          <div className="rounded-2xl border border-line bg-white/70 p-8 text-center">
            <p className="font-display text-[22px] font-bold">Не удалось загрузить базу</p>
            <p className="mx-auto mt-2 max-w-md text-[12.5px] text-muted">{error}</p>
            <Button className="mt-4" onClick={refresh}>
              <RotateCw className="h-4 w-4" /> Повторить
            </Button>
          </div>
        ) : null}

        {loading && !spells.length ? (
          <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, index) => (
              <div key={index} className="animate-pulse">
                <div className="skeleton aspect-[5/7] rounded-[12px]" />
                <div className="mt-2 h-3 w-2/3 rounded bg-line" />
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-9">
            {groups.map(([level, list]) => (
              <section key={level} aria-label={groupTitle(level)}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line/80 pb-2">
                  <div className="flex items-baseline gap-2.5">
                    <h2 className="font-display text-[26px] font-bold leading-none tracking-[-0.01em]">
                      {groupTitle(level)}
                    </h2>
                    <span className="text-[11.5px] font-semibold text-muted">{list.length}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => selection.addMany(list.map((spell) => spell.id))}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-line-strong bg-white px-2 text-[11px] font-semibold text-ink-soft transition-colors hover:border-ink/25 hover:text-ink"
                  >
                    <Plus className="h-3 w-3" /> печать
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {list.map((spell) => (
                    <CardTile
                      key={spell.id}
                      spell={spell}
                      units={units}
                      selected={selection.has(spell.id)}
                      onToggle={selection.toggle}
                      onOpen={() => setDetail(spell)}
                      onEdit={openEditor}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {filtered.length === 0 && !loading ? (
          <div className="rounded-2xl border border-dashed border-line-strong bg-white/40 p-12 text-center">
            <p className="font-display text-[22px] font-bold">Ничего не найдено</p>
            <p className="mt-1 text-[12.5px] text-muted">Попробуйте другой запрос или сбросьте фильтры.</p>
          </div>
        ) : null}

        {!customInCatalog && visibleCustoms.length ? (
          <section className="mt-12">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line/80 pb-2">
              <div className="flex items-baseline gap-2.5">
                <h2 className="font-display text-[26px] font-bold leading-none tracking-[-0.01em]">
                  Мои карточки
                </h2>
                <span className="text-[11.5px] font-semibold text-muted">{visibleCustoms.length}</span>
              </div>
              <button
                type="button"
                onClick={() => selection.addMany(visibleCustoms.map((card) => card.id))}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-line-strong bg-white px-2 text-[11px] font-semibold text-ink-soft transition-colors hover:border-ink/25 hover:text-ink"
              >
                <Plus className="h-3 w-3" /> печать
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {visibleCustoms.map((card) => (
                <CardTile
                  key={card.id}
                  spell={card}
                  units={units}
                  selected={selection.has(card.id)}
                  onToggle={selection.toggle}
                  onOpen={() => setDetail(card)}
                  onEdit={openEditor}
                />
              ))}
            </div>
          </section>
        ) : null}
      </main>

      <SelectionBar />
      <SpellDialog
        spell={detail}
        open={!!detail}
        selected={detail ? selection.has(detail.id) : false}
        onClose={() => setDetail(null)}
        onToggle={selection.toggle}
        onEdit={openEditor}
        artOverridden={detail ? Boolean(driveMap[detail.id]) : false}
        onResetArt={() => {
          if (detail) removeDriveImage(detail.id);
        }}
      />
    </div>
  );
}
