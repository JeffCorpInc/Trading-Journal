//+------------------------------------------------------------------+
//|                                             TradeJournalSync.mq5 |
//|                        medhi_jaff Local Trading Terminal (100% Free) |
//+------------------------------------------------------------------+
#property copyright "medhi_jaff Journal"
#property version   "1.30"
#property strict

input string InpWebhookUrl      = "http://127.0.0.1:3456/api/sync/webhook";
input string InpAccountId       = "__ACCOUNT_ID__"; // Use "auto" to auto-create per MT5 login #
input int    InpSyncHistoryDays = 30;      // Sync last N days on startup (0 = live only)
input bool   InpSyncLiveCloses  = true;    // Auto-sync immediately on partial or full close
input int    InpCatchUpSeconds  = 60;      // Auto catch-up interval in seconds (0 = off)

const string SL_CACHE_FILE = "TradeJournalSync_SLCache.csv";
double g_lastSyncedBalance = -1;
int    g_lastSyncedDeals   = -1;
bool   g_lastSyncOk        = false;

//+------------------------------------------------------------------+
//| Helper: Convert MT5 broker server time to true UTC ISO-8601      |
//+------------------------------------------------------------------+
string FormatIsoUtc(datetime serverTime)
{
   if(serverTime <= 0) return "";
   // Round broker GMT offset to nearest 15 minutes (900s) to avoid tick jitter
   long rawOffset = (long)TimeCurrent() - (long)TimeGMT();
   long gmtOffset = ((rawOffset + (rawOffset >= 0 ? 450 : -450)) / 900) * 900;
   datetime utcTime = (datetime)((long)serverTime - gmtOffset);

   MqlDateTime dt;
   TimeToStruct(utcTime, dt);
   return StringFormat("%04d-%02d-%02dT%02d:%02d:%02dZ",
                       dt.year, dt.mon, dt.day, dt.hour, dt.min, dt.sec);
}

//+------------------------------------------------------------------+
//| Helper: Escape JSON string                                       |
//+------------------------------------------------------------------+
string JsonEscape(string s)
{
   StringReplace(s, "\\", "\\\\");
   StringReplace(s, "\"", "\\\"");
   return s;
}

//+------------------------------------------------------------------+
//| Initial SL/TP persistent local cache (survives BE moves/restarts)|
//+------------------------------------------------------------------+
bool LookupInitialSLTP(ulong posId, double &outSl, double &outTp)
{
   outSl = 0;
   outTp = 0;
   int fh = FileOpen(SL_CACHE_FILE, FILE_READ | FILE_CSV | FILE_ANSI, ',');
   if(fh == INVALID_HANDLE) return false;

   string target = StringFormat("%I64u", posId);
   bool found = false;
   while(!FileIsEnding(fh))
   {
      string idStr = FileReadString(fh);
      string slStr = FileReadString(fh);
      string tpStr = FileReadString(fh);
      if(idStr == target)
      {
         outSl = StringToDouble(slStr);
         outTp = StringToDouble(tpStr);
         found = true;
         break;
      }
   }
   FileClose(fh);
   return found;
}

void CacheInitialSLTP(ulong posId, double sl, double tp)
{
   if(posId == 0 || (sl <= 0 && tp <= 0)) return;
   double existingSl = 0, existingTp = 0;
   if(LookupInitialSLTP(posId, existingSl, existingTp) && existingSl > 0)
   {
      return; // Already cached original SL — never overwrite on BE/trail move
   }

   int fh = FileOpen(SL_CACHE_FILE, FILE_READ | FILE_WRITE | FILE_CSV | FILE_ANSI, ',');
   if(fh == INVALID_HANDLE) return;
   FileSeek(fh, 0, SEEK_END);
   FileWrite(fh, StringFormat("%I64u", posId), DoubleToString(sl, 5), DoubleToString(tp, 5));
   FileClose(fh);
}

void CacheAllOpenPositions()
{
   int total = PositionsTotal();
   for(int i = 0; i < total; i++)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(!PositionSelectByTicket(ticket)) continue;
      ulong posId = (ulong)PositionGetInteger(POSITION_IDENTIFIER);
      double sl   = PositionGetDouble(POSITION_SL);
      double tp   = PositionGetDouble(POSITION_TP);
      if(sl > 0 || tp > 0) CacheInitialSLTP(posId, sl, tp);
   }
}

bool PostJsonToJournal(string payload, string tag)
{
   char postData[];
   char result[];
   string resultHeaders;
   int len = StringToCharArray(payload, postData, 0, WHOLE_ARRAY, CP_UTF8);
   if(len > 0) ArrayResize(postData, len - 1);

   string headers = "Content-Type: application/json\r\n";
   ResetLastError();
   int res = WebRequest("POST", InpWebhookUrl, headers, 5000, postData, result, resultHeaders);

   if(res == -1)
   {
      int err = GetLastError();
      PrintFormat("[TradeJournalSync] WebRequest failed (err %d). Add http://127.0.0.1:3456 in Tools -> Options -> Expert Advisors -> Allow WebRequest.", err);
      return false;
   }
   if(res >= 200 && res < 300)
   {
      PrintFormat("[TradeJournalSync] %s -> HTTP %d", tag, res);
      return true;
   }
   PrintFormat("[TradeJournalSync] Server returned HTTP %d for %s", res, tag);
   return false;
}

bool SendAccountHandshake()
{
   long login       = AccountInfoInteger(ACCOUNT_LOGIN);
   string broker    = AccountInfoString(ACCOUNT_COMPANY);
   bool isDemo      = (AccountInfoInteger(ACCOUNT_TRADE_MODE) == ACCOUNT_TRADE_MODE_DEMO);
   double balance   = AccountInfoDouble(ACCOUNT_BALANCE);
   string payload   = StringFormat(
      "{\"platform\":\"mt5\",\"accountId\":\"%s\",\"accountLogin\":\"%I64d\",\"brokerName\":\"%s\",\"isDemo\":%s,\"accountBalance\":%.2f,\"trades\":[]}",
      JsonEscape(InpAccountId),
      login,
      JsonEscape(broker),
      isDemo ? "true" : "false",
      balance
   );
   bool ok = PostJsonToJournal(payload, StringFormat("Connected %s #%I64d", broker, login));
   if(ok) g_lastSyncedBalance = balance;
   return ok;
}

//+------------------------------------------------------------------+
//| Send a closed (or partially closed) position to local journal    |
//+------------------------------------------------------------------+
bool SendTradeToJournal(ulong posId, string symbol, string side,
                        datetime openTime, datetime closeTime,
                        double entryPrice, double exitPrice,
                        double initialSl, double slPrice, double tpPrice,
                        double volume, double profit,
                        double commission, double swap)
{
   long login     = AccountInfoInteger(ACCOUNT_LOGIN);
   string broker  = AccountInfoString(ACCOUNT_COMPANY);
   bool isDemo    = (AccountInfoInteger(ACCOUNT_TRADE_MODE) == ACCOUNT_TRADE_MODE_DEMO);
   double balance = AccountInfoDouble(ACCOUNT_BALANCE);
   string payload = StringFormat(
      "{\"platform\":\"mt5\",\"accountId\":\"%s\",\"accountLogin\":\"%I64d\",\"brokerName\":\"%s\",\"isDemo\":%s,\"accountBalance\":%.2f,\"trades\":[{\"ticketId\":\"MT5-%I64u\",\"asset\":\"%s\",\"position\":\"%s\",\"openTime\":\"%s\",\"closeTime\":\"%s\",\"entryPrice\":%.5f,\"exitPrice\":%.5f,\"initialSl\":%.5f,\"slPrice\":%.5f,\"tpPrice\":%.5f,\"volume\":%.2f,\"profit\":%.2f,\"commission\":%.2f,\"swap\":%.2f,\"accountBalance\":%.2f}]}",
      JsonEscape(InpAccountId),
      login,
      JsonEscape(broker),
      isDemo ? "true" : "false",
      balance,
      posId,
      JsonEscape(symbol),
      side,
      FormatIsoUtc(openTime),
      FormatIsoUtc(closeTime),
      entryPrice,
      exitPrice,
      initialSl,
      slPrice,
      tpPrice,
      volume,
      profit,
      commission,
      swap,
      balance
   );

   return PostJsonToJournal(payload, StringFormat("Synced %s #%I64u (Net %.2f)", symbol, posId, profit + commission + swap));
}

//+------------------------------------------------------------------+
//| Aggregate all deals (including partials) for a Position ID       |
//+------------------------------------------------------------------+
bool SyncPositionById(ulong posId)
{
   if(posId == 0) return true;
   if(!HistorySelectByPosition(posId)) return true;

   int total = HistoryDealsTotal();
   if(total < 2) return true;

   string symbol = "";
   string side = "";
   datetime openTime = 0;
   datetime closeTime = 0;
   double entryPrice = 0;
   double exitWeightedSum = 0;
   double closedVolume = 0;
   double slPrice = 0;
   double tpPrice = 0;
   double volumeIn = 0;
   double profit = 0;
   double commission = 0;
   double swap = 0;
   bool hasOut = false;

   for(int i = 0; i < total; i++)
   {
      ulong dealTicket = HistoryDealGetTicket(i);
      if(dealTicket == 0) continue;

      long entryType = HistoryDealGetInteger(dealTicket, DEAL_ENTRY);
      long dealType  = HistoryDealGetInteger(dealTicket, DEAL_TYPE);
      if(dealType != DEAL_TYPE_BUY && dealType != DEAL_TYPE_SELL) continue;

      symbol = HistoryDealGetString(dealTicket, DEAL_SYMBOL);
      commission += HistoryDealGetDouble(dealTicket, DEAL_COMMISSION) + HistoryDealGetDouble(dealTicket, DEAL_FEE);
      swap       += HistoryDealGetDouble(dealTicket, DEAL_SWAP);
      profit     += HistoryDealGetDouble(dealTicket, DEAL_PROFIT);

      if(entryType == DEAL_ENTRY_IN)
      {
         datetime t = (datetime)HistoryDealGetInteger(dealTicket, DEAL_TIME);
         if(openTime == 0 || t < openTime) openTime = t;
         entryPrice = HistoryDealGetDouble(dealTicket, DEAL_PRICE);
         volumeIn  += HistoryDealGetDouble(dealTicket, DEAL_VOLUME);
         side       = (dealType == DEAL_TYPE_BUY) ? "Long" : "Short";
         double dSl = HistoryDealGetDouble(dealTicket, DEAL_SL);
         double dTp = HistoryDealGetDouble(dealTicket, DEAL_TP);
         if(dSl > 0 && slPrice == 0) slPrice = dSl;
         if(dTp > 0 && tpPrice == 0) tpPrice = dTp;
      }
      else if(entryType == DEAL_ENTRY_OUT || entryType == DEAL_ENTRY_INOUT)
      {
         hasOut = true;
         datetime t = (datetime)HistoryDealGetInteger(dealTicket, DEAL_TIME);
         if(t > closeTime) closeTime = t;
         double vol = HistoryDealGetDouble(dealTicket, DEAL_VOLUME);
         double px  = HistoryDealGetDouble(dealTicket, DEAL_PRICE);
         exitWeightedSum += px * vol;
         closedVolume    += vol;
         double dSl = HistoryDealGetDouble(dealTicket, DEAL_SL);
         double dTp = HistoryDealGetDouble(dealTicket, DEAL_TP);
         if(dSl > 0 && slPrice == 0) slPrice = dSl;
         if(dTp > 0 && tpPrice == 0) tpPrice = dTp;
      }
   }

   if(!hasOut || symbol == "" || side == "") return true;

   double exitPrice = (closedVolume > 0) ? (exitWeightedSum / closedVolume) : 0;
   double cachedSl = 0, cachedTp = 0;
   double initialSl = slPrice;
   if(LookupInitialSLTP(posId, cachedSl, cachedTp))
   {
      if(cachedSl > 0) initialSl = cachedSl;
      if(cachedTp > 0 && tpPrice == 0) tpPrice = cachedTp;
   }

   return SendTradeToJournal(posId, symbol, side, openTime, closeTime,
                      entryPrice, exitPrice, initialSl, slPrice, tpPrice,
                      (closedVolume > 0 ? closedVolume : volumeIn),
                      profit, commission, swap);
}

//+------------------------------------------------------------------+
//| Sync historical closed positions from the last N days            |
//+------------------------------------------------------------------+
bool SyncRecentHistory(int days)
{
   if(days <= 0) return true;
   datetime toTime   = TimeCurrent() + 86400;
   datetime fromTime = TimeCurrent() - (datetime)(days * 86400);
   if(!HistorySelect(fromTime, toTime)) return false;

   int total = HistoryDealsTotal();
   ulong seenPos[];
   for(int i = 0; i < total; i++)
   {
      ulong dealTicket = HistoryDealGetTicket(i);
      if(dealTicket == 0) continue;
      long entryType = HistoryDealGetInteger(dealTicket, DEAL_ENTRY);
      if(entryType != DEAL_ENTRY_OUT && entryType != DEAL_ENTRY_INOUT) continue;

      ulong posId = (ulong)HistoryDealGetInteger(dealTicket, DEAL_POSITION_ID);
      if(posId == 0) continue;

      bool exists = false;
      for(int k = 0; k < ArraySize(seenPos); k++)
      {
         if(seenPos[k] == posId) { exists = true; break; }
      }
      if(!exists)
      {
         int sz = ArraySize(seenPos);
         ArrayResize(seenPos, sz + 1);
         seenPos[sz] = posId;
      }
   }

   bool allOk = true;
   for(int j = 0; j < ArraySize(seenPos); j++)
   {
      if(!SyncPositionById(seenPos[j]))
      {
         allOk = false;
         break; // Stop retrying this cycle if journal server is offline
      }
   }
   if(allOk)
   {
      g_lastSyncedDeals = total;
      g_lastSyncedBalance = AccountInfoDouble(ACCOUNT_BALANCE);
      PrintFormat("[TradeJournalSync] History check complete (%d positions scanned).", ArraySize(seenPos));
   }
   return allOk;
}

//+------------------------------------------------------------------+
//| Expert initialization                                            |
//+------------------------------------------------------------------+
int OnInit()
{
   Print("[TradeJournalSync v1.30] Active -> ", InpWebhookUrl, " (Account: ", InpAccountId, ")");
   g_lastSyncOk = SendAccountHandshake();
   CacheAllOpenPositions();
   if(g_lastSyncOk && InpSyncHistoryDays > 0)
   {
      g_lastSyncOk = SyncRecentHistory(InpSyncHistoryDays);
   }
   if(InpCatchUpSeconds > 0)
   {
      EventSetTimer(InpCatchUpSeconds);
   }
   return(INIT_SUCCEEDED);
}

void OnDeinit(const int reason)
{
   EventKillTimer();
}

//+------------------------------------------------------------------+
//| Periodic catch-up: retries if journal was offline or balance moved|
//+------------------------------------------------------------------+
void OnTimer()
{
   double bal = AccountInfoDouble(ACCOUNT_BALANCE);
   int days = (InpSyncHistoryDays > 0) ? InpSyncHistoryDays : 7;
   datetime toTime   = TimeCurrent() + 86400;
   datetime fromTime = TimeCurrent() - (datetime)(days * 86400);
   int dealsCount = HistorySelect(fromTime, toTime) ? HistoryDealsTotal() : g_lastSyncedDeals;

   bool balChanged   = (MathAbs(bal - g_lastSyncedBalance) >= 0.01);
   bool dealsChanged = (dealsCount != g_lastSyncedDeals);

   if(!g_lastSyncOk || balChanged || dealsChanged)
   {
      bool ok = SendAccountHandshake();
      if(ok && (!g_lastSyncOk || dealsChanged) && InpSyncHistoryDays > 0)
      {
         ok = SyncRecentHistory(InpSyncHistoryDays);
      }
      g_lastSyncOk = ok;
   }
}

//+------------------------------------------------------------------+
//| Real-time open (SL cache) & partial/full close listener          |
//+------------------------------------------------------------------+
void OnTradeTransaction(const MqlTradeTransaction& trans,
                        const MqlTradeRequest& request,
                        const MqlTradeResult& result)
{
   // Cache initial SL whenever a position opens or SL is first added
   if(trans.type == TRADE_TRANSACTION_POSITION || trans.type == TRADE_TRANSACTION_DEAL_ADD)
   {
      CacheAllOpenPositions();
   }

   if(!InpSyncLiveCloses) return;
   if(trans.type != TRADE_TRANSACTION_DEAL_ADD) return;
   if(trans.deal == 0) return;

   if(HistoryDealSelect(trans.deal))
   {
      long entryType = HistoryDealGetInteger(trans.deal, DEAL_ENTRY);
      ulong posId = (ulong)HistoryDealGetInteger(trans.deal, DEAL_POSITION_ID);
      if(entryType == DEAL_ENTRY_IN && posId > 0)
      {
         double dSl = HistoryDealGetDouble(trans.deal, DEAL_SL);
         double dTp = HistoryDealGetDouble(trans.deal, DEAL_TP);
         if(dSl > 0 || dTp > 0) CacheInitialSLTP(posId, dSl, dTp);
      }
      else if(entryType == DEAL_ENTRY_OUT || entryType == DEAL_ENTRY_INOUT)
      {
         g_lastSyncOk = SyncPositionById(posId);
      }
   }
}
//+------------------------------------------------------------------+
