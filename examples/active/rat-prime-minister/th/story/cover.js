/** Static cover page bindings. Render with --page=cover.html?variant=1 or 2. */
(() => {
  const variant = new URLSearchParams(location.search).get('variant') || '1';
  function scCover() { ratCoverArt(variant, 0); }
  defineScenes([[Infinity, scCover]]);
  setFootnote('');
})();
