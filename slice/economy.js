export function economy(day) {
  const season = ['Spring', 'Summer', 'Autumn', 'Winter'][Math.floor((day - 1) / 7) % 4];
  const cycle = Math.sin((day - 1) * 0.28);
  const conditions = cycle > 0.5 ? 'Boom' : cycle < -0.5 ? 'Recession' : 'Steady';
  const competitors = ['Harbor & Co.', 'Juniper Group', 'Tradepost', 'West Market'].map((name, index) => {
    const momentum = Math.sin((day - 1) * (0.26 + index * 0.035) + index * 1.2);
    return { name, status: momentum < -0.64 ? 'Exited market' : momentum > 0.6 ? 'Expanding' : 'Trading' };
  });
  const competitorCount = competitors.filter(rival => rival.status !== 'Exited market').length;
  return {
    season, conditions, competitorCount, competitors,
    region: 'Harbor District',
    demand: 1 + cycle * 0.24 + (season === 'Winter' ? -0.12 : season === 'Summer' ? 0.12 : 0),
    costs: 1 + Math.min(0.16, (day - 1) * 0.002) + Math.sin((day - 1) * 0.6) * 0.05,
    apr: Math.round(750 + cycle * 225),
  };
}

export function addTransaction(state, account, amount, label, category = 'operations', venue = state.venue) {
  state[account] += amount;
  state.ledger.unshift({ day: state.day, account, amount, label, category, venue });
  state.ledger.length = Math.min(24, state.ledger.length);
  if (account === 'business') {
    if (category === 'revenue') state.accounts.revenue += amount;
    if (category === 'operations') state.accounts.expenses -= amount;
    if (category !== 'transfer') state.accounts.cashFlow += amount;
  }
}

export function valuation(state) {
  return Math.max(0, state.business - state.debt + Math.max(0,
    state.accounts.revenue - state.accounts.expenses) * 2);
}
