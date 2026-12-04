# Demo script (≈2.5 min)

Screen: owner console (left), Gate page (right), terminal at the bottom.

1. **The problem (10 s).** "Agents now pay other agents. Before mine pays anyone, it should know a real person is behind them, and it should never be able to spend more than I allow."
2. **The session (25 s).** In the console, click **Grant session**. Show the onchain grant on Celoscan and the session card: key, cap (USD₮ per day), allowlist (only USD₮), expiry. "This is enforced by my wallet's account onchain, not by the agent's code."
3. **The Gate turns an anonymous bot away (20 s).** Tick *send with no Self proof* and click **Check only**. The result is `401 Missing agent authentication headers` and the Gate feed shows *turned away*. "No human behind it, no price, no service."
4. **A verified agent pays and is served (30 s).** Untick, paste the payee address, and click **Check & pay**:
   - The agent signs with its Self Agent ID.
   - The Gate answers 402 and the agent pays 1¢ over x402 from its Altana session.
   - The Gate serves the report: human-backed, ERC-8004, caps.
   - The verdict passes the owner's rule, so the agent pays the payee from the session.
   - Open both transactions on Celoscan.
5. **One limit per person (15 s).** Tick *send as Self agent B*. The second agent of the same person shares the same daily allowance, and the Gate shows *limited* when it runs out.
6. **The allowlist holds (15 s).** Click **Try a call off the allowlist**. The account refuses it.
7. **Revoke (20 s).** Click **Revoke in one transaction** and open it on Celoscan. Click **Check & pay** again: the agent is stopped.
8. **Close (10 s).** The repo, the ERC-8004 id, the Self agent ids, and the named user and their job.

Tip from Self: the rejection is the best moment. Linger on step 3.
