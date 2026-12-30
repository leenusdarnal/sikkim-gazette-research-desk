<script lang="ts">
  import { onMount } from "svelte";

  type Category =
    | "pdf-loading"
    | "pdf-rendering"
    | "pdf-reader"
    | "metadata"
    | "search"
    | "filters"
    | "interface"
    | "performance"
    | "other";

  type Context = {
    path?: string;
    gazetteNumber?: string;
    pdfPage?: number;
    zoom?: number;
    viewportWidth?: number;
    viewportHeight?: number;
  };

  const categories: { value: Category; label: string }[] = [
    { value: "pdf-loading", label: "PDF will not load" },
    { value: "pdf-rendering", label: "PDF rendering or blank pages" },
    { value: "pdf-reader", label: "PDF reader controls or search" },
    { value: "metadata", label: "Incorrect Gazette information" },
    { value: "search", label: "Search results" },
    { value: "filters", label: "Filters or sorting" },
    { value: "interface", label: "Interface or mobile layout" },
    { value: "performance", label: "Slow or unresponsive page" },
    { value: "other", label: "Other problem" },
  ];

  let open = $state(false);
  let category = $state<Category>("other");
  let description = $state("");
  let website = $state("");
  let context = $state<Context>({});
  let submitting = $state(false);
  let submitted = $state(false);
  let error = $state("");
  let reference = $state("");

  function openReport(event?: Event) {
    const detail = event instanceof CustomEvent ? event.detail : undefined;
    const incoming = detail && typeof detail === "object" ? detail : {};

    context = {
      path: window.location.pathname.slice(0, 180),
      gazetteNumber:
        typeof incoming.gazetteNumber === "string"
          ? incoming.gazetteNumber.slice(0, 40)
          : undefined,
      pdfPage:
        Number.isInteger(incoming.pdfPage) && incoming.pdfPage > 0
          ? Math.min(incoming.pdfPage, 10000)
          : undefined,
      zoom:
        typeof incoming.zoom === "number" && Number.isFinite(incoming.zoom)
          ? Math.round(Math.max(0.1, Math.min(incoming.zoom, 5)) * 100) / 100
          : undefined,
      viewportWidth: Math.min(window.innerWidth, 10000),
      viewportHeight: Math.min(window.innerHeight, 10000),
    };

    category =
      incoming.category === "pdf-loading" ||
      incoming.category === "pdf-rendering" ||
      incoming.category === "pdf-reader"
        ? incoming.category
        : window.location.pathname.includes("/gazette/")
          ? "metadata"
          : window.location.pathname.includes("/archive")
            ? "search"
            : "other";

    description = "";
    website = "";
    error = "";
    reference = "";
    submitted = false;
    open = true;
  }

  async function submitReport() {
    if (submitting || description.trim().length < 10) return;

    submitting = true;
    error = "";
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          category,
          description: description.trim(),
          context,
          website,
        }),
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          typeof result.error === "string"
            ? result.error
            : "Your report could not be submitted. Please try again.",
        );
      }

      reference = typeof result.reference === "string" ? result.reference : "";
      submitted = true;
    } catch (cause) {
      error =
        cause instanceof Error
          ? cause.message
          : "Your report could not be submitted. Please try again.";
    } finally {
      submitting = false;
    }
  }

  onMount(() => {
    const handler = (event: Event) => openReport(event);
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && open && !submitting) open = false;
    };

    window.addEventListener("gazette-report-problem", handler);
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      window.removeEventListener("gazette-report-problem", handler);
      window.removeEventListener("keydown", closeOnEscape);
    };
  });
</script>

<div
  class="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--line)] bg-[var(--surface)]/95 px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] shadow-[0_-8px_24px_-18px_rgb(15_23_42_/_35%)] backdrop-blur sm:hidden"
>
  <div class="mx-auto flex max-w-6xl justify-end">
    <button
      class="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--ink-secondary)] shadow-sm transition hover:border-[var(--accent)] hover:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      type="button"
      onclick={openReport}
      aria-label="Report a problem"
      aria-haspopup="dialog"
    >
      <span aria-hidden="true">⚑</span>
      Report a problem
    </button>
  </div>
</div>

<div class="fixed bottom-4 right-4 z-40 hidden sm:block">
  <button
    class="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--ink-secondary)] shadow-lg transition hover:border-[var(--accent)] hover:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
    type="button"
    onclick={openReport}
    aria-label="Report a problem"
    aria-haspopup="dialog"
  >
    <span aria-hidden="true">⚑</span>
    Report a problem
  </button>
</div>

{#if open}
  <div
    class="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-slate-950/65 p-3 backdrop-blur-sm sm:p-6"
    role="presentation"
  >
    <div
      class="my-auto w-full max-w-lg rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 text-[var(--ink)] shadow-2xl sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-problem-title"
      aria-describedby="report-problem-description"
      tabindex="-1"
    >
      {#if submitted}
        <div class="flex items-start gap-3">
          <span
            class="grid size-10 shrink-0 place-items-center rounded-full bg-emerald-500/10 text-emerald-600"
            aria-hidden="true"
          >
            ✓
          </span>
          <div>
            <h2 id="report-problem-title" class="text-lg font-semibold">
              Report received
            </h2>
            <p
              id="report-problem-description"
              class="mt-2 text-sm leading-6 text-[var(--ink-secondary)]"
            >
              Thank you. Your report has been saved for review.
            </p>
            {#if reference}
              <p class="mt-3 font-mono text-xs text-[var(--ink-muted)]">
                Reference: {reference}
              </p>
            {/if}
          </div>
        </div>
        <button
          class="mt-6 min-h-11 w-full rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-contrast)]"
          type="button"
          onclick={() => (open = false)}
        >
          Close
        </button>
      {:else}
        <div class="flex items-start justify-between gap-4">
          <div>
            <p
              class="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]"
            >
              Help improve Gazette Desk
            </p>
            <h2 id="report-problem-title" class="mt-1 text-xl font-semibold">
              Report a problem
            </h2>
            <p
              id="report-problem-description"
              class="mt-2 text-xs leading-5 text-[var(--ink-secondary)]"
            >
              Tell us what happened. We will attach limited technical context to
              help reproduce it.
            </p>
          </div>
          <button
            class="grid size-10 shrink-0 place-items-center rounded-lg border border-[var(--line)] text-[var(--ink-secondary)]"
            type="button"
            aria-label="Close report form"
            disabled={submitting}
            onclick={() => (open = false)}
          >
            ×
          </button>
        </div>

        <form
          class="mt-5 space-y-4"
          onsubmit={(event) => {
            event.preventDefault();
            submitReport();
          }}
        >
          <label class="block">
            <span
              class="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
            >
              Problem category
            </span>
            <select
              bind:value={category}
              class="min-h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--page)] px-3 text-sm text-[var(--ink)]"
            >
              {#each categories as item}
                <option value={item.value}>{item.label}</option>
              {/each}
            </select>
          </label>

          <label class="block">
            <span
              class="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
            >
              What happened?
            </span>
            <textarea
              bind:value={description}
              class="min-h-32 w-full resize-y rounded-xl border border-[var(--line)] bg-[var(--page)] px-3 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
              minlength="10"
              maxlength="4000"
              required
              placeholder="Describe the problem and what you expected to happen…"
            ></textarea>
            <span
              class="mt-1 block text-right text-[10px] text-[var(--ink-muted)]"
            >
              {description.length}/4000
            </span>
          </label>

          <div class="sr-only" aria-hidden="true">
            <label>
              Leave this field empty
              <input bind:value={website} tabindex="-1" autocomplete="off" />
            </label>
          </div>

          <div
            class="rounded-xl border border-[var(--line)] bg-[var(--page)] p-3"
          >
            <p class="text-xs font-semibold text-[var(--ink-secondary)]">
              Technical context included
            </p>
            <p class="mt-1 text-[11px] leading-5 text-[var(--ink-muted)]">
              Current page, screen size and relevant Gazette/PDF page details.
              No cookies, saved records, full search terms, PDF contents or
              screenshots are collected.
            </p>
          </div>

          {#if error}
            <p
              class="rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 text-xs text-rose-600"
              role="alert"
            >
              {error}
            </p>
          {/if}

          <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              class="min-h-11 rounded-xl border border-[var(--line)] px-4 text-sm font-semibold text-[var(--ink-secondary)] disabled:opacity-50"
              type="button"
              disabled={submitting}
              onclick={() => (open = false)}
            >
              Cancel
            </button>
            <button
              class="min-h-11 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-contrast)] disabled:cursor-wait disabled:opacity-60"
              type="submit"
              disabled={submitting || description.trim().length < 10}
            >
              {submitting ? "Submitting…" : "Submit report"}
            </button>
          </div>
        </form>
      {/if}
    </div>
  </div>
{/if}
