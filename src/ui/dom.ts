type Kid = Node | string | null | undefined | false;
/** h('div.card', { onclick }, 'text') */
export function h<K extends keyof HTMLElementTagNameMap>(spec: K | `${K}.${string}`, props: Record<string, any> = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const [tag, ...classes] = spec.split('.');
  const el = document.createElement(tag) as HTMLElementTagNameMap[K];
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on') || k in el) (el as any)[k] = v;
    else el.setAttribute(k, String(v));
  }
  el.append(...kids.filter((k): k is Node | string => k !== null && k !== undefined && k !== false));
  return el;
}

export const cap = (label: string, cls = '') => h('kbd', { className: `cap ${label.length > 1 ? 'wide' : ''} ${cls}` }, label);
