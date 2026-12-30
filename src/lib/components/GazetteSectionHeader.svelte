<script lang="ts">
  import type { Snippet } from "svelte";
  import ThemeToggle from "#lib/components/ThemeToggle.svelte";

  let {
    sectionLabel = "SIKKIM · RESEARCH ARCHIVE",
    active = "archive",
    actions,
  }: {
    sectionLabel?: string;
    active?: "search" | "archive" | "record";
    actions?: Snippet;
  } = $props();

  const linkBase =
    "inline-flex min-h-10 shrink-0 items-center rounded-lg px-3 text-xs font-medium text-[var(--ink-secondary)] no-underline transition-colors hover:bg-[var(--surface-soft)] hover:text-[var(--accent)] md:min-h-0 md:rounded-none md:px-0 md:text-sm md:hover:bg-transparent";
</script>

<header
  class="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--page)]/95 shadow-sm backdrop-blur-xl"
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
      <span>
        <strong class="block text-[15px] font-bold tracking-[-0.04em]"
          >Gazette Desk</strong
        >
        <small
          class="mt-0.5 block truncate font-mono text-[8px] tracking-[0.12em] text-[var(--ink-muted)]"
          >{sectionLabel}</small
        >
      </span>
    </a>

    <nav
      class="order-last flex w-full items-center gap-1 overflow-x-auto pb-1 md:order-none md:w-auto md:gap-7 md:overflow-visible md:pb-0"
      aria-label="Main navigation"
    >
      <a
        href={active === "search" ? "#search" : "/#search"}
        aria-current={active === "search" ? "page" : undefined}
        class={linkBase +
          (active === "search"
            ? " bg-[var(--accent-soft)] text-[var(--accent)] md:bg-transparent"
            : "")}
        >Live search</a
      >
      <a
        href="/archive"
        aria-current={active === "archive" ? "page" : undefined}
        class={linkBase +
          (active === "archive"
            ? " bg-[var(--accent-soft)] text-[var(--accent)] md:bg-transparent"
            : "")}
        >Indexed archive</a
      >
    </nav>

    <div class="ml-auto flex shrink-0 items-center gap-1">
      {@render actions?.()}
      <ThemeToggle />
    </div>
  </div>
</header>
