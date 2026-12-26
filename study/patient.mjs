/** A portal sometimes fails once: it is asked three times, with a pause in between. */
export async function patient(ask) {
  for (let n = 1; ; n++) try { return await ask(); } catch (e) { if (n === 3) throw e; await new Promise((r) => setTimeout(r, 15000 * n)); }
}
