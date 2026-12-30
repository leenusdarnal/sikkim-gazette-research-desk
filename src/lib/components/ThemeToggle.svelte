<script lang="ts">
  import { onMount } from "svelte";

  type ThemePreference = "light" | "dark" | "system";
  let themePreference = $state<ThemePreference>("system");
  let resolvedTheme = $state<"light" | "dark">("light");

  function applyTheme(preference: ThemePreference) {
    themePreference = preference;
    const dark =
      preference === "dark" ||
      (preference === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    resolvedTheme = dark ? "dark" : "light";
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", dark ? "#0c1220" : "#f7f8fb");
    try {
      localStorage.setItem("gazette-desk-theme", preference);
    } catch {
      /* Storage may be disabled. */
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
      /* Storage may be disabled. */
    }
    const preference: ThemePreference =
      saved === "light" || saved === "dark" ? saved : "system";
    applyTheme(preference);

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const updateFromSystem = () => {
      if (themePreference === "system") applyTheme("system");
    };
    media.addEventListener("change", updateFromSystem);
    return () => media.removeEventListener("change", updateFromSystem);
  });
</script>

<button
  class="inline-flex min-h-9 w-fit shrink-0 items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 text-[10px] font-semibold text-[var(--ink-secondary)] shadow-sm transition hover:border-[var(--line-strong)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:min-h-11 sm:gap-2 sm:rounded-xl sm:px-3 sm:text-xs"
  type="button"
  onclick={cycleTheme}
  aria-label="Change colour theme"
  title="Theme: {themePreference}. Click to cycle."
>
  {#if resolvedTheme === "dark"}
    <svg
      viewBox="0 0 24 24"
      class="size-4"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      aria-hidden="true"
      ><circle cx="12" cy="12" r="4" /><path
        d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"
      /></svg
    >
  {:else}
    <svg
      viewBox="0 0 24 24"
      class="size-4"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      aria-hidden="true"
      ><path
        d="M20.2 15.3A8.7 8.7 0 0 1 8.7 3.8 8.8 8.8 0 1 0 20.2 15.3Z"
      /></svg
    >
  {/if}
  <span class="hidden sm:inline"
    >{themePreference === "system"
      ? "System"
      : themePreference === "dark"
        ? "Dark"
        : "Light"}</span
  >
</button>
