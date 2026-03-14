'use strict';

const axios = require('axios');

const BASE_URL = 'https://pg-api.billgang.com/v1';

const client = axios.create({
  baseURL: BASE_URL,
  timeout: 10_000,
  headers: {
    Authorization: `Bearer ${process.env.BILLGANG_API_KEY}`,
    'Content-Type': 'application/json',
  },
});

/**
 * Fetch a single order from the Billgang API.
 *
 * @param {string} orderId  The Billgang order ID to look up
 * @returns {Promise<object|null>}
 *   Resolves to the order object on success,
 *   null if the order was not found (HTTP 404),
 *   or throws for any other HTTP / network error.
 */
async function getOrder(orderId) {
  const slug = process.env.BILLGANG_SHOP_SLUG;

  if (!slug) {
    throw new Error('BILLGANG_SHOP_SLUG environment variable is not set.');
  }

  try {
    const response = await client.get(`/shops/${slug}/orders/${orderId}`);
    return response.data;
  } catch (error) {
    if (error.response && error.response.status === 404) {
      return null;
    }
    // Re-throw for any other error (5xx, network timeout, etc.)
    throw error;
  }
}

module.exports = { getOrder };
