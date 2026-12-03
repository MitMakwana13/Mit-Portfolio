/*
  The title handoff. When a link that carries a project name is clicked, the
  router notes which element holds the name; the page cover lifts that word
  above the ink, so it survives the page change and lands as the new masthead.
*/
let source: HTMLElement | null = null;

export function setFlipSource(el: HTMLElement | null) {
  source = el;
}

export function takeFlipSource() {
  const el = source;
  source = null;
  return el;
}
