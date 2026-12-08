import handler from '../api-handlers/_stripe-webhook.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default handler;
