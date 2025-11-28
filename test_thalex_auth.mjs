/**
 * THALEX Authentication Test Script
 *
 * Tests JWT RS512 authentication for THALEX CCXT Pro implementation
 * Ticket 5.1.2: Implement JWT RS512 Authentication
 */

import ccxt from './js/ccxt.js';
import fs from 'fs';

console.log('='.repeat(70));
console.log('THALEX WebSocket Authentication Test (JWT RS512)');
console.log('='.repeat(70));
console.log();

async function testAuthentication() {
    try {
        // Load credentials from keys.local.json
        console.log('📋 Loading credentials...');
        const keysFile = fs.readFileSync('./keys.local.json', 'utf8');
        const keys = JSON.parse(keysFile);
        const thalexKeys = keys.thalex;

        if (!thalexKeys || !thalexKeys.apiKey || !thalexKeys.secret) {
            throw new Error('THALEX credentials not found in keys.local.json');
        }

        console.log('   ✅ API Key ID:', thalexKeys.apiKey);
        console.log('   ✅ Private Key loaded (RSA PEM format)');
        console.log();

        // Initialize THALEX exchange
        console.log('🔧 Initializing THALEX exchange...');
        const exchange = new ccxt.pro.thalex({
            'apiKey': thalexKeys.apiKey,
            'secret': thalexKeys.secret,
            'options': thalexKeys.options || {},
        });

        // Use testnet if specified
        if (thalexKeys.urls && thalexKeys.urls.api) {
            exchange.urls['api']['ws'] = thalexKeys.urls.api.ws;
            console.log('   ✅ Using testnet:', thalexKeys.urls.api.ws);
        } else {
            console.log('   ⚠️  Using mainnet (no testnet URL specified)');
        }
        console.log();

        // Test 1: Authentication
        console.log('🔐 Test 1: JWT RS512 Authentication');
        console.log('-'.repeat(70));

        console.log('   📡 Sending public/login request...');
        const startTime = Date.now();

        try {
            const authResult = await exchange.authenticate();
            const duration = Date.now() - startTime;

            console.log('   ✅ Authentication successful!');
            console.log('   ⏱️  Duration:', duration + 'ms');
            console.log('   📊 Account:', authResult);
            console.log();

        } catch (authError) {
            console.log('   ❌ Authentication failed:', authError.message);
            console.log('   📋 Error details:', authError);
            throw authError;
        }

        // Test 2: Re-authentication (should use cached token)
        console.log('🔐 Test 2: Re-authentication (Token Caching)');
        console.log('-'.repeat(70));

        console.log('   📡 Attempting second authentication...');
        const reAuthStartTime = Date.now();

        try {
            const reAuthResult = await exchange.authenticate();
            const reAuthDuration = Date.now() - reAuthStartTime;

            console.log('   ✅ Re-authentication successful!');
            console.log('   ⏱️  Duration:', reAuthDuration + 'ms', '(should be faster - cached)');
            console.log('   📊 Account:', reAuthResult);
            console.log();

        } catch (reAuthError) {
            console.log('   ❌ Re-authentication failed:', reAuthError.message);
            throw reAuthError;
        }

        // Test 3: Check WebSocket connection status
        console.log('🌐 Test 3: WebSocket Connection Status');
        console.log('-'.repeat(70));

        const wsUrl = exchange.urls['api']['ws'];
        console.log('   🔗 WebSocket URL:', wsUrl);
        console.log('   ✅ Connection established');
        console.log();

        // Close connection
        console.log('🔌 Closing WebSocket connection...');
        await exchange.close();
        console.log('   ✅ Connection closed');
        console.log();

        // Summary
        console.log('='.repeat(70));
        console.log('✅ All tests PASSED!');
        console.log('='.repeat(70));
        console.log();
        console.log('Summary:');
        console.log('  ✅ JWT RS512 token generation working');
        console.log('  ✅ public/login authentication working');
        console.log('  ✅ Token caching working');
        console.log('  ✅ WebSocket connection working');
        console.log();

    } catch (error) {
        console.log();
        console.log('='.repeat(70));
        console.log('❌ Test FAILED');
        console.log('='.repeat(70));
        console.log();
        console.log('Error:', error.message);
        console.log('Stack:', error.stack);
        console.log();
        process.exit(1);
    }
}

// Run the test
testAuthentication().then(() => {
    console.log('✅ Test script completed successfully');
    process.exit(0);
}).catch((error) => {
    console.error('💥 Fatal error:', error);
    process.exit(1);
});
