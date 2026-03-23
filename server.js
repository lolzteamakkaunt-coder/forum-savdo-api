const https = require('https');
const http = require('http');

const PORT = process.env.PORT || 3000;

// Кэш — обновляем каждые 5 минут
let cache = { gifts: [], updatedAt: null };

// GraphQL запрос к Getgems для получения коллекционных подарков
function fetchGetgems() {
  return new Promise((resolve) => {
    const query = JSON.stringify({
      query: `{
        nftGiftCollectionItems(
          collectionAddress: "EQBpMhoMDsN0DjQZXFFBup7l5gbt-UtMzTHN5qaqQtc90CLD"
          first: 100
          skip: 0
          orderBy: { field: "price", direction: "asc" }
          filter: { saleType: "fix_price" }
        ) {
          edges {
            node {
              address
              name
              image
              sale {
                ... on NftSaleFixPrice {
                  fullPrice
                }
              }
              attributes {
                traitType
                value
              }
              collection {
                name
              }
            }
          }
        }
      }`
    });

    const options = {
      hostname: 'api.getgems.io',
      path: '/graphql',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(query),
        'User-Agent': 'Mozilla/5.0',
        'Origin': 'https://getgems.io',
        'Referer': 'https://getgems.io/',
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          const edges = json?.data?.nftGiftCollectionItems?.edges || [];
          const gifts = edges.map(e => {
            const n = e.node;
            const attrs = n.attributes || [];
            const rarity = attrs.find(a => a.traitType === 'backdrop' || a.traitType === 'Rarity')?.value || 'Rare';
            const model = attrs.find(a => a.traitType === 'Model' || a.traitType === 'model')?.value || n.name;
            const priceNano = n.sale?.fullPrice || '0';
            const priceTon = (parseInt(priceNano) / 1e9).toFixed(2);
            return {
              id: n.address,
              name: n.name || model,
              model: model,
              image: n.image || '',
              collection: n.collection?.name || 'Telegram Gifts',
              rarity: rarity,
              priceTon: priceTon,
              link: `https://getgems.io/nft/${n.address}`,
              source: 'Getgems',
            };
          }).filter(g => g.image);
          resolve(gifts);
        } catch(e) {
          console.log('Getgems parse error:', e.message);
          resolve([]);
        }
      });
    });
    req.on('error', (e) => { console.log('Getgems error:', e.message); resolve([]); });
    req.setTimeout(8000, () => { req.destroy(); resolve([]); });
    req.write(query);
    req.end();
  });
}

// Fragment API
function fetchFragment() {
  return new Promise((resolve) => {
    const options = {
      hostname: 'api.fragment.com',
      path: '/api?hash=gifts&method=searchGifts&query=&offset=0&limit=100&sort=price_asc',
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0',
        'Accept': 'application/json',
      }
    };
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          const gifts = (json.gifts || []).map(g => ({
            id: `fragment_${g.id || g.slug}`,
            name: g.name || 'NFT Gift',
            model: g.name || 'NFT Gift',
            image: g.image || '',
            collection: 'Fragment Market',
            rarity: g.attributes?.find(a=>a.key==='rarity')?.value || 'Rare',
            priceTon: g.price ? parseFloat(g.price).toFixed(2) : '?',
            link: `https://fragment.com/gift/${g.slug || g.id}`,
            source: 'Fragment',
          })).filter(g => g.image);
          resolve(gifts);
        } catch(e) { resolve([]); }
      });
    });
    req.on('error', () => resolve([]));
    req.setTimeout(8000, () => { req.destroy(); resolve([]); });
    req.end();
  });
}

// Обновление кэша
async function updateCache() {
  console.log('Fetching NFT data...');
  const [getgems, fragment] = await Promise.all([fetchGetgems(), fetchFragment()]);
  let all = [...getgems, ...fragment];

  // Если API не дали данных — используем встроенный список
  if (all.length === 0) {
    all = getBuiltinGifts();
    console.log('Using builtin gifts:', all.length);
  } else {
    console.log(`Loaded: ${getgems.length} from Getgems, ${fragment.length} from Fragment`);
  }

  cache = { gifts: all, updatedAt: new Date().toISOString() };
}

// Встроенный список реальных подарков (fallback)
function getBuiltinGifts() {
  return [
    { id:'1', name:"Durov's Cap", model:"Durov's Cap", image:'https://telegra.ph/file/b8f7b3f1c8f4b7b3d4a5f.jpg', collection:'Telegram Gifts', rarity:'Legendary', priceTon:'150+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'2', name:'Diamond Ring', model:'Diamond Ring', image:'', collection:'Telegram Gifts', rarity:'Legendary', priceTon:'80+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'3', name:'Gem Signet', model:'Gem Signet', image:'', collection:'Telegram Gifts', rarity:'Legendary', priceTon:'60+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'4', name:'Golden Star', model:'Golden Star', image:'', collection:'Telegram Gifts', rarity:'Legendary', priceTon:'45+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'5', name:'Crystal Ball', model:'Crystal Ball', image:'', collection:'Telegram Gifts', rarity:'Legendary', priceTon:'40+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'6', name:'Eternal Rose', model:'Eternal Rose', image:'', collection:'Telegram Gifts', rarity:'Legendary', priceTon:'35+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'7', name:'Lush Bouquet', model:'Lush Bouquet', image:'', collection:'Telegram Gifts', rarity:'Legendary', priceTon:'20+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'8', name:'Peony Bouquet', model:'Peony Bouquet', image:'', collection:'Telegram Gifts', rarity:'Legendary', priceTon:'18+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'9', name:'Jelly Bunny', model:'Jelly Bunny', image:'', collection:'Telegram Gifts', rarity:'Epic', priceTon:'8+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'10', name:'Pet Snake', model:'Pet Snake', image:'', collection:'Telegram Gifts', rarity:'Epic', priceTon:'6+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'11', name:'Plush Bear', model:'Plush Bear', image:'', collection:'Telegram Gifts', rarity:'Epic', priceTon:'7+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'12', name:'Bow Tie', model:'Bow Tie', image:'', collection:'Telegram Gifts', rarity:'Epic', priceTon:'10+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'13', name:'Loot Bag', model:'Loot Bag', image:'', collection:'Telegram Gifts', rarity:'Epic', priceTon:'9+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'14', name:'Love Bag', model:'Love Bag', image:'', collection:'Telegram Gifts', rarity:'Epic', priceTon:'8+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'15', name:'Chocolate Box', model:'Chocolate Box', image:'', collection:'Telegram Gifts', rarity:'Epic', priceTon:'7+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'16', name:'Homemade Cupcake', model:'Homemade Cupcake', image:'', collection:'Telegram Gifts', rarity:'Epic', priceTon:'6+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'17', name:'Homemade Cake', model:'Homemade Cake', image:'', collection:'Telegram Gifts', rarity:'Rare', priceTon:'3+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'18', name:'Santa Hat', model:'Santa Hat', image:'', collection:'Telegram Gifts', rarity:'Rare', priceTon:'2+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'19', name:'Sakura Flower', model:'Sakura Flower', image:'', collection:'Telegram Gifts', rarity:'Rare', priceTon:'2+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
    { id:'20', name:'Kissed Lips', model:'Kissed Lips', image:'', collection:'Telegram Gifts', rarity:'Rare', priceTon:'2+', link:'https://getgems.io/gifts-collection', source:'Getgems' },
  ];
}

// HTTP сервер
const server = http.createServer((req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') { res.writeHead(200); res.end(); return; }

  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (url.pathname === '/api/gifts') {
    const rarity = url.searchParams.get('rarity');
    const search = url.searchParams.get('search')?.toLowerCase();
    let gifts = [...cache.gifts];
    if (rarity && rarity !== 'all') gifts = gifts.filter(g => g.rarity === rarity);
    if (search) gifts = gifts.filter(g => g.name.toLowerCase().includes(search));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ gifts, updatedAt: cache.updatedAt, total: gifts.length }));
    return;
  }

  if (url.pathname === '/api/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, total: cache.gifts.length, updatedAt: cache.updatedAt }));
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

// Запуск
server.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  await updateCache();
  // Обновляем кэш каждые 5 минут
  setInterval(updateCache, 5 * 60 * 1000);
});
