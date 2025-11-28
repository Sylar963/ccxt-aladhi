import { implicitReturnType } from '../base/types.js';
import { Exchange as _Exchange } from '../base/Exchange.js';
interface Exchange {
    publicGetPublicMarkPriceHistoricalData(params?: {}): Promise<implicitReturnType>;
    publicGetPublicIndexPriceHistoricalData(params?: {}): Promise<implicitReturnType>;
    publicGetInstruments(params?: {}): Promise<implicitReturnType>;
    publicGetTicker(params?: {}): Promise<implicitReturnType>;
    publicGetBook(params?: {}): Promise<implicitReturnType>;
    privateGetPortfolio(params?: {}): Promise<implicitReturnType>;
    privateGetOpenOrders(params?: {}): Promise<implicitReturnType>;
    privateGetOrderHistory(params?: {}): Promise<implicitReturnType>;
    privateGetTradeHistory(params?: {}): Promise<implicitReturnType>;
    privatePostBuy(params?: {}): Promise<implicitReturnType>;
    privatePostSell(params?: {}): Promise<implicitReturnType>;
    privatePostCancel(params?: {}): Promise<implicitReturnType>;
    privatePostCancelAll(params?: {}): Promise<implicitReturnType>;
}
declare abstract class Exchange extends _Exchange {
}
export default Exchange;
