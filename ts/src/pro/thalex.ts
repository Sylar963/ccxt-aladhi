//  ---------------------------------------------------------------------------

import thalexRest from '../thalex.js';
import { NotSupported, AuthenticationError } from '../base/errors.js';
import { jwt } from '../base/functions/rsa.js';
import { sha512 } from '../static_dependencies/noble-hashes/sha512.js';
import type { Int, Str, OrderBook, Order, Trade, Ticker, OHLCV, Balances, Dict } from '../base/types.js';
import Client from '../base/ws/Client.js';
import { ArrayCache, ArrayCacheByTimestamp } from '../base/ws/Cache.js';

//  ---------------------------------------------------------------------------

export default class thalex extends thalexRest {
    describe (): any {
        return this.deepExtend (super.describe (), {
            'has': {
                'ws': true,
                'watchBalance': true,
                'watchTicker': true,
                'watchTickers': false,
                'watchBidsAsks': false,
                'watchTrades': true,
                'watchTradesForSymbols': false,
                'watchMyTrades': true,
                'watchOrders': true,
                'watchOrderBook': true,
                'watchOrderBookForSymbols': false,
                'watchOHLCV': true, // Supported via chart.{INSTRUMENT}.{TIMEFRAME} subscription channel
                'watchOHLCVForSymbols': false,
            },
            'urls': {
                'api': {
                    'ws': 'wss://thalex.com/ws/api/v2',
                },
                'test': {
                    'ws': 'wss://testnet.thalex.com/ws/api/v2',
                },
            },
            'options': {
                'ws': {
                    'timeframes': {
                        '1m': '1m',
                        '5m': '5m',
                        '15m': '15m',
                        '30m': '30m',
                        '1h': '1h',
                        '1d': '1d',
                        '1w': '1w',
                    },
                },
                'watchOrderBook': {
                    'depth': 'full', // 'full' or numeric depth
                },
            },
            'streaming': {
                // Streaming configuration will be added as needed
            },
        });
    }

    requestId () {
        const requestId = this.sum (this.safeInteger (this.options, 'requestId', 0), 1);
        this.options['requestId'] = requestId;
        return requestId;
    }

    /**
     * @method
     * @name thalex#authenticate
     * @description authenticates the user to access private WebSocket channels using JWT RS512
     * @see https://thalex.com/docs/#public-login
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {object} authentication result
     */
    async authenticate (params = {}) {
        const url = this.urls['api']['ws'];
        const client = this.client (url);
        const messageHash = 'authenticated';
        // Check if already authenticated (avoid redundant authentication)
        let future = this.safeValue (client.subscriptions, messageHash);
        if (future === undefined) {
            this.checkRequiredCredentials ();
            const requestId = this.requestId ();
            // 1. Build JWT payload with issued-at timestamp
            const payload: Dict = {
                'iat': this.seconds (),  // Unix timestamp in seconds
            };
            // 2. Build JWT header options with 'kid' (API key ID)
            const headerOpts: Dict = {
                'kid': this.apiKey,  // API key ID goes in JWT header
            };
            // 3. Generate JWT token with RS512 algorithm
            //    Parameters: (payload, privateKey, hashFunction, isRSA=true, headerOptions)
            const jwtToken = jwt (
                payload,
                this.encode (this.secret),  // RSA private key (PEM format)
                sha512,                     // SHA-512 hash function
                true,                       // isRSA = true for RS512
                headerOpts                  // Include 'kid' in JWT header
            );
            // 4. Build JSON-RPC 2.0 request
            const request: Dict = {
                'jsonrpc': '2.0',
                'id': requestId,
                'method': 'public/login',
                'params': {
                    'token': jwtToken,
                },
            };
            // 5. Send authentication request via WebSocket and cache the promise
            future = await this.watch (url, messageHash, this.extend (request, params), messageHash);
            client.subscriptions[messageHash] = future;
        }
        return future;
    }

    /**
     * @method
     * @name thalex#watchTicker
     * @see https://thalex.com/docs/#public-ticker
     * @description watches a price ticker, a statistical calculation with the information calculated over the past 24 hours for a specific market
     * @param {string} symbol unified symbol of the market to fetch the ticker for
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {object} a [ticker structure]{@link https://docs.ccxt.com/#/?id=ticker-structure}
     */
    async watchTicker (symbol: string, params = {}): Promise<Ticker> {
        await this.loadMarkets ();
        const market = this.market (symbol);
        const marketId = market['id'];
        const url = this.urls['api']['ws'];
        // Channel format: ticker.{INSTRUMENT}.100ms (works for all market types: perpetuals, options, futures)
        const channel = 'ticker.' + marketId + '.100ms';
        const messageHash = 'ticker::' + symbol;
        const request: Dict = {
            'jsonrpc': '2.0',
            'id': this.requestId (),
            'method': 'public/subscribe',
            'params': {
                'channels': [ channel ],
            },
        };
        return await this.watch (url, messageHash, request, messageHash);
    }

    /**
     * @method
     * @name thalex#watchOrderBook
     * @see https://thalex.com/docs/#public-book
     * @description watches information on open orders with bid (buy) and ask (sell) prices, volumes and other data
     * @param {string} symbol unified symbol of the market to fetch the order book for
     * @param {int} [limit] the maximum amount of order book entries to return
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {object} A dictionary of [order book structures]{@link https://docs.ccxt.com/#/?id=order-book-structure} indexed by market symbols
     */
    async watchOrderBook (symbol: string, limit: Int = undefined, params = {}): Promise<OrderBook> {
        await this.loadMarkets ();
        const market = this.market (symbol);
        const marketId = market['id'];
        const url = this.urls['api']['ws'];
        // Channel format: book.{INSTRUMENT}.100ms (works for all market types: perpetuals, options, futures)
        const channel = 'book.' + marketId + '.100ms';
        const messageHash = 'orderbook::' + symbol;
        const request: Dict = {
            'jsonrpc': '2.0',
            'id': this.requestId (),
            'method': 'public/subscribe',
            'params': {
                'channels': [ channel ],
            },
        };
        const orderbook = await this.watch (url, messageHash, request, messageHash);
        return orderbook.limit ();
    }

    /**
     * @method
     * @name thalex#watchTrades
     * @see https://thalex.com/docs/#public-trades
     * @description watches information on multiple trades made in a market
     * @param {string} symbol unified market symbol of the market trades were made in
     * @param {int} [since] the earliest time in ms to fetch trades for
     * @param {int} [limit] the maximum number of trade structures to retrieve
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {object[]} a list of [trade structures]{@link https://docs.ccxt.com/#/?id=trade-structure}
     */
    async watchTrades (symbol: string, since: Int = undefined, limit: Int = undefined, params = {}): Promise<Trade[]> {
        await this.loadMarkets ();
        const market = this.market (symbol);
        const marketId = market['id'];
        // Initialize trades cache if needed
        if (this.trades[symbol] === undefined) {
            const cacheLimit = this.safeInteger (this.options, 'tradesLimit', 1000);
            this.trades[symbol] = new ArrayCache (cacheLimit);
        }
        // Channel format: trades.{INSTRUMENT}.raw (works for all market types)
        const channel = 'trades.' + marketId + '.raw';
        const messageHash = 'trades::' + symbol;
        const url = this.urls['api']['ws'];
        const request: Dict = {
            'jsonrpc': '2.0',
            'id': this.requestId (),
            'method': 'public/subscribe',
            'params': {
                'channels': [ channel ],
            },
        };
        const trades = await this.watch (url, messageHash, request, messageHash);
        // Apply filtering
        if (this.newUpdates) {
            limit = trades.getLimit (symbol, limit);
        }
        return this.filterBySinceLimit (trades, since, limit, 'timestamp', true);
    }

    /**
     * @method
     * @name thalex#watchOHLCV
     * @see https://thalex.com/docs/#tag/subs_market_data
     * @description watches historical candlestick data containing the open, high, low, close price, and the volume of a market
     * @param {string} symbol unified symbol of the market to fetch OHLCV data for
     * @param {string} timeframe the length of time each candle represents (1m, 5m, 15m, 30m, 1h, 1d, 1w)
     * @param {int} [since] timestamp in ms of the earliest candle to fetch
     * @param {int} [limit] the maximum amount of candles to fetch
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {int[][]} A list of candles ordered as timestamp, open, high, low, close, volume
     */
    async watchOHLCV (symbol: string, timeframe = '1m', since: Int = undefined, limit: Int = undefined, params = {}): Promise<OHLCV[]> {
        await this.loadMarkets ();
        const market = this.market (symbol);
        const marketId = market['id'];
        // Map CCXT timeframe to THALEX timeframe
        const timeframes = this.safeValue (this.options, 'ws', {})['timeframes'];
        const interval = this.safeString (timeframes, timeframe, timeframe);
        const url = this.urls['api']['ws'];
        // Channel format: chart.{INSTRUMENT}.{TIMEFRAME} (e.g., chart.BTC-PERPETUAL.1m)
        const channel = 'chart.' + marketId + '.' + interval;
        const messageHash = 'ohlcv::' + symbol + '::' + timeframe;
        const request: Dict = {
            'jsonrpc': '2.0',
            'id': this.requestId (),
            'method': 'public/subscribe',
            'params': {
                'channels': [ channel ],
            },
        };
        const ohlcv = await this.watch (url, messageHash, request, messageHash);
        if (this.newUpdates) {
            limit = ohlcv.getLimit (symbol, limit);
        }
        return this.filterBySinceLimit (ohlcv, since, limit, 0, true);
    }

    /**
     * @method
     * @name thalex#watchBalance
     * @see https://thalex.com/docs/#private-portfolio
     * @description watch balance and get the amount of funds available for trading or funds locked in orders
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {object} a [balance structure]{@link https://docs.ccxt.com/#/?id=balance-structure}
     */
    async watchBalance (params = {}): Promise<Balances> {
        throw new NotSupported (this.id + ' watchBalance() is not yet implemented');
    }

    /**
     * @method
     * @name thalex#watchOrders
     * @see https://thalex.com/docs/#private-open_orders
     * @description watches information on multiple orders made by the user
     * @param {string} symbol unified market symbol of the market orders were made in
     * @param {int} [since] the earliest time in ms to fetch orders for
     * @param {int} [limit] the maximum number of order structures to retrieve
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {object[]} a list of [order structures]{@link https://docs.ccxt.com/#/?id=order-structure}
     */
    async watchOrders (symbol: Str = undefined, since: Int = undefined, limit: Int = undefined, params = {}): Promise<Order[]> {
        throw new NotSupported (this.id + ' watchOrders() is not yet implemented');
    }

    /**
     * @method
     * @name thalex#watchMyTrades
     * @see https://thalex.com/docs/#private-trade_history
     * @description watches information on multiple trades made by the user
     * @param {string} symbol unified market symbol of the market trades were made in
     * @param {int} [since] the earliest time in ms to fetch trades for
     * @param {int} [limit] the maximum number of trade structures to retrieve
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {object[]} a list of [trade structures]{@link https://docs.ccxt.com/#/?id=trade-structure}
     */
    async watchMyTrades (symbol: Str = undefined, since: Int = undefined, limit: Int = undefined, params = {}): Promise<Trade[]> {
        throw new NotSupported (this.id + ' watchMyTrades() is not yet implemented');
    }

    handleMessage (client: Client, message) {
        //
        // JSON-RPC 2.0 message format:
        //
        // Response:
        // {
        //     "jsonrpc": "2.0",
        //     "id": 1,
        //     "result": { ... }
        // }
        //
        // Error:
        // {
        //     "jsonrpc": "2.0",
        //     "id": 1,
        //     "error": {
        //         "code": -32600,
        //         "message": "Invalid Request"
        //     }
        // }
        //
        // Subscription (notification):
        // {
        //     "jsonrpc": "2.0",
        //     "method": "subscription",
        //     "params": {
        //         "channel": "ticker.BTC-PERPETUAL",
        //         "data": { ... }
        //     }
        // }
        //
        const id = this.safeInteger (message, 'id');
        const method = this.safeString (message, 'method');
        const result = this.safeValue (message, 'result');
        const error = this.safeValue (message, 'error');
        // Handle error responses
        if (error !== undefined) {
            this.handleErrorMessage (client, message);
            return;
        }
        // Handle subscription notifications (method = "subscription")
        if (method === 'subscription') {
            this.handleSubscription (client, message);
            return;
        }
        // Handle authentication response (id-based, result contains account_number)
        if (result !== undefined && id !== undefined) {
            const accountNumber = this.safeString (result, 'account_number');
            if (accountNumber !== undefined) {
                this.handleAuthenticationMessage (client, message);
                return;
            }
        }
        // Handle unknown message types
        if (this.verbose) {
            this.log ('handleMessage: unhandled message type', message);
        }
    }

    handleAuthenticationMessage (client: Client, message: any) {
        //
        // Authentication successful response:
        // {
        //     "jsonrpc": "2.0",
        //     "id": 1,
        //     "result": {
        //         "account_number": "A123456789"
        //     }
        // }
        //
        const messageHash = 'authenticated';
        client.resolve (message, messageHash);
        return message;
    }

    handleErrorMessage (client: Client, message: any) {
        //
        // Error response:
        // {
        //     "jsonrpc": "2.0",
        //     "id": 1,
        //     "error": {
        //         "code": -32600,
        //         "message": "Invalid Request"
        //     }
        // }
        //
        const error = this.safeValue (message, 'error', {});
        const code = this.safeInteger (error, 'code');
        const errorMessage = this.safeString (error, 'message', 'Unknown error');
        // Try to reject pending authentication if error occurred
        const messageHash = 'authenticated';
        const future = this.safeValue (client.subscriptions, messageHash);
        if (future !== undefined) {
            const exception = new AuthenticationError (this.id + ' ' + errorMessage + ' (code: ' + code + ')');
            future.reject (exception);
            delete client.subscriptions[messageHash];
        }
    }

    handleSubscription (client: Client, message: any) {
        //
        // Subscription notification:
        // {
        //     "jsonrpc": "2.0",
        //     "method": "subscription",
        //     "params": {
        //         "channel": "ticker.BTC-PERPETUAL",
        //         "data": { ... }
        //     }
        // }
        //
        const params = this.safeValue (message, 'params', {});
        const channel = this.safeString (params, 'channel', '');
        if (channel === '') {
            // Log unknown message format
            if (this.verbose) {
                this.log ('handleSubscription: missing channel in message', message);
            }
            return;
        }
        // Route based on channel prefix
        if (channel.startsWith ('ticker.')) {
            this.handleTicker (client, message);
        } else if (channel.startsWith ('book.')) {
            this.handleOrderBook (client, message);
        } else if (channel.startsWith ('trades.')) {
            this.handleTrades (client, message);
        } else if (channel.startsWith ('chart.')) {
            this.handleOHLCV (client, message);
        } else if (channel.startsWith ('user.portfolio')) {
            this.handleBalance (client, message);
        } else if (channel.startsWith ('user.orders.')) {
            this.handleOrder (client, message);
        } else if (channel.startsWith ('user.trades.')) {
            this.handleMyTrade (client, message);
        } else {
            // Unknown channel type - log for debugging
            if (this.verbose) {
                this.log ('handleSubscription: unknown channel type', channel, message);
            }
        }
    }

    handleTicker (client: Client, message: any) {
        //
        // Ticker subscription update (supports all market types: perpetuals, options, futures, combinations):
        // {
        //     "jsonrpc": "2.0",
        //     "method": "subscription",
        //     "params": {
        //         "channel": "ticker.BTC-PERPETUAL.100ms",  // or ticker.BTC-25000-C-25DEC25.100ms for options
        //         "data": {
        //             "instrument_name": "BTC-PERPETUAL",
        //             "best_bid_price": 86751,
        //             "best_ask_price": 86772,
        //             "last_price": 86876,
        //             "mark_price": 86758.75,
        //             "volume_24h": 29.8296,
        //             "high_price_24h": 87430.0,
        //             "low_price_24h": 84334.0,
        //             // Options ONLY:
        //             "iv": 0.25,              // Implied volatility
        //             "delta": 0.52,           // Delta (all except combinations)
        //             "forward": 86800,        // Forward price
        //             // Perpetuals ONLY:
        //             "funding_rate": 0.0001,  // Funding rate
        //         }
        //     }
        // }
        //
        const params = this.safeValue (message, 'params', {});
        const data = this.safeValue (params, 'data', {});
        const channel = this.safeString (params, 'channel');
        // Extract market ID from channel name (ticker.BTC-PERPETUAL.100ms → BTC-PERPETUAL)
        const parts = channel.split ('.');
        const marketId = this.safeString (parts, 1);
        const market = this.safeMarket (marketId);
        const symbol = market['symbol'];
        // Parse ticker data using existing parseTicker() from REST implementation
        // parseTicker() handles market-type-specific fields (iv, delta, funding_rate, etc.)
        const ticker = this.parseTicker (data, market);
        // Store in cache
        this.tickers[symbol] = ticker;
        // Resolve promise with message hash
        const messageHash = 'ticker::' + symbol;
        client.resolve (ticker, messageHash);
    }

    handleOrderBook (client: Client, message: any) {
        //
        // Snapshot:
        // {
        //     "jsonrpc": "2.0",
        //     "method": "subscription",
        //     "params": {
        //         "channel": "book.BTC-PERPETUAL.100ms",
        //         "data": {
        //             "type": "snapshot",
        //             "timestamp": 1732627200000,
        //             "instrument_name": "BTC-PERPETUAL",
        //             "bids": [[94999, 1.5], [94998, 2.0], ...],
        //             "asks": [[95001, 1.2], [95002, 1.8], ...]
        //         }
        //     }
        // }
        //
        // Delta (change):
        // {
        //     "jsonrpc": "2.0",
        //     "method": "subscription",
        //     "params": {
        //         "channel": "book.BTC-PERPETUAL.100ms",
        //         "data": {
        //             "type": "change",
        //             "timestamp": 1732627205000,
        //             "bids": [[94999, 1.8], [94997, 0]],  // 0 amount = delete level
        //             "asks": [[95001, 0]]
        //         }
        //     }
        // }
        //
        const params = this.safeValue (message, 'params', {});
        const data = this.safeValue (params, 'data', {});
        const channel = this.safeString (params, 'channel');
        const type = this.safeString (data, 'type');
        // Extract market ID from channel name (book.BTC-PERPETUAL.100ms → BTC-PERPETUAL)
        const parts = channel.split ('.');
        const marketId = this.safeString (parts, 1);
        const market = this.safeMarket (marketId);
        const symbol = market['symbol'];
        const timestamp = this.safeInteger (data, 'timestamp');
        const messageHash = 'orderbook::' + symbol;
        // Check if this is a snapshot or delta update
        if (type === 'snapshot') {
            // Initialize new orderbook with snapshot data
            const snapshot = this.parseOrderBook (data, symbol, timestamp, 'bids', 'asks');
            snapshot['nonce'] = timestamp;
            this.orderbooks[symbol] = this.orderBook (snapshot);
        } else {
            // Delta update (type === 'change')
            if (!(symbol in this.orderbooks)) {
                // If we don't have a snapshot yet, we can't apply deltas
                // This shouldn't happen normally as exchange sends snapshot first
                return;
            }
            const orderbook = this.orderbooks[symbol];
            const asks = this.safeValue (data, 'asks', []);
            const bids = this.safeValue (data, 'bids', []);
            // Apply delta updates (amount = 0 means delete the level)
            this.handleDeltas (orderbook['asks'], asks);
            this.handleDeltas (orderbook['bids'], bids);
            orderbook['nonce'] = timestamp;
            orderbook['timestamp'] = timestamp;
            orderbook['datetime'] = this.iso8601 (timestamp);
        }
        client.resolve (this.orderbooks[symbol], messageHash);
    }

    handleDeltas (bookside, deltas) {
        // Process delta updates for bids or asks
        // Each delta is [price, amount] where amount = 0 means delete
        for (let i = 0; i < deltas.length; i++) {
            const delta = deltas[i];
            const price = this.safeNumber (delta, 0);
            const amount = this.safeNumber (delta, 1);
            bookside.store (price, amount);
        }
    }

    handleTrades (client: Client, message: any) {
        //
        // Trades subscription update:
        // {
        //     "jsonrpc": "2.0",
        //     "method": "subscription",
        //     "params": {
        //         "channel": "trades.BTC-PERPETUAL.raw",
        //         "data": [
        //             {
        //                 "trade_id": "123456",
        //                 "instrument_name": "BTC-PERPETUAL",
        //                 "price": 50000.0,
        //                 "amount": 0.5,
        //                 "direction": "buy",
        //                 "timestamp": 1234567890123
        //             }
        //         ]
        //     }
        // }
        //
        const params = this.safeValue (message, 'params', {});
        const data = this.safeValue (params, 'data', []);
        const channel = this.safeString (params, 'channel');
        // Extract market ID from channel name (trades.BTC-PERPETUAL.raw → BTC-PERPETUAL)
        const parts = channel.split ('.');
        const marketId = this.safeString (parts, 1);
        const market = this.safeMarket (marketId);
        const symbol = market['symbol'];
        // Initialize trades cache if needed (should already be initialized by watchTrades)
        if (this.trades[symbol] === undefined) {
            const cacheLimit = this.safeInteger (this.options, 'tradesLimit', 1000);
            this.trades[symbol] = new ArrayCache (cacheLimit);
        }
        const tradesCache = this.trades[symbol];
        // Parse each trade using existing parseTrade() from REST implementation
        for (let i = 0; i < data.length; i++) {
            const trade = this.parseTrade (data[i], market);
            tradesCache.append (trade);
        }
        // Resolve promise with message hash
        const messageHash = 'trades::' + symbol;
        client.resolve (tradesCache, messageHash);
    }

    handleOHLCV (client: Client, message: any) {
        //
        // OHLCV (chart) subscription update:
        // {
        //     "jsonrpc": "2.0",
        //     "method": "subscription",
        //     "params": {
        //         "channel": "chart.BTC-PERPETUAL.1m",
        //         "data": {
        //             "timestamp": 1732627200000,
        //             "open": 95000.0,
        //             "high": 95100.0,
        //             "low": 94900.0,
        //             "close": 95050.0,
        //             "volume": 100.5
        //         }
        //     }
        // }
        //
        const params = this.safeValue (message, 'params', {});
        const data = this.safeValue (params, 'data', {});
        const channel = this.safeString (params, 'channel');
        // Extract market ID and timeframe from channel (chart.BTC-PERPETUAL.1m → BTC-PERPETUAL, 1m)
        const parts = channel.split ('.');
        const marketId = this.safeString (parts, 1);
        const interval = this.safeString (parts, 2);
        const market = this.safeMarket (marketId);
        const symbol = market['symbol'];
        // Parse OHLCV data: [timestamp, open, high, low, close, volume]
        const timestamp = this.safeInteger (data, 'timestamp');
        const open = this.safeNumber (data, 'open');
        const high = this.safeNumber (data, 'high');
        const low = this.safeNumber (data, 'low');
        const close = this.safeNumber (data, 'close');
        const volume = this.safeNumber (data, 'volume');
        const ohlcv = [ timestamp, open, high, low, close, volume ];
        // Initialize OHLCV cache if needed
        const timeframes = this.safeValue (this.options, 'ws', {})['timeframes'];
        let timeframe = undefined;
        // Find CCXT timeframe that maps to this interval
        const timeframeKeys = Object.keys (timeframes);
        for (let i = 0; i < timeframeKeys.length; i++) {
            const tf = timeframeKeys[i];
            if (timeframes[tf] === interval) {
                timeframe = tf;
                break;
            }
        }
        if (timeframe === undefined) {
            timeframe = interval; // Fallback to interval if not found
        }
        const messageHash = 'ohlcv::' + symbol + '::' + timeframe;
        if (!(symbol in this.ohlcvs)) {
            this.ohlcvs[symbol] = {};
        }
        if (!(timeframe in this.ohlcvs[symbol])) {
            const limit = this.safeInteger (this.options, 'OHLCVLimit', 1000);
            this.ohlcvs[symbol][timeframe] = new ArrayCacheByTimestamp (limit);
        }
        const stored = this.ohlcvs[symbol][timeframe];
        stored.append (ohlcv);
        client.resolve (stored, messageHash);
    }

    handleBalance (client: Client, message: any) {
        //
        // Balance (portfolio) subscription update:
        // {
        //     "jsonrpc": "2.0",
        //     "method": "subscription",
        //     "params": {
        //         "channel": "user.portfolio",
        //         "data": {
        //             "equity": 10000.0,
        //             "balance": 9500.0,
        //             "available_balance": 9000.0,
        //             "margin_used": 500.0,
        //             "unrealized_pnl": 100.0
        //         }
        //     }
        // }
        //
        // Will be implemented in Ticket 5.3.1
        const params = this.safeValue (message, 'params', {});
        const channel = this.safeString (params, 'channel');
        if (this.verbose) {
            this.log ('handleBalance: received balance update for', channel);
        }
        // TODO: Implement in Ticket 5.3.1
    }

    handleOrder (client: Client, message: any) {
        //
        // Order subscription update:
        // {
        //     "jsonrpc": "2.0",
        //     "method": "subscription",
        //     "params": {
        //         "channel": "user.orders.BTC-PERPETUAL",
        //         "data": {
        //             "order_id": "123456",
        //             "instrument_name": "BTC-PERPETUAL",
        //             "order_type": "limit",
        //             "side": "buy",
        //             "price": 50000.0,
        //             "amount": 1.0,
        //             "filled": 0.5,
        //             "status": "partially_filled",
        //             "timestamp": 1234567890
        //         }
        //     }
        // }
        //
        // Will be implemented in Ticket 5.3.2
        const params = this.safeValue (message, 'params', {});
        const channel = this.safeString (params, 'channel');
        if (this.verbose) {
            this.log ('handleOrder: received order update for', channel);
        }
        // TODO: Implement in Ticket 5.3.2
    }

    handleMyTrade (client: Client, message: any) {
        //
        // User trade subscription update:
        // {
        //     "jsonrpc": "2.0",
        //     "method": "subscription",
        //     "params": {
        //         "channel": "user.trades.BTC-PERPETUAL",
        //         "data": {
        //             "trade_id": "789012",
        //             "order_id": "123456",
        //             "instrument_name": "BTC-PERPETUAL",
        //             "side": "buy",
        //             "price": 50000.0,
        //             "amount": 0.5,
        //             "fee": 0.25,
        //             "timestamp": 1234567890
        //         }
        //     }
        // }
        //
        // Will be implemented in Ticket 5.3.3
        const params = this.safeValue (message, 'params', {});
        const channel = this.safeString (params, 'channel');
        if (this.verbose) {
            this.log ('handleMyTrade: received user trade update for', channel);
        }
        // TODO: Implement in Ticket 5.3.3
    }
}
