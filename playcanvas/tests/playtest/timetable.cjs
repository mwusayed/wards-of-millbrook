// Read only. Travel and Self-care can push a decision past the planned calendar date.
exports.visitDay = (chain, offset, start, flags) => {
  const planned = start + offset;
  if (chain === 'E' && offset === 3 && flags['mbx:dd:mbx_e02'])
    return flags['mbx:dd:mbx_e02'] + (flags['mbx:d:mbx_e02'] === 2 ? 2 : 1);
  if (chain === 'E' && offset === 4 && flags['mbx:v:e03trial']) return flags['mbx:v:e03trial'];
  if (chain === 'W' && offset === 4 && flags['mbx:dd:mbx_w04']) return flags['mbx:dd:mbx_w04'] + 1;
  return planned;
};
// CHARGE_PRICE in src/sim/balance.ts. A retry may already own or have used the charge.
exports.needChargeFunds = (crowns, charges, open) => !open && !(charges > 0) && crowns < 25;
exports.untilDusk = minutes => {
  const m = minutes % 1440;
  return m < 360 ? 0 : Math.max(0, Math.ceil(1200 - m));
};
exports.interrupted = (start, current) => Number.isFinite(start) && current > start;
