/**
 * Wheel-redirect for the intake center column.
 *
 * The transcript (`.ai-transcript`) is the only vertically-scrollable region in
 * the chat column — the pinned header, composer and the gaps around them are
 * `overflow:hidden`, and the transcript is not their ancestor, so a wheel over
 * those areas finds no scrollable ancestor and does nothing. That is the
 * "mouse-wheel only works in a specific area" bug. Attaching this to the center
 * pane makes a wheel ANYWHERE in the column drive the transcript, except:
 *   - when the pointer is already over the transcript (let the browser scroll it
 *     natively — avoids double-scrolling), or
 *   - when it is over the composer textarea while that textarea can still scroll
 *     in the wheel's direction (let the textarea consume it first).
 *
 * No preventDefault: no ancestor scrolls in a dead zone, so there is no default
 * action to suppress (and React registers wheel listeners as passive anyway).
 */
export function redirectWheelToTranscript(e) {
  const transcript = e.currentTarget.querySelector('.ai-transcript');
  if (!transcript) return;
  if (transcript.contains(e.target)) return; // native scroll handles it
  const ta = e.target.closest?.('.ai-composer-input');
  if (ta) {
    const wantsUp = e.deltaY < 0;
    const atTop = ta.scrollTop <= 0;
    const atBottom = ta.scrollTop + ta.clientHeight >= ta.scrollHeight - 1;
    if ((wantsUp && !atTop) || (!wantsUp && !atBottom)) return; // textarea scrolls itself
  }
  transcript.scrollTop += e.deltaY;
}
