<script lang="ts">
  import { onMount } from "svelte";
  import type { PageData } from "./$types";
  import { classifications, departments } from "#lib/gazette-options.ts";
  import { splitArchiveSearchSnippet } from "#lib/archive-search.js";
  import GazetteSectionHeader from "#lib/components/GazetteSectionHeader.svelte";
  import GazetteSectionFooter from "#lib/components/GazetteSectionFooter.svelte";

  let { data }: { data: PageData } = $props();
  let archiveSearchInput: HTMLInputElement | undefined = $state(undefined);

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
    archiveSearchInput?.focus();
  }

  onMount(() => {
    window.addEventListener("keydown", handleSearchShortcut);
    return () => window.removeEventListener("keydown", handleSearchShortcut);
  });

  function pageHref(nextPage: number) {
    const params = new URLSearchParams();
    if (data.search.query) params.set("q", data.search.query);
    if (data.search.department)
      params.set("department", data.search.department);
    if (data.search.classification)
      params.set("classification", data.search.classification);
    if (data.search.dateFrom) params.set("dateFrom", data.search.dateFrom);
    if (data.search.dateTo) params.set("dateTo", data.search.dateTo);
    params.set("page", String(nextPage));
    params.set("pageSize", String(data.pageSize));
    params.set("sort", data.search.sort);
    return "/archive?" + params.toString();
  }

  function matchHref(record: PageData["results"][number]) {
    return record.matchedSourcePdfUrl + "#page=" + record.matchedPage;
  }

  function matchLabel(record: PageData["results"][number]) {
    return (
      "Open " +
      matchedSourceLabel(record.matchedRelationshipType) +
      " PDF at matched page " +
      record.matchedPage
    );
  }

  function matchedSourceLabel(relationshipType: string | null) {
    if (!relationshipType || relationshipType === "primary_pdf") {
      return "Gazette";
    }
    return relationshipType.replaceAll("_", " ");
  }

  function withoutFilter(key: string) {
    const values: Record<string, string> = {
      q: data.search.query,
      department: data.search.department,
      classification: data.search.classification,
      dateFrom: data.search.dateFrom,
      dateTo: data.search.dateTo,
    };
    const params = new URLSearchParams();
    for (const [name, value] of Object.entries(values)) {
      if (name !== key && value) params.set(name, value);
    }
    params.set("page", "1");
    params.set("pageSize", String(data.pageSize));
    params.set("sort", data.search.sort);
    return "/archive?" + params.toString();
  }

  const totalPages = $derived(
    Math.max(1, Math.ceil(data.totalCount / data.pageSize)),
  );
  const firstResult = $derived(
    data.totalCount === 0 ? 0 : (data.page - 1) * data.pageSize + 1,
  );
  const lastResult = $derived(
    Math.min(data.page * data.pageSize, data.totalCount),
  );
</script>

<svelte:head>
  <title>Indexed Gazette Archive — Gazette Desk</title>
  <meta
    name="description"
    content="Search indexed Sikkim Government Gazette metadata and page-linked extracted PDF text."
  />
  <meta name="robots" content="noindex,nofollow" />
</svelte:head>

<div class="min-h-screen bg-[var(--page)] text-[var(--ink)]">
  <a
    class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--surface)] focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-[var(--ink)] focus:shadow-lg"
    href="#main-content">Skip to main content</a
  >
  <GazetteSectionHeader
    sectionLabel="INDEXED RESEARCH ARCHIVE"
    active="archive"
  />

  <main
    id="main-content"
    tabindex="-1"
    class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10"
  >
    <div class="mb-7 max-w-3xl">
      <p
        class="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--accent)]"
      >
        Search the indexed records
      </p>
      <h1 class="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
        Indexed Gazette archive
      </h1>
      <p class="mt-3 text-sm leading-6 text-[var(--ink-secondary)]">
        Search Gazette details and extracted PDF text. Text matches include the
        source page where available; the official Gazette PDF remains the
        authoritative document.
      </p>
    </div>

    <form
      method="GET"
      class="mb-8 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-sm sm:p-5"
    >
      <label class="block">
        <span
          class="mb-2 block text-xs font-semibold text-[var(--ink-secondary)]"
          >Search terms</span
        >
        <input
          name="q"
          bind:this={archiveSearchInput}
          type="search"
          aria-keyshortcuts="/"
          maxlength="120"
          value={data.search.query}
          placeholder="Gazette number, order title, department or phrase…"
          class="min-h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--page)] px-4 text-sm text-[var(--ink)] outline-none transition placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]/30"
        />
      </label>

      <div
        class="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
      >
        <div
          class="flex flex-wrap items-center gap-2 text-xs leading-5 text-[var(--ink-muted)]"
        >
          <p>
            Search Gazette metadata and extracted PDF text, then narrow results
            with optional filters.
          </p>
          <span class="inline-flex items-center gap-1.5">
            <kbd
              class="rounded border border-[var(--line)] bg-[var(--page)] px-1.5 py-0.5 font-mono text-[10px]"
              >/</kbd
            >
            <span>to focus search</span>
          </span>
        </div>
        <button
          type="submit"
          class="min-h-11 w-full rounded-lg bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-contrast)] shadow-sm transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:w-auto"
          >Search archive</button
        >
      </div>

      <details
        class="mt-4 rounded-xl border border-[var(--line)] bg-[var(--page)]/60 p-3"
        open={Boolean(
          data.search.department ||
          data.search.classification ||
          data.search.dateFrom ||
          data.search.dateTo,
        )}
      >
        <summary
          class="min-h-10 cursor-pointer select-none py-2 text-sm font-semibold text-[var(--ink-secondary)] marker:text-[var(--accent)]"
        >
          Filters and sorting
          <span class="ml-2 text-xs font-normal text-[var(--ink-muted)]">
            {#if data.search.department || data.search.classification || data.search.dateFrom || data.search.dateTo}
              Active refinements applied
            {:else}
              Optional refinements
            {/if}
          </span>
        </summary>
        <div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label class="block">
            <span
              class="mb-2 block text-xs font-semibold text-[var(--ink-secondary)]"
              >Department</span
            >
            <select
              name="department"
              value={data.search.department}
              class="min-h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--page)] px-3 text-sm text-[var(--ink)]"
            >
              <option value="">All departments</option>
              {#each departments.filter((item) => item.id !== "0") as item}
                <option value={item.name}>{item.name}</option>
              {/each}
            </select>
          </label>
          <label class="block">
            <span
              class="mb-2 block text-xs font-semibold text-[var(--ink-secondary)]"
              >Classification</span
            >
            <select
              name="classification"
              value={data.search.classification}
              class="min-h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--page)] px-3 text-sm text-[var(--ink)]"
            >
              <option value="">All classifications</option>
              {#each classifications.filter((item) => item.id !== "0") as item}
                <option value={item.name}>{item.name}</option>
              {/each}
            </select>
          </label>
          <label class="block">
            <span
              class="mb-2 block text-xs font-semibold text-[var(--ink-secondary)]"
              >From date</span
            >
            <input
              name="dateFrom"
              type="date"
              value={data.search.dateFrom}
              class="min-h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--page)] px-3 text-sm text-[var(--ink)]"
            />
          </label>
          <label class="block">
            <span
              class="mb-2 block text-xs font-semibold text-[var(--ink-secondary)]"
              >To date</span
            >
            <input
              name="dateTo"
              type="date"
              value={data.search.dateTo}
              class="min-h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--page)] px-3 text-sm text-[var(--ink)]"
            />
          </label>
        </div>

        <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label
            class="flex items-center gap-2 text-xs text-[var(--ink-secondary)]"
          >
            <span>Sort by</span>
            <select
              name="sort"
              value={data.search.sort}
              class="min-h-10 rounded-lg border border-[var(--line)] bg-[var(--page)] px-2 text-xs text-[var(--ink)]"
            >
              <option value="relevance">
                {data.searchMode === "metadata_only"
                  ? "Metadata match · newest first"
                  : "Relevance"}
              </option>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="number">Gazette number</option>
              <option value="title">Title A–Z</option>
            </select>
          </label>
          <a
            href="/archive"
            class="inline-flex min-h-10 items-center rounded-lg px-3 text-xs font-semibold text-[var(--ink-secondary)] no-underline hover:bg-[var(--surface-soft)]"
            >Clear all</a
          >
        </div>
      </details>
    </form>

    {#if data.search.query || data.search.department || data.search.classification || data.search.dateFrom || data.search.dateTo}
      <div
        class="mb-6 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Active search filters"
      >
        <span class="mr-1 text-xs font-semibold text-[var(--ink-muted)]"
          >Active filters</span
        >
        {#if data.search.query}
          <a
            href={withoutFilter("q")}
            class="inline-flex min-h-8 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 text-[11px] text-[var(--ink-secondary)] no-underline hover:border-[var(--line-strong)]"
          >
            Query: {data.search.query} <span aria-hidden="true">×</span><span
              class="sr-only">Remove search query</span
            >
          </a>
        {/if}
        {#if data.search.department}
          <a
            href={withoutFilter("department")}
            class="inline-flex min-h-8 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 text-[11px] text-[var(--ink-secondary)] no-underline hover:border-[var(--line-strong)]"
          >
            {data.search.department} <span aria-hidden="true">×</span><span
              class="sr-only">Remove department filter</span
            >
          </a>
        {/if}
        {#if data.search.classification}
          <a
            href={withoutFilter("classification")}
            class="inline-flex min-h-8 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 text-[11px] text-[var(--ink-secondary)] no-underline hover:border-[var(--line-strong)]"
          >
            {data.search.classification} <span aria-hidden="true">×</span><span
              class="sr-only">Remove classification filter</span
            >
          </a>
        {/if}
        {#if data.search.dateFrom}
          <a
            href={withoutFilter("dateFrom")}
            class="inline-flex min-h-8 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 text-[11px] text-[var(--ink-secondary)] no-underline hover:border-[var(--line-strong)]"
          >
            From {data.search.dateFrom} <span aria-hidden="true">×</span><span
              class="sr-only">Remove start date</span
            >
          </a>
        {/if}
        {#if data.search.dateTo}
          <a
            href={withoutFilter("dateTo")}
            class="inline-flex min-h-8 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 text-[11px] text-[var(--ink-secondary)] no-underline hover:border-[var(--line-strong)]"
          >
            To {data.search.dateTo} <span aria-hidden="true">×</span><span
              class="sr-only">Remove end date</span
            >
          </a>
        {/if}
        <a
          href="/archive"
          class="ml-1 text-xs font-semibold text-[var(--accent)] underline underline-offset-4"
          >Clear all</a
        >
      </div>
    {/if}

    {#if data.searchMode === "metadata_only"}
      <div
        class="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4"
        role="status"
      >
        <p class="text-sm font-semibold text-[var(--ink)]">
          Metadata-only search is active
        </p>
        <p class="mt-1 text-xs leading-5 text-[var(--ink-secondary)]">
          Gazette numbers, titles, departments and classifications are
          searchable. Extracted PDF page text has not been indexed yet, so
          page-level matches and matched-page links are not available.
        </p>
      </div>
    {/if}

    {#if data.archiveUnavailable}
      <div
        class="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5"
        role="status"
      >
        <h2 class="text-sm font-semibold">
          Indexed archive is temporarily unavailable
        </h2>
        <p class="mt-2 max-w-2xl text-sm leading-6 text-[var(--ink-secondary)]">
          {data.error}
        </p>
        <p class="mt-2 text-xs leading-5 text-[var(--ink-muted)]">
          Live Gazette portal search remains available from the home page.
          <a
            href="/"
            class="font-semibold text-[var(--accent)] underline underline-offset-4"
            >Open live search →</a
          >
          No search records have been fabricated.
        </p>
      </div>
    {:else if data.error}
      <p
        class="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm"
        role="alert"
      >
        {data.error}
      </p>
    {:else}
      <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p
          class="text-sm text-[var(--ink-secondary)]"
          role="status"
          aria-live="polite"
        >
          Showing <strong class="tabular-nums text-[var(--ink)]"
            >{firstResult.toLocaleString("en-IN")}–{lastResult.toLocaleString(
              "en-IN",
            )}</strong
          >
          of
          <strong class="tabular-nums text-[var(--ink)]"
            >{data.totalCount.toLocaleString("en-IN")}</strong
          > indexed Gazette records
        </p>
        <p class="text-xs text-[var(--ink-muted)]">
          Page {data.page} of {totalPages}
        </p>
      </div>

      {#if data.results.length === 0}
        <div
          class="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center"
        >
          <h2 class="text-base font-semibold">No matching indexed Gazettes</h2>
          {#if data.search.query}
            <p class="mt-2 text-sm text-[var(--ink-secondary)]">
              No indexed Gazette records match “{data.search.query}”.
            </p>
          {:else}
            <p class="mt-2 text-sm text-[var(--ink-secondary)]">
              No indexed records match the selected filters.
            </p>
          {/if}
          <p class="mt-2 text-xs text-[var(--ink-muted)]">
            Remove an active filter above, broaden the phrase or widen the date
            range.
          </p>
          <div class="mt-5 flex flex-wrap justify-center gap-2">
            <a
              href="/archive"
              class="inline-flex min-h-10 items-center rounded-lg border border-[var(--line)] px-4 text-xs font-semibold text-[var(--ink-secondary)] no-underline transition hover:bg-[var(--surface-soft)]"
              >Clear archive search</a
            >
            <a
              href="/"
              class="inline-flex min-h-10 items-center rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-contrast)] no-underline transition hover:brightness-110"
              >Search live Gazette portal</a
            >
          </div>
        </div>
      {:else}
        <div class="space-y-3">
          {#each data.results as record}
            <article
              class="group rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[var(--line-strong)] hover:shadow-md focus-within:border-[var(--accent)] sm:p-5"
            >
              <div
                class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
              >
                <div class="min-w-0 flex-1">
                  <a
                    href={"/gazette/" + record.id}
                    class="block break-words text-base font-semibold leading-6 text-[var(--ink)] underline-offset-4 hover:text-[var(--accent)] hover:underline sm:text-[17px]"
                  >
                    {record.title}
                  </a>
                  <dl
                    class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--ink-muted)]"
                  >
                    <div class="flex items-center gap-1.5">
                      <dt class="font-medium">Gazette</dt>
                      <dd class="font-semibold text-[var(--ink-secondary)]">
                        {record.gazetteNumber || "Number not listed"}
                      </dd>
                    </div>
                    {#if record.listedDateDisplay}
                      <div class="flex items-center gap-1.5">
                        <dt class="font-medium">Listed</dt>
                        <dd class="text-[var(--ink-secondary)]">
                          {record.listedDateDisplay}
                        </dd>
                      </div>
                    {/if}
                  </dl>
                  <div class="mt-3 flex flex-wrap items-center gap-2">
                    {#if record.department}
                      <span
                        class="inline-flex max-w-full items-center rounded-full border border-[var(--line)] bg-[var(--page)] px-2.5 py-1 text-[10px] font-medium text-[var(--ink-secondary)]"
                        >{record.department}</span
                      >
                    {:else}
                      <span class="text-[11px] text-[var(--ink-muted)]"
                        >Department not listed</span
                      >
                    {/if}
                    {#if record.classification}
                      <span
                        class="inline-flex items-center rounded-full border border-[var(--line)] px-2.5 py-1 text-[10px] font-medium text-[var(--ink-secondary)]"
                        >{record.classification}</span
                      >
                    {/if}
                  </div>
                </div>
                {#if record.matchedPage && record.matchedSourcePdfUrl}
                  <a
                    href={matchHref(record)}
                    target="_blank"
                    rel="noreferrer"
                    class="inline-flex min-h-9 w-fit shrink-0 items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[10px] font-semibold text-[var(--accent)] no-underline transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                    aria-label={matchLabel(record)}
                  >
                    <span aria-hidden="true">⌕</span>
                    <span>
                      {matchedSourceLabel(record.matchedRelationshipType)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Page {record.matchedPage}</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                {:else if record.matchedPage}
                  <p
                    class="max-w-xs text-[10px] leading-5 text-[var(--ink-muted)]"
                    role="status"
                  >
                    The matched page's source link is unavailable. Open the
                    Gazette record to inspect its linked source documents.
                  </p>
                {/if}
              </div>
              {#if record.snippet}
                <div class="mt-4">
                  <p
                    class="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]"
                  >
                    Matched excerpt
                  </p>
                  <p
                    class="rounded-xl border border-[var(--line)] bg-[var(--page)] px-3.5 py-3 text-xs leading-6 text-[var(--ink-secondary)]"
                    aria-label="Search result excerpt"
                  >
                    {#each splitArchiveSearchSnippet(record.snippet) as segment}
                      {#if segment.matched}
                        <mark
                          class="rounded-sm bg-amber-300/70 text-slate-950 dark:bg-amber-300/30 dark:text-inherit"
                          >{segment.text}</mark
                        >
                      {:else}
                        {segment.text}
                      {/if}
                    {/each}
                  </p>
                </div>
              {/if}
              <div
                class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-3"
              >
                <a
                  href={"/gazette/" + record.id}
                  class="inline-flex min-h-10 items-center rounded-lg bg-[var(--accent-soft)] px-3.5 text-xs font-semibold text-[var(--accent)] no-underline transition group-hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                  >View Gazette record <span class="ml-2" aria-hidden="true"
                    >→</span
                  ></a
                >
                <a
                  href={record.sourcePdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  class="inline-flex min-h-10 items-center rounded-lg px-3 text-xs font-medium text-[var(--ink-muted)] underline underline-offset-4 transition hover:text-[var(--accent)]"
                  >Original PDF ↗</a
                >
              </div>
            </article>
          {/each}
        </div>

        <nav
          class="mt-6 flex flex-wrap items-center justify-between gap-3"
          aria-label="Archive result pages"
        >
          <a
            href={pageHref(Math.max(1, data.page - 1))}
            aria-disabled={data.page <= 1}
            tabindex={data.page <= 1 ? -1 : undefined}
            aria-label="Go to previous results page"
            class={"inline-flex min-h-10 items-center rounded-lg border border-[var(--line)] px-4 text-xs font-semibold no-underline transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] " +
              (data.page <= 1
                ? "pointer-events-none opacity-40"
                : "text-[var(--ink-secondary)] hover:bg-[var(--surface)]")}
            >Previous</a
          >
          <span
            class="text-xs tabular-nums text-[var(--ink-muted)]"
            aria-current="page"
            aria-live="polite"
          >
            Page {data.page} of {totalPages}
          </span>
          <a
            href={pageHref(data.page + 1)}
            aria-disabled={data.page >= totalPages}
            tabindex={data.page >= totalPages ? -1 : undefined}
            aria-label="Go to next results page"
            class={"inline-flex min-h-10 items-center rounded-lg border border-[var(--line)] px-4 text-xs font-semibold no-underline transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] " +
              (data.page >= totalPages
                ? "pointer-events-none opacity-40"
                : "text-[var(--ink-secondary)] hover:bg-[var(--surface)]")}
            >Next</a
          >
        </nav>
      {/if}
    {/if}
  </main>
  <GazetteSectionFooter />
</div>
