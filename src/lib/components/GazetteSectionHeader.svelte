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
    "inline-flex min-h-10 items-center rounded-lg px-3 text-xs font-semibold no-underline transition-colors hover:bg-[var(--surface-soft)] hover:text-[var(--accent)]";
</script>

<header
  class="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--surface)]/95 shadow-sm backdrop-blur-xl"
>
  <div
    class="mx-auto flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:gap-5 sm:px-6"
  >
    <a
      href="/"
      class="flex min-h-11 items-center gap-3 text-inherit no-underline"
      aria-label="Gazette Desk home"
    >
      <span
        class="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--accent)] text-base font-bold text-[var(--accent-contrast)] shadow-sm"
        >G</span
      >
      <span class="min-w-0">
        <strong class="block text-sm font-bold tracking-tight"
          >Gazette Desk</strong
        >
        <span
          class="mt-0.5 block truncate font-mono text-[9px] tracking-[0.14em] text-[var(--ink-muted)]"
          >{sectionLabel}</span
        >
      </span>
    </a>

    <nav
      class="order-last flex w-full items-center gap-1 overflow-x-auto pb-1 sm:order-none sm:w-auto sm:gap-2 sm:overflow-visible sm:pb-0"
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
