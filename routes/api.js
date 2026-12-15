'use strict';
const crypto = require('crypto');

// Memory storage for stock likes
const stockLikes = {};

function hashIP(ip) {
  return crypto.createHash('sha256').update(ip).digest('hex');
}

async function getStockPrice(symbol) {
  const response = await fetch(
    `https://stock-price-checker-proxy.freecodecamp.rocks/v1/stock/${symbol}/quote`
  );
  const data = await response.json();
  return {
    stock: data.symbol,
    price: data.latestPrice,
  };
}

function saveStock(symbol, like, hashedIp) {
  if (!stockLikes[symbol]) {
    stockLikes[symbol] = new Set();
  }
  if (like === 'true') {
    stockLikes[symbol].add(hashedIp);
  }
  return stockLikes[symbol].size;
}

module.exports = function (app) {
  app.route('/api/stock-prices').get(async function (req, res) {
    try {
      const { stock, like } = req.query;
      const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
      const hashedIp = hashIP(clientIp);

      if (Array.isArray(stock)) {
        const symbol1 = stock[0].toUpperCase();
        const symbol2 = stock[1].toUpperCase();

        const [quote1, quote2] = await Promise.all([
          getStockPrice(symbol1),
          getStockPrice(symbol2),
        ]);

        const likes1 = saveStock(symbol1, like, hashedIp);
        const likes2 = saveStock(symbol2, like, hashedIp);

        return res.json({
          stockData: [
            {
              stock: quote1.stock,
              price: quote1.price,
              rel_likes: likes1 - likes2,
            },
            {
              stock: quote2.stock,
              price: quote2.price,
              rel_likes: likes2 - likes1,
            },
          ],
        });
      }

      const symbol = stock.toUpperCase();
      const quote = await getStockPrice(symbol);
      const likes = saveStock(symbol, like, hashedIp);

      return res.json({
        stockData: {
          stock: quote.stock,
          price: quote.price,
          likes: likes,
        },
      });
    } catch (err) {
      res.status(500).json({ error: 'Unable to fetch stock data' });
    }
  });
};