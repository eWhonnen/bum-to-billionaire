export const careers = [
  { id: 'commerce', name: 'E-commerce entrepreneur', playable: true,
    description: 'Start at a home workbench. Source products, price listings, pack orders, and lease more space.' },
  { id: 'agency', name: 'Real estate agent', playable: true,
    description: 'Join a broker. Source listings, show homes, negotiate offers, and earn commissions.' },
  { id: 'construction', name: 'Construction contractor', description: 'Bid, estimate costs, and manage jobs and crews.' },
  { id: 'retail', name: 'Retail store owner', description: 'Build a pop-up, merchandise it, and serve shoppers.' },
  { id: 'coffee', name: 'Coffee shop owner', description: 'Start with a cart and develop a menu, service, and a loyal following.' },
  { id: 'investor', name: 'Real estate investor', description: 'Analyze properties, arrange financing, and build a portfolio.' },
];

export const availableCareer = id => careers.some(career => career.id === id && career.playable);
