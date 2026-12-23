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

        private static readonly HttpClient _http = new HttpClient { Timeout = TimeSpan.FromSeconds(5) };
        private readonly Dictionary<long, double> _initialSlCache = new Dictionary<long, double>();

        protected override void OnStart()
        {
            Print("[TradeJournalSync v1.20] Connected -> {0} (Account: {1})", WebhookUrl, JournalAccountId);
            SendAccountHandshake();

            // Cache initial SL for any already open positions
            foreach (var pos in Positions)
            {
                if (pos.StopLoss.HasValue && pos.StopLoss.Value > 0)
                    _initialSlCache[pos.Id] = pos.StopLoss.Value;
            }

            Positions.Opened += OnPositionOpened;
            Positions.Modified += OnPositionModified;
            Positions.Closed += OnPositionClosed;

            if (SyncHistoryDays > 0)
            {
                DateTime cutoff = Server.TimeInUtc.AddDays(-SyncHistoryDays);
                int count = 0;
                foreach (var trade in History)
                {
                    if (trade.ClosingTime >= cutoff)
                    {
                        SendHistoricalTrade(trade);
                        count++;
                    }
                }
                Print("[TradeJournalSync] Historical sync checked {0} closed trades.", count);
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
            var sym = Symbols.GetSymbol(pos.SymbolName);
            double lots = sym != null ? sym.VolumeInUnitsToQuantity(pos.VolumeInUnits) : pos.VolumeInUnits;
            double initialSl = _initialSlCache.ContainsKey(pos.Id)
                ? _initialSlCache[pos.Id]
                : (pos.StopLoss ?? 0);

            SendPayload(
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
        }

        private void SendHistoricalTrade(HistoricalTrade trade)
        {
            var sym = Symbols.GetSymbol(trade.SymbolName);
            double lots = sym != null ? sym.VolumeInUnitsToQuantity(trade.VolumeInUnits) : trade.VolumeInUnits;

            SendPayload(
                ticketId: "CT-" + trade.PositionId,
                symbol: trade.SymbolName,
                side: trade.TradeType == TradeType.Buy ? "Long" : "Short",
                openTime: trade.EntryTime,
                closeTime: trade.ClosingTime,
                entryPrice: trade.EntryPrice,
                exitPrice: trade.ClosingPrice,
                initialSl: 0,
                slPrice: 0,
                tpPrice: 0,
                volume: lots,
                profit: trade.GrossProfit,
                commission: trade.Commissions,
                swap: trade.Swap
            );
        }

        private void SendAccountHandshake()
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
                _http.PostAsync(WebhookUrl, content).GetAwaiter().GetResult();
            }
            catch (Exception ex)
            {
                Print("[TradeJournalSync] Handshake error: {0}", ex.Message);
            }
        }

        private void SendPayload(string ticketId, string symbol, string side,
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
                }
                else
                {
                    Print("[TradeJournalSync] HTTP {0} for {1}", (int)response.StatusCode, ticketId);
                }
            }
            catch (Exception ex)
            {
                Print("[TradeJournalSync] Sync error: {0}", ex.Message);
            }
        }

        private static string Escape(string s)
        {
            return (s ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"");
        }

        protected override void OnStop()
        {
            Positions.Opened -= OnPositionOpened;
            Positions.Modified -= OnPositionModified;
            Positions.Closed -= OnPositionClosed;
        }
    }
}
