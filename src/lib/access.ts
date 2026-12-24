const KEY = 'platepeek-code';
// A code from "npm run link", without anything around it.
const CODE = /^[\w-]{32,100}$/;

export const accessCode = () => localStorage.getItem(KEY) ?? '';

// Takes the code out of a pasted link, or a code on its own.
export function saveLink(text: string) {
  const code = text.trim().split('#').pop() ?? '';
  if (!CODE.test(code)) return false;
  localStorage.setItem(KEY, code);
  return true;
}

// Remembers the code from the private link and removes it from the address bar.
export function takeCodeFromAddress() {
  if (location.hash && saveLink(location.hash))
    history.replaceState(history.state, '', location.pathname + location.search);
}
