<script lang="ts">
  import type { Snippet } from "svelte";
  import "../app.css";
  import ReportProblem from "#lib/components/ReportProblem.svelte";

  let { children }: { children: Snippet } = $props();
</script>

{@render children()}
<ReportProblem />
