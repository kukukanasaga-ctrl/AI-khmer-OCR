/**
 * Find & replace over a block's inline HTML. A match may span inline elements (a word half of
 * which is bold), but never a `<br>`: replacing across a line break would silently join two
 * lines, and nothing in the UI tells the user that happened.
 */
import { sanitizeHtml } from "./blocks";

/** Text nodes of `root` in document order, split into runs at every `<br>`. */
function textRuns(root: Node): Text[][] {
  const out: Text[][] = [];
  let current: Text[] = [];
  const visit = (node: Node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) current.push(child as Text);
      else if (child.nodeName === "BR") {
        out.push(current);
        current = [];
      } else visit(child);
    }
  };
  visit(root);
  out.push(current);
  return out.filter((run) => run.length > 0);
}

/** Non-overlapping matches of `needle` in one run, as offsets into that run's joined text. */
function hitsIn(nodes: Text[], needle: string, matchCase: boolean): { starts: number[]; hits: [number, number][] } {
  const starts: number[] = [];
  let text = "";
  for (const node of nodes) {
    starts.push(text.length);
    text += node.data;
  }
  const hits: [number, number][] = [];
  if (!needle) return { starts, hits };
  // A case-insensitive regex keeps offsets in the original text; lower-casing the string first
  // would shift them wherever a case fold changes length.
  const pattern = new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), matchCase ? "g" : "gi");
  for (let m = pattern.exec(text); m; m = pattern.exec(text)) hits.push([m.index, m.index + m[0].length]);
  return { starts, hits };
}

/** The node holding `offset` in the joined text, and the offset inside that node. */
function at(nodes: Text[], starts: number[], offset: number): { node: number; offset: number } {
  let i = nodes.length - 1;
  while (i > 0 && starts[i] > offset) i--;
  return { node: i, offset: offset - starts[i] };
}

function parseRoot(html: string): HTMLElement {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  return doc.body.firstChild as HTMLElement;
}

/** How many times `needle` occurs in `html`. */
export function countInHtml(html: string, needle: string, matchCase: boolean): number {
  if (!needle) return 0;
  const root = parseRoot(html);
  let n = 0;
  for (const nodes of textRuns(root)) n += hitsIn(nodes, needle, matchCase).hits.length;
  return n;
}

/** `html` with every match replaced, or null when there is none. */
export function replaceInHtml(html: string, needle: string, replacement: string, matchCase: boolean): string | null {
  if (!needle) return null;
  const root = parseRoot(html);
  let changed = false;
  for (const nodes of textRuns(root)) {
    const { starts, hits } = hitsIn(nodes, needle, matchCase);
    // Last match first: every earlier offset then still points at text nobody has touched.
    for (const [start, end] of hits.reverse()) {
      const from = at(nodes, starts, start);
      const to = at(nodes, starts, end);
      const first = nodes[from.node];
      const last = nodes[to.node];
      const head = first.data.slice(0, from.offset);
      const tail = last.data.slice(to.offset);
      changed = true;
      if (from.node === to.node) {
        first.data = head + replacement + tail;
        continue;
      }
      // The tail stays in its own node, so the text after the match keeps its formatting, and
      // only the nodes the match swallowed whole are dropped.
      first.data = head + replacement;
      last.data = tail;
      for (let k = to.node - 1; k > from.node; k--) nodes[k].parentNode?.removeChild(nodes[k]);
    }
  }
  return changed ? sanitizeHtml(root.innerHTML) : null;
}
