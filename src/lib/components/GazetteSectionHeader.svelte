<script lang="ts">
  import { onMount } from "svelte";

  type ThemePreference = "system" | "light" | "dark";

  let {
    sectionLabel,
    active = "archive",
  }: {
    sectionLabel: string;
    active?: "archive" | "record";
  } = $props();

  let themePreference = $state<ThemePreference>("system");

  const linkBase =
    "inline-flex min-h-10 items-center rounded-lg px-3 text-xs font-semibold no-underline transition-colors hover:bg-[var(--surface-soft)] hover:text-[var(--accent)]";

  function applyTheme(preference: ThemePreference) {
    themePreference = preference;
    const dark =
      preference === "dark" ||
      (preference === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);

    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", dark ? "#0c1220" : "#f7f8fb");
    try {
      localStorage.setItem("gazette-desk-theme", preference);
    } catch {
      /* Theme persistence is optional when storage is unavailable. */
    }
  }

  function cycleTheme() {
    const next: ThemePreference =
      themePreference === "system"
        ? "light"
        : themePreference === "light"
          ? "dark"
          : "system";
    applyTheme(next);
  }

  onMount(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("gazette-desk-theme");
    } catch {
      /* Fall back to the system preference. */
    }

    applyTheme(
      saved === "light" || saved === "dark" ? saved : "system",
    );

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const updateFromSystem = () => {
      if (themePreference === "system") applyTheme("system");
    };
    media.addEventListener("change", updateFromSystem);
    return () => media.removeEventListener("change", updateFromSystem);
  });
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

    <nav
      class="flex flex-wrap items-center gap-1"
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
      <a
        href="https://www.sikkim.gov.in/mygovernment/gazettes"
        target="_blank"
        rel="noreferrer"
        class={linkBase + " text-[var(--ink-secondary)]"}>Official portal ↗</a
      >
      <button
        type="button"
        class={linkBase +
          " border border-[var(--line)] text-[var(--ink-secondary)]"}
        onclick={cycleTheme}
        aria-label={"Appearance: " + themePreference + ". Activate to change theme."}
        title={"Appearance: " + themePreference}
      >
        <span aria-hidden="true"
          >{themePreference === "system"
            ? "◐"
            : themePreference === "light"
              ? "☼"
              : "☾"}</span
        >
        <span>Theme</span>
        <span class="text-[10px] font-normal capitalize">{themePreference}</span>
      </button>
    </nav>
  </div>
</header>
