// Wavefold checkout used by the Cueframe demo. Prices are in cents.
export function delivery(settings,express,subtotal=24900) {
  const shipping = express ? 1200 : 0;
  return {...settings,shipping,total:settings.includeShipping || !express ? subtotal + shipping : null};
}

// Apply only selected, recognized requests to this example's settings.
// The model never writes or executes code.
export function propose(base,cards) {
  const draft={...base};
  for(const {target,replacement} of cards) {
    if (!replacement) continue;
    for(const field of ['standard','express','button']) {
      if (base[field]===target) draft[field]=replacement;
    }
    if (target==='At payment' && replacement==='$261.00') draft.includeShipping=true;
  }
  return draft;
}
