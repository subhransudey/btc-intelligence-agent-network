/**
 * RSS Feed Sources for the News Scout Agent.
 * Each source has a name, URL, and category bias.
 */
export const RSS_SOURCES = [
  {
    name: 'CoinDesk',
    url: 'https://www.coindesk.com/arc/outboundfeeds/rss/?outputType=xml',
    authority: 9,
    category_bias: 'market',
  },
  {
    name: 'CoinTelegraph',
    url: 'https://cointelegraph.com/rss',
    authority: 8,
    category_bias: 'market',
  },
  {
    name: 'The Block',
    url: 'https://www.theblock.co/rss.xml',
    authority: 8,
    category_bias: 'market',
  },
  {
    name: 'Decrypt',
    url: 'https://decrypt.co/feed',
    authority: 7,
    category_bias: 'technology',
  },
  {
    name: 'Bitcoin Magazine',
    url: 'https://bitcoinmagazine.com/feed',
    authority: 8,
    category_bias: 'adoption',
  },
];

/**
 * News categories and their keyword triggers.
 */
export const CATEGORY_KEYWORDS = {
  regulatory: [
    'sec', 'regulation', 'regulatory', 'compliance', 'lawsuit', 'enforcement',
    'ban', 'legal', 'court', 'congress', 'senate', 'bill', 'law', 'policy',
    'sanction', 'license', 'approve', 'reject', 'gensler', 'cftc', 'doj',
  ],
  etf: [
    'etf', 'ibit', 'fbtc', 'arkb', 'gbtc', 'bitb', 'hodl', 'brrr',
    'spot bitcoin', 'bitcoin etf', 'etf flow', 'etf approval', 'blackrock',
    'fidelity', 'grayscale', 'ark invest', 'invesco', 'wisdomtree',
  ],
  market: [
    'price', 'rally', 'crash', 'bull', 'bear', 'surge', 'plunge', 'dump',
    'pump', 'ath', 'all-time high', 'market cap', 'volume', 'whale',
    'liquidation', 'futures', 'options', 'derivative', 'long', 'short',
  ],
  technology: [
    'lightning', 'taproot', 'ordinals', 'brc-20', 'mining', 'hashrate',
    'difficulty', 'halving', 'layer 2', 'sidechain', 'upgrade', 'protocol',
    'developer', 'github', 'node', 'consensus', 'segwit', 'mempool',
  ],
  adoption: [
    'adopt', 'payment', 'merchant', 'institutional', 'treasury', 'microstrategy',
    'tesla', 'el salvador', 'country', 'nation', 'bank', 'custody', 'wallet',
    'retail', 'mainstream', 'accept bitcoin', 'buy bitcoin',
  ],
  macro: [
    'fed', 'fomc', 'interest rate', 'inflation', 'cpi', 'gdp', 'recession',
    'stimulus', 'quantitative', 'tightening', 'easing', 'treasury', 'dollar',
    'dxy', 'yield', 'bond', 'unemployment', 'nonfarm', 'nfp', 'powell',
  ],
  security: [
    'hack', 'exploit', 'vulnerability', 'breach', 'stolen', 'scam', 'fraud',
    'phishing', 'rug pull', 'attack', 'security', 'ransomware', 'theft',
  ],
};

/**
 * Important entities to extract from news articles.
 */
export const ENTITY_KEYWORDS = {
  organizations: [
    'blackrock', 'fidelity', 'grayscale', 'ark invest', 'microstrategy',
    'sec', 'cftc', 'federal reserve', 'fed', 'ecb', 'coinbase', 'binance',
    'kraken', 'tether', 'circle', 'jpmorgan', 'goldman sachs', 'morgan stanley',
  ],
  people: [
    'gary gensler', 'jerome powell', 'michael saylor', 'larry fink',
    'cathie wood', 'brian armstrong', 'cz', 'changpeng zhao', 'elon musk',
    'donald trump', 'joe biden', 'janet yellen', 'vitalik buterin',
  ],
  concepts: [
    'bitcoin etf', 'spot etf', 'halving', 'lightning network', 'ordinals',
    'stablecoin', 'cbdc', 'defi', 'nft', 'web3', 'metaverse',
  ],
};
