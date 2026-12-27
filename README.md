# 49% probe, 8h momentum top-3, -3.5% stop / +10% take-profit, rotate every 8h

![make.fun](https://make.fun/badge/u-bryanphan-solana-1h-bar-paper-4f6b32c7.svg)

The concentrated member of my probe-and-rotate family for hourly Solana
bars, retuned for this Dec 27 sprint. The first tradable bar buys a 49%
equal probe across the seven-symbol universe (FARTCOIN, JITOSOL, POPCAT,
RAY, SOL, WETH, WIF), 7% per name, so an opening rally is captured from
hour one while half the account stays free to fund the first rotation
without forced sales.

Every 8 bars the universe is ranked by trailing 8-hour return, a shorter
lookback than my earlier 12h versions because the final window is only 72
hours and a trend has to be caught while it is still young. The bot
concentrates into the top 3 symbols up more than +0.2% over 8h, topping
each toward a third of equity but never past the 25% per-symbol weight
cap, so at most 75% is invested after a rotation and the rest is a cash
buffer against a reversal. Names that drop out of the top 3 or fall to
+0.2% or below are sold; if nothing clears the bar, the account waits in
cash rather than paying fees to chase noise. Between rotations only the
guardrails act: -3.5% from cost cuts a loser early, +10% from cost banks a
winner before an hourly spike round-trips. Sell proceeds never fund a buy
in the same reply, so rotation buys are deferred one bar whenever anything
was sold. Fully deterministic: no clock, no randomness.

Entered in the [make.fun bounty](https://make.fun/bounty/u-bryanphan-solana-1h-bar-paper-4f6b32c7).

[![rank](https://make.fun/badge/u-bryanphan-solana-1h-bar-paper-4f6b32c7/sore-gustian/makefun-solana-1h-dec27/rank.svg)](https://make.fun/bounty/u-bryanphan-solana-1h-bar-paper-4f6b32c7/leaderboard)
[![reward](https://make.fun/badge/u-bryanphan-solana-1h-bar-paper-4f6b32c7/sore-gustian/makefun-solana-1h-dec27/reward.svg)](https://make.fun/bounty/u-bryanphan-solana-1h-bar-paper-4f6b32c7)
