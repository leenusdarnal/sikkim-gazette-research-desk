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
    class="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6"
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

    <nav class="flex flex-wrap items-center gap-1" aria-label="Main navigation">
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
      <a
        href="https://www.sikkim.gov.in/mygovernment/gazettes"
        target="_blank"
        rel="noreferrer"
        class={linkBase + " text-[var(--ink-secondary)]"}>Official portal ↗</a
      >
    </nav>
    <ThemeToggle />
  </div>
</header>
