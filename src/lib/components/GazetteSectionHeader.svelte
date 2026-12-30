<script lang="ts">
  import ThemeToggle from "#lib/components/ThemeToggle.svelte";
  let {
    sectionLabel,
    active = "archive",
  }: {
    sectionLabel: string;
    active?: "archive" | "record";
  } = $props();

  const linkBase =
    "inline-flex min-h-9 shrink-0 items-center rounded-lg px-2 text-[10px] font-semibold no-underline transition-colors hover:bg-[var(--surface-soft)] hover:text-[var(--accent)] sm:min-h-10 sm:px-3 sm:text-xs";
</script>

<header
  class="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--surface)]/95 shadow-sm backdrop-blur-xl"
>
  <div
    class="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-3 py-2 sm:gap-5 sm:px-6 sm:py-3"
  >
    <a
      href="/"
      class="flex min-h-10 min-w-0 shrink items-center gap-2 text-inherit no-underline sm:min-h-11 sm:gap-3"
      aria-label="Gazette Desk home"
    >
      <span
        class="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--accent)] text-sm font-bold text-[var(--accent-contrast)] shadow-sm sm:size-10 sm:text-base"
        >G</span
      >
      <span class="min-w-0">
        <strong
          class="block truncate text-xs font-bold tracking-tight sm:text-sm"
          >Gazette Desk</strong
        >
        <span
          class="mt-0.5 hidden truncate font-mono text-[9px] tracking-[0.14em] text-[var(--ink-muted)] sm:block"
          >{sectionLabel}</span
        >
      </span>
    </a>

    <nav
      class="order-last flex w-full min-w-0 shrink-0 items-center gap-1 overflow-x-auto whitespace-nowrap sm:order-none sm:ml-0 sm:w-auto sm:max-w-none sm:gap-2 sm:overflow-visible"
      aria-label="Main navigation"
    >
      <a href="/" aria-label="Live portal search" class={linkBase}
        >Live search</a
      >
      <a
        href="/archive"
        aria-current={active === "archive" ? "page" : undefined}
        class={linkBase +
          (active === "archive"
            ? " bg-[var(--accent-soft)] text-[var(--accent)]"
            : " text-[var(--ink-secondary)]")}>Indexed archive</a
      >
    </nav>
    <ThemeToggle />
  </div>
</header>
