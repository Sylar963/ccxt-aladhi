// THALEX CCXT Live Testing Script
// Tests public and private methods with testnet API

import ccxt from './js/ccxt.js';
import fs from 'fs';

async function testPublicMethods() {
    console.log('\n=== TESTING PUBLIC METHODS (No Auth Required) ===\n');

    const exchange = new ccxt.thalex({
        'urls': {
            'api': {
                'rest': 'https://testnet.thalex.com/api/v2',
                'ws': 'wss://testnet.thalex.com/ws/api/v2'
            }
        }
    });

    try {
        // Test 1: fetchMarkets
        console.log('1. Testing fetchMarkets()...');
        const markets = await exchange.fetchMarkets();
        console.log(`   ✓ Found ${markets.length} markets`);
        if (markets.length > 0) {
            console.log(`   Sample market: ${markets[0].symbol} (${markets[0].id})`);
        }

        // Test 2: fetchTicker
        console.log('\n2. Testing fetchTicker(BTC/USD:USD)...');
        const ticker = await exchange.fetchTicker('BTC/USD:USD');
        console.log(`   ✓ Last price: ${ticker.last}`);
        console.log(`   ✓ Bid: ${ticker.bid}, Ask: ${ticker.ask}`);
        console.log(`   ✓ Timestamp: ${new Date(ticker.timestamp).toISOString()}`);

        // Test 3: fetchOrderBook
        console.log('\n3. Testing fetchOrderBook(BTC/USD:USD)...');
        const orderbook = await exchange.fetchOrderBook('BTC/USD:USD');
        console.log(`   ✓ Bids: ${orderbook.bids.length} levels`);
        console.log(`   ✓ Asks: ${orderbook.asks.length} levels`);
        if (orderbook.bids.length > 0 && orderbook.asks.length > 0) {
            console.log(`   ✓ Best bid: ${orderbook.bids[0][0]} @ ${orderbook.bids[0][1]}`);
            console.log(`   ✓ Best ask: ${orderbook.asks[0][0]} @ ${orderbook.asks[0][1]}`);
        }

        // Test 4: fetchOHLCV
        console.log('\n4. Testing fetchOHLCV(BTC/USD:USD, 1h)...');
        const ohlcv = await exchange.fetchOHLCV('BTC/USD:USD', '1h', undefined, 10);
        console.log(`   ✓ Fetched ${ohlcv.length} candles`);
        if (ohlcv.length > 0) {
            const lastCandle = ohlcv[ohlcv.length - 1];
            console.log(`   ✓ Latest candle: O=${lastCandle[1]}, H=${lastCandle[2]}, L=${lastCandle[3]}, C=${lastCandle[4]}`);
        }

        console.log('\n✅ ALL PUBLIC METHODS PASSED\n');
        return true;

    } catch (error) {
        console.error('\n❌ ERROR in public methods:', error.message);
        if (error.stack) console.error(error.stack);
        return false;
    } finally {
        await exchange.close();
    }
}

async function testPrivateMethods() {
    console.log('\n=== TESTING PRIVATE METHODS (Authentication Required) ===\n');

    // Load credentials from keys.local.json
    let credentials;
    try {
        credentials = JSON.parse(fs.readFileSync('./keys.local.json', 'utf8'))['thalex'];
    } catch (error) {
        console.error('❌ ERROR: Could not load credentials from keys.local.json');
        console.error('   Please ensure the file exists and contains THALEX credentials');
        return false;
    }

    const exchange = new ccxt.thalex({
        'apiKey': credentials.apiKey,
        'secret': credentials.secret,
        'urls': credentials.urls || {
            'api': {
                'rest': 'https://testnet.thalex.com/api/v2',
                'ws': 'wss://testnet.thalex.com/ws/api/v2'
            }
        }
    });

    try {
        // Test 5: fetchBalance
        console.log('5. Testing fetchBalance()...');
        const balance = await exchange.fetchBalance();
        console.log(`   ✓ Currencies: ${Object.keys(balance).filter(k => balance[k] && balance[k].total > 0).join(', ')}`);
        if (balance['USD']) {
            console.log(`   ✓ USD Balance - Total: ${balance['USD'].total}, Free: ${balance['USD'].free}, Used: ${balance['USD'].used}`);
        }

        // Test 6: fetchOpenOrders
        console.log('\n6. Testing fetchOpenOrders()...');
        const openOrders = await exchange.fetchOpenOrders();
        console.log(`   ✓ Open orders: ${openOrders.length}`);
        if (openOrders.length > 0) {
            console.log(`   Sample order: ${openOrders[0].symbol} ${openOrders[0].side} ${openOrders[0].amount} @ ${openOrders[0].price}`);
        }

        // Test 7: fetchClosedOrders
        console.log('\n7. Testing fetchClosedOrders()...');
        const closedOrders = await exchange.fetchClosedOrders(undefined, undefined, 10);
        console.log(`   ✓ Closed orders: ${closedOrders.length}`);

        // Test 8: fetchMyTrades
        console.log('\n8. Testing fetchMyTrades()...');
        const trades = await exchange.fetchMyTrades(undefined, undefined, 10);
        console.log(`   ✓ Trades: ${trades.length}`);

        // Test 9: createOrder (small test order)
        console.log('\n9. Testing createOrder() - SMALL TEST ORDER...');
        console.log('   Creating limit buy order for 0.001 BTC @ very low price (unlikely to fill)...');
        const order = await exchange.createOrder('BTC/USD:USD', 'limit', 'buy', 0.001, 50000);
        console.log(`   ✓ Order created: ${order.id}`);
        console.log(`   ✓ Status: ${order.status}`);
        console.log(`   ✓ Side: ${order.side}, Amount: ${order.amount}, Price: ${order.price}`);

        // Test 10: cancelOrder
        console.log('\n10. Testing cancelOrder()...');
        const canceledOrder = await exchange.cancelOrder(order.id, 'BTC/USD:USD');
        console.log(`   ✓ Order canceled: ${canceledOrder.id}`);
        console.log(`   ✓ Status: ${canceledOrder.status}`);

        console.log('\n✅ ALL PRIVATE METHODS PASSED\n');
        return true;

    } catch (error) {
        console.error('\n❌ ERROR in private methods:', error.message);
        if (error.stack) console.error(error.stack);
        return false;
    } finally {
        await exchange.close();
    }
}

async function main() {
    console.log('╔════════════════════════════════════════════════════════╗');
    console.log('║   THALEX CCXT Live Integration Test - Testnet         ║');
    console.log('╚════════════════════════════════════════════════════════╝');

    const publicSuccess = await testPublicMethods();

    if (!publicSuccess) {
        console.log('\n⚠️  PUBLIC METHODS FAILED - Skipping private methods test\n');
        process.exit(1);
    }

    const privateSuccess = await testPrivateMethods();

    if (publicSuccess && privateSuccess) {
        console.log('╔════════════════════════════════════════════════════════╗');
        console.log('║   ✅ ALL TESTS PASSED - THALEX INTEGRATION WORKING    ║');
        console.log('╚════════════════════════════════════════════════════════╝\n');
        process.exit(0);
    } else {
        console.log('\n⚠️  SOME TESTS FAILED - Please review errors above\n');
        process.exit(1);
    }
}

main();
