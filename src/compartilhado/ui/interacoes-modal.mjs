export function isDirectBackdropInteraction(event) {
  return event.target === event.currentTarget;
}

export function closeDialogAndRestoreFocus(close, opener, schedule = callback => window.requestAnimationFrame(callback)) {
  close();
  schedule(() => opener?.focus());
}

export function closeOnDirectBackdrop(event, close) {
  if (!isDirectBackdropInteraction(event)) return false;
  close();
  return true;
}
