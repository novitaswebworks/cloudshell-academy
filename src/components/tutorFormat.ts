// Turns the tutor's Markdown-ish reply into simple blocks. Built as data, then rendered as React
// elements, so text from the model can never inject HTML.

export type Inline = { kind: 'text' | 'code' | 'bold'; text: string };
export type Block =
  | { kind: 'p'; parts: Inline[] }
  | { kind: 'list'; ordered: boolean; items: Inline[][] }
  | { kind: 'code'; text: string };

export function parseInline(text: string): Inline[] {
  return text
    .split(/(`[^`]+`|\*\*[^*]+\*\*)/)
    .filter(Boolean)
    .map((part) =>
      part.startsWith('`') && part.endsWith('`') && part.length > 2
        ? { kind: 'code', text: part.slice(1, -1) }
        : part.startsWith('**') && part.endsWith('**') && part.length > 4
          ? { kind: 'bold', text: part.slice(2, -2) }
          : { kind: 'text', text: part },
    );
}

export function parseTutorReply(reply: string): Block[] {
  const blocks: Block[] = [];
  const lines = reply.replace(/\r/g, '').split('\n');
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: 'p', parts: parseInline(para.join(' ')) });
    para = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim().startsWith('```')) {
      flush();
      const code: string[] = [];
      for (i++; i < lines.length && !lines[i].trim().startsWith('```'); i++) code.push(lines[i]);
      blocks.push({ kind: 'code', text: code.join('\n') });
      continue;
    }
    const item = line.match(/^\s*(?:([-*•])|(\d+)[.)])\s+(.*)$/);
    if (item) {
      flush();
      const ordered = Boolean(item[2]);
      const last = blocks[blocks.length - 1];
      if (last?.kind === 'list' && last.ordered === ordered) last.items.push(parseInline(item[3]));
      else blocks.push({ kind: 'list', ordered, items: [parseInline(item[3])] });
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    // Headings and quotes read as plain bold lines in a small chat bubble
    const heading = line.match(/^\s*#{1,6}\s+(.*)$/);
    if (heading) {
      flush();
      blocks.push({ kind: 'p', parts: [{ kind: 'bold', text: heading[1].replace(/\*\*/g, '') }] });
      continue;
    }
    para.push(line.replace(/^\s*>\s?/, '').trim());
  }
  flush();
  return blocks;
}
