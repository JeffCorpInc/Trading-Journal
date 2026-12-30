using System;
using System.Collections.Generic;
using System.Globalization;
using System.Net.Http;
using System.Text;
using cAlgo.API;

namespace cAlgo.Robots
{
    [Robot(TimeZone = TimeZones.UTC, AccessRights = AccessRights.FullAccess)]
    public class TradeJournalSync : Robot
    {
        [Parameter("Webhook URL", DefaultValue = "http://127.0.0.1:3456/api/sync/webhook")]
        public string WebhookUrl { get; set; }

        [Parameter("Journal Account ID", DefaultValue = "__ACCOUNT_ID__")]
        public string JournalAccountId { get; set; }

        [Parameter("Sync Past Days On Start", DefaultValue = 30, MinValue = 0, MaxValue = 365)]
        public int SyncHistoryDays { get; set; }

        [Parameter("Sync Live Closes", DefaultValue = true)]
        public bool SyncLiveCloses { get; set; }

        [Parameter("Auto Catch-Up Interval (sec)", DefaultValue = 60, MinValue = 0, MaxValue = 3600)]
        public int CatchUpIntervalSeconds { get; set; }

        private static readonly HttpClient _http = new HttpClient { Timeout = TimeSpan.FromSeconds(5) };
        private readonly Dictionary<long, double> _initialSlCache = new Dictionary<long, double>();
        private double _lastSyncedBalance = -1;
        private int _lastHistoryCount = -1;
        private bool _lastSyncOk = false;

        protected override void OnStart()
        {
            Print("[TradeJournalSync v1.30] Connected -> {0} (Account: {1})", WebhookUrl, JournalAccountId);
            _lastSyncOk = SendAccountHandshake();

            // Cache initial SL for any already open positions
            foreach (var pos in Positions)
            {
                if (pos.StopLoss.HasValue && pos.StopLoss.Value > 0)
                    _initialSlCache[pos.Id] = pos.StopLoss.Value;
            }

            Positions.Opened += OnPositionOpened;
            Positions.Modified += OnPositionModified;
            Positions.Closed += OnPositionClosed;

            if (_lastSyncOk && SyncHistoryDays > 0)
            {
                _lastSyncOk = SyncRecentHistory();
            }

            if (CatchUpIntervalSeconds > 0)
            {
                Timer.Start(CatchUpIntervalSeconds);
            }
        }

        // Periodic catch-up: automatically syncs missed trades & live balance when journal comes online
        protected override void OnTimer()
        {
            bool balChanged = Math.Abs(Account.Balance - _lastSyncedBalance) >= 0.01;
            bool histChanged = History.Count != _lastHistoryCount;

            if (!_lastSyncOk || balChanged || histChanged)
            {
                bool ok = SendAccountHandshake();
                if (ok && (!_lastSyncOk || histChanged) && SyncHistoryDays > 0)
                {
                    ok = SyncRecentHistory();
                }
                _lastSyncOk = ok;
            }
        }

        private void OnPositionOpened(PositionOpenedEventArgs args)
        {
            if (args.Position.StopLoss.HasValue && args.Position.StopLoss.Value > 0)
                _initialSlCache[args.Position.Id] = args.Position.StopLoss.Value;
        }

        private void OnPositionModified(PositionModifiedEventArgs args)
        {
            // Only cache if SL wasn't set at entry (never overwrite original SL on BE move)
            if (!_initialSlCache.ContainsKey(args.Position.Id) &&
                args.Position.StopLoss.HasValue && args.Position.StopLoss.Value > 0)
            {
                _initialSlCache[args.Position.Id] = args.Position.StopLoss.Value;
            }
        }

        private void OnPositionClosed(PositionClosedEventArgs args)
        {
            if (!SyncLiveCloses) return;
            var pos = args.Position;
            double initialSl = _initialSlCache.ContainsKey(pos.Id)
                ? _initialSlCache[pos.Id]
                : (pos.StopLoss ?? 0);

            // Aggregate all partials for this PositionId from History when available
            if (SyncPositionFromHistory(pos.Id, initialSl, pos.StopLoss ?? 0, pos.TakeProfit ?? 0))
            {
                _lastHistoryCount = History.Count;
                _lastSyncedBalance = Account.Balance;
                _lastSyncOk = true;
                return;
            }

            var sym = Symbols.GetSymbol(pos.SymbolName);
            double lots = sym != null ? sym.VolumeInUnitsToQuantity(pos.VolumeInUnits) : pos.VolumeInUnits;

            _lastSyncOk = SendPayload(
                ticketId: "CT-" + pos.Id,
                symbol: pos.SymbolName,
                side: pos.TradeType == TradeType.Buy ? "Long" : "Short",
                openTime: pos.EntryTime,
                closeTime: Server.TimeInUtc,
                entryPrice: pos.EntryPrice,
                exitPrice: pos.TradeType == TradeType.Buy ? sym.Bid : sym.Ask,
                initialSl: initialSl,
                slPrice: pos.StopLoss ?? 0,
                tpPrice: pos.TakeProfit ?? 0,
                volume: lots,
                profit: pos.GrossProfit,
                commission: pos.Commissions,
                swap: pos.Swap
            );
            if (_lastSyncOk)
            {
                _lastHistoryCount = History.Count;
                _lastSyncedBalance = Account.Balance;
            }
        }

        private bool SyncPositionFromHistory(long positionId, double initialSl, double slPrice, double tpPrice)
        {
            var deals = new List<HistoricalTrade>();
            foreach (var h in History)
            {
                if (h.PositionId == positionId) deals.Add(h);
            }
            if (deals.Count == 0) return false;
            return SendAggregatedPosition(deals, initialSl, slPrice, tpPrice);
        }

        private bool SyncRecentHistory()
        {
            DateTime cutoff = Server.TimeInUtc.AddDays(-SyncHistoryDays);
            var byPos = new Dictionary<long, List<HistoricalTrade>>();

            foreach (var trade in History)
            {
                if (trade.ClosingTime < cutoff) continue;
                if (!byPos.ContainsKey(trade.PositionId))
                    byPos[trade.PositionId] = new List<HistoricalTrade>();
                byPos[trade.PositionId].Add(trade);
            }

            bool allOk = true;
            foreach (var kv in byPos)
            {
                double initSl = _initialSlCache.ContainsKey(kv.Key) ? _initialSlCache[kv.Key] : 0;
                if (!SendAggregatedPosition(kv.Value, initSl, 0, 0))
                {
                    allOk = false;
                    break; // Stop this cycle if journal server is offline
                }
            }

            if (allOk)
            {
                _lastHistoryCount = History.Count;
                _lastSyncedBalance = Account.Balance;
                Print("[TradeJournalSync] Historical sync checked {0} positions.", byPos.Count);
            }
            return allOk;
        }

        private bool SendAggregatedPosition(List<HistoricalTrade> deals, double initialSl, double slPrice, double tpPrice)
        {
            var first = deals[0];
            var sym = Symbols.GetSymbol(first.SymbolName);

            DateTime openTime = first.EntryTime;
            DateTime closeTime = first.ClosingTime;
            double totalUnits = 0;
            double weightedClose = 0;
            double grossProfit = 0;
            double commission = 0;
            double swap = 0;

            foreach (var d in deals)
            {
                if (d.EntryTime < openTime) openTime = d.EntryTime;
                if (d.ClosingTime > closeTime) closeTime = d.ClosingTime;
                totalUnits += d.VolumeInUnits;
                weightedClose += d.ClosingPrice * d.VolumeInUnits;
                grossProfit += d.GrossProfit;
                commission += d.Commissions;
                swap += d.Swap;
            }

            double exitPrice = totalUnits > 0 ? weightedClose / totalUnits : first.ClosingPrice;
            double lots = sym != null ? sym.VolumeInUnitsToQuantity(totalUnits) : totalUnits;

            return SendPayload(
                ticketId: "CT-" + first.PositionId,
                symbol: first.SymbolName,
                side: first.TradeType == TradeType.Buy ? "Long" : "Short",
                openTime: openTime,
                closeTime: closeTime,
                entryPrice: first.EntryPrice,
                exitPrice: exitPrice,
                initialSl: initialSl,
                slPrice: slPrice,
                tpPrice: tpPrice,
                volume: lots,
                profit: grossProfit,
                commission: commission,
                swap: swap
            );
        }

        private bool SendAccountHandshake()
        {
            try
            {
                var inv = CultureInfo.InvariantCulture;
                string json = string.Format(inv,
                    "{{\"platform\":\"ctrader\",\"accountId\":\"{0}\",\"accountLogin\":\"{1}\",\"brokerName\":\"{2}\",\"isDemo\":{3},\"accountBalance\":{4:F2},\"trades\":[]}}",
                    Escape(JournalAccountId),
                    Account.Number,
                    Escape(Account.BrokerName),
                    Account.IsLive ? "false" : "true",
                    Account.Balance
                );
                var content = new StringContent(json, Encoding.UTF8, "application/json");
                var response = _http.PostAsync(WebhookUrl, content).GetAwaiter().GetResult();
                if (response.IsSuccessStatusCode)
                {
                    _lastSyncedBalance = Account.Balance;
                    return true;
                }
                return false;
            }
            catch (Exception ex)
            {
                Print("[TradeJournalSync] Handshake error: {0}", ex.Message);
                return false;
            }
        }

        private bool SendPayload(string ticketId, string symbol, string side,
            DateTime openTime, DateTime closeTime,
            double entryPrice, double exitPrice, double initialSl, double slPrice, double tpPrice,
            double volume, double profit, double commission, double swap)
        {
            try
            {
                var inv = CultureInfo.InvariantCulture;
                string json = string.Format(inv,
                    "{{\"platform\":\"ctrader\",\"accountId\":\"{0}\",\"accountLogin\":\"{1}\",\"brokerName\":\"{2}\",\"isDemo\":{3},\"accountBalance\":{4:F2},\"trades\":[{{\"ticketId\":\"{5}\",\"asset\":\"{6}\",\"position\":\"{7}\",\"openTime\":\"{8}\",\"closeTime\":\"{9}\",\"entryPrice\":{10:F5},\"exitPrice\":{11:F5},\"initialSl\":{12:F5},\"slPrice\":{13:F5},\"tpPrice\":{14:F5},\"volume\":{15:F2},\"profit\":{16:F2},\"commission\":{17:F2},\"swap\":{18:F2},\"accountBalance\":{4:F2}}}]}}",
                    Escape(JournalAccountId),
                    Account.Number,
                    Escape(Account.BrokerName),
                    Account.IsLive ? "false" : "true",
                    Account.Balance,
                    Escape(ticketId),
                    Escape(symbol),
                    side,
                    openTime.ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ", inv),
                    closeTime.ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ", inv),
                    entryPrice,
                    exitPrice,
                    initialSl,
                    slPrice,
                    tpPrice,
                    volume,
                    profit,
                    commission,
                    swap
                );

                var content = new StringContent(json, Encoding.UTF8, "application/json");
                var response = _http.PostAsync(WebhookUrl, content).GetAwaiter().GetResult();
                if (response.IsSuccessStatusCode)
                {
                    Print("[TradeJournalSync] Synced {0} ({1}) Net: {2:F2}", symbol, ticketId, profit + commission + swap);
                    return true;
                }
                Print("[TradeJournalSync] HTTP {0} for {1}", (int)response.StatusCode, ticketId);
                return false;
            }
            catch (Exception ex)
            {
                Print("[TradeJournalSync] Sync error: {0}", ex.Message);
                return false;
            }
        }

        private static string Escape(string s)
        {
            return (s ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"");
        }

        protected override void OnStop()
        {
            Timer.Stop();
            Positions.Opened -= OnPositionOpened;
            Positions.Modified -= OnPositionModified;
            Positions.Closed -= OnPositionClosed;
        }
    }
}
