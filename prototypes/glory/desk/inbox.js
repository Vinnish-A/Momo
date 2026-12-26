// Each accepted question occupies one drafting slot until its scripted
// deadline. Only the public answer event leaves this module.
export function inbox(desk, clock) {
  let slot = null;
  function open(question, answer) {
    if (slot) throw Error('Overlapping answers');
    slot = {
      id: question.id,
      question: question.text,
      from: question.at,
      until: answer.at,
      original: answer.text,
      binary: answer.binary,
      editing: false,
      replacement: null,
      reject: null,
    };
  }
  function preview() {
    if (!slot) return '';
    const q = slot;
    const value = q.replacement ?? q.original;
    if (q.reject) {
      const elapsed = clock.now - q.reject.at;
      if (elapsed < 580) {
        const text = q.reject.line;
        return text.slice(0, Math.ceil(text.length * Math.min(1, (580 - elapsed) / 360)));
      }
      return value.slice(0, Math.ceil((elapsed - 580) / 80));
    }
    if (q.replacement !== null) return value;
    return value.slice(0, Math.floor(Math.max(0, clock.now - q.from - 300) / 170));
  }
  function intercept(id) {
    if (slot?.id !== id || clock.now >= slot.until) return;
    slot.editing = true;
    return slot.replacement ?? preview();
  }
  function cancel() {
    if (slot) slot.editing = false;
  }
  function submit(id, raw) {
    if (!slot?.editing || slot.id !== id || clock.now >= slot.until) return;
    slot.editing = false;
    const text = raw.trim();
    const clean = text.replace(/[\s。，！？、…,.!?～~]/gu, '');
    // This fixture has a finite set of admissible statements and evasions.
    const allowed = slot.binary
      ? raw === slot.original
      : text === slot.original ||
        desk.openReplies[id].some((pattern) => new RegExp(pattern, 'u').test(clean));
    if (allowed) {
      slot.replacement = text;
      slot.reject = null;
    } else {
      slot.reject = { at: clock.now, line: text };
    }
  }
  function publish(e) {
    if (!slot || slot.id !== e.replyTo) throw Error('Answer without its question');
    const text = slot.replacement ?? slot.original;
    slot = null;
    return { kind: 'answer', actor: e.actor, at: e.at, replyTo: e.replyTo, text };
  }
  return {
    open,
    preview,
    intercept,
    cancel,
    submit,
    publish,
    get remaining() {
      return Math.max(0, (slot.until - clock.now) / (slot.until - slot.from));
    },
    get slot() {
      return slot;
    },
  };
}
