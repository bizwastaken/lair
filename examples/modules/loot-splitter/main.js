// Counts the party from your notes, then splits each coin evenly.
const COINS = ['Platinum', 'Gold', 'Silver', 'Copper'];
const party = (await gamemaster.notes.list()).filter((note) => note.subtype === 'Party member');

gamemaster.panel((values) => {
  const people = Math.max(1, Math.floor(values.people || 0));
  const shares = people + (gamemaster.settings.partyFund ? 1 : 0);
  const rows = COINS.map((coin) => {
    const amount = Math.max(0, Math.floor(values[coin] || 0));
    return [coin, Math.floor(amount / shares), amount % shares];
  });
  return [
    { type: 'number', key: 'people', label: 'People sharing', value: party.length || 4 },
    { type: 'row', blocks: COINS.map((coin) => ({ type: 'number', key: coin, label: coin, value: 0 })) },
    { type: 'table', columns: ['Coin', 'Each', 'Left over'], rows },
    gamemaster.settings.partyFund && { type: 'hint', text: 'The party fund gets one share.' },
    { type: 'button', label: 'Clear', run: (v) => { for (const coin of COINS) v[coin] = 0; } },
  ];
});
