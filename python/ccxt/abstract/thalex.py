from ccxt.base.types import Entry


class ImplicitAPI:
    public_get_public_mark_price_historical_data = publicGetPublicMarkPriceHistoricalData = Entry('public/mark_price_historical_data', 'public', 'GET', {'cost': 1})
    public_get_public_index_price_historical_data = publicGetPublicIndexPriceHistoricalData = Entry('public/index_price_historical_data', 'public', 'GET', {'cost': 1})
    public_get_instruments = publicGetInstruments = Entry('instruments', 'public', 'GET', {'cost': 1})
    public_get_ticker = publicGetTicker = Entry('ticker', 'public', 'GET', {'cost': 1})
    public_get_book = publicGetBook = Entry('book', 'public', 'GET', {'cost': 1})
    private_get_portfolio = privateGetPortfolio = Entry('portfolio', 'private', 'GET', {'cost': 1})
    private_get_open_orders = privateGetOpenOrders = Entry('open_orders', 'private', 'GET', {'cost': 1})
    private_get_order_history = privateGetOrderHistory = Entry('order_history', 'private', 'GET', {'cost': 1})
    private_get_trade_history = privateGetTradeHistory = Entry('trade_history', 'private', 'GET', {'cost': 1})
    private_post_buy = privatePostBuy = Entry('buy', 'private', 'POST', {'cost': 1})
    private_post_sell = privatePostSell = Entry('sell', 'private', 'POST', {'cost': 1})
    private_post_cancel = privatePostCancel = Entry('cancel', 'private', 'POST', {'cost': 1})
    private_post_cancel_all = privatePostCancelAll = Entry('cancel_all', 'private', 'POST', {'cost': 1})
