const path = require('path');

const ROUTES = {
  'public-config': require('./public-config'),
  'public/active-campaign': require('./public/active-campaign'),
  'admin/login': require('./admin/login'),
  'admin/overview': require('./admin/overview'),
  'admin/events': require('./admin/events'),
  'admin/items': require('./admin/items'),
  'admin/media': require('./admin/media'),
  'admin/settings': require('./admin/settings')
};

module.exports = async function handler(req, res) {
  let route = '';
  if (req.query && req.query.__route) {
    route = String(req.query.__route);
  } else if (req.url) {
    const [rawPath] = req.url.split('?');
    route = decodeURIComponent(rawPath || '').replace(/^\/?api\/?/, '');
  }
  route = route.replace(/^\/+|\/+$/g, '').replace(/\.js$/, '');

  const target = ROUTES[route];
  if (!target) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: `API route not found: ${route}` }));
    return;
  }

  return target(req, res);
};
