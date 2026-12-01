<script lang="ts">
  import { departments, classifications } from '#lib/gazette-options.ts';

  type Gazette = {
    title: string;
    gazetteNumber: string;
    date: string;
    department: string;
    classification: string;
    pdfUrl: string;
    sourceUrl: string;
  };

  let department = $state('0');
  let classification = $state('0');
  let searchTerm = $state('');
  let gazetteDate = $state('');
  let page = $state(1);
  let records = $state<Gazette[]>([]);
  let totalPages = $state(1);
  let loading = $state(false);
  let searched = $state(false);
  let error = $state('');
  let filtersOpen = $state(false);
  let lastQuery = $state('');

  const activeFilters = $derived([
    department !== '0' ? departments.find((item) => item.id === department)?.name : '',
    classification !== '0' ? classifications.find((item) => item.id === classification)?.name : '',
    gazetteDate,
    searchTerm.trim()
  ].filter(Boolean));

  async function search(nextPage = 1) {
    if (loading) return;
    loading = true;
    error = '';
    searched = true;
    page = nextPage;

    const params = new URLSearchParams({
      deptId: department,
      ClassificationID: classification,
      SearchTerm: searchTerm.trim(),
      SDate: gazetteDate.trim(),
      PageNo: String(nextPage)
    });
    lastQuery = params.toString();

    try {
      const response = await fetch(`/api/gazettes?${lastQuery}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to retrieve Gazette records.');
      records = Array.isArray(data.records) ? data.records : [];
      totalPages = Math.max(1, Number(data.totalPages) || 1);
      const state = new URLSearchParams(lastQuery);
      state.delete('PageNo');
      const shareable = state.toString();
      history.replaceState(null, '', shareable ? `/?${shareable}&PageNo=${page}` : `/?PageNo=${page}`);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Something went wrong.';
      records = [];
      totalPages = 1;
    } finally {
      loading = false;
    }
  }

  function clearFilters() {
    department = '0';
    classification = '0';
    searchTerm = '';
    gazetteDate = '';
    records = [];
    searched = false;
    error = '';
    page = 1;
    lastQuery = '';
    history.replaceState(null, '', '/');
  }

  function removeFilter(kind: 'department' | 'classification' | 'date' | 'term') {
    if (kind === 'department') department = '0';
    if (kind === 'classification') classification = '0';
    if (kind === 'date') gazetteDate = '';
    if (kind === 'term') searchTerm = '';
    search(1);
  }

  function formatDate(value: string) {
    if (!value) return 'Date not listed';
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
      const [, year, month, day] = match;
      return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
        .format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))));
    }
    return value;
  }

  function restoreFromUrl() {
    const params = new URLSearchParams(location.search);
    department = params.get('deptId') ?? '0';
    classification = params.get('ClassificationID') ?? '0';
    searchTerm = params.get('SearchTerm') ?? '';
    gazetteDate = params.get('SDate') ?? '';
    const restoredPage = Number(params.get('PageNo') ?? '1');
    if (params.has('deptId') || params.has('ClassificationID') || params.has('SearchTerm') || params.has('SDate') || params.has('PageNo')) {
      search(Number.isInteger(restoredPage) && restoredPage > 0 ? restoredPage : 1);
    }
  }

  import { onMount } from 'svelte';
  onMount(restoreFromUrl);
</script>

<svelte:head>
  <title>Gazette Desk — Sikkim Government Gazette Search</title>
  <meta name="description" content="Search and research official Sikkim Government Gazette notifications, rules, orders and amendments." />
</svelte:head>

<div class="page-shell">
  <header class="topbar">
    <a class="brand" href="/" aria-label="Gazette Desk home">
      <span class="brand-mark">G</span>
      <span><strong>Gazette Desk</strong><small>SIKKIM · OFFICIAL RECORDS</small></span>
    </a>
    <a class="source-link" href="https://www.sikkim.gov.in/mygovernment/gazettes" target="_blank" rel="noreferrer">Official Gazette portal <span aria-hidden="true">↗</span></a>
  </header>

  <main>
    <section class="intro">
      <div class="eyebrow"><span></span> GOVERNMENT RECORDS · RESEARCH INTERFACE</div>
      <h1>Find the <em>notification.</em><br />Follow the source.</h1>
      <p class="lede">A focused search desk for Sikkim Government Gazettes. Discover notifications, rules, orders and amendments from the official portal.</p>
      <div class="trust-note"><span>↳</span> Every result links back to its original Gazette PDF and source listing.</div>
    </section>

    <section class="search-panel" aria-label="Search Gazette records">
      <div class="panel-heading">
        <div><span class="section-kicker">RESEARCH TOOLS</span><h2>Search the Gazette</h2></div>
        <span class="panel-index">01 / DISCOVER</span>
      </div>
      <form onsubmit={(event) => { event.preventDefault(); search(1); }}>
        <div class="field-grid">
          <label class="field">
            <span>Department</span>
            <select bind:value={department}>
              {#each departments as item}<option value={item.id}>{item.name}</option>{/each}
            </select>
          </label>
          <label class="field">
            <span>Classification</span>
            <select bind:value={classification}>
              {#each classifications as item}<option value={item.id}>{item.name}</option>{/each}
            </select>
          </label>
          <label class="field">
            <span>Gazette date</span>
            <input type="text" bind:value={gazetteDate} placeholder="e.g. 27 Nov 2026" />
          </label>
          <label class="field search-field">
            <span>Search term / Gazette number</span>
            <input bind:value={searchTerm} placeholder="e.g. Excise Rules, 210, notification…" />
          </label>
        </div>
        <div class="form-actions">
          <button class="primary-button" type="submit" disabled={loading}>{loading ? 'Searching…' : 'Search Gazettes'} <span aria-hidden="true">→</span></button>
          <button class="text-button" type="button" onclick={clearFilters}>Clear filters</button>
        </div>
      </form>
    </section>

    {#if error}
      <div class="notice error" role="alert"><strong>Search unavailable</strong><span>{error}</span><a href="https://www.sikkim.gov.in/mygovernment/gazettes" target="_blank" rel="noreferrer">Open the official portal ↗</a></div>
    {:else if searched}
      <section class="results-section">
        <div class="results-heading">
          <div><span class="section-kicker">SEARCH RESULTS</span><h2>Gazette records</h2></div>
          <span class="result-count">{records.length} records on this page</span>
        </div>
        {#if loading}
          <div class="empty-state">Retrieving records from the official portal…</div>
        {:else if records.length === 0}
          <div class="empty-state"><strong>No matching records found.</strong><span>Try a broader term or remove one of the filters.</span></div>
        {:else}
          <div class="results-list">
            {#each records as record, index}
              <article class="result-card">
                <div class="record-number">{String((page - 1) * 10 + index + 1).padStart(2, '0')}</div>
                <div class="record-content">
                  <div class="record-meta"><span>GAZETTE NO. {record.gazetteNumber || '—'}</span><span>{formatDate(record.date)}</span></div>
                  <h3>{record.title}</h3>
                  <p>{record.department || 'Department not stated'}{record.classification ? ` · ${record.classification}` : ''}</p>
                  <div class="record-links"><a href={record.pdfUrl} target="_blank" rel="noreferrer">Open PDF ↗</a><a href={record.sourceUrl} target="_blank" rel="noreferrer">Source listing ↗</a></div>
                </div>
                <span class="pdf-tag">PDF</span>
              </article>
            {/each}
          </div>
          <div class="pagination">
            <button type="button" onclick={() => search(page - 1)} disabled={page <= 1 || loading}>← Previous</button>
            <span>Page <strong>{page}</strong> of {totalPages}</span>
            <button type="button" onclick={() => search(page + 1)} disabled={page >= totalPages || loading}>Next →</button>
          </div>
        {/if}
        <p class="disclaimer">Search results reflect metadata published by the official portal. Always verify the contents and legal effect against the original PDF before relying on a notification.</p>
      </section>
    {:else}
      <section class="below-fold">
        <div><span class="section-kicker">BUILT FOR RESEARCH</span><h2>From a Gazette number<br />to the original document.</h2></div>
        <div class="feature-list">
          <div><span>01</span><p><strong>Department-led discovery</strong>Filter official listings by department, classification and date.</p></div>
          <div><span>02</span><p><strong>Direct source access</strong>Open the original PDF and the corresponding portal record.</p></div>
          <div><span>03</span><p><strong>Evidence before inference</strong>Metadata is a starting point; the PDF remains the authoritative document.</p></div>
        </div>
      </section>
    {/if}
  </main>

  <footer><span>GAZETTE DESK</span><span>An independent research interface · Not an official Government of Sikkim website</span><a href="https://www.sikkim.gov.in/mygovernment/gazettes" target="_blank" rel="noreferrer">Official source ↗</a></footer>
</div>

<style>
  @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:wght@400;500;600;700&family=Newsreader:opsz,wght@6..72,400;6..72,500;6..72,600&display=swap');
  :global(*){box-sizing:border-box}
  :global(body){margin:0;background:#f4f0e8;color:#25251f;font-family:'DM Sans',sans-serif}
  :global(button),:global(input),:global(select){font:inherit}
  .page-shell{max-width:1160px;margin:0 auto;padding:0 42px}
  .topbar{height:86px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #d9d3c8}
  .brand{display:flex;align-items:center;gap:12px;color:inherit;text-decoration:none}
  .brand-mark{display:grid;place-items:center;width:38px;height:38px;background:#782e2b;color:#fff;font-family:'Newsreader',serif;font-size:25px}
  .brand strong{display:block;font-size:15px;letter-spacing:-.3px}
  .brand small{display:block;margin-top:3px;color:#77766d;font:9px 'DM Mono',monospace;letter-spacing:1.1px}
  .source-link,footer a{color:#6e302c;text-decoration:none;font-size:12px;font-weight:600}
  .intro{padding:76px 0 48px;max-width:720px}
  .eyebrow,.section-kicker,.panel-index,.record-meta,.pdf-tag,footer>span:first-child{font:10px 'DM Mono',monospace;letter-spacing:1.15px;color:#77766d}
  .eyebrow{display:flex;align-items:center;gap:9px}
  .eyebrow span{width:7px;height:7px;border-radius:50%;background:#8b3c35}
  h1{font:500 clamp(48px,7vw,76px)/.98 'Newsreader',serif;letter-spacing:-2.7px;margin:25px 0 19px}
  h1 em{color:#853b34;font-weight:400}
  .lede{max-width:590px;color:#626158;font-size:16px;line-height:1.7;margin:0}
  .trust-note{margin-top:24px;color:#77766d;font-size:11px}.trust-note span{color:#853b34;margin-right:7px}
  .search-panel{background:#fffdf8;border:1px solid #ded8cd;padding:30px 32px 27px;box-shadow:0 10px 30px #33271908}
  .panel-heading,.results-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:24px}
  h2{font:500 29px 'Newsreader',serif;letter-spacing:-.5px;margin:5px 0 0}
  .field-grid{display:grid;grid-template-columns:1fr 1.3fr 1fr;gap:18px}
  .field{display:flex;flex-direction:column;gap:8px;color:#68665e;font-size:11px;font-weight:600}
  .field input,.field select{width:100%;height:44px;border:1px solid #ded9cf;background:#fffefa;padding:0 12px;color:#302f29;border-radius:2px;font-size:13px;outline:none}
  .field input:focus,.field select:focus{border-color:#853b34;box-shadow:0 0 0 2px #853b3418}
  .search-field{grid-column:span 2}
  .form-actions{display:flex;align-items:center;gap:20px;margin-top:22px}
  .primary-button{height:44px;padding:0 19px;background:#782e2b;border:0;color:white;font-weight:600;font-size:12px;cursor:pointer}
  .primary-button span{margin-left:20px}.primary-button:disabled{opacity:.6;cursor:wait}
  .text-button{background:none;border:0;color:#77766d;font-size:12px;cursor:pointer}
  .below-fold{display:grid;grid-template-columns:1fr 1.1fr;gap:60px;padding:76px 0 82px}
  .below-fold h2{font-size:34px;line-height:1.1;margin-top:13px}
  .feature-list{border-top:1px solid #d9d3c8}
  .feature-list>div{display:grid;grid-template-columns:35px 1fr;gap:14px;padding:16px 0;border-bottom:1px solid #d9d3c8}
  .feature-list>div>span{font:10px 'DM Mono',monospace;color:#9a5149;padding-top:3px}
  .feature-list p{margin:0;color:#77766d;font-size:12px;line-height:1.6}
  .feature-list strong{display:block;color:#302f29;font-size:13px;margin-bottom:3px}
  .results-section{padding:54px 0 72px}
  .results-heading{margin-bottom:17px}.result-count{font:11px 'DM Mono',monospace;color:#77766d}
  .results-list{border-top:1px solid #d9d3c8}
  .result-card{display:grid;grid-template-columns:42px 1fr auto;gap:17px;padding:23px 4px;border-bottom:1px solid #d9d3c8}
  .record-number{font:11px 'DM Mono',monospace;color:#a09b90;padding-top:3px}
  .record-meta{display:flex;gap:17px;font-size:9px}
  .record-meta span:first-child{color:#853b34}
  .record-content h3{font:500 22px/1.2 'Newsreader',serif;margin:9px 0 5px}
  .record-content p{margin:0;color:#77766d;font-size:11px}
  .record-links{display:flex;gap:17px;margin-top:13px}
  .record-links a{font-size:11px;font-weight:600;color:#7b3731;text-decoration:none}
  .pdf-tag{border:1px solid #ded8cd;padding:5px 7px;height:max-content;font-size:9px}
  .pagination{display:flex;justify-content:space-between;align-items:center;padding:19px 0;font-size:11px;color:#77766d}
  .pagination button{border:1px solid #d9d3c8;background:#fffdf8;padding:9px 12px;color:#37362f;cursor:pointer;font-size:11px}
  .pagination button:disabled{opacity:.4;cursor:not-allowed}
  .disclaimer{font-size:10px;line-height:1.6;color:#89867d;max-width:750px}
  .empty-state,.notice{padding:30px;background:#fffdf8;border:1px solid #ded8cd;color:#77766d;font-size:13px}
  .empty-state strong,.empty-state span{display:block}.empty-state span{margin-top:7px}
  .notice{display:flex;gap:12px;align-items:center;margin:30px 0}.notice strong{color:#782e2b}.notice a{color:#782e2b}
  footer{display:flex;justify-content:space-between;gap:20px;align-items:center;border-top:1px solid #d9d3c8;padding:22px 0 27px;color:#858278;font-size:10px}
  @media(max-width:720px){.page-shell{padding:0 20px}.topbar{height:72px}.source-link{font-size:10px}.intro{padding:57px 0 35px}h1{font-size:55px}.lede{font-size:14px}.search-panel{padding:23px 19px}.field-grid{grid-template-columns:1fr 1fr}.search-field{grid-column:span 2}.below-fold{grid-template-columns:1fr;gap:30px;padding:55px 0}.result-card{grid-template-columns:25px 1fr auto;gap:10px}.record-content h3{font-size:19px}.record-meta{flex-wrap:wrap;gap:7px 12px}footer{flex-wrap:wrap;line-height:1.5}}
  @media(max-width:420px){.field-grid{grid-template-columns:1fr}.search-field{grid-column:auto}.panel-index{display:none}.form-actions{gap:12px}.primary-button{padding:0 13px}.source-link{max-width:105px;text-align:right}}
</style>
