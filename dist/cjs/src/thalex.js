'use strict';

Object.defineProperty(exports, '__esModule', { value: true });

var thalex$1 = require('./abstract/thalex.js');
var Precise = require('./base/Precise.js');
var number = require('./base/functions/number.js');
var errors = require('./base/errors.js');

// ----------------------------------------------------------------------------
/**
 * @class thalex
 * @augments Exchange
 */
class thalex extends thalex$1["default"] {
    describe() {
        return this.deepExtend(super.describe(), {
            'id': 'thalex',
            'name': 'THALEX',
            'countries': ['CH'],
            'rateLimit': 1000,
            'version': 'v2',
            'certified': false,
            'pro': true,
            'has': {
                'CORS': undefined,
                'spot': false,
                'margin': false,
                'swap': true,
                'future': true,
                'option': true,
                'cancelAllOrders': true,
                'cancelOrder': true,
                'createOrder': true,
                'fetchBalance': true,
                'fetchClosedOrders': true,
                'fetchCurrencies': false,
                'fetchDeposits': false,
                'fetchFundingHistory': false,
                'fetchFundingRate': false,
                'fetchFundingRates': false,
                'fetchIndexOHLCV': true,
                'fetchMarkets': true,
                'fetchMarkOHLCV': true,
                'fetchMyTrades': true,
                'fetchOHLCV': true,
                'fetchOpenOrders': true,
                'fetchOrder': false,
                'fetchOrderBook': true,
                'fetchOrders': false,
                'fetchPosition': false,
                'fetchPositions': false,
                'fetchTicker': true,
                'fetchTickers': false,
                'fetchTime': false,
                'fetchTrades': false,
                'fetchTradingFee': false,
                'fetchTradingFees': false,
                'fetchTransactions': false,
                'fetchWithdrawals': false,
                'ws': true,
            },
            'timeframes': {
                '1m': '1m',
                '5m': '5m',
                '15m': '15m',
                '30m': '30m',
                '1h': '1h',
                '1d': '1d',
                '1w': '1w',
            },
            'urls': {
                'logo': 'https://thalex.com/images/thalex-logo.svg',
                'api': {
                    'rest': 'https://thalex.com/api/v2',
                    'ws': 'wss://thalex.com/ws/api/v2',
                },
                'test': {
                    'rest': 'https://testnet.thalex.com/api/v2',
                    'ws': 'wss://testnet.thalex.com/ws/api/v2',
                },
                'www': 'https://thalex.com',
                'doc': [
                    'https://thalex.com/docs/',
                    'https://support.thalex.com/hc/en-us/categories/6993895298321-API',
                ],
                'fees': 'https://thalex.com/fees',
            },
            'api': {
                'public': {
                    'get': {
                        'public/mark_price_historical_data': 1,
                        'public/index_price_historical_data': 1,
                        'instruments': 1,
                        'ticker': 1,
                        'book': 1,
                    },
                },
                'private': {
                    'get': {
                        'portfolio': 1,
                        'open_orders': 1,
                        'order_history': 1,
                        'trade_history': 1,
                    },
                    'post': {
                        'buy': 1,
                        'sell': 1,
                        'cancel': 1,
                        'cancel_all': 1,
                    },
                },
            },
            'fees': {
                'trading': {
                    'tierBased': false,
                    'percentage': true,
                    'maker': this.parseNumber('0.0002'),
                    'taker': this.parseNumber('0.0005'), // 0.05%
                },
            },
            'precisionMode': number.TICK_SIZE,
            'exceptions': {
                'exact': {
                    'invalid_token': errors.AuthenticationError,
                    'invalid_signature': errors.AuthenticationError,
                    'invalid_api_key': errors.AuthenticationError,
                    'insufficient_funds': errors.InsufficientFunds,
                    'invalid_order': errors.InvalidOrder,
                    'order_not_found': errors.OrderNotFound,
                    'permission_denied': errors.PermissionDenied,
                },
                'broad': {
                    'insufficient': errors.InsufficientFunds,
                    'invalid': errors.BadRequest,
                },
            },
            'options': {
                'defaultType': 'swap',
                'networks': {
                    'mainnet': {
                        'rest': 'https://thalex.com/api/v2',
                        'ws': 'wss://thalex.com/ws/api/v2',
                    },
                    'testnet': {
                        'rest': 'https://testnet.thalex.com/api/v2',
                        'ws': 'wss://testnet.thalex.com/ws/api/v2',
                    },
                },
                'defaultNetwork': 'mainnet',
            },
            'commonCurrencies': {
                'BTC': 'BTCUSD',
                'ETH': 'ETHUSD',
            },
        });
    }
    /**
     * @method
     * @name thalex#fetchMarkets
     * @description retrieves data on all markets for thalex
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {object[]} an array of objects representing market data
     */
    async fetchMarkets(params = {}) {
        /**
         * WebSocket method: public/instruments
         * Returns list of all available instruments
         */
        const response = await this.publicGetInstruments(params);
        //
        //     [
        //         {
        //             "instrument_name": "BTC-PERPETUAL",
        //             "product": "PBTCUSD",
        //             "tick_size": 1,
        //             "volume_tick_size": 0.0001,
        //             "min_order_amount": 0.0001,
        //             "underlying": "BTCUSD",
        //             "type": "perpetual",
        //             "base_currency": "USD",
        //             "create_time": 1634567890.123456
        //         },
        //         ...
        //     ]
        //
        return this.parseMarkets(response);
    }
    parseMarkets(markets) {
        const result = [];
        for (let i = 0; i < markets.length; i++) {
            result.push(this.parseMarket(markets[i]));
        }
        return result;
    }
    parseMarket(market) {
        //
        //     {
        //         "instrument_name": "BTC-PERPETUAL",
        //         "product": "PBTCUSD",
        //         "tick_size": 1,
        //         "volume_tick_size": 0.0001,
        //         "min_order_amount": 0.0001,
        //         "underlying": "BTCUSD",
        //         "type": "perpetual",
        //         "base_currency": "USD",
        //         "create_time": 1634567890.123456
        //     }
        //
        const id = this.safeString(market, 'instrument_name');
        const rawType = this.safeString(market, 'type'); // perpetual, future, option, combination
        // Map THALEX types to CCXT MarketType
        let type = undefined;
        if (rawType === 'perpetual') {
            type = 'swap';
        }
        else if (rawType === 'future') {
            type = 'future';
        }
        else if (rawType === 'option') {
            type = 'option';
        }
        const underlying = this.safeString(market, 'underlying');
        const baseCurrency = this.safeString(market, 'base_currency');
        let base = undefined;
        const quote = baseCurrency;
        const settle = baseCurrency;
        // Parse underlying (e.g., BTCUSD -> BTC/USD)
        if (underlying !== undefined) {
            if (underlying.endsWith('USD')) {
                base = underlying.replace('USD', '');
            }
            else if (underlying.endsWith('USDT')) {
                base = underlying.replace('USDT', '');
            }
            else {
                base = underlying;
            }
        }
        const symbol = this.safeSymbol(undefined, market, undefined, '/');
        let expiry = undefined;
        let strike = undefined;
        let optionType = undefined;
        if (rawType === 'future') {
            expiry = this.safeInteger(market, 'expiration_timestamp');
        }
        else if (rawType === 'option') {
            expiry = this.safeInteger(market, 'expiration_timestamp');
            strike = this.safeString(market, 'strike_price');
            optionType = this.safeString(market, 'option_type'); // call or put
        }
        const tickSize = this.safeString(market, 'tick_size');
        const volumeTickSize = this.safeString(market, 'volume_tick_size');
        const minAmount = this.safeString(market, 'min_order_amount');
        return {
            'id': id,
            'symbol': symbol,
            'base': base,
            'quote': quote,
            'settle': settle,
            'baseId': base,
            'quoteId': quote,
            'settleId': settle,
            'type': type,
            'spot': false,
            'margin': false,
            'swap': rawType === 'perpetual',
            'future': rawType === 'future',
            'option': rawType === 'option',
            'active': true,
            'contract': true,
            'linear': true,
            'inverse': false,
            'contractSize': undefined,
            'expiry': expiry,
            'expiryDatetime': this.iso8601(expiry),
            'strike': strike,
            'optionType': optionType,
            'precision': {
                'amount': this.parseNumber(volumeTickSize),
                'price': this.parseNumber(tickSize),
            },
            'limits': {
                'leverage': {
                    'min': undefined,
                    'max': undefined,
                },
                'amount': {
                    'min': this.parseNumber(minAmount),
                    'max': undefined,
                },
                'price': {
                    'min': this.parseNumber(tickSize),
                    'max': undefined,
                },
                'cost': {
                    'min': undefined,
                    'max': undefined,
                },
            },
            'created': undefined,
            'info': market,
        };
    }
    /**
     * @method
     * @name thalex#fetchTicker
     * @description fetches a price ticker, a statistical calculation with the information calculated over the past 24 hours for a specific market
     * @param {string} symbol unified symbol of the market to fetch the ticker for
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {object} a [ticker structure]{@link https://docs.ccxt.com/#/?id=ticker-structure}
     */
    async fetchTicker(symbol, params = {}) {
        /**
         * WebSocket method: public/ticker
         * Returns ticker data for a specific instrument
         */
        await this.loadMarkets();
        const market = this.market(symbol);
        const request = {
            'instrument_name': market['id'],
        };
        const response = await this.publicGetTicker(this.extend(request, params));
        //
        //     {
        //         "instrument_name": "BTC-PERPETUAL",
        //         "mark_price": 86758.75052049146,
        //         "mark_timestamp": 1763921592.302525,
        //         "best_bid_price": 86751,
        //         "best_bid_amount": 0.0162,
        //         "best_ask_price": 86772,
        //         "best_ask_amount": 0.0107,
        //         "last_price": 86876,
        //         "volume_24h": 29.8296,
        //         "high_price_24h": 87430.0,
        //         "low_price_24h": 84334.0,
        //         "change_24h": 2288.5952381,
        //         "funding_rate": 0.00010869565,
        //         ...
        //     }
        //
        return this.parseTicker(response, market);
    }
    parseTicker(ticker, market = undefined) {
        //
        //     {
        //         "instrument_name": "BTC-PERPETUAL",
        //         "mark_price": 86758.75052049146,
        //         "mark_timestamp": 1763921592.302525,
        //         "best_bid_price": 86751,
        //         "best_bid_amount": 0.0162,
        //         "best_ask_price": 86772,
        //         "best_ask_amount": 0.0107,
        //         "last_price": 86876,
        //         "volume_24h": 29.8296,
        //         "high_price_24h": 87430.0,
        //         "low_price_24h": 84334.0,
        //         "change_24h": 2288.5952381,
        //         ...
        //     }
        //
        const timestamp = this.safeTimestamp(ticker, 'mark_timestamp');
        const marketId = this.safeString(ticker, 'instrument_name');
        const symbol = this.safeSymbol(marketId, market);
        const last = this.safeString(ticker, 'last_price');
        const high = this.safeString(ticker, 'high_price_24h');
        const low = this.safeString(ticker, 'low_price_24h');
        const bid = this.safeString(ticker, 'best_bid_price');
        const bidVolume = this.safeString(ticker, 'best_bid_amount');
        const ask = this.safeString(ticker, 'best_ask_price');
        const askVolume = this.safeString(ticker, 'best_ask_amount');
        const baseVolume = this.safeString(ticker, 'volume_24h');
        const change = this.safeString(ticker, 'change_24h');
        const percentage = (change !== undefined && last !== undefined) ? Precise["default"].stringDiv(Precise["default"].stringMul(change, '100'), last) : undefined;
        return this.safeTicker({
            'symbol': symbol,
            'timestamp': timestamp,
            'datetime': this.iso8601(timestamp),
            'high': high,
            'low': low,
            'bid': bid,
            'bidVolume': bidVolume,
            'ask': ask,
            'askVolume': askVolume,
            'vwap': undefined,
            'open': undefined,
            'close': last,
            'last': last,
            'previousClose': undefined,
            'change': change,
            'percentage': percentage,
            'average': undefined,
            'baseVolume': baseVolume,
            'quoteVolume': undefined,
            'info': ticker,
        }, market);
    }
    /**
     * @method
     * @name thalex#fetchOrderBook
     * @description fetches information on open orders with bid (buy) and ask (sell) prices, volumes and other data
     * @param {string} symbol unified symbol of the market to fetch the order book for
     * @param {int} [limit] the maximum amount of order book entries to return
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {object} A dictionary of [order book structures]{@link https://docs.ccxt.com/#/?id=order-book-structure} indexed by market symbols
     */
    async fetchOrderBook(symbol, limit = undefined, params = {}) {
        /**
         * WebSocket method: public/book
         * Returns order book for a specific instrument
         */
        await this.loadMarkets();
        const market = this.market(symbol);
        const request = {
            'instrument_name': market['id'],
        };
        const response = await this.publicGetBook(this.extend(request, params));
        //
        //     {
        //         "bids": [
        //             [86751, 0.0082, 0.0082],
        //             [86737, 1, 0],
        //             ...
        //         ],
        //         "asks": [
        //             [86772, 0.0107, 0.0107],
        //             [86773, 0.0029, 0.0029],
        //             ...
        //         ]
        //     }
        //
        const timestamp = this.milliseconds();
        return this.parseOrderBook(response, symbol, timestamp, 'bids', 'asks', 0, 1);
    }
    /**
     * @method
     * @name thalex#fetchOHLCV
     * @description fetches historical candlestick data containing the open, high, low, and close price, and the volume of a market
     * @param {string} symbol unified symbol of the market to fetch OHLCV data for
     * @param {string} timeframe the length of time each candle represents
     * @param {int} [since] timestamp in ms of the earliest candle to fetch
     * @param {int} [limit] the maximum amount of candles to fetch
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @param {string} [params.price] "mark" or "index" price type (default: "mark")
     * @returns {int[][]} A list of candles ordered as timestamp, open, high, low, close, volume
     */
    async fetchOHLCV(symbol, timeframe = '1h', since = undefined, limit = undefined, params = {}) {
        /**
         * REST method: GET /public/mark_price_historical_data
         * Returns historical OHLCV data
         */
        await this.loadMarkets();
        const market = this.market(symbol);
        const priceType = this.safeString(params, 'price', 'mark');
        params = this.omit(params, 'price');
        const request = {
            'instrument_name': market['id'],
            'resolution': this.safeString(this.timeframes, timeframe, timeframe),
        };
        if (since !== undefined) {
            request['from'] = this.parseToInt(since / 1000);
        }
        const now = this.seconds();
        if (since === undefined && limit === undefined) {
            request['from'] = now - 86400; // Default: 24 hours
            request['to'] = now;
        }
        else if (since !== undefined && limit !== undefined) {
            const duration = this.parseTimeframe(timeframe);
            request['to'] = this.parseToInt(since / 1000 + duration * limit);
        }
        else if (limit !== undefined) {
            const duration = this.parseTimeframe(timeframe);
            request['from'] = now - (duration * limit);
            request['to'] = now;
        }
        else {
            request['to'] = now;
        }
        let response = undefined;
        if (priceType === 'index') {
            response = await this.publicGetPublicIndexPriceHistoricalData(this.extend(request, params));
        }
        else {
            response = await this.publicGetPublicMarkPriceHistoricalData(this.extend(request, params));
        }
        //
        //     [
        //         [1634567890000, 60000, 61000, 59500, 60500, 123.45, 60250],
        //         [1634571490000, 60500, 61500, 60000, 61000, 234.56, 60750],
        //         ...
        //     ]
        //
        return this.parseOHLCVs(response, market, timeframe, since, limit);
    }
    parseOHLCV(ohlcv, market = undefined) {
        //
        //     [1634567890000, 60000, 61000, 59500, 60500, 123.45, 60250]
        //     [timestamp, open, high, low, close, funding_payment, top_of_book]
        //
        return [
            this.safeInteger(ohlcv, 0),
            this.safeNumber(ohlcv, 1),
            this.safeNumber(ohlcv, 2),
            this.safeNumber(ohlcv, 3),
            this.safeNumber(ohlcv, 4),
            undefined, // volume (not provided)
        ];
    }
    /**
     * @method
     * @name thalex#fetchBalance
     * @description query for balance and get the amount of funds available for trading or funds locked in orders
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {object} a [balance structure]{@link https://docs.ccxt.com/#/?id=balance-structure}
     */
    async fetchBalance(params = {}) {
        /**
         * WebSocket method: private/portfolio
         * Returns account balance and positions
         */
        await this.loadMarkets();
        const response = await this.privateGetPortfolio(params);
        return this.parseBalance(response);
    }
    parseBalance(response) {
        const result = {
            'info': response,
            'timestamp': undefined,
            'datetime': undefined,
        };
        // THALEX returns portfolio in a specific format
        // Implementation depends on actual response structure
        return this.safeBalance(result);
    }
    /**
     * @method
     * @name thalex#createOrder
     * @description create a trade order
     * @param {string} symbol unified symbol of the market to create an order in
     * @param {string} type 'market' or 'limit'
     * @param {string} side 'buy' or 'sell'
     * @param {float} amount how much of currency you want to trade in units of base currency
     * @param {float} [price] the price at which the order is to be fulfilled, in units of the quote currency, ignored in market orders
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {object} an [order structure]{@link https://docs.ccxt.com/#/?id=order-structure}
     */
    async createOrder(symbol, type, side, amount, price = undefined, params = {}) {
        /**
         * WebSocket method: private/buy or private/sell
         * Creates a new order
         */
        await this.loadMarkets();
        const market = this.market(symbol);
        const request = {
            'instrument_name': market['id'],
            'amount': this.amountToPrecision(symbol, amount),
        };
        if (type === 'limit') {
            if (price === undefined) {
                throw new errors.ArgumentsRequired(this.id + ' createOrder() requires a price argument for limit orders');
            }
            request['price'] = this.priceToPrecision(symbol, price);
        }
        else if (type === 'market') {
            request['order_type'] = 'market';
        }
        let response = undefined;
        if (side === 'buy') {
            response = await this.privatePostBuy(this.extend(request, params));
        }
        else {
            response = await this.privatePostSell(this.extend(request, params));
        }
        return this.parseOrder(response, market);
    }
    /**
     * @method
     * @name thalex#cancelOrder
     * @description cancels an open order
     * @param {string} id order id
     * @param {string} symbol unified symbol of the market the order was made in
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {object} An [order structure]{@link https://docs.ccxt.com/#/?id=order-structure}
     */
    async cancelOrder(id, symbol = undefined, params = {}) {
        /**
         * WebSocket method: private/cancel
         * Cancels an existing order
         */
        if (symbol === undefined) {
            throw new errors.ArgumentsRequired(this.id + ' cancelOrder() requires a symbol argument');
        }
        await this.loadMarkets();
        const market = this.market(symbol);
        const request = {
            'order_id': id,
        };
        const response = await this.privatePostCancel(this.extend(request, params));
        return this.parseOrder(response, market);
    }
    /**
     * @method
     * @name thalex#cancelAllOrders
     * @description cancel all open orders
     * @param {string} symbol unified market symbol, only orders in the market of this symbol are cancelled when symbol is not undefined
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {object[]} a list of [order structures]{@link https://docs.ccxt.com/#/?id=order-structure}
     */
    async cancelAllOrders(symbol = undefined, params = {}) {
        /**
         * WebSocket method: private/cancel_all
         * Cancels all open orders
         */
        await this.loadMarkets();
        const request = {};
        if (symbol !== undefined) {
            const market = this.market(symbol);
            request['instrument_name'] = market['id'];
        }
        const response = await this.privatePostCancelAll(this.extend(request, params));
        return this.parseOrders(response);
    }
    /**
     * @method
     * @name thalex#fetchOpenOrders
     * @description fetch all unfilled currently open orders
     * @param {string} symbol unified market symbol
     * @param {int} [since] the earliest time in ms to fetch open orders for
     * @param {int} [limit] the maximum number of  open orders structures to retrieve
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {Order[]} a list of [order structures]{@link https://docs.ccxt.com/#/?id=order-structure}
     */
    async fetchOpenOrders(symbol = undefined, since = undefined, limit = undefined, params = {}) {
        /**
         * WebSocket method: private/open_orders
         * Returns all open orders
         */
        await this.loadMarkets();
        const request = {};
        let market = undefined;
        if (symbol !== undefined) {
            market = this.market(symbol);
            request['instrument_name'] = market['id'];
        }
        const response = await this.privateGetOpenOrders(this.extend(request, params));
        return this.parseOrders(response, market, since, limit);
    }
    /**
     * @method
     * @name thalex#fetchClosedOrders
     * @description fetches information on multiple closed orders made by the user
     * @param {string} symbol unified market symbol of the market orders were made in
     * @param {int} [since] the earliest time in ms to fetch orders for
     * @param {int} [limit] the maximum number of order structures to retrieve
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {Order[]} a list of [order structures]{@link https://docs.ccxt.com/#/?id=order-structure}
     */
    async fetchClosedOrders(symbol = undefined, since = undefined, limit = undefined, params = {}) {
        /**
         * WebSocket method: private/order_history
         * Returns historical orders
         */
        await this.loadMarkets();
        const request = {};
        let market = undefined;
        if (symbol !== undefined) {
            market = this.market(symbol);
            request['instrument_name'] = market['id'];
        }
        const response = await this.privateGetOrderHistory(this.extend(request, params));
        return this.parseOrders(response, market, since, limit);
    }
    /**
     * @method
     * @name thalex#fetchMyTrades
     * @description fetch all trades made by the user
     * @param {string} symbol unified market symbol
     * @param {int} [since] the earliest time in ms to fetch trades for
     * @param {int} [limit] the maximum number of trades structures to retrieve
     * @param {object} [params] extra parameters specific to the exchange API endpoint
     * @returns {Trade[]} a list of [trade structures]{@link https://docs.ccxt.com/#/?id=trade-structure}
     */
    async fetchMyTrades(symbol = undefined, since = undefined, limit = undefined, params = {}) {
        /**
         * WebSocket method: private/trade_history
         * Returns trade history
         */
        await this.loadMarkets();
        const request = {};
        let market = undefined;
        if (symbol !== undefined) {
            market = this.market(symbol);
            request['instrument_name'] = market['id'];
        }
        const response = await this.privateGetTradeHistory(this.extend(request, params));
        return this.parseTrades(response, market, since, limit);
    }
    parseOrder(order, market = undefined) {
        // Implementation depends on actual response structure
        const id = this.safeString(order, 'order_id');
        const timestamp = this.safeTimestamp(order, 'timestamp');
        const marketId = this.safeString(order, 'instrument_name');
        const symbol = this.safeSymbol(marketId, market);
        const side = this.safeString(order, 'direction');
        const type = this.safeString(order, 'order_type');
        const price = this.safeString(order, 'price');
        const amount = this.safeString(order, 'amount');
        const filled = this.safeString(order, 'filled_amount');
        const status = this.safeString(order, 'order_state');
        return this.safeOrder({
            'id': id,
            'clientOrderId': undefined,
            'timestamp': timestamp,
            'datetime': this.iso8601(timestamp),
            'lastTradeTimestamp': undefined,
            'status': status,
            'symbol': symbol,
            'type': type,
            'timeInForce': undefined,
            'postOnly': undefined,
            'side': side,
            'price': price,
            'stopPrice': undefined,
            'triggerPrice': undefined,
            'amount': amount,
            'filled': filled,
            'remaining': undefined,
            'cost': undefined,
            'average': undefined,
            'fee': undefined,
            'trades': undefined,
            'info': order,
        }, market);
    }
    parseOrders(orders, market = undefined, since = undefined, limit = undefined) {
        const result = [];
        for (let i = 0; i < orders.length; i++) {
            result.push(this.parseOrder(orders[i], market));
        }
        return this.filterBySinceLimit(result, since, limit);
    }
    parseTrade(trade, market = undefined) {
        // Implementation depends on actual response structure
        const id = this.safeString(trade, 'trade_id');
        const orderId = this.safeString(trade, 'order_id');
        const timestamp = this.safeTimestamp(trade, 'timestamp');
        const marketId = this.safeString(trade, 'instrument_name');
        const symbol = this.safeSymbol(marketId, market);
        const side = this.safeString(trade, 'direction');
        const price = this.safeString(trade, 'price');
        const amount = this.safeString(trade, 'amount');
        return this.safeTrade({
            'id': id,
            'order': orderId,
            'timestamp': timestamp,
            'datetime': this.iso8601(timestamp),
            'symbol': symbol,
            'type': undefined,
            'side': side,
            'takerOrMaker': undefined,
            'price': price,
            'amount': amount,
            'cost': undefined,
            'fee': undefined,
            'info': trade,
        }, market);
    }
    parseTrades(trades, market = undefined, since = undefined, limit = undefined) {
        const result = [];
        for (let i = 0; i < trades.length; i++) {
            result.push(this.parseTrade(trades[i], market));
        }
        return this.filterBySinceLimit(result, since, limit);
    }
    sign(path, api = 'public', method = 'GET', params = {}, headers = undefined, body = undefined) {
        let url = this.urls['api']['rest'];
        url += '/' + path;
        if (api === 'public') {
            if (Object.keys(params).length) {
                url += '?' + this.urlencode(params);
            }
        }
        else if (api === 'private') {
            this.checkRequiredCredentials();
            // JWT authentication will be implemented here
            // For WebSocket methods, this is handled differently
        }
        return { 'url': url, 'method': method, 'body': body, 'headers': headers };
    }
    handleErrors(code, reason, url, method, headers, body, response, requestHeaders, requestBody) {
        if (response === undefined) {
            return undefined;
        }
        const error = this.safeValue(response, 'error');
        if (error !== undefined) {
            const errorCode = this.safeString(error, 'code');
            const errorMessage = this.safeString(error, 'message');
            const feedback = this.id + ' ' + errorMessage;
            this.throwExactlyMatchedException(this.exceptions['exact'], errorCode, feedback);
            this.throwBroadlyMatchedException(this.exceptions['broad'], errorMessage, feedback);
            throw new errors.ExchangeError(feedback);
        }
        return undefined;
    }
}

exports["default"] = thalex;
