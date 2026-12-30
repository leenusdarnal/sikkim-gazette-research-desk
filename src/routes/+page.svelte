<script lang="ts">
  import { onMount, tick } from "svelte";
  import { departments, classifications } from "#lib/gazette-options.ts";
  import { getGazetteRecordKey } from "#lib/gazette-identity.js";
  import { sanitizeRecentSearches } from "#lib/gazette-recent-searches.js";
  import {
    sanitizeSavedGazetteRecord,
    sanitizeSavedGazetteRecords,
  } from "#lib/gazette-bookmarks.js";
  import {
    findRepeatedPdfUrls,
    getKnownAttachmentIssue,
  } from "#lib/gazette-integrity.js";
  import { sortGazetteRecords } from "#lib/gazette-sort.js";
  import { buildIndexedArchiveHref } from "#lib/live-search-navigation.js";
  import ThemeToggle from "#lib/components/ThemeToggle.svelte";

  type GazetteSortMode = "newest" | "oldest" | "number" | "title";

  type Gazette = {
    title: string;
    gazetteNumber: string;
    date: string;
    department: string;
    classification: string;
    pdfUrl: string;
    sourceUrl: string;
  };

  type RecentSearch = {
    query: string;
    label: string;
    searchedAt: string;
  };

  let department = $state("0");
  let classification = $state("0");
  let searchTerm = $state("");
  let gazetteDate = $state("");
  let page = $state(1);
  let records = $state<Gazette[]>([]);
  let hasNextPage = $state(false);
  let loading = $state(false);
  let searched = $state(false);
  let error = $state("");
  let errorKind = $state<"validation" | "source">("source");
  let filtersOpen = $state(false);
  let lastQuery = $state("");
  let savedRecords = $state<Gazette[]>([]);
  let selectedRecord = $state<Gazette | null>(null);
  let PdfViewerComponent = $state<any>(null);
  let viewerLoading = $state(false);
  let viewerError = $state("");
  let showSaved = $state(false);
  let savedToggleButton: HTMLButtonElement | undefined = $state(undefined);
  let searchInput: HTMLInputElement | undefined = $state(undefined);
  let recentSearches = $state<RecentSearch[]>([]);
  let showRecent = $state(false);
  let recentToggleButton: HTMLButtonElement | undefined = $state(undefined);
  let sortMode = $state<GazetteSortMode>("newest");
  let searchRequestId = 0;
  let activeSearchController: AbortController | undefined;

  const repeatedPdfUrls = $derived.by(() => findRepeatedPdfUrls(records));
  const sortedRecords = $derived(sortGazetteRecords(records, sortMode));
  const indexedArchiveHref = $derived(
    buildIndexedArchiveHref({
      query: searchTerm,
      department:
        department === "0"
          ? ""
          : (departments.find((item) => item.id === department)?.name ?? ""),
      classification:
        classification === "0"
          ? ""
          : (classifications.find((item) => item.id === classification)?.name ??
            ""),
      date: gazetteDate,
      sort: sortMode,
    }),
  );

  const activeFilters = $derived(
    [
      department !== "0"
        ? departments.find((item) => item.id === department)?.name
        : "",
      classification !== "0"
        ? classifications.find((item) => item.id === classification)?.name
        : "",
      gazetteDate,
      searchTerm.trim(),
    ].filter(Boolean),
  );

  function rememberSearch(params: URLSearchParams) {
    const query = params.toString();
    const parts = [
      params.get("SearchTerm")?.trim(),
      params.get("deptId") !== "0"
        ? departments.find((item) => item.id === params.get("deptId"))?.name
        : "",
      params.get("ClassificationID") !== "0"
        ? classifications.find(
            (item) => item.id === params.get("ClassificationID"),
          )?.name
        : "",
      params.get("SDate")?.trim(),
    ].filter(Boolean);
    const item: RecentSearch = {
      query,
      label: parts.length ? parts.join(" · ") : "All Gazette records",
      searchedAt: new Date().toISOString(),
    };
    recentSearches = sanitizeRecentSearches([item, ...recentSearches]);
    try {
      localStorage.setItem(
        "gazette-desk-recent-searches",
        JSON.stringify(recentSearches),
      );
    } catch {
      /* Recent searches are a convenience and must not block search. */
    }
  }

  function recentSearchLabel(query: string) {
    const params = new URLSearchParams(query);
    const parts = [
      params.get("SearchTerm")?.trim(),
      params.get("deptId") !== "0"
        ? departments.find((item) => item.id === params.get("deptId"))?.name
        : "",
      params.get("ClassificationID") !== "0"
        ? classifications.find(
            (item) => item.id === params.get("ClassificationID"),
          )?.name
        : "",
      params.get("SDate")?.trim(),
    ].filter(Boolean);
    return parts.length ? parts.join(" · ") : "All Gazette records";
  }

  function formatTimestamp(value: string) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "Time not recorded";
    return new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h12",
    }).format(date);
  }

  function runRecentSearch(item: RecentSearch) {
    const params = new URLSearchParams(item.query);
    department = params.get("deptId") ?? "0";
    classification = params.get("ClassificationID") ?? "0";
    searchTerm = params.get("SearchTerm") ?? "";
    gazetteDate = params.get("SDate") ?? "";
    const requestedSort = params.get("sort");
    sortMode =
      requestedSort === "oldest" ||
      requestedSort === "number" ||
      requestedSort === "title"
        ? requestedSort
        : "newest";
    showRecent = false;
    search(1);
  }

  async function closeSavedPanel() {
    showSaved = false;
    await tick();
    savedToggleButton?.focus();
  }

  async function closeRecentPanel() {
    showRecent = false;
    await tick();
    recentToggleButton?.focus();
  }

  function clearRecentSearches() {
    recentSearches = [];
    try {
      localStorage.removeItem("gazette-desk-recent-searches");
    } catch {
      /* Storage may be unavailable. */
    }
  }

  async function search(nextPage = 1, fromHistory = false) {
    const requestId = ++searchRequestId;
    activeSearchController?.abort();
    const controller = new AbortController();
    activeSearchController = controller;

    loading = true;
    error = "";
    errorKind = "source";
    searched = true;
    const params = new URLSearchParams({
      deptId: department,
      ClassificationID: classification,
      SearchTerm: searchTerm.trim(),
      SDate: gazetteDate.trim(),
      PageNo: String(nextPage),
    });
    lastQuery = params.toString();
    if (!fromHistory && nextPage === 1) rememberSearch(params);

    const routeParams = new URLSearchParams(params);
    routeParams.set("sort", sortMode);
    const searchUrl = "/?" + routeParams.toString();
    if (!fromHistory && location.pathname + location.search !== searchUrl) {
      history.pushState(null, "", searchUrl);
    }

    try {
      const response = await fetch(`/api/gazettes?${lastQuery}`, {
        signal: controller.signal,
      });
      const data = await response.json();
      if (requestId !== searchRequestId) return;
      if (!response.ok) {
        errorKind = response.status === 400 ? "validation" : "source";
        throw new Error(data.error || "Unable to retrieve Gazette records.");
      }
      records = Array.isArray(data.records) ? data.records : [];
      page = nextPage;
      hasNextPage = Boolean(data.hasNextPage);
    } catch (cause) {
      if (requestId !== searchRequestId || controller.signal.aborted) return;
      error = cause instanceof Error ? cause.message : "Something went wrong.";
      records = [];
      page = 1;
      hasNextPage = false;
    } finally {
      if (requestId === searchRequestId) {
        loading = false;
        activeSearchController = undefined;
      }
    }
  }

  function setSortMode(value: string) {
    sortMode =
      value === "oldest" || value === "number" || value === "title"
        ? value
        : "newest";
    if (!searched) return;
    const params = new URLSearchParams(lastQuery);
    params.set("sort", sortMode);
    history.replaceState(null, "", "/?" + params.toString());
  }

  function clearFilters() {
    searchRequestId += 1;
    activeSearchController?.abort();
    activeSearchController = undefined;
    loading = false;
    sortMode = "newest";
    department = "0";
    classification = "0";
    searchTerm = "";
    gazetteDate = "";
    records = [];
    hasNextPage = false;
    searched = false;
    error = "";
    page = 1;
    lastQuery = "";
    history.pushState(null, "", "/");
  }

  function removeFilter(
    kind: "department" | "classification" | "date" | "term",
  ) {
    if (kind === "department") department = "0";
    if (kind === "classification") classification = "0";
    if (kind === "date") gazetteDate = "";
    if (kind === "term") searchTerm = "";
    search(1);
  }

  function isSaved(record: Gazette) {
    const key = getGazetteRecordKey(record);
    return savedRecords.some((item) => getGazetteRecordKey(item) === key);
  }

  function toggleSaved(record: Gazette) {
    const safeRecord = sanitizeSavedGazetteRecord(record);
    if (!safeRecord) return;

    const key = getGazetteRecordKey(safeRecord);
    savedRecords = isSaved(safeRecord)
      ? savedRecords.filter((item) => getGazetteRecordKey(item) !== key)
      : sanitizeSavedGazetteRecords([safeRecord, ...savedRecords]);
    try {
      localStorage.setItem("gazette-desk-saved", JSON.stringify(savedRecords));
    } catch {
      /* Local storage may be unavailable or full. */
    }
  }

  async function openReader(record: Gazette) {
    const safeRecord = sanitizeSavedGazetteRecord(record);
    if (!safeRecord) return;
    selectedRecord = safeRecord;
    viewerError = "";
    if (PdfViewerComponent || viewerLoading) return;

    viewerLoading = true;
    try {
      const module = await import("#lib/components/GazettePdfViewer.svelte");
      PdfViewerComponent = module.default;
    } catch {
      selectedRecord = null;
      viewerError =
        "The document reader could not be loaded. Please try again.";
    } finally {
      viewerLoading = false;
    }
  }

  function formatDate(value: string) {
    if (!value) return "Date not listed";
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
      const [, year, month, day] = match;
      return new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(
        new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))),
      );
    }
    return value;
  }

  function restoreFromUrl() {
    const params = new URLSearchParams(location.search);
    department = params.get("deptId") ?? "0";
    classification = params.get("ClassificationID") ?? "0";
    searchTerm = params.get("SearchTerm") ?? "";
    gazetteDate = params.get("SDate") ?? "";
    const requestedSort = params.get("sort");
    sortMode =
      requestedSort === "oldest" ||
      requestedSort === "number" ||
      requestedSort === "title"
        ? requestedSort
        : "newest";
    const restoredPage = Number(params.get("PageNo") ?? "1");
    if (
      params.has("deptId") ||
      params.has("ClassificationID") ||
      params.has("SearchTerm") ||
      params.has("SDate") ||
      params.has("PageNo")
    ) {
      search(
        Number.isInteger(restoredPage) && restoredPage > 0 ? restoredPage : 1,
        true,
      );
    }
  }

  function handleSearchShortcut(event: KeyboardEvent) {
    const target = event.target;
    const isTypingTarget =
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

    if (
      event.key !== "/" ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      isTypingTarget
    ) {
      return;
    }

    event.preventDefault();
    searchInput?.focus();
  }

  onMount(() => {
    try {
      const recent = JSON.parse(
        localStorage.getItem("gazette-desk-recent-searches") ?? "[]",
      );
      recentSearches = sanitizeRecentSearches(recent).map((item) => ({
        ...item,
        label: recentSearchLabel(item.query),
      }));
    } catch {
      /* Ignore malformed recent-search history. */
    }
    try {
      const stored = JSON.parse(
        localStorage.getItem("gazette-desk-saved") ?? "[]",
      );
      savedRecords = sanitizeSavedGazetteRecords(stored);
      localStorage.setItem("gazette-desk-saved", JSON.stringify(savedRecords));
    } catch {
      /* Ignore malformed local bookmarks. */
    }

    window.addEventListener("popstate", restoreFromUrl);
    window.addEventListener("keydown", handleSearchShortcut);
    restoreFromUrl();
    return () => {
      window.removeEventListener("popstate", restoreFromUrl);
      window.removeEventListener("keydown", handleSearchShortcut);
    };
  });
</script>

<svelte:head>
  <title>Gazette Desk — Sikkim Government Gazette Research</title>
  <meta
    name="description"
    content="Search and research official Sikkim Government Gazette notifications, rules, orders and amendments."
  />
</svelte:head>

<div class="min-h-screen bg-[var(--page)] text-[var(--ink)]">
  <a
    class="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--surface)] focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-[var(--ink)] focus:shadow-lg"
    href="#main-content">Skip to main content</a
  >
  <header
    class="relative z-10 border-b border-[var(--line)] bg-[var(--page)]/90 backdrop-blur-xl"
  >
    <div
      class="mx-auto flex min-h-[76px] max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-3 sm:gap-5 sm:px-8 sm:py-0 xl:px-12"
    >
      <a
        class="group flex min-w-0 items-center gap-2 text-inherit no-underline"
        href="/"
        aria-label="Gazette Desk home"
      >
        <span
          class="grid size-10 shrink-0 place-items-center rounded-2xl bg-[var(--accent)] text-lg font-bold text-[var(--accent-contrast)] shadow-lg shadow-indigo-950/15 transition-transform group-hover:-rotate-3"
          >G</span
        >
        <span
          ><strong class="block text-[15px] font-bold tracking-[-0.04em]"
            >Gazette Desk</strong
          ><small
            class="mt-0.5 block truncate font-mono text-[8px] tracking-[0.12em] text-[var(--ink-muted)]"
            >SIKKIM · RESEARCH ARCHIVE</small
          ></span
        >
      </a>
      <nav
        class="order-last flex w-full items-center gap-1 overflow-x-auto pb-1 md:order-none md:w-auto md:gap-7 md:overflow-visible md:pb-0"
        aria-label="Main navigation"
      >
        <a
          class="inline-flex min-h-10 shrink-0 items-center rounded-lg px-3 text-xs font-medium text-[var(--ink-secondary)] no-underline transition-colors hover:bg-[var(--surface-soft)] hover:text-[var(--accent)] md:min-h-0 md:rounded-none md:px-0 md:text-sm md:hover:bg-transparent"
          href="#search">Live search</a
        >
        <a
          class="inline-flex min-h-10 shrink-0 items-center rounded-lg px-3 text-xs font-medium text-[var(--ink-secondary)] no-underline transition-colors hover:bg-[var(--surface-soft)] hover:text-[var(--accent)] md:min-h-0 md:rounded-none md:px-0 md:text-sm md:hover:bg-transparent"
          href="/archive">Indexed archive</a
        >
      </nav>
      <div class="ml-auto flex shrink-0 items-center gap-1">
        <button
          class="inline-flex min-h-11 items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2 text-xs font-semibold text-[var(--ink-secondary)] shadow-sm transition hover:border-[var(--line-strong)] hover:text-[var(--ink)]"
          type="button"
          bind:this={savedToggleButton}
          onclick={() => (showSaved = !showSaved)}
          aria-expanded={showSaved}
          aria-controls="saved-gazettes-panel"
          aria-label={`Saved Gazettes (${savedRecords.length})`}
          title="Saved Gazettes"
          ><span class="hidden sm:inline">Saved</span><span
            class="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[var(--accent)]"
            >{savedRecords.length}</span
          ></button
        >
        <button
          class="inline-flex min-h-11 items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2 text-xs font-semibold text-[var(--ink-secondary)] shadow-sm transition hover:border-[var(--line-strong)] hover:text-[var(--ink)]"
          type="button"
          bind:this={recentToggleButton}
          onclick={() => (showRecent = !showRecent)}
          aria-expanded={showRecent}
          aria-controls="recent-searches-panel"
          aria-label={`Recent searches (${recentSearches.length})`}
          title="Recent searches"
        >
          <span class="hidden sm:inline">Recent</span>
          <span
            class="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[var(--accent)]"
            >{recentSearches.length}</span
          >
        </button>
        <ThemeToggle />
      </div>
    </div>
  </header>

  <main
    id="main-content"
    tabindex="-1"
    class="relative z-10 mx-auto max-w-[1440px] px-5 pb-16 pt-12 sm:px-8 sm:pt-16 xl:px-12"
  >
    <section
      class="mb-9 grid gap-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end"
    >
      <div class="max-w-3xl">
        <div
          class="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 font-mono text-[10px] tracking-[0.14em] text-[var(--ink-muted)] shadow-sm"
        >
          <span class="size-1.5 rounded-full bg-emerald-500"></span> GOVERNMENT RECORDS
          · RESEARCH INTERFACE
        </div>
        <h1
          class="max-w-3xl text-4xl font-semibold leading-[1.02] tracking-[-0.06em] sm:text-6xl lg:text-[4.5rem]"
        >
          Find the record.<br /><span class="text-[var(--accent)]"
            >Follow the source.</span
          >
        </h1>
      </div>
    </section>

    {#if showSaved}
      <section
        id="saved-gazettes-panel"
        class="mb-7 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
        aria-labelledby="saved-gazettes-title"
      >
        <div
          class="flex items-center justify-between gap-3 border-b border-[var(--line)] px-5 py-4"
        >
          <h2 id="saved-gazettes-title" class="text-base font-semibold">
            Saved Gazettes
          </h2>
          <button
            class="text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]"
            type="button"
            onclick={closeSavedPanel}>Close</button
          >
        </div>
        {#if savedRecords.length === 0}
          <p class="p-5 text-sm text-[var(--ink-secondary)]">
            No saved Gazettes yet. Save a record from your search results to
            keep it here on this device.
          </p>
        {:else}
          <div class="divide-y divide-[var(--line)]">
            {#each savedRecords as saved}
              <div
                class="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5"
              >
                <div class="min-w-0 flex-1">
                  <div
                    class="font-mono text-[9px] tracking-widest text-[var(--ink-muted)]"
                  >
                    GAZETTE NO. {saved.gazetteNumber || "—"} · {formatDate(
                      saved.date,
                    )}
                  </div>
                  <div class="mt-1 text-sm font-semibold text-[var(--ink)]">
                    {saved.title}
                  </div>
                  <div class="mt-1 text-xs text-[var(--ink-secondary)]">
                    {saved.department || "Department not stated"}
                  </div>
                </div>
                <div class="flex items-center gap-2">
                  <button
                    class="min-h-10 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-contrast)]"
                    type="button"
                    onclick={() => openReader(saved)}>Read PDF</button
                  ><button
                    class="min-h-10 rounded-lg border border-[var(--line)] px-3 text-xs text-[var(--ink-secondary)]"
                    type="button"
                    onclick={() => toggleSaved(saved)}>Remove</button
                  >
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </section>
    {/if}

    {#if showRecent}
      <section
        id="recent-searches-panel"
        class="mb-7 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
        aria-labelledby="recent-searches-title"
      >
        <div
          class="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] px-5 py-4"
        >
          <h2 id="recent-searches-title" class="text-base font-semibold">
            Recent searches
          </h2>
          <div class="flex items-center gap-4">
            <button
              class="text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] disabled:opacity-40"
              type="button"
              onclick={clearRecentSearches}
              disabled={recentSearches.length === 0}>Clear history</button
            >
            <button
              class="text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]"
              type="button"
              onclick={closeRecentPanel}>Close</button
            >
          </div>
        </div>
        {#if recentSearches.length === 0}
          <p class="p-5 text-sm text-[var(--ink-secondary)]">
            Your recent searches will appear here on this device.
          </p>
        {:else}
          <div class="divide-y divide-[var(--line)]">
            {#each recentSearches as item}
              <div
                class="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5"
              >
                <div class="min-w-0">
                  <p class="text-sm font-medium text-[var(--ink)]">
                    {item.label}
                  </p>
                  <p class="mt-1 text-[10px] text-[var(--ink-muted)]">
                    {formatTimestamp(item.searchedAt)}
                  </p>
                </div>
                <button
                  class="min-h-10 rounded-lg border border-[var(--line)] px-3 text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--surface-soft)]"
                  type="button"
                  onclick={() => runRecentSearch(item)}>Run search</button
                >
              </div>
            {/each}
          </div>
        {/if}
      </section>
    {/if}

    <section
      id="search"
      class="overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-card)]"
      aria-label="Search Gazette records"
    >
      <div
        class="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] px-5 py-5 sm:px-7"
      >
        <div class="flex items-center gap-3">
          <span
            class="grid size-10 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"
            ><svg
              viewBox="0 0 24 24"
              class="size-5"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              aria-hidden="true"
              ><circle cx="10.8" cy="10.8" r="6.8" /><path
                d="m16 16 4.5 4.5"
              /></svg
            ></span
          >
          <div>
            <span
              class="font-mono text-[9px] tracking-[0.15em] text-[var(--ink-muted)]"
              >LIVE OFFICIAL PORTAL</span
            >
            <div>
              <h2 class="mt-0.5 text-lg font-semibold tracking-tight">
                Search the Gazette
              </h2>
              <p
                class="mt-1 max-w-xl text-xs leading-5 text-[var(--ink-muted)]"
              >
                Search current listings directly from the official Sikkim
                Government Gazette portal. Use the Indexed archive for records
                already collected by Gazette Desk.
              </p>
            </div>
          </div>
        </div>
        <span
          class="rounded-full bg-[var(--surface-soft)] px-3 py-1.5 font-mono text-[9px] tracking-wider text-[var(--ink-muted)]"
          >LIVE SOURCE</span
        >
      </div>

      <form
        class="p-5 sm:p-7"
        onsubmit={(event) => {
          event.preventDefault();
          search(1);
        }}
      >
        <label class="block">
          <span
            class="mb-2 block text-xs font-semibold text-[var(--ink-secondary)]"
            >Search all Gazette records</span
          >
          <span
            class="flex min-h-[58px] items-center gap-3 rounded-2xl border border-[var(--line-strong)] bg-[var(--page)] px-4 transition focus-within:border-[var(--accent)] focus-within:ring-4 focus-within:ring-[var(--accent-soft)]"
          >
            <svg
              viewBox="0 0 24 24"
              class="size-5 shrink-0 text-[var(--ink-muted)]"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              aria-hidden="true"
              ><circle cx="10.8" cy="10.8" r="6.8" /><path
                d="m16 16 4.5 4.5"
              /></svg
            >
            <input
              class="min-w-0 flex-1 bg-transparent text-base text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)] [&::-webkit-search-cancel-button]:hidden"
              type="search"
              bind:this={searchInput}
              bind:value={searchTerm}
              name="query"
              autocomplete="off"
              aria-label="Search Gazette records"
              aria-keyshortcuts="/"
              placeholder="Search by title, Gazette number, notification or rule…"
            />
            {#if searchTerm}
              <button
                class="grid size-11 shrink-0 place-items-center rounded-xl text-[var(--ink-muted)] transition hover:bg-[var(--surface-soft)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                type="button"
                aria-label="Clear search query"
                title="Clear search query"
                onclick={() => {
                  searchTerm = "";
                  searchInput?.focus();
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  class="size-4"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  aria-hidden="true"
                >
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </button>
            {/if}
            <kbd
              class="hidden shrink-0 rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 py-1 font-mono text-[10px] text-[var(--ink-muted)] sm:inline-flex"
              >/</kbd
            >
          </span>
        </label>

        <div class="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            class="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-xs font-semibold text-[var(--ink-secondary)] transition hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]"
            type="button"
            aria-expanded={filtersOpen}
            aria-controls="advanced-filters"
            onclick={() => (filtersOpen = !filtersOpen)}
          >
            <svg
              viewBox="0 0 24 24"
              class="size-4"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              aria-hidden="true"><path d="M4 7h16M7 12h10m-7 5h4" /></svg
            >Refine search
            <span
              class="rounded-full bg-[var(--surface-soft)] px-2 py-0.5 font-mono text-[10px]"
              >{activeFilters.length}</span
            ><span aria-hidden="true">{filtersOpen ? "−" : "+"}</span>
          </button>
          <div class="flex items-center gap-2">
            <button
              class="min-h-10 rounded-xl px-3 text-xs font-semibold text-[var(--ink-muted)] transition hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]"
              type="button"
              onclick={clearFilters}>Reset</button
            >
            <button
              class="inline-flex min-h-12 items-center gap-3 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-contrast)] shadow-lg shadow-indigo-950/15 transition hover:-translate-y-0.5 hover:bg-[var(--accent-hover)] disabled:cursor-wait disabled:opacity-60"
              type="submit"
              disabled={loading}
              >{loading ? "Searching…" : "Search Gazettes"}
              <span aria-hidden="true">→</span></button
            >
          </div>
        </div>

        {#if filtersOpen}
          <div
            id="advanced-filters"
            class="mt-5 grid gap-4 rounded-2xl border border-[var(--line)] bg-[var(--page)] p-4 sm:grid-cols-3 sm:p-5"
          >
            <label class="block min-w-0"
              ><span
                class="mb-2 block text-xs font-semibold text-[var(--ink-secondary)]"
                >Department</span
              ><select
                class="h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
                bind:value={department}
                >{#each departments as item}<option value={item.id}
                    >{item.name}</option
                  >{/each}</select
              ></label
            >
            <label class="block min-w-0"
              ><span
                class="mb-2 block text-xs font-semibold text-[var(--ink-secondary)]"
                >Classification</span
              ><select
                class="h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
                bind:value={classification}
                >{#each classifications as item}<option value={item.id}
                    >{item.name}</option
                  >{/each}</select
              ></label
            >
            <label class="block min-w-0"
              ><span
                class="mb-2 block text-xs font-semibold text-[var(--ink-secondary)]"
                >Gazette date</span
              ><input
                class="h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
                type="text"
                bind:value={gazetteDate}
                placeholder="e.g. 27 Nov 2026"
              /></label
            >
          </div>
        {/if}
      </form>
    </section>

    {#if error}
      <div
        class="mt-7 flex flex-wrap items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/5 p-5 text-sm leading-6 sm:p-6"
        role="alert"
      >
        <span
          class="grid size-9 place-items-center rounded-xl bg-rose-500/10 text-rose-500"
          >!</span
        >
        <div class="min-w-0 flex-1">
          <strong class="block font-semibold text-[var(--ink)]"
            >{errorKind === "validation"
              ? "Check your search filters"
              : "Search unavailable"}</strong
          ><span class="mt-1 block text-[var(--ink-secondary)]">{error}</span>
        </div>
        {#if errorKind === "source"}
          <div class="flex flex-wrap items-center gap-2">
            <span class="max-w-sm text-xs leading-5 text-[var(--ink-muted)]"
              >The live listing is retrieved from the official Gazette source.
              Your filters are kept so you can retry when the source is
              available.</span
            >
            <button
              class="inline-flex min-h-11 items-center rounded-lg border border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--accent)] transition hover:bg-[var(--accent-soft)]"
              type="button"
              onclick={() => search(page)}
              disabled={loading}
              >{loading ? "Retrying…" : "Retry search"}</button
            >
          </div>
        {:else}
          <span class="max-w-sm text-xs leading-5 text-[var(--ink-muted)]">
            Correct the date or filter value and run the search again.
          </span>
        {/if}
      </div>
    {/if}
    {#if searched}
      <section
        class="mt-12"
        aria-labelledby="results-title"
        aria-busy={loading}
      >
        {#if loading && records.length > 0}
          <p
            class="mb-4 rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--ink-secondary)]"
            role="status"
            aria-live="polite"
          >
            Updating results. Your previous results remain visible until the new
            search completes.
          </p>
        {/if}
        <div
          class="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
        >
          <div>
            <span
              class="font-mono text-[10px] tracking-[0.15em] text-[var(--ink-muted)]"
              >LIVE OFFICIAL PORTAL RESULTS</span
            >
            <h2
              id="results-title"
              class="mt-1 text-2xl font-semibold tracking-tight"
            >
              Gazette records
            </h2>
            <span
              class="mt-2 block font-mono text-xs tabular-nums text-[var(--ink-muted)]"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              {records.length}
              {records.length === 1 ? "record" : "records"} on this page
            </span>
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <label
              class="flex items-center gap-2 text-xs text-[var(--ink-secondary)]"
            >
              <span>Sort this page</span>
              <select
                class="min-h-10 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 text-xs text-[var(--ink-secondary)]"
                aria-label="Sort Gazette records on this page"
                value={sortMode}
                onchange={(event) => setSortMode(event.currentTarget.value)}
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="number">Gazette number</option>
                <option value="title">Title A–Z</option>
              </select>
            </label>
            <a
              class="inline-flex min-h-10 items-center justify-center rounded-lg bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent)] no-underline transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              href={indexedArchiveHref}
            >
              Filter &amp; sort all indexed matches →
            </a>
          </div>
        </div>
        {#if loading && records.length === 0}
          <div
            class="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
            role="status"
            aria-label="Retrieving Gazette records"
          >
            <div
              class="flex items-center gap-3 border-b border-[var(--line)] px-5 py-4"
            >
              <span
                class="size-2 motion-reduce:animate-none animate-pulse rounded-full bg-[var(--accent)]"
              ></span>
              <p class="text-sm font-medium text-[var(--ink-secondary)]">
                Retrieving records from the official portal…
              </p>
            </div>
            <div class="divide-y divide-[var(--line)]" aria-hidden="true">
              {#each [1, 2, 3] as item}
                <div
                  class="grid gap-4 p-5 sm:grid-cols-[44px_minmax(0,1fr)_auto] sm:p-6"
                >
                  <div
                    class="hidden h-3 w-6 motion-reduce:animate-none animate-pulse rounded bg-[var(--surface-soft)] sm:block"
                  ></div>
                  <div class="min-w-0 space-y-3">
                    <div
                      class="h-2.5 w-36 motion-reduce:animate-none animate-pulse rounded bg-[var(--surface-soft)]"
                    ></div>
                    <div
                      class="h-5 max-w-xl motion-reduce:animate-none animate-pulse rounded bg-[var(--surface-soft)]"
                    ></div>
                    <div
                      class="h-3 max-w-sm motion-reduce:animate-none animate-pulse rounded bg-[var(--surface-soft)]"
                    ></div>
                    <div class="flex gap-2 pt-1">
                      <div
                        class="h-9 w-28 motion-reduce:animate-none animate-pulse rounded-lg bg-[var(--surface-soft)]"
                      ></div>
                      <div
                        class="h-9 w-16 motion-reduce:animate-none animate-pulse rounded-lg bg-[var(--surface-soft)]"
                      ></div>
                    </div>
                  </div>
                  <div
                    class="hidden h-6 w-14 motion-reduce:animate-none animate-pulse rounded-full bg-[var(--surface-soft)] sm:block"
                  ></div>
                </div>
              {/each}
            </div>
          </div>
        {:else if records.length === 0}
          <div
            class="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-6 py-12 text-center shadow-[var(--shadow-card)]"
          >
            <span
              class="mx-auto grid size-12 place-items-center rounded-2xl bg-[var(--surface-soft)] text-[var(--ink-muted)]"
              >⌕</span
            ><strong class="mt-4 block text-lg font-semibold"
              >{page > 1
                ? "No additional Gazette records on this page"
                : "No matching Gazette records"}</strong
            >{#if page > 1}<button
                class="mt-4 min-h-11 rounded-xl px-4 text-sm font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                type="button"
                onclick={() => search(page - 1)}>Previous page</button
              >{:else}<button
                class="mt-4 min-h-11 rounded-xl px-4 text-sm font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                type="button"
                onclick={clearFilters}>Clear all filters</button
              >{/if}
          </div>
        {:else}
          <div
            class="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-card)]"
          >
            {#each sortedRecords as record, index}
              <article
                class="group grid gap-4 border-b border-[var(--line)] p-5 transition-colors duration-150 last:border-b-0 hover:bg-[var(--page)]/70 focus-within:bg-[var(--page)]/70 sm:grid-cols-[44px_minmax(0,1fr)_auto] sm:items-start sm:p-6"
              >
                <div
                  class="hidden pt-1 font-mono text-xs tabular-nums text-[var(--ink-muted)] sm:block"
                >
                  {String((page - 1) * 10 + index + 1).padStart(2, "0")}
                </div>
                <div class="min-w-0">
                  <div
                    class="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9px] tracking-[0.11em] text-[var(--ink-muted)]"
                  >
                    <span class="font-semibold text-[var(--accent)]"
                      >GAZETTE NO. {record.gazetteNumber || "—"}</span
                    ><span class="size-1 rounded-full bg-[var(--line-strong)]"
                    ></span><span>{formatDate(record.date)}</span>
                  </div>
                  <h3
                    class="mt-2 break-words text-lg font-semibold leading-snug tracking-[-0.025em] text-[var(--ink)] sm:text-xl"
                  >
                    {record.title}
                  </h3>
                  <p class="mt-2 text-xs leading-6 text-[var(--ink-secondary)]">
                    {record.department ||
                      "Department not stated"}{record.classification
                      ? ` · ${record.classification}`
                      : ""}
                  </p>
                  {#if getKnownAttachmentIssue(record)}
                    <div
                      class="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/5 px-3 py-3 text-xs leading-5 text-[var(--ink-secondary)]"
                      role="alert"
                    >
                      <p class="font-semibold text-rose-500">
                        Verified PDF attachment mismatch
                      </p>
                      <p class="mt-1">
                        {getKnownAttachmentIssue(record)?.detail}
                      </p>
                      <p class="mt-1">
                        Portal department: {getKnownAttachmentIssue(record)
                          ?.listingDepartment}. PDF department: {getKnownAttachmentIssue(
                          record,
                        )?.pdfDepartment}.
                      </p>
                      <p class="mt-1">
                        Do not rely on this PDF as the Excise notification. The
                        portal listing is retained, but its attachment is
                        quarantined.
                      </p>
                    </div>
                  {:else}
                    <p
                      class="mt-2 text-[10px] leading-5 text-[var(--ink-muted)]"
                    >
                      The original PDF opens directly. Use the in-app reader to
                      compare its first-page Gazette number, date and department
                      with this listing.
                    </p>
                  {/if}
                  {#if repeatedPdfUrls.has(record.pdfUrl)}
                    <p
                      class="mt-2 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-[10px] leading-5 text-[var(--ink-secondary)]"
                    >
                      This same PDF link appears in multiple portal rows. The
                      entries are kept separate for verification.
                    </p>
                  {/if}
                  <div class="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      class="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-contrast)] disabled:cursor-not-allowed disabled:opacity-40"
                      type="button"
                      onclick={() => openReader(record)}
                      disabled={Boolean(getKnownAttachmentIssue(record))}
                      >{getKnownAttachmentIssue(record)
                        ? "PDF quarantined"
                        : "Read & search PDF"}</button
                    ><button
                      class="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--line)] px-3 text-xs font-semibold text-[var(--ink-secondary)]"
                      type="button"
                      onclick={() => toggleSaved(record)}
                      >{isSaved(record) ? "Saved ✓" : "Save"}</button
                    ><a
                      class="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent)] no-underline transition hover:brightness-95"
                      href={"/api/pdf?url=" + encodeURIComponent(record.pdfUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      >{getKnownAttachmentIssue(record)
                        ? "Open quarantined source"
                        : "Open official PDF"}</a
                    >
                  </div>
                </div>
                <span
                  class="inline-flex w-fit items-center gap-1.5 rounded-full border border-[var(--line)] px-2.5 py-1 font-mono text-[9px] tracking-wider text-[var(--ink-muted)]"
                  ><span class="size-1.5 rounded-full bg-rose-500"
                  ></span>PDF</span
                >
              </article>
            {/each}
          </div>
          <nav
            class="mt-5 flex flex-wrap items-center justify-between gap-3"
            aria-label="Gazette result pages"
          >
            <button
              class="min-h-11 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--ink-secondary)] transition hover:border-[var(--line-strong)] hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-40"
              type="button"
              onclick={() => search(page - 1)}
              disabled={page <= 1 || loading}>← Previous page</button
            ><span class="font-mono text-xs text-[var(--ink-muted)]"
              >PAGE <strong class="text-[var(--ink)]">{page}</strong></span
            ><button
              class="min-h-11 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--ink-secondary)] transition hover:border-[var(--line-strong)] hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-40"
              type="button"
              onclick={() => search(page + 1)}
              disabled={!hasNextPage || loading}>Next page →</button
            >
          </nav>
        {/if}
        <p class="mt-5 max-w-3xl text-xs leading-6 text-[var(--ink-muted)]">
          Verify the complete text and legal effect in the original PDF before
          relying on a notification.
        </p>
      </section>
    {/if}
  </main>

  <footer
    class="relative z-10 border-t border-[var(--line)] bg-[var(--surface)]"
  >
    <div
      class="mx-auto flex max-w-[1440px] flex-col gap-3 px-5 py-6 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-8 xl:px-12"
    >
      <span class="font-mono text-[10px] font-semibold tracking-[0.16em]"
        >GAZETTE DESK</span
      ><span
        >An independent research interface · Not an official Government of
        Sikkim website</span
      >
    </div>
  </footer>
  {#if viewerLoading}
    <div
      class="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
      role="status"
      aria-live="polite"
      aria-label="Loading document reader"
    >
      <p
        class="rounded-xl bg-[var(--surface)] px-5 py-4 text-sm text-[var(--ink)] shadow-xl"
      >
        Preparing document reader…
      </p>
    </div>
  {:else if selectedRecord && PdfViewerComponent}
    <PdfViewerComponent
      record={selectedRecord}
      onClose={() => (selectedRecord = null)}
    />
  {:else if viewerError}
    <div
      class="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-lg rounded-xl border border-amber-500/30 bg-[var(--surface)] p-4 text-sm shadow-xl"
      role="alert"
    >
      <p>{viewerError}</p>
      <button
        class="mt-2 text-xs font-semibold text-[var(--accent)] underline"
        type="button"
        onclick={() => (viewerError = "")}>Dismiss</button
      >
    </div>
  {/if}
</div>
