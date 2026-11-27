const handler = require('../../server');

export const config = {
  api: {
    bodyParser: false,
    responseLimit: false,
  },
};

export default function apiProxy(req, res) {
  return handler(req, res);
}
